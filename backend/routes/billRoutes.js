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

const getPendalButtiBillName = (component) => {
  if (component === 'PENDAL') return 'Pendal Butti Set Only Pendal';
  if (component === 'BUTTI') return 'Pendal Butti Set Only Butti';
  return 'Pendal Butti Set';
};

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

const computeChuniEntries = (rawEntries = []) => {
  if (!Array.isArray(rawEntries) || rawEntries.length === 0) {
    return { chuniEntries: [], chuniFine: 0 };
  }
  const chuniEntries = [];
  let totalChuniFine = 0;
  for (let i = 0; i < rawEntries.length; i += 1) {
    const entry = rawEntries[i];
    const hasGross = entry?.grossWeight !== undefined && entry?.grossWeight !== null && entry?.grossWeight !== '';
    const hasNet = entry?.netWeight !== undefined && entry?.netWeight !== null && entry?.netWeight !== '';
    const legacyGram = Number(entry?.gram);
    const grossWeight = hasGross ? Number(entry.grossWeight) : legacyGram;
    const netWeight = hasNet ? Number(entry.netWeight) : legacyGram;
    const touch = Number(entry?.touch);
    const wastage = Number(entry?.wastage);
    if (!Number.isFinite(grossWeight) || grossWeight <= 0) {
      const err = new Error('Chuni Gross Weight must be a number greater than 0.');
      err.statusCode = 400;
      throw err;
    }
    if (!Number.isFinite(netWeight) || netWeight <= 0) {
      const err = new Error('Chuni Net Weight must be a number greater than 0.');
      err.statusCode = 400;
      throw err;
    }
    if (netWeight > grossWeight) {
      const err = new Error('Chuni Net Weight cannot exceed Gross Weight.');
      err.statusCode = 400;
      throw err;
    }
    if (!Number.isFinite(touch) || touch <= 0) {
      const err = new Error('Chuni Touch must be a number greater than 0.');
      err.statusCode = 400;
      throw err;
    }
    if (!Number.isFinite(wastage) || wastage < 0) {
      const err = new Error('Chuni Wastage must be a valid non-negative number.');
      err.statusCode = 400;
      throw err;
    }
    const lessWeight = round3(Math.max(0, grossWeight - netWeight));
    const fineWeight = round3((netWeight * (touch + wastage)) / 100);
    chuniEntries.push({
      entryType: 'CHUNI',
      description: 'CHUNI',
      grossWeight: round3(grossWeight),
      netWeight: round3(netWeight),
      lessWeight,
      gram: round3(netWeight),
      touch: Number(touch.toFixed(3)),
      wastage: Number(wastage.toFixed(3)),
      fineWeight,
    });
    totalChuniFine += fineWeight;
  }
  return {
    chuniEntries,
    chuniFine: round3(totalChuniFine),
  };
};

