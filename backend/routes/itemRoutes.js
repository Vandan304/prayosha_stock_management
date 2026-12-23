import { Router } from 'express';
import {
  handleArchiveItem,
  handleCreateItem,
  handleGetItem,
  handleListDeletedItems,
  handleListItems,
  handlePermanentlyDeleteItem,
  handleSearchItems,
  handleUpdateItem,
  handleUpdateItemStatus,
} from '../controllers/itemController.js';
import { authorizeAdmin, protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect, authorizeAdmin);

router.get('/search', handleSearchItems);
router.get('/deleted', handleListDeletedItems);
router.post('/', handleCreateItem);
router.get('/', handleListItems);
router.get('/:id', handleGetItem);
router.put('/:id', handleUpdateItem);
router.patch('/:id/archive', handleArchiveItem);
router.patch('/:id/status', handleUpdateItemStatus);
router.delete('/:id/permanent', handlePermanentlyDeleteItem);

export default router;
