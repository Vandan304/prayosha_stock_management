import { Router } from 'express';
import mongoose from 'mongoose';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';
import Item from '../models/Item.js';
import JewelleryType, {
  PROTECTED_JEWELLERY_TYPES,
  ensureDefaultJewelleryTypes,
  normalizeTypeName,
} from '../models/JewelleryType.js';

const router = Router();
router.use(protect, authorizeAdmin);

const PROTECTED_MSG =
  'This is a protected default jewellery type and cannot be deleted, renamed or deactivated.';

const isProtectedTypeDoc = (doc) =>
  Boolean(doc?.isProtected) ||
  PROTECTED_JEWELLERY_TYPES.some(
    (name) => normalizeTypeName(name) === normalizeTypeName(doc?.name)
  );

// GET /api/jewellery-types/active — active types for Add/Edit Jewellery dropdowns
router.get('/active', async (req, res, next) => {
  try {
    await ensureDefaultJewelleryTypes();
    const types = await JewelleryType.find({ isActive: true }).sort({
      isProtected: -1,
      createdAt: 1,
    });
    return res.status(200).json({ success: true, data: types });
  } catch (error) {
    return next(error);
  }
});

// GET /api/jewellery-types — all types for management page
router.get('/', async (req, res, next) => {
  try {
    await ensureDefaultJewelleryTypes();
    const { activeOnly, q } = req.query;
    const filter = {};
    if (activeOnly === 'true') filter.isActive = true;
    if (q && String(q).trim()) {
      const escaped = String(q)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.name = new RegExp(escaped, 'i');
    }
    const types = await JewelleryType.find(filter).sort({
      isProtected: -1,
      createdAt: 1,
    });
    return res.status(200).json({ success: true, data: types });
  } catch (error) {
    return next(error);
  }
});

// POST /api/jewellery-types — create custom jewellery type
router.post('/', async (req, res, next) => {
  try {
    await ensureDefaultJewelleryTypes();
    const cleanName = String(req.body?.name || '')
      .trim()
      .replace(/\s+/g, ' ');
    if (!cleanName) {
      return res.status(400).json({
        success: false,
        message: 'Jewellery type name is required.',
      });
    }
    const normalizedName = normalizeTypeName(cleanName);
    const existing = await JewelleryType.findOne({ normalizedName });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Jewellery type "${cleanName}" already exists.`,
      });
    }
    const created = await JewelleryType.create({
      name: cleanName,
      normalizedName,
      isActive: req.body?.isActive !== false,
      isProtected: false,
    });
    return res.status(201).json({
      success: true,
      message: 'Jewellery type added successfully.',
      data: created,
    });
  } catch (error) {
    return next(error);
  }
});

// PUT /api/jewellery-types/:id — rename custom jewellery type
router.put('/:id', async (req, res, next) => {
  try {
    await ensureDefaultJewelleryTypes();
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid Jewellery Type ID.' });
    }
    const doc = await JewelleryType.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Jewellery type not found.' });
    }
    if (isProtectedTypeDoc(doc)) {
      return res.status(403).json({ success: false, message: PROTECTED_MSG });
    }
    const cleanName = String(req.body?.name || '')
      .trim()
      .replace(/\s+/g, ' ');
    if (!cleanName) {
      return res.status(400).json({
        success: false,
        message: 'Jewellery type name is required.',
      });
    }
    const normalizedName = normalizeTypeName(cleanName);
    const duplicate = await JewelleryType.findOne({
      normalizedName,
      _id: { $ne: doc._id },
    });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: `Jewellery type "${cleanName}" already exists.`,
      });
    }
    doc.name = cleanName;
    doc.normalizedName = normalizedName;
    await doc.save();
    return res.status(200).json({
      success: true,
      message: 'Jewellery type updated successfully.',
      data: doc,
    });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/jewellery-types/:id/status — activate/deactivate custom type
router.patch('/:id/status', async (req, res, next) => {
  try {
    await ensureDefaultJewelleryTypes();
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid Jewellery Type ID.' });
    }
    const doc = await JewelleryType.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Jewellery type not found.' });
    }
    const nextActive = Boolean(req.body?.isActive);
    if (isProtectedTypeDoc(doc) && !nextActive) {
      return res.status(403).json({ success: false, message: PROTECTED_MSG });
    }
    doc.isActive = nextActive;
    await doc.save();
    return res.status(200).json({
      success: true,
      message: `Jewellery type ${nextActive ? 'activated' : 'deactivated'} successfully.`,
      data: doc,
    });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/jewellery-types/:id — delete custom type only if unused
router.delete('/:id', async (req, res, next) => {
  try {
    await ensureDefaultJewelleryTypes();
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid Jewellery Type ID.' });
    }
    const doc = await JewelleryType.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Jewellery type not found.' });
    }
    if (isProtectedTypeDoc(doc)) {
      return res.status(403).json({ success: false, message: PROTECTED_MSG });
    }
    // Check encrypted inventory records via Mongoose find (decrypts jewelleryType)
    const allItems = await Item.find({}, 'jewelleryType');
    const targetNorm = normalizeTypeName(doc.name);
    const inUse = allItems.some(
      (it) => normalizeTypeName(it.jewelleryType) === targetNorm
    );
    if (inUse) {
      return res.status(409).json({
        success: false,
        message: 'This jewellery type is already used in existing records. Please deactivate it instead.',
      });
    }
    await doc.deleteOne();
    return res.status(200).json({
      success: true,
      message: 'Jewellery type deleted successfully.',
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
