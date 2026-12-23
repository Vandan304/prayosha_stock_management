import { Router } from 'express';
import {
  handleCreateCategory,
  handleGetCategory,
  handleListCategories,
  handleUpdateCategory,
  handleUpdateCategoryStatus,
} from '../controllers/categoryController.js';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect, authorizeAdmin);

router.post('/', handleCreateCategory);
router.get('/', handleListCategories);
router.get('/:id', handleGetCategory);
router.put('/:id', handleUpdateCategory);
router.patch('/:id/status', handleUpdateCategoryStatus);

export default router;
