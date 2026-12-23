import { Router } from 'express';
import {
  handleCategorySummary,
  handleStockReport,
} from '../controllers/reportController.js';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';

const router = Router();
router.use(protect, authorizeAdmin);

router.get('/stock-summary', handleStockReport);
router.get('/category-summary', handleCategorySummary);

export default router;
