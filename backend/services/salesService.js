import mongoose from 'mongoose';
import Counter from '../models/Counter.js';
import Item from '../models/Item.js';
import Sale from '../models/Sale.js';
import SalesReturn from '../models/SalesReturn.js';
import recordAuditLog from './auditLogService.js';
import { recordStockMovement } from './movementService.js';

const createError = (message, statusCode = 400) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const nextSequenceId = async (prefix) => {
  const counter = await Counter.findOneAndUpdate(
    { counterKey: prefix },
    { $inc: { sequence: 1 }, $setOnInsert: { prefix } },
    { new: true, upsert: true }
  );
  return `${prefix}-${String(counter.sequence).padStart(5, '0')}`;
};

export const recordSale = async (payload, adminId) => {
  const {
    itemId,
    objectId,
    saleDate,
    sellingPrice,
    customerName = '',
    customerMobile = '',
    invoiceRef = '',
    notes = '',
  } = payload;

  const price = Number(sellingPrice);
  if (!Number.isFinite(price) || price <= 0) {
    throw createError('Selling price must be greater than zero.', 400);
  }

  const lookup =
    itemId && mongoose.Types.ObjectId.isValid(itemId)
      ? { _id: itemId }
      : objectId
        ? { objectId: String(objectId).trim().toUpperCase() }
        : null;

  if (!lookup) {
    throw createError('Valid itemId or objectId is required.', 400);
  }

  // Atomic check-and-update: guarantees an item cannot be sold twice
  const item = await Item.findOneAndUpdate(
    { ...lookup, status: 'Available' },
    { $set: { status: 'Sold', updatedBy: adminId } },
    { new: true }
  );

  if (!item) {
    const existing = await Item.findOne(lookup);
    if (!existing) throw createError('Jewellery item not found.', 404);
    throw createError(
      `Cannot sell item ${existing.objectId} because its current status is "${existing.status}".`,
      409
    );
  }

  try {
    const saleId = await nextSequenceId('SAL');
    const sale = await Sale.create({
      saleId,
      item: item._id,
      objectId: item.objectId,
      objectName: item.objectName,
      category: item.categoryNameSnapshot,
      categoryPrefix: item.categoryPrefixSnapshot,
      grossWeight: item.grossWeight,
      netWeight: item.netWeight,
      purity: item.purity,
      saleDate: saleDate ? new Date(saleDate) : new Date(),
      sellingPrice: Number(price.toFixed(2)),
      customerName: String(customerName).trim(),
      customerMobile: String(customerMobile).trim(),
      invoiceRef: String(invoiceRef).trim(),
      notes: String(notes).trim(),
      isReturned: false,
      soldBy: adminId,
    });

    await Promise.all([
      recordStockMovement({
        item,
        movementType: 'Stock Sold',
        previousStatus: 'Available',
        newStatus: 'Sold',
        reason: invoiceRef ? `Sold (Invoice: ${invoiceRef})` : 'Item sold',
        performedBy: adminId,
      }),
      recordAuditLog({
        action: 'ITEM_SOLD',
        entityType: 'Item',
        entityId: item.objectId,
        performedBy: adminId,
        previousData: { status: 'Available' },
        newData: { status: 'Sold', saleId, sellingPrice: sale.sellingPrice },
      }),
    ]);

    return sale;
  } catch (err) {
    // Rollback item status if sale creation failed
    await Item.findByIdAndUpdate(item._id, {
      $set: { status: 'Available', updatedBy: adminId },
    });
    throw err;
  }
};

export const recordSalesReturn = async (payload, adminId) => {
  const { objectId, itemId, returnDate, reason, notes = '' } = payload;

  if (!reason || !String(reason).trim()) {
    throw createError('Return reason is required.', 400);
  }

  const lookup =
    itemId && mongoose.Types.ObjectId.isValid(itemId)
      ? { _id: itemId }
      : objectId
        ? { objectId: String(objectId).trim().toUpperCase() }
        : null;

  if (!lookup) {
    throw createError('Valid itemId or objectId is required.', 400);
  }

  // Atomic check-and-update: only Sold items can be returned
  const item = await Item.findOneAndUpdate(
    { ...lookup, status: 'Sold' },
    { $set: { status: 'Available', updatedBy: adminId } },
    { new: true }
  );

  if (!item) {
    const existing = await Item.findOne(lookup);
    if (!existing) throw createError('Jewellery item not found.', 404);
    throw createError(
      `Cannot return item ${existing.objectId} because its current status is "${existing.status}".`,
      409
    );
  }

  try {
    const originalSale = await Sale.findOne({ item: item._id, isReturned: false }).sort({
      createdAt: -1,
    });
    if (!originalSale) {
      throw createError(`No active sale record found for ${item.objectId}.`, 404);
    }

    const returnId = await nextSequenceId('RET');
    const salesReturn = await SalesReturn.create({
      returnId,
      sale: originalSale._id,
      item: item._id,
      objectId: item.objectId,
      objectName: item.objectName,
      returnDate: returnDate ? new Date(returnDate) : new Date(),
      reason: String(reason).trim(),
      notes: String(notes).trim(),
      processedBy: adminId,
    });

    // Preserve original sale record, only flag as returned
    originalSale.isReturned = true;
    await originalSale.save();

    await Promise.all([
      recordStockMovement({
        item,
        movementType: 'Sales Return',
        previousStatus: 'Sold',
        newStatus: 'Available',
        reason: String(reason).trim(),
        performedBy: adminId,
      }),
      recordAuditLog({
        action: 'SALES_RETURN',
        entityType: 'Item',
        entityId: item.objectId,
        performedBy: adminId,
        previousData: { status: 'Sold', saleId: originalSale.saleId },
        newData: { status: 'Available', returnId, reason: salesReturn.reason },
      }),
    ]);

    return salesReturn;
  } catch (err) {
    await Item.findByIdAndUpdate(item._id, {
      $set: { status: 'Sold', updatedBy: adminId },
    });
    throw err;
  }
};

export const listSales = async (query = {}) => {
  const { q, startDate, endDate, page = 1, limit = 20 } = query;
  const filter = {};

  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ objectId: regex }, { objectName: regex }, { saleId: regex }, { customerName: regex }];
  }

  if (startDate || endDate) {
    filter.saleDate = {};
    if (startDate) filter.saleDate.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.saleDate.$lte = end;
    }
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [sales, total] = await Promise.all([
    Sale.find(filter)
      .sort({ saleDate: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('soldBy', 'name email'),
    Sale.countDocuments(filter),
  ]);

  return {
    sales,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  };
};

export const listSalesReturns = async (query = {}) => {
  const { page = 1, limit = 20 } = query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [returns, total] = await Promise.all([
    SalesReturn.find()
      .sort({ returnDate: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('sale', 'saleId sellingPrice saleDate customerName')
      .populate('processedBy', 'name email'),
    SalesReturn.countDocuments(),
  ]);

  return {
    returns,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  };
};
