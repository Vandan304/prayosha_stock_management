import {
  archiveItem,
  createItem,
  getItemById,
  listDeletedItems,
  listItems,
  permanentlyDeleteItem,
  updateItem,
  updateItemStatus,
} from '../services/itemService.js';

export const handleCreateItem = async (req, res, next) => {
  try {
    const item = await createItem(req.body || {}, req.admin.id);
    return res.status(201).json({
      success: true,
      message: 'Jewellery item created successfully',
      data: item,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleListItems = async (req, res, next) => {
  try {
    const result = await listItems(req.query);
    return res.status(200).json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleSearchItems = async (req, res, next) => {
  try {
    const result = await listItems(req.query);
    return res.status(200).json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleGetItem = async (req, res, next) => {
  try {
    const item = await getItemById(req.params.id);
    return res.status(200).json({
      success: true,
      data: item,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleUpdateItem = async (req, res, next) => {
  try {
    const item = await updateItem(req.params.id, req.body || {}, req.admin.id);
    return res.status(200).json({
      success: true,
      message: 'Jewellery item updated successfully.',
      data: item,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleArchiveItem = async (req, res, next) => {
  try {
    const item = await archiveItem(req.params.id, req.admin.id);
    return res.status(200).json({
      success: true,
      message: 'Jewellery item archived successfully.',
      data: item,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleUpdateItemStatus = async (req, res, next) => {
  try {
    const item = await updateItemStatus(
      req.params.id,
      req.body?.status,
      req.admin.id
    );
    return res.status(200).json({
      success: true,
      message: 'Item status updated successfully.',
      data: item,
    });
  } catch (error) {
    return next(error);
  }
};

export const handlePermanentlyDeleteItem = async (req, res, next) => {
  try {
    const deleted = await permanentlyDeleteItem(
      req.params.id,
      req.body?.reason,
      req.admin.id
    );
    return res.status(200).json({
      success: true,
      message: `Item ${deleted.objectId} permanently deleted.`,
      data: deleted,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleListDeletedItems = async (req, res, next) => {
  try {
    const result = await listDeletedItems(req.query);
    return res.status(200).json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
};
