import mongoose from 'mongoose';
import Counter from '../models/Counter.js';
import Supplier from '../models/Supplier.js';
import SupplierGoldTransaction from '../models/SupplierGoldTransaction.js';
import Purchase from '../models/Purchase.js';
import recordAuditLog from './auditLogService.js';

const round3 = (v) => Number((Number(v) || 0).toFixed(3));
const APP_TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Kolkata';

const toCalendarDateKey = (value) => {
  if (!value) return '0000-00-00';
  const dt = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(dt.getTime())) return '0000-00-00';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
};

const parseTxnDate = (input) => {
  if (!input) return new Date();
  const str = String(input).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d, 12, 0, 0, 0));
  }
  const dt = new Date(str);
  return Number.isNaN(dt.getTime()) ? null : dt;
};

const nextLedgerSequence = async () => {
  const counter = await Counter.findOneAndUpdate(
    { counterKey: 'SUPPLIER_LEDGER_SEQ' },
    { $inc: { sequence: 1 }, $setOnInsert: { prefix: 'SLS' } },
    { new: true, upsert: true }
  );
  return counter.sequence;
};

const classifyGoldBalance = (balance) => {
  const b = round3(balance);
  if (b > 0) return 'FINE_PAYABLE';
  if (b < 0) return 'SUPPLIER_DEBIT';
  return 'BALANCE_SETTLED';
};

const nextGoldTxnId = async () => {
  for (let i = 0; i < 10; i += 1) {
    const counter = await Counter.findOneAndUpdate(
      { counterKey: 'SGT' },
      { $inc: { sequence: 1 }, $setOnInsert: { prefix: 'SGT' } },
      { new: true, upsert: true }
    );
    const code = `SGT-${String(counter.sequence).padStart(5, '0')}`;
    const exists = await SupplierGoldTransaction.exists({ transactionId: code });
    if (!exists) return code;
  }
  throw new Error('Unable to generate unique supplier gold transaction ID.');
};

