import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Counter from '../models/Counter.js';
import Item, { ALLOWED_PURITIES } from '../models/Item.js';
import Purchase from '../models/Purchase.js';
import Supplier from '../models/Supplier.js';
import SupplierPayment from '../models/SupplierPayment.js';
import generateObjectId from './objectIdService.js';
import { generateUniqueQrToken } from './qrService.js';
import { recordStockMovement } from './movementService.js';
import recordAuditLog from './auditLogService.js';

const createError = (message, statusCode = 400) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const round2 = (n) => Number(Number(n || 0).toFixed(2));
const round3 = (n) => Number(Number(n || 0).toFixed(3));

const nextCode = async (prefix, Model, field, pad = 4) => {
  for (let i = 0; i < 10; i += 1) {
    const counter = await Counter.findOneAndUpdate(
      { counterKey: prefix },
      { $inc: { sequence: 1 }, $setOnInsert: { prefix } },
      { new: true, upsert: true }
    );
    const code = `${prefix}-${String(counter.sequence).padStart(pad, '0')}`;
    const exists = await Model.exists({ [field]: code });
    if (!exists) return code;
  }
  throw new Error(`Unable to generate unique ${prefix} code.`);
};

const nextLedgerSequence = async () => {
  const counter = await Counter.findOneAndUpdate(
    { counterKey: 'SUPPLIER_LEDGER_SEQ' },
    { $inc: { sequence: 1 }, $setOnInsert: { prefix: 'SLS' } },
    { new: true, upsert: true }
  );
  return counter.sequence;
};

const parsePurchaseDate = (input) => {
  if (!input) return new Date();
  const str = String(input).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d, 12, 0, 0, 0));
  }
  const dt = new Date(str);
  return Number.isNaN(dt.getTime()) ? new Date() : dt;
};

const parsePurchaseWeightsAndRate = (payload = {}) => {
  const grossWeight = Number(payload.grossWeight);
  const netWeight = Number(payload.netWeight);

  if (!Number.isFinite(grossWeight) || grossWeight <= 0) {
    throw createError('Gross Weight is required and must be greater than zero.', 400);
  }
  if (!Number.isFinite(netWeight) || netWeight <= 0) {
    throw createError('Net Weight is required and must be greater than zero.', 400);
  }
  if (netWeight > grossWeight) {
    throw createError('Net Weight cannot be greater than Gross Weight.', 400);
  }

  let wst = 0;
  if (payload.wst !== undefined && payload.wst !== null && String(payload.wst).trim() !== '') {
    const parsedWst = Number(payload.wst);
    if (!Number.isFinite(parsedWst) || parsedWst < 0) {
      throw createError('Wst must be a valid non-negative number.', 400);
    }
    wst = round3(parsedWst);
  }

  let fineRate = null;
  const rawFineRate = payload.fineRate;
  if (rawFineRate !== undefined && rawFineRate !== null && String(rawFineRate).trim() !== '') {
    const parsedFineRate = Number(rawFineRate);
    if (!Number.isFinite(parsedFineRate) || parsedFineRate < 0) {
      throw createError('Rate must be a valid non-negative number.', 400);
    }
    fineRate = round2(parsedFineRate);
  }

  const gw = round3(grossWeight);
  const nw = round3(netWeight);
  const lw = round3(Math.max(0, gw - nw));
  const fineWeight = round3((nw * wst) / 100);

  return {
    grossWeight: gw,
    netWeight: nw,
    lessWeight: lw,
    wst,
    fineWeight,
    fineRate,
  };
};

