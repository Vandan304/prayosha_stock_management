import { Router } from 'express';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';
import {
  computeSupplierGoldLedger,
  createSupplier,
  deleteSupplier,
  listSuppliers,
  recordSupplierFineGiven,
  updateSupplier,
} from '../services/supplierService.js';

const router = Router();
router.use(protect, authorizeAdmin);

router.post('/', async (req, res, next) => {
  try {
    const supplier = await createSupplier(req.body || {}, req.admin.id);
    return res.status(201).json({
      success: true,
      message: 'Supplier created successfully.',
      data: supplier,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const result = await listSuppliers(req.query);
    return res.status(200).json({
      success: true,
      data: result.suppliers,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/:id/gold-balance', async (req, res, next) => {
  try {
    const details = await computeSupplierGoldLedger(req.params.id);
    return res.status(200).json({
      success: true,
      data: details,
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/give-fine', async (req, res, next) => {
  try {
    const result = await recordSupplierFineGiven(req.params.id, req.body || {}, req.admin.id);
    return res.status(201).json({
      success: true,
      message: `Fine given (${result.transaction.fineWeight.toFixed(3)} G) recorded successfully.`,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const supplier = await updateSupplier(req.params.id, req.body || {}, req.admin.id);
    return res.status(200).json({
      success: true,
      message: 'Supplier updated successfully.',
      data: supplier,
    });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const result = await deleteSupplier(req.params.id, req.admin.id);
    return res.status(200).json({
      success: true,
      message: `Supplier ${result.supplierCode} deleted.`,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
