import { Router } from 'express';
import mongoose from 'mongoose';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';
import JewelleryType, { normalizeJewelleryTypeName } from '../models/JewelleryType.js';

const router = Router();
router.use(protect, authorizeAdmin);

const DEFAULT_JEWELLERY_TYPES = ['Plain Gold', 'Plain Casting', 'Diamond Casting'];

const ensureDefaultJewelleryTypes = async () => {
  const count = await JewelleryType.countDocuments();
  if (count > 0) return;
  for (const name of DEFAULT_JEWELLERY_TYPES) {
    const normalizedName = normalizeJewelleryTypeName(name);
    const exists = await JewelleryType.findOne({ normalizedName });
    if (!exists) {
      await JewelleryType.create({ name, normalizedName, isActive: true });
    }
  }
};

router.get('/', async (req, res, next) => {
  try {
    await ensureDefaultJewelleryTypes();
    const filter = {};
    if (req.query.active === 'true') {
      filter.isActive = true;
    } else if (req.query.active === 'false') {
      filter.isActive = false;
    }
    const types = await JewelleryType.find(filter).sort({ createdAt: 1 });
    return res.status(200).json({ success: true, data: types });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const rawName = String(req.body?.name || '').trim().replace(/\s+/g, ' ');
    if (!rawName) {
      return res.status(400).json({
        success: false,
        message: 'Jewellery Type name is required.',
      });
    }
    const normalizedName = normalizeJewelleryTypeName(rawName);
    const existing = await JewelleryType.findOne({ normalizedName });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Jewellery Type "${rawName}" already exists.`,
      });
    }

    const doc = await JewelleryType.create({
      name: rawName,
      normalizedName,
      isActive: req.body?.isActive !== false,
    });

    return res.status(201).json({
      success: true,
      message: 'Jewellery Type created successfully.',
      data: doc,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'This Jewellery Type already exists.',
      });
    }
    return next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid Jewellery Type ID.' });
    }
    const rawName = String(req.body?.name || '').trim().replace(/\s+/g, ' ');
    if (!rawName) {
      return res.status(400).json({
        success: false,
        message: 'Jewellery Type name is required.',
      });
    }
    const normalizedName = normalizeJewelleryTypeName(rawName);
    const duplicate = await JewelleryType.findOne({
      normalizedName,
      _id: { $ne: req.params.id },
    });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: `Jewellery Type "${rawName}" already exists.`,
      });
    }

    const doc = await JewelleryType.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Jewellery Type not found.' });
    }

    doc.name = rawName;
    doc.normalizedName = normalizedName;
    if (typeof req.body?.isActive === 'boolean') {
      doc.isActive = req.body.isActive;
    }
    await doc.save();

    return res.status(200).json({
      success: true,
      message: 'Jewellery Type updated successfully.',
      data: doc,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'This Jewellery Type already exists.',
      });
    }
    return next(error);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid Jewellery Type ID.' });
    }
    const { isActive } = req.body || {};
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ success: false, message: 'isActive boolean is required.' });
    }
    const doc = await JewelleryType.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { new: true }
    );
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Jewellery Type not found.' });
    }
    return res.status(200).json({
      success: true,
      message: `Jewellery Type ${isActive ? 'activated' : 'deactivated'} successfully.`,
      data: doc,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