export const createPurchase = async (payload, adminId) => {
  const {
    supplierId,
    purchaseDate,
    supplierInvoiceNumber = '',
    gstRate = 0,
    notes = '',
  } = payload;

  const { grossWeight, netWeight, lessWeight, wst, fineWeight, fineRate } = parsePurchaseWeightsAndRate(payload);

  const gstRateNum =
    gstRate === '' || gstRate === undefined || gstRate === null ? 0 : Number(gstRate);
  if (!Number.isFinite(gstRateNum) || gstRateNum < 0) {
    throw createError('GST % must be a valid non-negative number.', 400);
  }

  let supplier = null;
  if (supplierId && mongoose.Types.ObjectId.isValid(supplierId)) {
    supplier = await Supplier.findById(supplierId);
  }

  const purchaseNumber = await nextCode('PUR', Purchase, 'purchaseNumber', 4);
  const sequence = await nextLedgerSequence();

  const purchase = await Purchase.create({
    purchaseNumber,
    purchaseDate: parsePurchaseDate(purchaseDate),
    sequence,
    supplier: supplier ? supplier._id : null,
    supplierNameSnapshot: supplier ? supplier.name : '',
    supplierCodeSnapshot: supplier ? supplier.supplierCode : '',
    supplierInvoiceNumber: String(supplierInvoiceNumber || '').trim(),
    grossWeight,
    netWeight,
    lessWeight,
    wst,
    fineWeight,
    fineRate,
    items: [
      {
        grossWeight,
        netWeight,
        lessWeight,
        wst,
        fineWeight,
        fineRate,
        notes: String(notes || '').trim(),
      },
    ],
    totalGrossWeight: grossWeight,
    totalNetWeight: netWeight,
    totalLessWeight: lessWeight,
    subtotal: 0,
    gstRate: round2(gstRateNum),
    taxAmount: 0,
    purchaseDiscount: 0,
    totalAmount: 0,
    amountPaid: 0,
    balanceDue: 0,
    paymentStatus: 'Paid',
    status: 'Active',
    notes: String(notes || '').trim(),
    createdBy: adminId,
  });

  await recordAuditLog({
    action: 'PURCHASE_CREATED',
    entityType: 'Admin',
    entityId: purchase.purchaseNumber,
    performedBy: adminId,
    newData: {
      purchaseNumber: purchase.purchaseNumber,
      supplier: supplier ? supplier.name : '',
      supplierInvoiceNumber: purchase.supplierInvoiceNumber,
      gstRate: purchase.gstRate,
      grossWeight,
      netWeight,
      lessWeight,
      fineRate,
    },
  });

  return purchase;
};

export const getPurchaseById = async (purchaseId) => {
  if (!mongoose.Types.ObjectId.isValid(purchaseId)) {
    throw createError('Invalid purchase ID.', 400);
  }
  const purchase = await Purchase.findById(purchaseId).populate('supplier', 'name supplierCode mobile');
  if (!purchase) throw createError('Purchase not found.', 404);
  return purchase;
};

export const updatePurchase = async (purchaseId, payload, adminId) => {
  if (!mongoose.Types.ObjectId.isValid(purchaseId)) {
    throw createError('Invalid purchase ID.', 400);
  }
  const purchase = await Purchase.findById(purchaseId);
  if (!purchase) throw createError('Purchase not found.', 404);

  const { grossWeight, netWeight, lessWeight, wst, fineWeight, fineRate } = parsePurchaseWeightsAndRate(payload);

  if (payload.gstRate !== undefined) {
    const gstRateNum =
      payload.gstRate === '' || payload.gstRate === null ? 0 : Number(payload.gstRate);
    if (!Number.isFinite(gstRateNum) || gstRateNum < 0) {
      throw createError('GST % must be a valid non-negative number.', 400);
    }
    purchase.gstRate = round2(gstRateNum);
  }

  if (payload.supplierId !== undefined) {
    if (payload.supplierId && mongoose.Types.ObjectId.isValid(payload.supplierId)) {
      const supplier = await Supplier.findById(payload.supplierId);
      purchase.supplier = supplier ? supplier._id : null;
      purchase.supplierNameSnapshot = supplier ? supplier.name : '';
      purchase.supplierCodeSnapshot = supplier ? supplier.supplierCode : '';
    } else if (!payload.supplierId) {
      purchase.supplier = null;
      purchase.supplierNameSnapshot = '';
      purchase.supplierCodeSnapshot = '';
    }
  }

  if (payload.supplierInvoiceNumber !== undefined) {
    purchase.supplierInvoiceNumber = String(payload.supplierInvoiceNumber || '').trim();
  }

  if (payload.purchaseDate !== undefined && payload.purchaseDate !== null && String(payload.purchaseDate).trim() !== '') {
    purchase.purchaseDate = parsePurchaseDate(payload.purchaseDate);
  }

  purchase.grossWeight = grossWeight;
  purchase.netWeight = netWeight;
  purchase.lessWeight = lessWeight;
  purchase.wst = wst;
  purchase.fineWeight = fineWeight;
  purchase.fineRate = fineRate;
  purchase.totalGrossWeight = grossWeight;
  purchase.totalNetWeight = netWeight;
  purchase.totalLessWeight = lessWeight;
  if (payload.notes !== undefined) {
    purchase.notes = String(payload.notes || '').trim();
  }
  await purchase.save();

  await recordAuditLog({
    action: 'PURCHASE_UPDATED',
    entityType: 'Admin',
    entityId: purchase.purchaseNumber,
    performedBy: adminId,
    newData: {
      purchaseNumber: purchase.purchaseNumber,
      supplier: purchase.supplierNameSnapshot,
      supplierInvoiceNumber: purchase.supplierInvoiceNumber,
      gstRate: purchase.gstRate,
      grossWeight,
      netWeight,
      lessWeight,
      fineRate,
    },
  });

  return purchase;
};