export const computeSupplierGoldLedger = async (supplierId) => {
  const supplier = await Supplier.findById(supplierId).lean();
  if (!supplier) throw createError('Supplier not found.', 404);

  const openingGoldBalance = round3(supplier.openingGoldBalance || 0);

  const [purchases, txns] = await Promise.all([
    Purchase.find({
      supplier: supplier._id,
      status: 'Active',
      fineWeight: { $gt: 0 },
    })
      .select('purchaseNumber purchaseDate fineWeight notes createdAt sequence')
      .sort({ purchaseDate: 1, createdAt: 1, sequence: 1 })
      .lean(),
    SupplierGoldTransaction.find({ supplier: supplier._id })
      .populate('createdBy', 'username name')
      .sort({ transactionDate: 1, createdAt: 1, sequence: 1 }),
  ]);

  const rawEvents = [];
  const hasOpeningTxn = txns.some((t) => t.transactionType === 'OPENING_FINE_GIVEN');

  if (openingGoldBalance > 0 && !hasOpeningTxn) {
    rawEvents.push({
      dateKey: toCalendarDateKey(supplier.createdAt),
      sortCreatedAt: new Date(supplier.createdAt || 0).getTime(),
      sortSequence: 0,
      sortOrder: 0,
      id: `OPENING-${supplier._id}`,
      transactionId: 'OPENING',
      date: supplier.createdAt,
      createdAt: supplier.createdAt,
      sequence: 0,
      transactionType: 'Opening Fine',
      description: 'Previous pending fine',
      fineIn: openingGoldBalance,
      fineOut: 0,
      fineGiven: 0,
      todaysRate: 0,
      rateCutAmount: 0,
      rateCutWeight: 0,
      totalFineGiven: 0,
      notes: '',
      createdBy: '',
    });
  }

  for (const p of purchases) {
    const fw = round3(p.fineWeight || 0);
    if (fw <= 0) continue;
    const effectiveDate = p.purchaseDate || p.createdAt;
    const effectiveCreatedAt = p.createdAt || p.purchaseDate;
    rawEvents.push({
      dateKey: toCalendarDateKey(effectiveDate),
      sortCreatedAt: new Date(effectiveCreatedAt || 0).getTime(),
      sortSequence: Number(p.sequence || 0),
      sortOrder: 1,
      id: `PUR-${p._id}`,
      transactionId: p.purchaseNumber,
      purchaseId: String(p._id),
      purchaseNumber: p.purchaseNumber,
      date: effectiveDate,
      createdAt: effectiveCreatedAt,
      sequence: Number(p.sequence || 0),
      transactionType: 'PURCHASE FINE',
      description: `Purchase ${p.purchaseNumber}`,
      purchaseFine: fw,
      fineIn: fw,
      fineOut: 0,
      fineGiven: 0,
      todaysRate: 0,
      rateCutAmount: 0,
      rateCutWeight: 0,
      totalFineGiven: 0,
      notes: p.notes || '',
      createdBy: '',
    });
  }

  for (const t of txns) {
    const fw = round3(t.fineWeight || 0);
    if (fw <= 0) continue;
    const isOpeningGiven = t.transactionType === 'OPENING_FINE_GIVEN';
    const isFineGiven = t.transactionType === 'FINE_GIVEN';
    const isRateCutGiven = t.transactionType === 'RATE_CUT_GIVEN';
    const isBothGiven = t.transactionType === 'BOTH_GIVEN';
    const isGiven = isFineGiven || isRateCutGiven || isBothGiven;
    const isReceived = t.transactionType === 'FINE_RECEIVED';
    const pureFine = round3(t.pureFineWeight || (isFineGiven ? fw : 0));
    const rcAmount = Number(t.rateCutAmount || 0);
    const rcRate = Number(t.todaysRate || 0);
    const rcWeight = round3(t.rateCutWeight || (isRateCutGiven ? fw : 0));
    const effectiveDate = t.transactionDate || t.createdAt;
    const effectiveCreatedAt = t.createdAt || t.transactionDate;
    rawEvents.push({
      dateKey: toCalendarDateKey(effectiveDate),
      sortCreatedAt: new Date(effectiveCreatedAt || 0).getTime(),
      sortSequence: Number(t.sequence || 0),
      sortOrder: isOpeningGiven ? 0 : 1,
      id: String(t._id),
      transactionId: t.transactionId,
      date: effectiveDate,
      createdAt: effectiveCreatedAt,
      sequence: Number(t.sequence || 0),
      transactionType: isOpeningGiven
        ? 'Opening Fine'
        : isFineGiven
          ? 'FINE'
          : isRateCutGiven
            ? 'RATE CUT'
            : isBothGiven
              ? 'BOTH'
              : isReceived
                ? 'Fine Received'
                : 'Adjustment',
      description: isOpeningGiven
        ? 'Previous pending fine'
        : isRateCutGiven
          ? 'Rate cut given to supplier'
          : isBothGiven
            ? 'Fine & rate cut given to supplier'
            : isFineGiven
              ? 'Fine given to supplier'
              : isReceived
                ? 'Fine received from supplier'
                : 'Balance adjustment',
      fineIn: isOpeningGiven || isReceived ? fw : 0,
      fineOut: isGiven ? fw : 0,
      fineGiven: isGiven ? pureFine : 0,
      todaysRate: isGiven ? rcRate : 0,
      rateCutAmount: isGiven ? rcAmount : 0,
      rateCutWeight: isGiven ? rcWeight : 0,
      totalFineGiven: isGiven ? fw : 0,
      notes: t.notes || '',
      createdBy: t.createdBy?.name || t.createdBy?.username || '',
    });
  }

  // Deterministic chronological ordering:
  // 1) Opening Fine always first (sortOrder 0)
  // 2) Transaction calendar date ascending (YYYY-MM-DD in app timezone)
  // 3) Actual transaction timestamp ascending (createdAt)
  // 4) Stable persisted sequence number ascending
  // 5) Final tie-breaker: Transaction ID ascending
  rawEvents.sort((a, b) => {
    const aIsOpening = a.sortOrder === 0 ? 0 : 1;
    const bIsOpening = b.sortOrder === 0 ? 0 : 1;
    if (aIsOpening !== bIsOpening) return aIsOpening - bIsOpening;
    if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
    if ((a.sortCreatedAt || 0) !== (b.sortCreatedAt || 0)) {
      return (a.sortCreatedAt || 0) - (b.sortCreatedAt || 0);
    }
    if ((a.sortSequence || 0) !== (b.sortSequence || 0)) {
      return (a.sortSequence || 0) - (b.sortSequence || 0);
    }
    return String(a.transactionId || '').localeCompare(String(b.transactionId || ''));
  });

  let running = 0;
  let totalFineReceived = 0;
  let totalFineGiven = 0;

  const ledger = rawEvents.map((ev) => {
    running = round3(running + ev.fineIn - ev.fineOut);
    if (ev.transactionType === 'Fine Received') {
      totalFineReceived = round3(totalFineReceived + ev.fineIn);
    } else if (
      ev.transactionType === 'FINE' ||
      ev.transactionType === 'RATE CUT' ||
      ev.transactionType === 'BOTH'
    ) {
      totalFineGiven = round3(totalFineGiven + ev.fineOut);
    }
    const { dateKey, sortCreatedAt, sortSequence, sortOrder, ...row } = ev;
    return {
      ...row,
      balance: running,
    };
  });

  // Authoritative balance equals the final chronological ledger running balance.
  const currentGoldBalance = round3(running);

  return {
    supplier,
    summary: {
      openingGoldBalance,
      openingFineGiven: openingGoldBalance,
      totalFineReceived,
      totalFineGiven,
      additionalFineGiven: totalFineGiven,
      currentGoldBalance,
      balanceStatus: classifyGoldBalance(currentGoldBalance),
    },
    ledger: ledger.reverse(),
  };
};

