import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Item, {
  ALLOWED_JEWELLERY_TYPES,
  ALLOWED_PURITIES,
  ALLOWED_STATUSES,
  isPendalButtiCategory,
} from '../models/Item.js';
import DeletedItem from '../models/DeletedItem.js';
import Sale from '../models/Sale.js';
import generateObjectId from './objectIdService.js';
import recordAuditLog from './auditLogService.js';
import { generateUniqueQrToken } from './qrService.js';
import { recordStockMovement } from './movementService.js';

const createError = (message, statusCode = 400, extra = {}) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  Object.assign(error, extra);
  return error;
};

const assertValidObjectId = (id, label = 'Item ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createError(`Invalid ${label}.`, 400);
  }
};

const parseWeight = (value, label) => {
  if (value === undefined || value === null || value === '') {
    throw createError(`${label} is required.`, 400);
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw createError(`${label} must be a number greater than zero.`, 400);
  }
  return Number(num.toFixed(3));
};

const validateWeights = (grossWeight, netWeight) => {
  const gross = parseWeight(grossWeight, 'Gross weight');
  const net = parseWeight(netWeight, 'Net weight');
  if (net > gross) {
    throw createError('Net weight cannot exceed gross weight.', 400);
  }
  return { grossWeight: gross, netWeight: net };
};

const validateNonNegativeWeight = (value, label) => {
  if (value === undefined || value === null || value === '') {
    throw createError(`${label} is required.`, 400);
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw createError(`${label} must be a valid non-negative number.`, 400);
  }
  return Number(num.toFixed(3));
};

const validatePendalButtiWeights = (payload) => {
  const pendalGrossWeight = validateNonNegativeWeight(payload.pendalGrossWeight, 'Pendal Gross Weight');
  const pendalNetWeight = validateNonNegativeWeight(payload.pendalNetWeight, 'Pendal Net Weight');
  if (pendalNetWeight > pendalGrossWeight) {
    throw createError('Pendal Net Weight cannot exceed Pendal Gross Weight.', 400);
  }
  const buttiGrossWeight = validateNonNegativeWeight(payload.buttiGrossWeight, 'Butti Gross Weight');
  const buttiNetWeight = validateNonNegativeWeight(payload.buttiNetWeight, 'Butti Net Weight');
  if (buttiNetWeight > buttiGrossWeight) {
    throw createError('Butti Net Weight cannot exceed Butti Gross Weight.', 400);
  }
  const grossWeight = Number((pendalGrossWeight + buttiGrossWeight).toFixed(3));
  const netWeight = Number((pendalNetWeight + buttiNetWeight).toFixed(3));
  if (grossWeight <= 0 || netWeight <= 0) {
    throw createError('Combined Pendal Butti weights must be greater than zero.', 400);
  }
  return {
    pendalGrossWeight,
    pendalNetWeight,
    buttiGrossWeight,
    buttiNetWeight,
    grossWeight,
    netWeight,
  };
};

const validateJewelleryType = (value) => {
  const clean = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (!clean) {
    throw createError('Jewellery Type is required.', 400);
  }
  if (clean.length > 100) {
    throw createError('Jewellery Type cannot exceed 100 characters.', 400);
  }
  return clean;
};

const validatePurityAnd916 = (purity, is916, confirmPurityMismatch = false) => {
  const cleanPurity = typeof purity === 'string' ? purity.trim().toUpperCase() : '';
  if (!ALLOWED_PURITIES.includes(cleanPurity)) {
    throw createError(
      `Invalid purity. Allowed values are: ${ALLOWED_PURITIES.join(', ')}.`,
      400
    );
  }
  if (typeof is916 !== 'boolean') {
    throw createError('is916 must be a boolean (true or false).', 400);
  }
  if (is916 === true && cleanPurity !== '22K' && !confirmPurityMismatch) {
    throw createError(
      `Warning: 916 hallmark is selected with purity ${cleanPurity} instead of 22K. Confirm by sending confirmPurityMismatch: true to proceed.`,
      400,
      { requiresConfirmation: true, warning: true }
    );
  }
  return { purity: cleanPurity, is916 };
};

