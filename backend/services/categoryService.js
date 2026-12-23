import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Item from '../models/Item.js';
import recordAuditLog from './auditLogService.js';

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const assertValidObjectId = (id, label = 'Category ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createError(`Invalid ${label}.`, 400);
  }
};

export const listCategories = async ({ isActive } = {}) => {
  const filter = {};
  if (isActive === 'true' || isActive === true) filter.isActive = true;
  if (isActive === 'false' || isActive === false) filter.isActive = false;

  return Category.find(filter).sort({ name: 1 });
};

export const getCategoryById = async (id) => {
  assertValidObjectId(id);
  const category = await Category.findById(id);
  if (!category) {
    throw createError('Category not found.', 404);
  }
  return category;
};

export const createCategory = async ({ name, prefix, description = '' }, adminId) => {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanPrefix = typeof prefix === 'string' ? prefix.trim().toUpperCase() : '';

  if (!cleanName) throw createError('Category name is required.', 400);
  if (!cleanPrefix || !/^[A-Z0-9]+$/.test(cleanPrefix)) {
    throw createError('Prefix is required and must contain only uppercase letters and numbers.', 400);
  }

  const existing = await Category.findOne({
    $or: [{ name: cleanName }, { prefix: cleanPrefix }],
  });
  if (existing) {
    throw createError(
      existing.prefix === cleanPrefix
        ? `Category prefix "${cleanPrefix}" already exists.`
        : `Category name "${cleanName}" already exists.`,
      409
    );
  }

  const category = await Category.create({
    name: cleanName,
    prefix: cleanPrefix,
    description: typeof description === 'string' ? description.trim() : '',
    isActive: true,
  });

  await recordAuditLog({
    action: 'CATEGORY_CREATED',
    entityType: 'Category',
    entityId: category._id,
    performedBy: adminId,
    newData: category.toObject(),
  });

  return category;
};

export const updateCategory = async (id, { name, prefix, description }, adminId) => {
  assertValidObjectId(id);
  const category = await Category.findById(id);
  if (!category) {
    throw createError('Category not found.', 404);
  }

  const previousData = category.toObject();

  if (prefix !== undefined) {
    const cleanPrefix = typeof prefix === 'string' ? prefix.trim().toUpperCase() : '';
    if (!cleanPrefix || !/^[A-Z0-9]+$/.test(cleanPrefix)) {
      throw createError('Prefix must contain only uppercase letters and numbers.', 400);
    }
    if (cleanPrefix !== category.prefix) {
      const itemCount = await Item.countDocuments({ category: category._id });
      if (itemCount > 0) {
        throw createError(
          `Cannot change prefix "${category.prefix}" because ${itemCount} item(s) already exist under this category.`,
          409
        );
      }
      const dupPrefix = await Category.findOne({ prefix: cleanPrefix, _id: { $ne: category._id } });
      if (dupPrefix) {
        throw createError(`Category prefix "${cleanPrefix}" already exists.`, 409);
      }
      category.prefix = cleanPrefix;
    }
  }

  if (name !== undefined) {
    const cleanName = typeof name === 'string' ? name.trim() : '';
    if (!cleanName) throw createError('Category name cannot be empty.', 400);
    if (cleanName !== category.name) {
      const dupName = await Category.findOne({ name: cleanName, _id: { $ne: category._id } });
      if (dupName) {
        throw createError(`Category name "${cleanName}" already exists.`, 409);
      }
      category.name = cleanName;
    }
  }

  if (description !== undefined) {
    category.description = typeof description === 'string' ? description.trim() : '';
  }

  await category.save();

  await recordAuditLog({
    action: 'CATEGORY_UPDATED',
    entityType: 'Category',
    entityId: category._id,
    performedBy: adminId,
    previousData,
    newData: category.toObject(),
  });

  return category;
};

export const updateCategoryStatus = async (id, isActive, adminId) => {
  assertValidObjectId(id);
  if (typeof isActive !== 'boolean') {
    throw createError('isActive must be a boolean value.', 400);
  }

  const category = await Category.findById(id);
  if (!category) {
    throw createError('Category not found.', 404);
  }

  const previousData = { isActive: category.isActive };
  category.isActive = isActive;
  await category.save();

  await recordAuditLog({
    action: isActive ? 'CATEGORY_ACTIVATED' : 'CATEGORY_DEACTIVATED',
    entityType: 'Category',
    entityId: category._id,
    performedBy: adminId,
    previousData,
    newData: { isActive: category.isActive },
  });

  return category;
};
