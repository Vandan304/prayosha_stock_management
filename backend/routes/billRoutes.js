import { Router } from 'express';
import mongoose from 'mongoose';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';
import Bill from '../models/Bill.js';
import Counter from '../models/Counter.js';
import Item from '../models/Item.js';
import Jeweller from '../models/Jeweller.js';
import {
  getJewellerOutstandingBalance,
  recordBillLedgerEntries,
  validateAndComputeSettlement,
} from '../services/goldBalanceService.js';

const router = Router();
router.use(protect, authorizeAdmin);

const round3 = (v) => Number((Number(v) || 0).toFixed(3));
const round2 = (v) => Number((Number(v) || 0).toFixed(2));

const getBasePurityValue = (purity) => {
  const p = String(purity || '').trim().toUpperCase();
  if (p === '22K') return 92;
  if (p === '18K') return 76;
  const num = parseFloat(p);
  if (Number.isFinite(num) && num > 0 && num <= 24) {
    return Number(((num / 24) * 100).toFixed(2));
  }
  return 0;
};

const generateBillNumber = async () => {
  const MAX_RETRIES = 10;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const counter = await Counter.findOneAndUpdate(
        { counterKey: 'ESTIMATE_BILL_5D' },
        {
          $inc: { sequence: 1 },
          $setOnInsert: { prefix: 'EST' },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
      const candidate = String(counter.sequence).padStart(5, '0');
      const exists = await Bill.exists({ billNumber: candidate });
      if (!exists) return candidate;
    } catch (err) {
      if (err.code === 11000 && attempt < MAX_RETRIES) continue;
      throw err;
    }
  }
  throw new Error('Failed to generate a unique bill number.');
};

const emptyGroup = () => ({
  itemCount: 0,
  totalPcs: 0,
  totalGrossWeight: 0,
  totalLessWeight: 0,
  totalNetWeight: 0,
  totalFineWeight: 0,
});

const buildBillItemsAndTotals = async (rawItems = []) => {
  const processedItems = [];
  let totalPcs = 0;
  let totalGrossWeight = 0;
  let totalLessWeight = 0;
  let totalNetWeight = 0;
  let totalAmount = 0;
  const g22 = emptyGroup();
  const g18 = emptyGroup();

  for (let i = 0; i < rawItems.length; i += 1) {
    const row = rawItems[i];
    if (!row?.item || !mongoose.Types.ObjectId.isValid(row.item)) {
      continue;
    }
    const dbItem = await Item.findById(row.item).populate('category', 'name');
    if (!dbItem) continue;

    const pcs = Math.max(1, Number(row.pcs) || 1);
    const grossWeight = round3(dbItem.grossWeight);
    const netWeight = round3(dbItem.netWeight);
    const lessWeight = round3(Math.max(0, grossWeight - netWeight));
    const purity = String(dbItem.purity || '').trim().toUpperCase();
    const basePurityValue = getBasePurityValue(purity);
    const touch = basePurityValue;
    const wst = Number(row.wst) || 0;
    const effectiveValue = Number((touch + wst).toFixed(3));
    const fineWeight = round3((netWeight * effectiveValue) / 100);
    const amount = round2(row.amount || 0);

    processedItems.push({
      srNo: processedItems.length + 1,
      item: dbItem._id,
      objectId: dbItem.objectId,
      qrToken: dbItem.qrToken || '',
      itemDescription: row.itemDescription?.trim() || dbItem.objectName,
      categoryId: dbItem.category?._id || dbItem.category,
      categoryName: dbItem.category?.name || dbItem.categoryNameSnapshot,
      jewelleryType: dbItem.jewelleryType || row.jewelleryType || '',
      pcs,
      grossWeight,
      lessWeight,
      netWeight,
      purity,
      basePurityValue,
      touch,
      wst,
      effectiveValue,
      fineWeight,
      amount,
    });

    totalPcs += pcs;
    totalGrossWeight += grossWeight;
    totalLessWeight += lessWeight;
    totalNetWeight += netWeight;
    totalAmount += amount;

    if (purity === '22K') {
      g22.itemCount += 1;
      g22.totalPcs += pcs;
      g22.totalGrossWeight += grossWeight;
      g22.totalLessWeight += lessWeight;
      g22.totalNetWeight += netWeight;
      g22.totalFineWeight += fineWeight;
    } else if (purity === '18K') {
      g18.itemCount += 1;
      g18.totalPcs += pcs;
      g18.totalGrossWeight += grossWeight;
      g18.totalLessWeight += lessWeight;
      g18.totalNetWeight += netWeight;
      g18.totalFineWeight += fineWeight;
    }
  }

  const summary22K = {
    itemCount: g22.itemCount,
    totalPcs: g22.totalPcs,
    totalGrossWeight: round3(g22.totalGrossWeight),
    totalLessWeight: round3(g22.totalLessWeight),
    totalNetWeight: round3(g22.totalNetWeight),
    totalFineWeight: round3(g22.totalFineWeight),
  };
  const summary18K = {
    itemCount: g18.itemCount,
    totalPcs: g18.totalPcs,
    totalGrossWeight: round3(g18.totalGrossWeight),
    totalLessWeight: round3(g18.totalLessWeight),
    totalNetWeight: round3(g18.totalNetWeight),
    totalFineWeight: round3(g18.totalFineWeight),
  };
  const totalFine22K = summary22K.totalFineWeight;
  const totalFine18K = summary18K.totalFineWeight;
  const combinedTotalFine = round3(totalFine22K + totalFine18K);

  return {
    items: processedItems,
    totalPcs,
    totalGrossWeight: round3(totalGrossWeight),
    totalLessWeight: round3(totalLessWeight),
    totalNetWeight: round3(totalNetWeight),
    totalFine22K,
    totalFine18K,
    totalFineWeight: combinedTotalFine,
    summary22K,
    summary18K,
    totalAmount: round2(totalAmount),
  };
};

