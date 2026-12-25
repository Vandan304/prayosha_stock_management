import { Router } from 'express';
import mongoose from 'mongoose';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';
import Jeweller from '../models/Jeweller.js';
import {
  createIndependentTransaction,
  getJewellerLedger,
  getJewellerOutstandingBalance,
} from '../services/goldBalanceService.js';

const router = Router();
router.use(protect, authorizeAdmin);

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseTouches = (input) => {
  if (Array.isArray(input)) {
    return input
      .map((v) => Number(v))
      .filter((n) => Number.isFinite(n) && n >= 0);
  }
  if (typeof input === 'string') {
    return input
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n >= 0);
  }
  return [];
};

router.get('/', async (req, res, next) => {
  try {
    const { q, status, page = 1, limit = 50 } = req.query;
    const filter = {};

    if (q && String(q).trim()) {
      const regex = new RegExp(escapeRegex(String(q).trim()), 'i');
      filter.$or = [
        { jewellerName: regex },
        { ownerName: regex },
        { mobile: regex },
        { city: regex },
      ];
    }

    if (status === 'Active' || status === 'Inactive') {
      filter.status = status;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [jewellers, total] = await Promise.all([
      Jeweller.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('allowedCategories', 'name prefix isActive'),
      Jeweller.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: jewellers,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid Jeweller ID.' });
    }
    const jeweller = await Jeweller.findById(req.params.id).populate(
      'allowedCategories',
      'name prefix isActive'
    );
    if (!jeweller) {
      return res.status(404).json({ success: false, message: 'Jeweller not found.' });
    }
    return res.status(200).json({ success: true, data: jeweller });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const {
      jewellerName,
      ownerName,
      mobile,
      city,
      allowedCategories = [],
      allowedTouches = [],
      defaultTouch = null,
      status = 'Active',
      notes = '',
    } = req.body || {};

    if (!jewellerName?.trim() || !ownerName?.trim() || !mobile?.trim() || !city?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Jeweller Name, Owner Name, Mobile Number, and City are required.',
      });
    }

    const touches = Array.from(new Set(parseTouches(allowedTouches)));
    const validCats = Array.isArray(allowedCategories)
      ? allowedCategories.filter((id) => mongoose.Types.ObjectId.isValid(id))
      : [];

    const jeweller = await Jeweller.create({
      jewellerName: jewellerName.trim(),
      ownerName: ownerName.trim(),
      mobile: mobile.trim(),
      city: city.trim(),
      allowedCategories: validCats,
      allowedTouches: touches,
      defaultTouch:
        defaultTouch !== null && defaultTouch !== '' && Number.isFinite(Number(defaultTouch))
          ? Number(defaultTouch)
          : touches[0] ?? null,
      status: status === 'Inactive' ? 'Inactive' : 'Active',
      notes: String(notes || '').trim(),
      createdBy: req.admin.id,
      updatedBy: req.admin.id,
    });

    const populated = await jeweller.populate('allowedCategories', 'name prefix isActive');
    return res.status(201).json({
      success: true,
      message: 'Jeweller added successfully.',
      data: populated,
    });
  } catch (error) {
    return next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid Jeweller ID.' });
    }
    const jeweller = await Jeweller.findById(req.params.id);
    if (!jeweller) {
      return res.status(404).json({ success: false, message: 'Jeweller not found.' });
    }

    const {
      jewellerName,
      ownerName,
      mobile,
      city,
      allowedCategories,
      allowedTouches,
      defaultTouch,
      status,
      notes,
    } = req.body || {};

    if (jewellerName !== undefined) jeweller.jewellerName = String(jewellerName).trim();
    if (ownerName !== undefined) jeweller.ownerName = String(ownerName).trim();
    if (mobile !== undefined) jeweller.mobile = String(mobile).trim();
    if (city !== undefined) jeweller.city = String(city).trim();
    if (allowedCategories !== undefined && Array.isArray(allowedCategories)) {
      jeweller.allowedCategories = allowedCategories.filter((id) =>
        mongoose.Types.ObjectId.isValid(id)
      );
    }
    if (allowedTouches !== undefined) {
      jeweller.allowedTouches = Array.from(new Set(parseTouches(allowedTouches)));
    }
    if (defaultTouch !== undefined) {
      jeweller.defaultTouch =
        defaultTouch !== null && defaultTouch !== '' && Number.isFinite(Number(defaultTouch))
          ? Number(defaultTouch)
          : null;
    }
    if (status === 'Active' || status === 'Inactive') {
      jeweller.status = status;
    }
    if (notes !== undefined) jeweller.notes = String(notes).trim();

    jeweller.updatedBy = req.admin.id;
    await jeweller.save();
    await jeweller.populate('allowedCategories', 'name prefix isActive');

    return res.status(200).json({
      success: true,
      message: 'Jeweller updated successfully.',
      data: jeweller,
    });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid Jeweller ID.' });
    }
    const { status } = req.body || {};
    if (status !== 'Active' && status !== 'Inactive') {
      return res.status(400).json({ success: false, message: 'Status must be Active or Inactive.' });
    }

    const jeweller = await Jeweller.findByIdAndUpdate(
      req.params.id,
      { status, updatedBy: req.admin.id },
      { new: true }
    ).populate('allowedCategories', 'name prefix isActive');

    if (!jeweller) {
      return res.status(404).json({ success: false, message: 'Jeweller not found.' });
    }

    return res.status(200).json({
      success: true,
      message: `Jeweller marked as ${status}.`,
      data: jeweller,
    });
  } catch (error) {
    return next(error);
  }
});

// Gold Balance: current authoritative outstanding fine balance
router.get('/:id/gold-balance', async (req, res, next) => {
  try {
    const outstandingBalance = await getJewellerOutstandingBalance(req.params.id);
    return res.status(200).json({
      success: true,
      data: { outstandingBalance },
    });
  } catch (error) {
    return next(error);
  }
});

// Gold Balance: complete chronological transaction ledger (newest first for UI)
router.get('/:id/transactions', async (req, res, next) => {
  try {
    const result = await getJewellerLedger(req.params.id, {
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      selectionType: req.query.selectionType,
      source: req.query.source,
    });
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
});

// Gold Balance: create standalone Fine / Rate Cut / Both receipt
router.post('/:id/transactions', async (req, res, next) => {
  try {
    const result = await createIndependentTransaction(
      req.params.id,
      req.body || {},
      req.admin.id
    );
    return res.status(201).json({
      success: true,
      message: 'Gold balance transaction recorded successfully.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
