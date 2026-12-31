import mongoose from 'mongoose';
import Counter from '../models/Counter.js';
import Supplier from '../models/Supplier.js';
import SupplierGoldTransaction from '../models/SupplierGoldTransaction.js';
import Purchase from '../models/Purchase.js';
import recordAuditLog from './auditLogService.js';

const round3 = (v) => Number((Number(v) || 0).toFixed(3));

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
      .select('purchaseNumber purchaseDate fineWeight notes createdAt')
      .sort({ purchaseDate: 1, createdAt: 1 })
      .lean(),
    SupplierGoldTransaction.find({ supplier: supplier._id })
      .populate('createdBy', 'username name')
      .sort({ transactionDate: 1, createdAt: 1 }),
  ]);

  const rawEvents = [];
  const hasOpeningTxn = txns.some((t) => t.transactionType === 'OPENING_FINE_GIVEN');

  if (openingGoldBalance > 0 && !hasOpeningTxn) {
    rawEvents.push({
      sortDate: new Date(supplier.createdAt || 0).getTime(),
      sortOrder: 0,
      id: `OPENING-${supplier._id}`,
      transactionId: 'OPENING',
      date: supplier.createdAt,
      transactionType: 'Opening Fine Given',
      description: 'Fine already given before software',
      fineIn: 0,
      fineOut: openingGoldBalance,
      affectsBalance: false,
      notes: '',
      createdBy: '',
    });
  }

  for (const p of purchases) {
    const fw = round3(p.fineWeight || 0);
    if (fw <= 0) continue;
    rawEvents.push({
      sortDate: new Date(p.purchaseDate || p.createdAt || 0).getTime(),
      sortOrder: 1,
      id: `PUR-${p._id}`,
      transactionId: p.purchaseNumber,
      date: p.purchaseDate || p.createdAt,
      transactionType: 'Fine Received',
      description: `Purchase ${p.purchaseNumber}`,
      fineIn: fw,
      fineOut: 0,
      affectsBalance: true,
      notes: p.notes || '',
      createdBy: '',
    });
  }

  for (const t of txns) {
    const fw = round3(t.fineWeight || 0);
    if (fw <= 0) continue;
    const isOpeningGiven = t.transactionType === 'OPENING_FINE_GIVEN';
    const isGiven = t.transactionType === 'FINE_GIVEN';
    const isReceived = t.transactionType === 'FINE_RECEIVED';
    rawEvents.push({
      sortDate: new Date(t.transactionDate || t.createdAt || 0).getTime(),
      sortOrder: isOpeningGiven ? 0 : 2,
      id: String(t._id),
      transactionId: t.transactionId,
      date: t.transactionDate || t.createdAt,
      transactionType: isOpeningGiven
        ? 'Opening Fine Given'
        : isGiven
          ? 'Additional Fine Given'
          : isReceived
            ? 'Fine Received'
            : 'Adjustment',
      description: isOpeningGiven
        ? 'Fine already given before software'
        : isGiven
          ? 'Fine given to supplier'
          : isReceived
            ? 'Fine received from supplier'
            : 'Balance adjustment',
      fineIn: isReceived ? fw : 0,
      fineOut: isOpeningGiven || isGiven ? fw : 0,
      affectsBalance: !isOpeningGiven,
      notes: t.notes || '',
      createdBy: t.createdBy?.name || t.createdBy?.username || '',
    });
  }

  rawEvents.sort((a, b) => a.sortDate - b.sortDate || a.sortOrder - b.sortOrder);

  let running = 0;
  let totalFineReceived = 0;
  let totalFineGiven = 0;

  const ledger = rawEvents.map((ev) => {
    if (ev.affectsBalance !== false) {
      running = round3(running + ev.fineIn - ev.fineOut);
    }
    if (ev.transactionType === 'Fine Received') {
      totalFineReceived = round3(totalFineReceived + ev.fineIn);
    } else if (ev.transactionType === 'Additional Fine Given') {
      totalFineGiven = round3(totalFineGiven + ev.fineOut);
    }
    const { affectsBalance, ...row } = ev;
    return {
      ...row,
      balance: running,
    };
  });

  // Opening Fine Given is historical only and must not create an initial debit.
  const currentGoldBalance = round3(totalFineReceived - totalFineGiven);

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

  const fineWeight = round3(payload.fineWeight);
  if (!Number.isFinite(fineWeight) || fineWeight <= 0) {
    throw createError('Fine Weight (G) must be a number greater than zero.', 400);
  }

  const transactionDate = payload.transactionDate
    ? new Date(payload.transactionDate)
    : new Date();
  if (Number.isNaN(transactionDate.getTime())) {
    throw createError('Invalid transaction date.', 400);
  }

  const transactionId = await nextGoldTxnId();
  const txn = await SupplierGoldTransaction.create({
    transactionId,
    supplier: supplier._id,
    transactionType: 'FINE_GIVEN',
    fineWeight,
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
      fineWeight,
      currentGoldBalance: details.summary.currentGoldBalance,
      balanceStatus: details.summary.balanceStatus,
    },
  });

  return {
    transaction: {
      _id: txn._id,
      transactionId: txn.transactionId,
      fineWeight,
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
    await SupplierGoldTransaction.create({
      transactionId: openingTxnId,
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
    if (t.transactionType === 'FINE_GIVEN') {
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
    const totalFineReceived = round3((st.totalFineReceived || 0) + (receivedTxnMap.get(sid) || 0));
    const totalFineGiven = round3(givenMap.get(sid) || 0);
    const goldBalance = round3(totalFineReceived - totalFineGiven);
    return {
      ...sup,
      totalPurchases: st.totalPurchases,
      totalPurchaseValue: Number(st.totalValue.toFixed(2)),
      outstandingBalance: Number(st.totalBalance.toFixed(2)),
      openingGoldBalance,
      openingFineGiven: openingGoldBalance,
      totalFineReceived,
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