const buildBillItemsAndTotals = async (rawItems = []) => {
  const processedItems = [];
  let totalPcs = 0;
  let totalGrossWeight = 0;
  let totalLessWeight = 0;
  let totalNetWeight = 0;
  let totalAmount = 0;
  const g22 = emptyGroup();
  const g18 = emptyGroup();

  const seenItemComponents = new Set();

  for (let i = 0; i < rawItems.length; i += 1) {
    const row = rawItems[i];
    if (!row?.item || !mongoose.Types.ObjectId.isValid(row.item)) {
      continue;
    }
    const dbItem = await Item.findById(row.item).populate('category', 'name');
    if (!dbItem) continue;

    const component = String(row.component || '').trim().toUpperCase();
    const isPB = Boolean(dbItem.isPendalButti);
    let grossWeight;
    let netWeight;

    if (isPB) {
      if (component !== 'PENDAL' && component !== 'BUTTI' && component !== 'BOTH') {
        const err = new Error(
          `Please select PENDAL, BUTTI, or BOTH for item ${dbItem.objectId}.`
        );
        err.statusCode = 400;
        throw err;
      }

      if (component === 'BOTH') {
        const keyBoth = `${dbItem._id}:BOTH`;
        const keyP = `${dbItem._id}:PENDAL`;
        const keyB = `${dbItem._id}:BUTTI`;
        if (
          seenItemComponents.has(keyBoth) ||
          seenItemComponents.has(keyP) ||
          seenItemComponents.has(keyB)
        ) {
          const err = new Error(
            `Duplicate component: ${dbItem.objectId} is already added to this bill.`
          );
          err.statusCode = 409;
          throw err;
        }
        seenItemComponents.add(keyBoth);
        seenItemComponents.add(keyP);
        seenItemComponents.add(keyB);
        grossWeight = round3(
          Number(dbItem.pendalGrossWeight || 0) + Number(dbItem.buttiGrossWeight || 0)
        );
        netWeight = round3(
          Number(dbItem.pendalNetWeight || 0) + Number(dbItem.buttiNetWeight || 0)
        );
      } else {
        const dedupeKey = `${dbItem._id}:${component}`;
        if (seenItemComponents.has(dedupeKey) || seenItemComponents.has(`${dbItem._id}:BOTH`)) {
          const err = new Error(
            `Duplicate component: ${component} of ${dbItem.objectId} cannot be added twice in the same bill.`
          );
          err.statusCode = 409;
          throw err;
        }
        seenItemComponents.add(dedupeKey);

        if (component === 'PENDAL') {
          grossWeight = round3(dbItem.pendalGrossWeight);
          netWeight = round3(dbItem.pendalNetWeight);
        } else {
          grossWeight = round3(dbItem.buttiGrossWeight);
          netWeight = round3(dbItem.buttiNetWeight);
        }
      }
    } else {
      const dedupeKey = `${dbItem._id}:FULL`;
      if (seenItemComponents.has(dedupeKey)) {
        const err = new Error(
          `Duplicate item: ${dbItem.objectId} cannot be added twice in the same bill.`
        );
        err.statusCode = 409;
        throw err;
      }
      seenItemComponents.add(dedupeKey);
      grossWeight = round3(dbItem.grossWeight);
      netWeight = round3(dbItem.netWeight);
    }

    const pcs = Math.max(1, Number(row.pcs) || 1);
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
      itemDescription: isPB
        ? getPendalButtiBillName(component)
        : row.itemDescription?.trim() || dbItem.objectName,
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
      component: isPB ? component : '',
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

    const [bills, total, allMatchingBills] = await Promise.all([
      Bill.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      Bill.countDocuments(filter),
      Bill.find(filter),
    ]);

    let totalFine22K = 0;
    let totalFine18K = 0;
    let totalAmount = 0;

    for (const b of allMatchingBills) {
      if (b.status !== 'Finalized') continue;
      totalFine22K += Number(b.totalFine22K) || 0;
      totalFine18K += Number(b.totalFine18K) || 0;
      totalAmount += Number(b.subTotal ?? b.totalAmount ?? 0) || 0;
    }

    const summary = {
      totalBills: total,
      totalFine22K: round3(totalFine22K),
      totalFine18K: round3(totalFine18K),
      combinedTotalFine: round3(totalFine22K + totalFine18K),
      totalAmount: round2(totalAmount),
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
    const chuni = computeChuniEntries(payload.chuniEntries || []);
    if (chuni.chuniFine > 0) {
      calculated.totalFineWeight = round3(calculated.totalFineWeight + chuni.chuniFine);
    }
    const isFinalizing = payload.status === 'Finalized';

    if (isFinalizing && calculated.items.length === 0 && chuni.chuniEntries.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please scan at least one jewellery item or add a Chuni entry before finalizing the bill.',
      });
    }

    if (payload.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(String(payload.dueDate))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Due Date format. Please use YYYY-MM-DD.',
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

    // Check that no item or component is already Sold before finalizing
    if (isFinalizing) {
      const updatedComponents = [];
      const updatedNormalIds = [];

      const rollback = async () => {
        for (const u of updatedComponents) {
          const doc = await Item.findById(u.id);
          if (!doc) continue;
          if (u.component === 'PENDAL' || u.component === 'BOTH') doc.pendalStatus = 'AVAILABLE';
          if (u.component === 'BUTTI' || u.component === 'BOTH') doc.buttiStatus = 'AVAILABLE';
          doc.status = 'Available';
          doc.updatedBy = req.admin.id;
          await doc.save();
        }
        if (updatedNormalIds.length > 0) {
          await Item.updateMany(
            { _id: { $in: updatedNormalIds }, status: 'Sold' },
            { $set: { status: 'Available', updatedBy: req.admin.id } }
          );
        }
      };

      for (const billItem of calculated.items) {
        if (
          billItem.component === 'PENDAL' ||
          billItem.component === 'BUTTI' ||
          billItem.component === 'BOTH'
        ) {
          const doc = await Item.findById(billItem.item);
          if (!doc || !doc.isPendalButti) {
            await rollback();
            return res.status(404).json({
              success: false,
              message: `Pendal Butti item ${billItem.objectId} not found.`,
            });
          }
          const pStatus = doc.pendalStatus || 'AVAILABLE';
          const bStatus = doc.buttiStatus || 'AVAILABLE';

          if (billItem.component === 'BOTH') {
            if (pStatus === 'SOLD' || bStatus === 'SOLD') {
              await rollback();
              return res.status(409).json({
                success: false,
                message: 'One or both components have already been sold and cannot be sold together.',
                item: {
                  objectId: doc.objectId,
                  objectName: doc.objectName,
                  component: 'BOTH',
                  status: 'SOLD',
                },
              });
            }
            doc.pendalStatus = 'SOLD';
            doc.buttiStatus = 'SOLD';
            doc.status = 'Sold';
          } else {
            const currentCompStatus = billItem.component === 'PENDAL' ? pStatus : bStatus;
            if (currentCompStatus === 'SOLD') {
              await rollback();
              return res.status(409).json({
                success: false,
                message: 'This component has already been sold and cannot be added to another bill.',
                item: {
                  objectId: doc.objectId,
                  objectName: doc.objectName,
                  component: billItem.component,
                  status: 'SOLD',
                },
              });
            }
            if (billItem.component === 'PENDAL') {
              doc.pendalStatus = 'SOLD';
            } else {
              doc.buttiStatus = 'SOLD';
            }
            const bothSold =
              (doc.pendalStatus || 'AVAILABLE') === 'SOLD' &&
              (doc.buttiStatus || 'AVAILABLE') === 'SOLD';
            doc.status = bothSold ? 'Sold' : 'Available';
          }
          doc.updatedBy = req.admin.id;
          await doc.save();
          updatedComponents.push({ id: doc._id, component: billItem.component });
        } else {
          const upd = await Item.updateOne(
            { _id: billItem.item, status: 'Available' },
            { $set: { status: 'Sold', updatedBy: req.admin.id } }
          );
          if (upd.modifiedCount !== 1) {
            await rollback();
            return res.status(409).json({
              success: false,
              message: 'This item has already been sold. It cannot be added to another bill.',
              item: { objectId: billItem.objectId, objectName: billItem.itemDescription },
            });
          }
          updatedNormalIds.push(billItem.item);
        }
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
      chuniEntries: chuni.chuniEntries,
      chuniFine: chuni.chuniFine,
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