export const recordSupplierFineGiven = async (supplierId, payload, adminId) => {
  if (!mongoose.Types.ObjectId.isValid(supplierId)) {
    throw createError('Invalid supplier ID.', 400);
  }
  const supplier = await Supplier.findById(supplierId);
  if (!supplier) throw createError('Supplier not found.', 404);

  const rawMode = String(payload.paymentMode || 'FINE').trim().toUpperCase();
  if (!['FINE', 'RATE_CUT', 'BOTH'].includes(rawMode)) {
    throw createError('Invalid payment option. Choose FINE, RATE_CUT, or BOTH.', 400);
  }

  let pureFineWeight = 0;
  let todaysRate = 0;
  let rateCutAmount = 0;
  let rateCutWeight = 0;
  let totalFineGiven = 0;
  let transactionType = 'FINE_GIVEN';

  if (rawMode === 'FINE' || rawMode === 'BOTH') {
    const fw = round3(payload.fineWeight);
    if (!Number.isFinite(fw) || fw <= 0) {
      throw createError('Fine Weight (G) must be a number greater than zero.', 400);
    }
    pureFineWeight = fw;
  }

  if (rawMode === 'RATE_CUT' || rawMode === 'BOTH') {
    const r = Number(payload.todaysRate);
    const a = Number(payload.rateCutAmount);
    if (!Number.isFinite(r) || r <= 0) {
      throw createError("Today's Gold Rate must be a number greater than zero.", 400);
    }
    if (!Number.isFinite(a) || a <= 0) {
      throw createError('Rate Cut Amount must be a number greater than zero.', 400);
    }
    todaysRate = Number(r.toFixed(2));
    rateCutAmount = Number(a.toFixed(2));
    rateCutWeight = round3((rateCutAmount * 10) / todaysRate);
  }

  if (rawMode === 'FINE') {
    transactionType = 'FINE_GIVEN';
    totalFineGiven = pureFineWeight;
  } else if (rawMode === 'RATE_CUT') {
    transactionType = 'RATE_CUT_GIVEN';
    totalFineGiven = rateCutWeight;
  } else {
    transactionType = 'BOTH_GIVEN';
    totalFineGiven = round3(pureFineWeight + rateCutWeight);
  }

  const transactionDate = parseTxnDate(payload.transactionDate);
  if (!transactionDate) {
    throw createError('Invalid transaction date.', 400);
  }

  const transactionId = await nextGoldTxnId();
  const sequence = await nextLedgerSequence();
  const txn = await SupplierGoldTransaction.create({
    transactionId,
    sequence,
    supplier: supplier._id,
    transactionType,
    paymentMode: rawMode,
    fineWeight: totalFineGiven,
    pureFineWeight,
    todaysRate,
    rateCutAmount,
    rateCutWeight,
    transactionDate,
    notes: String(payload.notes || '').trim(),
    createdBy: adminId,
  });

  const details = await computeSupplierGoldLedger(supplier._id);

  await recordAuditLog({
    action: 'SUPPLIER_FINE_GIVEN',
    entityType: 'Admin',
    entityId: supplier.supplierCode,
    performedBy: adminId,
    newData: {
      transactionId,
      supplierCode: supplier.supplierCode,
      paymentMode: rawMode,
      pureFineWeight,
      todaysRate,
      rateCutAmount,
      rateCutWeight,
      fineWeight: totalFineGiven,
      currentGoldBalance: details.summary.currentGoldBalance,
      balanceStatus: details.summary.balanceStatus,
    },
  });

  return {
    transaction: {
      _id: txn._id,
      transactionId: txn.transactionId,
      paymentMode: rawMode,
      pureFineWeight,
      todaysRate,
      rateCutAmount,
      rateCutWeight,
      fineWeight: totalFineGiven,
      transactionDate: txn.transactionDate,
      notes: txn.notes,
    },
    ...details,
  };
};

