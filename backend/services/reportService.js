import Category from '../models/Category.js';
import Item from '../models/Item.js';

export const getDashboardSummary = async () => {
  const [total, available, sold, archived] = await Promise.all([
    Item.countDocuments(),
    Item.countDocuments({ status: 'Available' }),
    Item.countDocuments({ status: 'Sold' }),
    Item.countDocuments({ status: 'Archived' }),
  ]);

  return { total, available, sold, archived };
};

export const getCategorySummary = async () => {
  const [categories, itemCounts] = await Promise.all([
    Category.find().sort({ name: 1 }).lean(),
    Item.aggregate([
      {
        $group: {
          _id: '$category',
          totalItems: { $sum: 1 },
          availableItems: {
            $sum: { $cond: [{ $eq: ['$status', 'Available'] }, 1, 0] },
          },
          totalGrossWeight: { $sum: '$grossWeight' },
          totalNetWeight: { $sum: '$netWeight' },
        },
      },
    ]),
  ]);

  const countMap = new Map(
    itemCounts.map((entry) => [String(entry._id), entry])
  );

  return categories.map((cat) => {
    const stats = countMap.get(String(cat._id)) || {
      totalItems: 0,
      availableItems: 0,
      totalGrossWeight: 0,
      totalNetWeight: 0,
    };
    return {
      _id: cat._id,
      name: cat.name,
      prefix: cat.prefix,
      isActive: cat.isActive,
      totalItems: stats.totalItems,
      availableItems: stats.availableItems,
      totalGrossWeight: Number((stats.totalGrossWeight || 0).toFixed(3)),
      totalNetWeight: Number((stats.totalNetWeight || 0).toFixed(3)),
    };
  });
};

export const getRecentItems = async (limit = 10) => {
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  return Item.find()
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .populate('category', 'name prefix');
};

export const getStockReport = async ({ startDate, endDate } = {}) => {
  const match = {};
  if (startDate || endDate) {
    match.createdAt = {};
    if (startDate) match.createdAt.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      match.createdAt.$lte = end;
    }
  }

  const [statusAgg, categoryAgg, purityAgg, recentItems] = await Promise.all([
    Item.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          grossWeight: { $sum: '$grossWeight' },
          netWeight: { $sum: '$netWeight' },
        },
      },
    ]),
    Item.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            category: '$category',
            name: '$categoryNameSnapshot',
            prefix: '$categoryPrefixSnapshot',
          },
          count: { $sum: 1 },
          grossWeight: { $sum: '$grossWeight' },
          netWeight: { $sum: '$netWeight' },
        },
      },
      { $sort: { '_id.name': 1 } },
    ]),
    Item.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$purity',
          count: { $sum: 1 },
          grossWeight: { $sum: '$grossWeight' },
          netWeight: { $sum: '$netWeight' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Item.find(match)
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('category', 'name prefix'),
  ]);

  const statusMap = { Available: 0, Sold: 0, Archived: 0 };
  let total = 0;
  for (const s of statusAgg) {
    if (s._id in statusMap) statusMap[s._id] = s.count;
    total += s.count;
  }

  return {
    summary: {
      total,
      available: statusMap.Available,
      sold: statusMap.Sold,
      archived: statusMap.Archived,
    },
    byCategory: categoryAgg.map((c) => ({
      categoryId: c._id.category,
      name: c._id.name,
      prefix: c._id.prefix,
      count: c.count,
      grossWeight: Number(c.grossWeight.toFixed(3)),
      netWeight: Number(c.netWeight.toFixed(3)),
    })),
    byPurity: purityAgg.map((p) => ({
      purity: p._id,
      count: p.count,
      grossWeight: Number(p.grossWeight.toFixed(3)),
      netWeight: Number(p.netWeight.toFixed(3)),
    })),
    recentItems,
  };
};
