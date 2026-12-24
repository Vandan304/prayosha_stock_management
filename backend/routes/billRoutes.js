import { Router } from 'express';
import mongoose from 'mongoose';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';
import Bill from '../models/Bill.js';
import Counter from '../models/Counter.js';
import Item from '../models/Item.js';
import Jeweller from '../models/Jeweller.js';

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
  const counter = await Counter.findOneAndUpdate(
    { key: 'ESTIMATE_BILL' },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `EST-${String(counter.seq).padStart(4, '0')}`;
};

const buildBillItemsAndTotals = async (rawItems = []) => {
  const processedItems = [];
  let totalPcs = 0;
  let totalGrossWeight = 0;
  let totalLessWeight = 0;
  let totalNetWeight = 0;
  let totalFineWeight = 0;
  let totalAmount = 0;

  for (let i = 0; i < rawItems.length; i += 1) {
    const row = rawItems[i];
    if (!row?.item || !mongoose.Types.ObjectId.isValid(row.item)) {
      continue;
    }
    const dbItem = await Item.findById(row.item).populate('category', 'name');
    if (!dbItem) continue;

    const pcs = Math.max(1, Number(row.pcs) || 1);
    const grossWeight = round3(row.grossWeight ?? dbItem.grossWeight);
    const lessWeight = round3(row.lessWeight ?? 0);
    const netWeight = round3(row.netWeight ?? dbItem.netWeight);
    const purity = dbItem.purity;
    const basePurityValue = getBasePurityValue(purity);
    const touch = Number(row.touch) || 0;
    const wst = Number(row.wst) || 0;
    const effectiveValue = Number((basePurityValue + touch).toFixed(3));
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
    totalFineWeight += fineWeight;
    totalAmount += amount;
  }

  return {
    items: processedItems,
    totalPcs,
    totalGrossWeight: round3(totalGrossWeight),
    totalLessWeight: round3(totalLessWeight),
    totalNetWeight: round3(totalNetWeight),
    totalFineWeight: round3(totalFineWeight),
    totalAmount: round2(totalAmount),
  };
};

router.get('/next-number', async (req, res, next) => {
  try {
    const counter = await Counter.findOne({ key: 'ESTIMATE_BILL' });
    const nextSeq = (counter?.seq || 0) + 1;
    return res.status(200).json({
      success: true,
      data: { billNumber: `EST-${String(nextSeq).padStart(4, '0')}` },
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const { q, status, page = 1, limit = 25 } = req.query;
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

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));
    const skip = (pageNum - 1) * limitNum;

    const [bills, total] = await Promise.all([
      Bill.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      Bill.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: bills,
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
    if (payload.status === 'Finalized' && calculated.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please scan at least one jewellery item before finalizing the bill.',
      });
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
      rate: round2(payload.rate),
      rateCutWeight: round3(payload.rateCutWeight),
      rateCutAmount: round2(payload.rateCutAmount),
      fineKasar: round3(payload.fineKasar),
      lessKasar: round2(payload.lessKasar),
      hmRoOtherFine: round3(payload.hmRoOtherFine),
      subTotal: round2(payload.subTotal ?? calculated.totalAmount),
      goldBalance: String(payload.goldBalance || '').trim(),
      amountBalance: String(payload.amountBalance || '').trim(),
      remarks: String(payload.remarks || '').trim(),
      salesman: String(payload.salesman || '').trim(),
      status: payload.status === 'Finalized' ? 'Finalized' : 'Draft',
      createdBy: req.admin.id,
      updatedBy: req.admin.id,
    });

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

export default router;
