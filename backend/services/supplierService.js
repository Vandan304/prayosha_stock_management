import mongoose from 'mongoose';
import Counter from '../models/Counter.js';
import Supplier from '../models/Supplier.js';
import Purchase from '../models/Purchase.js';
import recordAuditLog from './auditLogService.js';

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
    isActive: true,
  });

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

  const [suppliers, total, purchaseStats] = await Promise.all([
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
        },
      },
    ]),
  ]);

  const statsMap = new Map(purchaseStats.map((s) => [String(s._id), s]));
  const enriched = suppliers.map((sup) => {
    const st = statsMap.get(String(sup._id)) || {
      totalPurchases: 0,
      totalValue: 0,
      totalBalance: 0,
    };
    return {
      ...sup,
      totalPurchases: st.totalPurchases,
      totalPurchaseValue: Number(st.totalValue.toFixed(2)),
      outstandingBalance: Number(st.totalBalance.toFixed(2)),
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
