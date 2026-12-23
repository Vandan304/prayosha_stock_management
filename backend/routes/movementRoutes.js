import { Router } from 'express';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';
import {
  getMovementsByObjectId,
  listStockMovements,
} from '../services/movementService.js';

const router = Router();
router.use(protect, authorizeAdmin);

router.get('/', async (req, res, next) => {
  try {
    const result = await listStockMovements(req.query);
    return res.status(200).json({
      success: true,
      data: result.movements,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/item/:objectId', async (req, res, next) => {
  try {
    const movements = await getMovementsByObjectId(req.params.objectId);
    return res.status(200).json({ success: true, data: movements });
  } catch (error) {
    return next(error);
  }
});

export default router;
