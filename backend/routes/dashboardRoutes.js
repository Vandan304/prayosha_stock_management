import { Router } from 'express';
import {
  handleCategorySummary,
  handleDashboardSummary,
  handleRecentItems,
} from '../controllers/reportController.js';
import {
  getBusinessFineSummaryAndLedger,
  saveOpeningFine,
} from '../services/businessFineService.js';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';

const router = Router();
router.use(protect, authorizeAdmin);

router.get('/summary', handleDashboardSummary);
router.get('/category-summary', handleCategorySummary);
router.get('/recent-items', handleRecentItems);

router.get('/business-fine', async (req, res, next) => {
  try {
    const data = await getBusinessFineSummaryAndLedger();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/business-fine/opening', async (req, res, next) => {
  try {
    await saveOpeningFine(req.body?.openingFine, req.admin?._id || req.user?._id);
    const data = await getBusinessFineSummaryAndLedger();
    res.status(201).json({
      success: true,
      message: 'Opening fine saved successfully.',
      data,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
