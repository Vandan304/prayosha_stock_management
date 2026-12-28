import { Router } from 'express';
import mongoose from 'mongoose';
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
import AuditLog from '../models/AuditLog.js';
import Item from '../models/Item.js';

const router = Router();

router.use(protect, authorizeAdmin);

router.get('/search', handleSearchItems);
router.get('/deleted', handleListDeletedItems);
router.post('/', handleCreateItem);
router.get('/', handleListItems);
router.get('/:id/return-history', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid Item ID.' });
    }
    const logs = await AuditLog.find({
      entityType: 'Item',
      entityId: String(req.params.id),
      action: 'PENDAL_BUTTI_RETURN',
    })
      .sort({ timestamp: -1 })
      .populate('performedBy', 'name email username');

    return res.status(200).json({ success: true, data: logs });
  } catch (error) {
    return next(error);
  }
});
router.post('/:id/return-component', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid Item ID.' });
    }

    const component = String(req.body?.component || '').trim().toUpperCase();
    const reason = String(req.body?.reason || '').trim().slice(0, 500);

    if (!['PENDAL', 'BUTTI', 'BOTH'].includes(component)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid component selection. Choose PENDAL, BUTTI, or BOTH.',
      });
    }

    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Jewellery item not found.' });
    }

    if (!item.isPendalButti) {
      return res.status(400).json({
        success: false,
        message: 'Component return is only supported for Pendal Butti items.',
      });
    }

    const prevPendalStatus = item.pendalStatus || 'AVAILABLE';
    const prevButtiStatus = item.buttiStatus || 'AVAILABLE';
    const prevOverallStatus = item.status;

    if (component === 'PENDAL' && prevPendalStatus !== 'SOLD') {
      return res.status(409).json({
        success: false,
        message: 'This component is already available. No return operation is required.',
      });
    }
    if (component === 'BUTTI' && prevButtiStatus !== 'SOLD') {
      return res.status(409).json({
        success: false,
        message: 'This component is already available. No return operation is required.',
      });
    }
    if (component === 'BOTH' && (prevPendalStatus !== 'SOLD' || prevButtiStatus !== 'SOLD')) {
      return res.status(409).json({
        success: false,
        message: 'This component is already available. No return operation is required.',
      });
    }

    if (component === 'PENDAL' || component === 'BOTH') {
      item.pendalStatus = 'AVAILABLE';
    }
    if (component === 'BUTTI' || component === 'BOTH') {
      item.buttiStatus = 'AVAILABLE';
    }

    // Recalculate overall status: since at least one component is now AVAILABLE, overall item is Available
    item.status = 'Available';
    item.updatedBy = req.admin.id;
    await item.save();

    const auditEntry = await AuditLog.create({
      action: 'PENDAL_BUTTI_RETURN',
      entityType: 'Item',
      entityId: String(item._id),
      performedBy: req.admin.id,
      previousData: {
        objectId: item.objectId,
        pendalStatus: prevPendalStatus,
        buttiStatus: prevButtiStatus,
        status: prevOverallStatus,
      },
      newData: {
        objectId: item.objectId,
        component,
        pendalStatus: item.pendalStatus || 'AVAILABLE',
        buttiStatus: item.buttiStatus || 'AVAILABLE',
        status: item.status,
        reason,
      },
    });

    return res.status(200).json({
      success: true,
      message: `${component === 'BOTH' ? 'Both components' : component} restored to AVAILABLE successfully.`,
      data: item,
      audit: auditEntry,
    });
  } catch (error) {
    return next(error);
  }
});
router.get('/:id', handleGetItem);
router.put('/:id', handleUpdateItem);
router.patch('/:id/archive', handleArchiveItem);
router.patch('/:id/status', handleUpdateItemStatus);
router.delete('/:id/permanent', handlePermanentlyDeleteItem);

export default router;