const createError = (message, statusCode = 400) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const nextSupplierCode = async () => {
  for (let i = 0; i < 10; i += 1) {
    const counter = await Counter.findOneAndUpdate(
      { counterKey: 'SUP' },
      { $inc: { sequence: 1 }, $setOnInsert: { prefix: 'SUP' } },
      { new: true, upsert: true }
    );
    const code = `SUP-${String(counter.sequence).padStart(4, '0')}`;
    const exists = await Supplier.exists({ supplierCode: code });
    if (!exists) return code;
  }
  throw new Error('Unable to generate unique supplier code.');
};

export const createSupplier = async (payload, adminId) => {
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const mobile = typeof payload.mobile === 'string' ? payload.mobile.trim() : '';
  if (!name) throw createError('Supplier name is required.', 400);
  if (!mobile) throw createError('Mobile number is required.', 400);

  const rawOpening = payload.openingGoldBalance;
  let openingGoldBalance = 0;
  if (rawOpening !== undefined && rawOpening !== null && String(rawOpening).trim() !== '') {
    const parsed = Number(rawOpening);
    if (!Number.isFinite(parsed) || parsed < 0) {
      throw createError('Fine given to supplier must be a valid non-negative number.', 400);
    }
    openingGoldBalance = round3(parsed);
  }

  const supplierCode = await nextSupplierCode();
  const supplier = await Supplier.create({
    supplierCode,
    name,
    mobile,
    contactPerson: payload.contactPerson?.trim() || '',
    altMobile: payload.altMobile?.trim() || '',
    email: payload.email?.trim().toLowerCase() || '',
    businessName: payload.businessName?.trim() || '',
    gstNumber: payload.gstNumber?.trim().toUpperCase() || '',
    address: payload.address?.trim() || '',
    city: payload.city?.trim() || '',
    state: payload.state?.trim() || '',
    pincode: payload.pincode?.trim() || '',
    notes: payload.notes?.trim() || '',
    openingGoldBalance,
    isActive: true,
  });

  if (openingGoldBalance > 0) {
    const openingTxnId = await nextGoldTxnId();
    const openingSequence = await nextLedgerSequence();
    await SupplierGoldTransaction.create({
      transactionId: openingTxnId,
      sequence: openingSequence,
      supplier: supplier._id,
      transactionType: 'OPENING_FINE_GIVEN',
      fineWeight: openingGoldBalance,
      transactionDate: supplier.createdAt || new Date(),
      notes: 'Fine already given before software',
      createdBy: adminId,
    });
  }

  await recordAuditLog({
    action: 'SUPPLIER_CREATED',
    entityType: 'Admin',
    entityId: supplier.supplierCode,
    performedBy: adminId,
    newData: { supplierCode: supplier.supplierCode, name: supplier.name },
  });

  return supplier;
};

