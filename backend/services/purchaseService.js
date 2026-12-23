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

export const createPurchase = async (payload, adminId) => {
  const {
    supplierId,
    purchaseDate,
    supplierInvoiceNumber = '',
    items: rawItems,
    gstRate = 0,
    purchaseDiscount = 0,
    notes = '',
  } = payload;

  if (!mongoose.Types.ObjectId.isValid(supplierId)) {
    throw createError('Valid supplier is required.', 400);
  }
  const supplier = await Supplier.findById(supplierId);
  if (!supplier || !supplier.isActive) {
    throw createError('Active supplier not found.', 404);
  }

  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw createError('At least one jewellery item is required.', 400);
  }

  // Validate all rows BEFORE creating any stock record
  const validatedRows = [];
  for (const row of rawItems) {
    if (!mongoose.Types.ObjectId.isValid(row.category)) {
      throw createError('Invalid category in purchase item.', 400);
    }
    const category = await Category.findById(row.category);
    if (!category || !category.isActive) {
      throw createError('Category not found or inactive.', 400);
    }

    const grossWeight = round3(row.grossWeight);
    const netWeight = round3(row.netWeight);
    if (!Number.isFinite(grossWeight) || grossWeight <= 0) {
      throw createError('Gross weight must be greater than zero.', 400);
    }
    if (!Number.isFinite(netWeight) || netWeight <= 0 || netWeight > grossWeight) {
      throw createError('Net weight must be > 0 and cannot exceed gross weight.', 400);
    }

    const purity = String(row.purity || '').trim().toUpperCase();
    if (!ALLOWED_PURITIES.includes(purity)) {
      throw createError(`Invalid purity "${purity}".`, 400);
    }

    const purchaseRate = Number(row.purchaseRate);
    if (!Number.isFinite(purchaseRate) || purchaseRate < 0) {
      throw createError('Purchase rate must be zero or greater.', 400);
    }

    const rateUnit = row.rateUnit === 'per_item' ? 'per_item' : 'per_gram';
    const weightBasis = row.weightBasis === 'gross' ? 'gross' : 'net';
    const makingCharges = round2(row.makingCharges);
    const otherCharges = round2(row.otherCharges);
    const discount = round2(row.discount);

    const baseAmount =
      rateUnit === 'per_item'
        ? purchaseRate
        : (weightBasis === 'gross' ? grossWeight : netWeight) * purchaseRate;
    const itemTotal = round2(Math.max(0, baseAmount + makingCharges + otherCharges - discount));

    validatedRows.push({
      category,
      size: String(row.size || '').trim(),
      grossWeight,
      netWeight,
      purity,
      rateUnit,
      weightBasis,
      purchaseRate: round2(purchaseRate),
      makingCharges,
      otherCharges,
      discount,
      itemTotal,
      notes: String(row.notes || '').trim(),
    });
  }

  const purchaseNumber = await nextCode('PUR', Purchase, 'purchaseNumber', 4);
  const purchaseItems = [];
  let totalGrossWeight = 0;
  let totalNetWeight = 0;
  let subtotal = 0;

  for (const row of validatedRows) {
    const [objectId, qrToken] = await Promise.all([
      generateObjectId(row.category.prefix),
      generateUniqueQrToken(),
    ]);

    const item = await Item.create({
      objectId,
      qrToken,
      objectName: row.category.name.trim(),
      category: row.category._id,
      categoryNameSnapshot: row.category.name,
      categoryPrefixSnapshot: row.category.prefix,
      size: row.size,
      grossWeight: row.grossWeight,
      netWeight: row.netWeight,
      purity: row.purity,
      is916: row.purity === '22K',
      status: 'Available',
      notes: row.notes || `Purchased under ${purchaseNumber}`,
      createdBy: adminId,
      updatedBy: adminId,
    });

    await recordStockMovement({
      item,
      movementType: 'Stock Added',
      previousStatus: null,
      newStatus: 'Available',
      reason: `Purchase ${purchaseNumber} from ${supplier.name}`,
      performedBy: adminId,
    });

    totalGrossWeight = round3(totalGrossWeight + row.grossWeight);
    totalNetWeight = round3(totalNetWeight + row.netWeight);
    subtotal = round2(subtotal + row.itemTotal);

    purchaseItems.push({
      item: item._id,
      objectId: item.objectId,
      objectName: item.objectName,
      category: row.category._id,
      categoryName: row.category.name,
      size: row.size,
      grossWeight: row.grossWeight,
      netWeight: row.netWeight,
      purity: row.purity,
      rateUnit: row.rateUnit,
      weightBasis: row.weightBasis,
      purchaseRate: row.purchaseRate,
      makingCharges: row.makingCharges,
      otherCharges: row.otherCharges,
      discount: row.discount,
      itemTotal: row.itemTotal,
      notes: row.notes,
    });
  }

  const gstRateNum = Math.max(0, Number(gstRate) || 0);
  const purchaseDiscountNum = Math.max(0, round2(purchaseDiscount));
  const taxable = Math.max(0, subtotal - purchaseDiscountNum);
  const taxAmount = round2((taxable * gstRateNum) / 100);
  const totalAmount = round2(taxable + taxAmount);

  const purchase = await Purchase.create({
    purchaseNumber,
    purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
    supplier: supplier._id,
    supplierNameSnapshot: supplier.name,
    supplierCodeSnapshot: supplier.supplierCode,
    supplierInvoiceNumber: String(supplierInvoiceNumber || '').trim(),
    items: purchaseItems,
    totalGrossWeight,
    totalNetWeight,
    subtotal,
    gstRate: gstRateNum,
    taxAmount,
    purchaseDiscount: purchaseDiscountNum,
    totalAmount,
    amountPaid: 0,
    balanceDue: totalAmount,
    paymentStatus: totalAmount === 0 ? 'Paid' : 'Unpaid',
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
      supplier: supplier.name,
      itemCount: purchaseItems.length,
      totalAmount: purchase.totalAmount,
    },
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
