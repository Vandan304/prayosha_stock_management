import {
  createCategory,
  getCategoryById,
  listCategories,
  updateCategory,
  updateCategoryStatus,
} from '../services/categoryService.js';

export const handleCreateCategory = async (req, res, next) => {
  try {
    const category = await createCategory(req.body || {}, req.admin.id);
    return res.status(201).json({
      success: true,
      message: 'Category created successfully.',
      data: category,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleListCategories = async (req, res, next) => {
  try {
    const categories = await listCategories({ isActive: req.query.isActive });
    return res.status(200).json({
      success: true,
      count: categories.length,
      data: categories,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleGetCategory = async (req, res, next) => {
  try {
    const category = await getCategoryById(req.params.id);
    return res.status(200).json({
      success: true,
      data: category,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleUpdateCategory = async (req, res, next) => {
  try {
    const category = await updateCategory(req.params.id, req.body || {}, req.admin.id);
    return res.status(200).json({
      success: true,
      message: 'Category updated successfully.',
      data: category,
    });
  } catch (error) {
    return next(error);
  }
};

export const handleUpdateCategoryStatus = async (req, res, next) => {
  try {
    const category = await updateCategoryStatus(
      req.params.id,
      req.body?.isActive,
      req.admin.id
    );
    return res.status(200).json({
      success: true,
      message: `Category ${category.isActive ? 'activated' : 'deactivated'} successfully.`,
      data: category,
    });
  } catch (error) {
    return next(error);
  }
};