export const listSuppliers = async (query = {}) => {
  const { q, isActive, city, page = 1, limit = 25 } = query;
  const filter = {};
  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { supplierCode: regex }, { mobile: regex }, { city: regex }];
  }
  if (isActive === 'true') filter.isActive = true;
  if (isActive === 'false') filter.isActive = false;
  if (city && city.trim()) filter.city = new RegExp(city.trim(), 'i');

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));
  const skip = (pageNum - 1) * limitNum;

  const [suppliers, total, purchaseStats, goldTxns] = await Promise.all([
    Supplier.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    Supplier.countDocuments(filter),
    Purchase.aggregate([
      { $match: { status: 'Active' } },
      {
        $group: {
          _id: '$supplier',
          totalPurchases: { $sum: 1 },
          totalValue: { $sum: '$totalAmount' },
          totalBalance: { $sum: '$balanceDue' },
          totalFineReceived: { $sum: { $ifNull: ['$fineWeight', 0] } },
        },
      },
    ]),
    SupplierGoldTransaction.find({
      supplier: { $in: (await Supplier.find(filter).select('_id').lean()).map((s) => s._id) },
    }),
  ]);

  const givenMap = new Map();
  const receivedTxnMap = new Map();
  for (const t of goldTxns) {
    const sid = String(t.supplier);
    const fw = round3(t.fineWeight || 0);
    if (
      t.transactionType === 'FINE_GIVEN' ||
      t.transactionType === 'RATE_CUT_GIVEN' ||
      t.transactionType === 'BOTH_GIVEN'
    ) {
      givenMap.set(sid, round3((givenMap.get(sid) || 0) + fw));
    } else if (t.transactionType === 'FINE_RECEIVED') {
      receivedTxnMap.set(sid, round3((receivedTxnMap.get(sid) || 0) + fw));
    }
  }

  const statsMap = new Map(purchaseStats.map((s) => [String(s._id), s]));
  const enriched = suppliers.map((sup) => {
    const sid = String(sup._id);
    const st = statsMap.get(sid) || {
      totalPurchases: 0,
      totalValue: 0,
      totalBalance: 0,
      totalFineReceived: 0,
    };
    const openingGoldBalance = round3(sup.openingGoldBalance || 0);
    const totalPurchaseFine = round3((st.totalFineReceived || 0) + (receivedTxnMap.get(sid) || 0));
    const totalFineGiven = round3(givenMap.get(sid) || 0);
    // Pending Fine = Opening Fine + Total Purchase Fine - Total Fine Given
    const goldBalance = round3(openingGoldBalance + totalPurchaseFine - totalFineGiven);
    return {
      ...sup,
      totalPurchases: st.totalPurchases,
      totalPurchaseValue: Number(st.totalValue.toFixed(2)),
      outstandingBalance: Number(st.totalBalance.toFixed(2)),
      openingGoldBalance,
      openingFineGiven: openingGoldBalance,
      totalPurchaseFine,
      totalFineReceived: totalPurchaseFine,
      totalFineGiven,
      additionalFineGiven: totalFineGiven,
      goldBalance,
      goldBalanceStatus: classifyGoldBalance(goldBalance),
    };
  });

  return {
    suppliers: enriched,
    pagination: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
  };
};

export const updateSupplier = async (id, payload, adminId) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw createError('Invalid supplier ID.', 400);
  const supplier = await Supplier.findById(id);
  if (!supplier) throw createError('Supplier not found.', 404);

  const updatable = [
    'name',
    'contactPerson',
    'mobile',
    'altMobile',
    'email',
    'businessName',
    'gstNumber',
    'address',
    'city',
    'state',
    'pincode',
    'notes',
    'isActive',
  ];
  for (const field of updatable) {
    if (payload[field] !== undefined) {
      supplier[field] =
        typeof payload[field] === 'string' ? payload[field].trim() : payload[field];
    }
  }

  await supplier.save();
  await recordAuditLog({
    action: 'SUPPLIER_UPDATED',
    entityType: 'Admin',
    entityId: supplier.supplierCode,
    performedBy: adminId,
    newData: { name: supplier.name, isActive: supplier.isActive },
  });
  return supplier;
};

export const deleteSupplier = async (id, adminId) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw createError('Invalid supplier ID.', 400);
  const supplier = await Supplier.findById(id);
  if (!supplier) throw createError('Supplier not found.', 404);

  const purchaseCount = await Purchase.countDocuments({ supplier: supplier._id });
  if (purchaseCount > 0) {
    throw createError(
      `Cannot delete supplier ${supplier.supplierCode} because ${purchaseCount} purchase record(s) exist. Deactivate instead.`,
      409
    );
  }

  await Supplier.deleteOne({ _id: supplier._id });
  await recordAuditLog({
    action: 'SUPPLIER_DELETED',
    entityType: 'Admin',
    entityId: supplier.supplierCode,
    performedBy: adminId,
    previousData: { supplierCode: supplier.supplierCode, name: supplier.name },
  });
  return { deleted: true, supplierCode: supplier.supplierCode };
};
