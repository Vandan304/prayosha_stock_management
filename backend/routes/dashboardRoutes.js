import { Router } from 'express';
import {
  handleCategorySummary,
  handleDashboardSummary,
  handleRecentItems,
} from '../controllers/reportController.js';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';

const router = Router();
router.use(protect, authorizeAdmin);

router.get('/summary', handleDashboardSummary);
router.get('/category-summary', handleCategorySummary);
router.get('/recent-items', handleRecentItems);

export default router;
