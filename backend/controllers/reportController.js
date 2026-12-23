import {
  getCategorySummary,
  getDashboardSummary,
  getRecentItems,
  getStockReport,
} from '../services/reportService.js';

export const handleDashboardSummary = async (_req, res, next) => {
  try {
    const data = await getDashboardSummary();
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
};

export const handleCategorySummary = async (_req, res, next) => {
  try {
    const data = await getCategorySummary();
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
};

export const handleRecentItems = async (req, res, next) => {
  try {
    const data = await getRecentItems(req.query.limit);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
};

export const handleStockReport = async (req, res, next) => {
  try {
    const data = await getStockReport({
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
};