const parseOptionalPrice = (value) => {
  if (value === undefined || value === null || String(value).trim() === '') {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw createError('RS Price must be a valid non-negative number.', 400);
  }
  return num;
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const createItem = async (payload, adminId) => {
  const {
    category: categoryId,
    jewelleryType,
    size = '',
    grossWeight,
    netWeight,
    purity,
    is916 = false,
    confirmPurityMismatch = false,
    rsPrice = null,
    notes = '',
  } = payload;

  assertValidObjectId(categoryId, 'Category ID');
  const category = await Category.findById(categoryId);
  if (!category) {
    throw createError('Category not found.', 404);
  }
  if (!category.isActive) {
    throw createError(`Category "${category.name}" is inactive and cannot accept new items.`, 400);
  }

  // Backend is the source of truth: automatically derive Object Name from Category
  const cleanName = category.name.trim();
  const cleanJewelleryType = validateJewelleryType(jewelleryType);
  const isPB = isPendalButtiCategory(category.name);
  const weights = isPB
    ? validatePendalButtiWeights(payload)
    : validateWeights(grossWeight, netWeight);
  const purityData = validatePurityAnd916(purity, is916, confirmPurityMismatch);
  const cleanRsPrice = parseOptionalPrice(rsPrice);

  const [objectId, qrToken] = await Promise.all([
    generateObjectId(category.prefix),
    generateUniqueQrToken(),
  ]);

  const item = await Item.create({
    objectId,
    qrToken,
    objectName: cleanName,
    category: category._id,
    categoryNameSnapshot: category.name,
    categoryPrefixSnapshot: category.prefix,
    jewelleryType: cleanJewelleryType,
    size: typeof size === 'string' ? size.trim() : String(size ?? '').trim(),
    grossWeight: weights.grossWeight,
    netWeight: weights.netWeight,
    isPendalButti: isPB,
    pendalGrossWeight: isPB ? weights.pendalGrossWeight : null,
    pendalNetWeight: isPB ? weights.pendalNetWeight : null,
    pendalStatus: isPB ? 'AVAILABLE' : null,
    buttiGrossWeight: isPB ? weights.buttiGrossWeight : null,
    buttiNetWeight: isPB ? weights.buttiNetWeight : null,
    buttiStatus: isPB ? 'AVAILABLE' : null,
    purity: purityData.purity,
    is916: purityData.is916,
    rsPrice: cleanRsPrice,
    status: 'Available',
    notes: typeof notes === 'string' ? notes.trim() : '',
    createdBy: adminId,
    updatedBy: adminId,
  });

  await Promise.all([
    recordStockMovement({
      item,
      movementType: 'Stock Added',
      previousStatus: null,
      newStatus: 'Available',
      reason: 'New jewellery item added',
      performedBy: adminId,
    }),
    recordAuditLog({
      action: 'ITEM_CREATED',
      entityType: 'Item',
      entityId: item.objectId,
      performedBy: adminId,
      newData: {
        objectId: item.objectId,
        objectName: item.objectName,
        category: category.name,
        jewelleryType: item.jewelleryType,
        size: item.size,
        grossWeight: item.grossWeight,
        netWeight: item.netWeight,
        purity: item.purity,
        is916: item.is916,
        rsPrice: item.rsPrice,
        status: item.status,
      },
    }),
  ]);

  return item;
};

export const listItems = async (query = {}) => {
  const {
    q,
    category,
    jewelleryType,
    size,
    purity,
    is916,
    status,
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = query;

  const filter = {};

  if (q && typeof q === 'string' && q.trim()) {
    const regex = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [{ objectId: regex }, { objectName: regex }];
  }

  if (category && mongoose.Types.ObjectId.isValid(category)) {
    filter.category = category;
  }

  if (jewelleryType && ALLOWED_JEWELLERY_TYPES.includes(String(jewelleryType).trim())) {
    filter.jewelleryType = String(jewelleryType).trim();
  }

  if (size !== undefined && String(size).trim() !== '') {
    filter.size = String(size).trim();
  }

  if (purity && ALLOWED_PURITIES.includes(String(purity).toUpperCase())) {
    filter.purity = String(purity).toUpperCase();
  }

  if (is916 === 'true' || is916 === true) filter.is916 = true;
  if (is916 === 'false' || is916 === false) filter.is916 = false;

  if (status && ALLOWED_STATUSES.includes(status)) {
    filter.status = status;
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const allowedSortFields = [
    'createdAt',
    'updatedAt',
    'objectId',
    'objectName',
    'grossWeight',
    'netWeight',
    'purity',
    'status',
  ];
  const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
  const sortDirection = sortOrder === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    Item.find(filter)
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limitNum)
      .populate('category', 'name prefix isActive'),
    Item.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  };
};

export const getItemById = async (id) => {
  assertValidObjectId(id);
  const item = await Item.findById(id).populate('category', 'name prefix isActive');
  if (!item) {
    throw createError('Jewellery item not found.', 404);
  }
  return item;
};

export const updateItem = async (id, payload, adminId) => {
  assertValidObjectId(id);
  const item = await Item.findById(id);
  if (!item) {
    throw createError('Jewellery item not found.', 404);
  }

  const previousData = {
    objectId: item.objectId,
    objectName: item.objectName,
    jewelleryType: item.jewelleryType || '',
    size: item.size,
    grossWeight: item.grossWeight,
    netWeight: item.netWeight,
    purity: item.purity,
    is916: item.is916,
    rsPrice: item.rsPrice,
    notes: item.notes,
  };

  if (payload.objectName !== undefined) {
    const cleanName = typeof payload.objectName === 'string' ? payload.objectName.trim() : '';
    if (!cleanName) throw createError('Object name cannot be empty.', 400);
    item.objectName = cleanName;
  }

  if (payload.jewelleryType !== undefined) {
    item.jewelleryType = validateJewelleryType(payload.jewelleryType);
  }

  if (payload.size !== undefined) {
    item.size = typeof payload.size === 'string' ? payload.size.trim() : String(payload.size ?? '').trim();
  }

  if (item.isPendalButti) {
    const pStatus = item.pendalStatus || 'AVAILABLE';
    const bStatus = item.buttiStatus || 'AVAILABLE';

    if (pStatus === 'SOLD' && bStatus === 'SOLD') {
      throw createError(
        'Both Pendal and Butti are SOLD. Normal stock edits are not allowed.',
        409
      );
    }

    const wantsPendalEdit =
      payload.pendalGrossWeight !== undefined || payload.pendalNetWeight !== undefined;
    const wantsButtiEdit =
      payload.buttiGrossWeight !== undefined || payload.buttiNetWeight !== undefined;

    if (wantsPendalEdit && pStatus === 'SOLD') {
      throw createError('Cannot edit Pendal weights because Pendal is already SOLD.', 409);
    }
    if (wantsButtiEdit && bStatus === 'SOLD') {
      throw createError('Cannot edit Butti weights because Butti is already SOLD.', 409);
    }

    if (wantsPendalEdit || wantsButtiEdit) {
      const nextPG =
        wantsPendalEdit && pStatus !== 'SOLD'
          ? validateNonNegativeWeight(payload.pendalGrossWeight ?? item.pendalGrossWeight, 'Pendal Gross Weight')
          : Number(item.pendalGrossWeight || 0);
      const nextPN =
        wantsPendalEdit && pStatus !== 'SOLD'
          ? validateNonNegativeWeight(payload.pendalNetWeight ?? item.pendalNetWeight, 'Pendal Net Weight')
          : Number(item.pendalNetWeight || 0);
      if (nextPN > nextPG) {
        throw createError('Pendal Net Weight cannot exceed Pendal Gross Weight.', 400);
      }

      const nextBG =
        wantsButtiEdit && bStatus !== 'SOLD'
          ? validateNonNegativeWeight(payload.buttiGrossWeight ?? item.buttiGrossWeight, 'Butti Gross Weight')
          : Number(item.buttiGrossWeight || 0);
      const nextBN =
        wantsButtiEdit && bStatus !== 'SOLD'
          ? validateNonNegativeWeight(payload.buttiNetWeight ?? item.buttiNetWeight, 'Butti Net Weight')
          : Number(item.buttiNetWeight || 0);
      if (nextBN > nextBG) {
        throw createError('Butti Net Weight cannot exceed Butti Gross Weight.', 400);
      }

      item.pendalGrossWeight = nextPG;
      item.pendalNetWeight = nextPN;
      item.buttiGrossWeight = nextBG;
      item.buttiNetWeight = nextBN;
      item.grossWeight = Number((nextPG + nextBG).toFixed(3));
      item.netWeight = Number((nextPN + nextBN).toFixed(3));
    }
  } else if (payload.grossWeight !== undefined || payload.netWeight !== undefined) {
    const weights = validateWeights(
      payload.grossWeight ?? item.grossWeight,
      payload.netWeight ?? item.netWeight
    );
    item.grossWeight = weights.grossWeight;
    item.netWeight = weights.netWeight;
  }

  if (payload.purity !== undefined || payload.is916 !== undefined) {
    const purityData = validatePurityAnd916(
      payload.purity ?? item.purity,
      payload.is916 ?? item.is916,
      payload.confirmPurityMismatch
    );
    item.purity = purityData.purity;
    item.is916 = purityData.is916;
  }

  if (payload.rsPrice !== undefined) {
    item.rsPrice = parseOptionalPrice(payload.rsPrice);
  }

  if (payload.notes !== undefined) {
    item.notes = typeof payload.notes === 'string' ? payload.notes.trim() : '';
  }

  item.updatedBy = adminId;
  await item.save();

  await recordAuditLog({
    action: 'ITEM_UPDATED',
    entityType: 'Item',
    entityId: item.objectId,
    performedBy: adminId,
    previousData,
    newData: {
      objectId: item.objectId,
      objectName: item.objectName,
      jewelleryType: item.jewelleryType || '',
      size: item.size,
      grossWeight: item.grossWeight,
      netWeight: item.netWeight,
      purity: item.purity,
      is916: item.is916,
      notes: item.notes,
    },
  });

  return item;
};

export const archiveItem = async (id, adminId) => {
  assertValidObjectId(id);
  const item = await Item.findById(id);
  if (!item) {
    throw createError('Jewellery item not found.', 404);
  }
  if (item.status === 'Archived') {
    throw createError('Item is already archived.', 400);
  }

  const previousData = { status: item.status, archivedAt: item.archivedAt };
  item.status = 'Archived';
  item.archivedAt = new Date();
  item.updatedBy = adminId;
  await item.save();

  await Promise.all([
    recordStockMovement({
      item,
      movementType: 'Stock Archived',
      previousStatus: previousData.status,
      newStatus: 'Archived',
      reason: 'Item archived by admin',
      performedBy: adminId,
    }),
    recordAuditLog({
      action: 'ITEM_ARCHIVED',
      entityType: 'Item',
      entityId: item.objectId,
      performedBy: adminId,
      previousData,
      newData: { status: item.status, archivedAt: item.archivedAt },
    }),
  ]);

  return item;
};

export const updateItemStatus = async (id, status, adminId) => {
  assertValidObjectId(id);
  if (!ALLOWED_STATUSES.includes(status)) {
    throw createError(
      `Invalid status. Allowed values are: ${ALLOWED_STATUSES.join(', ')}.`,
      400
    );
  }

  const item = await Item.findById(id);
  if (!item) {
    throw createError('Jewellery item not found.', 404);
  }

  const previousData = { status: item.status, archivedAt: item.archivedAt };
  item.status = status;
  item.archivedAt = status === 'Archived' ? new Date() : null;
  item.updatedBy = adminId;
  await item.save();

  const movementType =
    previousData.status === 'Archived' && status === 'Available'
      ? 'Stock Restored'
      : status === 'Archived'
        ? 'Stock Archived'
        : 'Stock Adjustment';

  await Promise.all([
    recordStockMovement({
      item,
      movementType,
      previousStatus: previousData.status,
      newStatus: status,
      reason: `Status changed from ${previousData.status} to ${status}`,
      performedBy: adminId,
    }),
    recordAuditLog({
      action: 'ITEM_STATUS_CHANGED',
      entityType: 'Item',
      entityId: item.objectId,
      performedBy: adminId,
      previousData,
      newData: { status: item.status, archivedAt: item.archivedAt },
    }),
  ]);

  return item;
};

export const permanentlyDeleteItem = async (id, reason, adminId) => {
  assertValidObjectId(id);
  const item = await Item.findById(id);
  if (!item) {
    throw createError('Jewellery item not found.', 404);
  }

  // Safeguard: never delete sold items or items referenced by sales transactions
  if (item.status === 'Sold') {
    throw createError(
      `Cannot permanently delete sold item ${item.objectId}. Sales history must be preserved.`,
      409
    );
  }

  const saleCount = await Sale.countDocuments({ item: item._id });
  if (saleCount > 0) {
    throw createError(
      `Cannot permanently delete item ${item.objectId} because it has ${saleCount} associated sale record(s).`,
      409
    );
  }

  const cleanReason =
    typeof reason === 'string' && reason.trim()
      ? reason.trim()
      : 'Permanently deleted by admin';

  const deletedRecord = await DeletedItem.create({
    objectId: item.objectId,
    objectName: item.objectName,
    category: item.categoryNameSnapshot,
    categoryPrefix: item.categoryPrefixSnapshot,
    size: item.size || '',
    grossWeight: item.grossWeight,
    netWeight: item.netWeight,
    purity: item.purity,
    previousStatus: item.status,
    reason: cleanReason,
    deletedBy: adminId,
    deletedAt: new Date(),
  });

  await Item.deleteOne({ _id: item._id });

  await recordAuditLog({
    action: 'ITEM_PERMANENTLY_DELETED',
    entityType: 'Item',
    entityId: item.objectId,
    performedBy: adminId,
    previousData: {
      objectId: item.objectId,
      objectName: item.objectName,
      category: item.categoryNameSnapshot,
      grossWeight: item.grossWeight,
      netWeight: item.netWeight,
      purity: item.purity,
      status: item.status,
    },
    newData: { deleted: true, reason: cleanReason },
  });

  return deletedRecord;
};

export const listDeletedItems = async (query = {}) => {
  const { q, category, page = 1, limit = 25 } = query;
  const filter = {};

  if (q && typeof q === 'string' && q.trim()) {
    const regex = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [{ objectId: regex }, { objectName: regex }];
  }

  if (category && typeof category === 'string' && category.trim()) {
    filter.category = category.trim();
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    DeletedItem.find(filter)
      .sort({ deletedAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('deletedBy', 'name email'),
    DeletedItem.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  };
};
