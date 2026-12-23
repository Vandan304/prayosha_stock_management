import { Router } from 'express';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';
import {
  createPurchase,
  listPurchases,
  recordSupplierPayment,
} from '../services/purchaseService.js';

const router = Router();
router.use(protect, authorizeAdmin);

router.post('/', async (req, res, next) => {
  try {
    const purchase = await createPurchase(req.body || {}, req.admin.id);
    return res.status(201).json({
      success: true,
      message: `Purchase ${purchase.purchaseNumber} created successfully.`,
      data: purchase,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const result = await listPurchases(req.query);
    return res.status(200).json({
      success: true,
      data: result.purchases,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/payments', async (req, res, next) => {
  try {
    const result = await recordSupplierPayment(req.params.id, req.body || {}, req.admin.id);
    return res.status(201).json({
      success: true,
      message: `Payment ${result.payment.paymentId} recorded.`,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
