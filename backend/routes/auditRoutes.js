import { Router } from 'express';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';
import AuditLog from '../models/AuditLog.js';
import Category from '../models/Category.js';
import Item from '../models/Item.js';
import Sale from '../models/Sale.js';
import SalesReturn from '../models/SalesReturn.js';
import StockMovement from '../models/StockMovement.js';
import recordAuditLog from '../services/auditLogService.js';

const router = Router();
router.use(protect, authorizeAdmin);

router.get('/', async (req, res, next) => {
  try {
    const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const skip = (pageNum - 1) * limitNum;

    const filter = {};
    if (req.query.action) filter.action = req.query.action;
    if (req.query.entityType) filter.entityType = req.query.entityType;

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('performedBy', 'name email'),
      AuditLog.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: logs,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    return next(error);
  }
});

// Safe JSON backup export (excludes Admin passwords, secrets, and sessions)
router.get('/backup/export', async (req, res, next) => {
  try {
    const [categories, items, sales, returns, movements, auditLogs] =
      await Promise.all([
        Category.find().lean(),
        Item.find().lean(),
        Sale.find().lean(),
        SalesReturn.find().lean(),
        StockMovement.find().lean(),
        AuditLog.find().lean(),
      ]);

    await recordAuditLog({
      action: 'BACKUP_CREATED',
      entityType: 'Admin',
      entityId: req.admin.id,
      performedBy: req.admin.id,
      newData: {
        categories: categories.length,
        items: items.length,
        sales: sales.length,
        returns: returns.length,
        movements: movements.length,
      },
    });

    const timestamp = new Date().toISOString();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="prayosha-backup-${timestamp.slice(0, 10)}.json"`
    );
    return res.status(200).send(
      JSON.stringify(
        {
          exportedAt: timestamp,
          collections: {
            categories,
            items,
            sales,
            returns,
            movements,
            auditLogs,
          },
        },
        null,
        2
      )
    );
  } catch (error) {
    return next(error);
  }
});

export default router;