export const deletePurchase = async (purchaseId, adminId) => {
  if (!mongoose.Types.ObjectId.isValid(purchaseId)) {
    throw createError('Invalid purchase ID.', 400);
  }
  const purchase = await Purchase.findByIdAndDelete(purchaseId);
  if (!purchase) throw createError('Purchase not found.', 404);

  await recordAuditLog({
    action: 'PURCHASE_DELETED',
    entityType: 'Admin',
    entityId: purchase.purchaseNumber,
    performedBy: adminId,
    newData: { purchaseNumber: purchase.purchaseNumber },
  });

  return purchase;
};

export const listPurchases = async (query = {}) => {
  const { q, supplierId, paymentStatus, page = 1, limit = 25 } = query;
  const filter = {};
  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ purchaseNumber: regex }, { supplierNameSnapshot: regex }];
  }
  if (supplierId && mongoose.Types.ObjectId.isValid(supplierId)) filter.supplier = supplierId;
  if (paymentStatus) filter.paymentStatus = paymentStatus;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));
  const skip = (pageNum - 1) * limitNum;

  const [purchases, total] = await Promise.all([
    Purchase.find(filter)
      .sort({ purchaseDate: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('supplier', 'name supplierCode mobile'),
    Purchase.countDocuments(filter),
  ]);

  return {
    purchases,
    pagination: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
  };
};

export const recordSupplierPayment = async (purchaseId, payload, adminId) => {
  if (!mongoose.Types.ObjectId.isValid(purchaseId)) {
    throw createError('Invalid purchase ID.', 400);
  }
  const purchase = await Purchase.findById(purchaseId);
  if (!purchase) throw createError('Purchase not found.', 404);
  if (purchase.status === 'Cancelled') {
    throw createError('Cannot record payment for a cancelled purchase.', 409);
  }

  const amount = round2(payload.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw createError('Payment amount must be greater than zero.', 400);
  }
  if (amount > purchase.balanceDue) {
    throw createError(
      `Payment amount (₹${amount}) exceeds remaining balance (₹${purchase.balanceDue}).`,
      400
    );
  }

  const paymentId = await nextCode('PAY', SupplierPayment, 'paymentId', 5);
  const payment = await SupplierPayment.create({
    paymentId,
    purchase: purchase._id,
    purchaseNumber: purchase.purchaseNumber,
    supplier: purchase.supplier,
    amount,
    paymentDate: payload.paymentDate ? new Date(payload.paymentDate) : new Date(),
    paymentMethod: payload.paymentMethod || 'Bank Transfer',
    transactionRef: String(payload.transactionRef || '').trim(),
    notes: String(payload.notes || '').trim(),
    recordedBy: adminId,
  });

  purchase.amountPaid = round2(purchase.amountPaid + amount);
  purchase.balanceDue = round2(Math.max(0, purchase.totalAmount - purchase.amountPaid));
  purchase.paymentStatus =
    purchase.balanceDue === 0
      ? 'Paid'
      : purchase.amountPaid > 0
        ? 'Partially Paid'
        : 'Unpaid';
  await purchase.save();

  await recordAuditLog({
    action: 'SUPPLIER_PAYMENT_RECORDED',
    entityType: 'Admin',
    entityId: purchase.purchaseNumber,
    performedBy: adminId,
    newData: { paymentId, amount, balanceDue: purchase.balanceDue, paymentStatus: purchase.paymentStatus },
  });

  return { payment, purchase };
};