router.get('/next-number', async (req, res, next) => {
  try {
    const counter = await Counter.findOne({ counterKey: 'ESTIMATE_BILL_5D' });
    const nextSeq = (counter?.sequence || 0) + 1;
    return res.status(200).json({
      success: true,
      data: { billNumber: String(nextSeq).padStart(5, '0') },
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const {
      q,
      status,
      jeweller,
      startDate,
      endDate,
      month,
      year,
      page = 1,
      limit = 50,
    } = req.query;
    const filter = {};

    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { billNumber: regex },
        { 'jewellerSnapshot.jewellerName': regex },
        { 'jewellerSnapshot.ownerName': regex },
      ];
    }
    if (['Draft', 'Finalized', 'Cancelled'].includes(status)) {
      filter.status = status;
    }
    if (jeweller && mongoose.Types.ObjectId.isValid(jeweller)) {
      filter.jeweller = new mongoose.Types.ObjectId(jeweller);
    }

    // Date range filter (billDate is stored as YYYY-MM-DD)
    if (startDate || endDate) {
      filter.billDate = {};
      if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(String(startDate))) {
        filter.billDate.$gte = String(startDate);
      }
      if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(String(endDate))) {
        filter.billDate.$lte = String(endDate);
      }
      if (Object.keys(filter.billDate).length === 0) delete filter.billDate;
    } else if (year || month) {
      const y = year ? String(year).padStart(4, '0') : '\\d{4}';
      const m = month ? String(month).padStart(2, '0') : '\\d{2}';
      filter.billDate = { $regex: `^${y}-${m}-` };
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [bills, total, agg] = await Promise.all([
      Bill.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      Bill.countDocuments(filter),
      Bill.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            totalBills: { $sum: 1 },
            totalFine22K: { $sum: { $ifNull: ['$totalFine22K', 0] } },
            totalFine18K: { $sum: { $ifNull: ['$totalFine18K', 0] } },
            combinedTotalFine: { $sum: { $ifNull: ['$totalFineWeight', 0] } },
            totalAmount: { $sum: { $ifNull: ['$subTotal', '$totalAmount'] } },
          },
        },
      ]),
    ]);

    const summary = agg[0]
      ? {
          totalBills: agg[0].totalBills,
          totalFine22K: round3(agg[0].totalFine22K),
          totalFine18K: round3(agg[0].totalFine18K),
          combinedTotalFine: round3(agg[0].combinedTotalFine),
          totalAmount: round2(agg[0].totalAmount),
        }
      : {
          totalBills: 0,
          totalFine22K: 0,
          totalFine18K: 0,
          combinedTotalFine: 0,
          totalAmount: 0,
        };

    return res.status(200).json({
      success: true,
      data: bills,
      summary,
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

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid Bill ID.' });
    }
    const bill = await Bill.findById(req.params.id);
    if (!bill) {
      return res.status(404).json({ success: false, message: 'Bill not found.' });
    }
    return res.status(200).json({ success: true, data: bill });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const payload = req.body || {};
    if (!payload.jeweller || !mongoose.Types.ObjectId.isValid(payload.jeweller)) {
      return res.status(400).json({ success: false, message: 'Valid Jeweller ID is required.' });
    }

    const jeweller = await Jeweller.findById(payload.jeweller);
    if (!jeweller) {
      return res.status(404).json({ success: false, message: 'Jeweller not found.' });
    }
    if (jeweller.status !== 'Active') {
      return res.status(400).json({
        success: false,
        message: 'Cannot create a bill for an inactive jeweller.',
      });
    }

    const calculated = await buildBillItemsAndTotals(payload.items || []);
    const isFinalizing = payload.status === 'Finalized';

    if (isFinalizing && calculated.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please scan at least one jewellery item before finalizing the bill.',
      });
    }

    if (isFinalizing && (!payload.dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(payload.dueDate)))) {
      return res.status(400).json({
        success: false,
        message: 'Due Date is required before finalizing the bill.',
      });
    }

    // Validate Fine / Rate Cut / Both selection and recalculate Rate Cut Weight on backend
    const settlement = validateAndComputeSettlement(
      {
        settlementType: payload.settlementType || payload.selectionType,
        fineWeight: payload.fineWeight,
        todaysRate: payload.todaysRate ?? payload.rate,
        rateCutAmount: payload.rateCutAmount,
      },
      { requireSelection: isFinalizing }
    );

    const rawOutstanding = await getJewellerOutstandingBalance(jeweller._id);
    const previousCreditFine = round3(Math.max(0, jeweller.creditFineBalance || 0));
    const lastFine =
      rawOutstanding === 0 && previousCreditFine > 0
        ? round3(-previousCreditFine)
        : rawOutstanding;
    const creditFineUsed =
      rawOutstanding === 0 && previousCreditFine > 0
        ? round3(Math.min(calculated.totalFineWeight, previousCreditFine))
        : round3(Math.min(round3(calculated.totalFineWeight + rawOutstanding), previousCreditFine));
    const goldTotalFine = round3(Math.max(0, calculated.totalFineWeight + lastFine));
    const fineAfterCredit = goldTotalFine;
    const remainingFine = round3(Math.max(0, fineAfterCredit - settlement.receivedFine));
    const creditFine = round3(Math.max(0, settlement.receivedFine - fineAfterCredit));

    // Check that no item is already Sold before finalizing
    if (isFinalizing) {
      const itemIds = calculated.items.map((it) => it.item);
      const soldItems = await Item.find({
        _id: { $in: itemIds },
        status: { $ne: 'Available' },
      }).select('objectId objectName status');

      if (soldItems.length > 0) {
        const s = soldItems[0];
        return res.status(409).json({
          success: false,
          message: 'This item has already been sold. It cannot be added to another bill.',
          item: { objectId: s.objectId, objectName: s.objectName, status: s.status },
        });
      }

      // Atomically mark all included Available items as Sold
      const updateResult = await Item.updateMany(
        { _id: { $in: itemIds }, status: 'Available' },
        { $set: { status: 'Sold', updatedBy: req.admin.id } }
      );

      if (updateResult.modifiedCount !== itemIds.length) {
        // Revert any items updated in this batch to avoid partial state
        await Item.updateMany(
          { _id: { $in: itemIds }, status: 'Sold' },
          { $set: { status: 'Available', updatedBy: req.admin.id } }
        );
        return res.status(409).json({
          success: false,
          message: 'One or more items were already sold. Bill was not finalized.',
        });
      }
    }

    const billNumber = await generateBillNumber();
    const now = new Date();
    const billDate = payload.billDate || now.toISOString().slice(0, 10);
    const billTime =
      payload.billTime ||
      now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

    const bill = await Bill.create({
      billNumber,
      billDate,
      billTime,
      dueDate: payload.dueDate || '',
      jeweller: jeweller._id,
      jewellerSnapshot: {
        jewellerName: jeweller.jewellerName,
        ownerName: jeweller.ownerName,
        mobile: jeweller.mobile,
        city: jeweller.city,
      },
      ...calculated,
      settlementType: settlement.selectionType,
      fineWeight: settlement.fineWeight,
      lastFine,
      goldTotalFine,
      previousCreditFine,
      creditFineUsed,
      receivedFine: settlement.receivedFine,
      remainingFine,
      creditFine,
      todaysRate: settlement.todaysRate,
      rate: round2(payload.rate),
      rateCutWeight: settlement.rateCutWeight,
      rateCutAmount: settlement.rateCutAmount,
      fineKasar: round3(payload.fineKasar),
      lessKasar: round2(payload.lessKasar),
      hmRoOtherFine: round3(payload.hmRoOtherFine),
      subTotal: round2(payload.subTotal ?? calculated.totalAmount),
      goldBalance: String(payload.goldBalance || '').trim(),
      amountBalance: String(payload.amountBalance || '').trim(),
      remarks: String(payload.remarks || '').trim(),
      salesman: String(payload.salesman || '').trim(),
      status: isFinalizing ? 'Finalized' : 'Draft',
      createdBy: req.admin.id,
      updatedBy: req.admin.id,
    });

    if (isFinalizing) {
      await recordBillLedgerEntries({
        bill,
        jeweller,
        lastFine,
        currentBillFine: calculated.totalFineWeight,
        settlement,
        remainingFine,
        creditFine,
        previousCreditFine,
        creditFineUsed,
        adminId: req.admin.id,
      });
    }

    return res.status(201).json({
      success: true,
      message: `Bill ${bill.billNumber} saved as ${bill.status}.`,
      data: bill,
    });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id/finalize', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid Bill ID.' });
    }
    const bill = await Bill.findById(req.params.id);
    if (!bill) {
      return res.status(404).json({ success: false, message: 'Bill not found.' });
    }
    if (bill.items.length === 0) {
      return res.status(400).json({ success: false, message: 'Cannot finalize an empty bill.' });
    }
    bill.status = 'Finalized';
    bill.updatedBy = req.admin.id;
    await bill.save();
    return res.status(200).json({ success: true, message: 'Bill finalized.', data: bill });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id/cancel', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid Bill ID.' });
    }
    const bill = await Bill.findByIdAndUpdate(
      req.params.id,
      { status: 'Cancelled', updatedBy: req.admin.id },
      { new: true }
    );
    if (!bill) {
      return res.status(404).json({ success: false, message: 'Bill not found.' });
    }
    return res.status(200).json({ success: true, message: 'Bill cancelled.', data: bill });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid Bill ID.' });
    }
    const deleted = await Bill.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Bill not found.' });
    }
    return res.status(200).json({
      success: true,
      message: `Bill ${deleted.billNumber} deleted.`,
      data: { id: deleted._id, billNumber: deleted.billNumber },
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
