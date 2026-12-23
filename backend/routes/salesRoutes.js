import { Router } from 'express';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';
import Sale from '../models/Sale.js';
import {
  listSales,
  listSalesReturns,
  recordSale,
  recordSalesReturn,
} from '../services/salesService.js';

const router = Router();
router.use(protect, authorizeAdmin);

router.post('/', async (req, res, next) => {
  try {
    const sale = await recordSale(req.body || {}, req.admin.id);
    return res.status(201).json({
      success: true,
      message: 'Sale recorded successfully.',
      data: sale,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const result = await listSales(req.query);
    return res.status(200).json({
      success: true,
      data: result.sales,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/returns', async (req, res, next) => {
  try {
    const salesReturn = await recordSalesReturn(req.body || {}, req.admin.id);
    return res.status(201).json({
      success: true,
      message: 'Sales return processed successfully.',
      data: salesReturn,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/returns', async (req, res, next) => {
  try {
    const result = await listSalesReturns(req.query);
    return res.status(200).json({
      success: true,
      data: result.returns,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/item/:objectId', async (req, res, next) => {
  try {
    const sales = await Sale.find({
      objectId: String(req.params.objectId).toUpperCase().trim(),
    })
      .sort({ saleDate: -1 })
      .populate('soldBy', 'name email');
    return res.status(200).json({ success: true, data: sales });
  } catch (error) {
    return next(error);
  }
});

export default router;
