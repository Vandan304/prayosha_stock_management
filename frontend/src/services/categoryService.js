import api from './api';

export const fetchCategories = async (params = {}) =>
  (await api.get('/categories', { params })).data.data;

export const createCategory = async (payload) =>
  (await api.post('/categories', payload)).data.data;

export const updateCategory = async (id, payload) =>
  (await api.put(`/categories/${id}`, payload)).data.data;

export const updateCategoryStatus = async (id, isActive) =>
  (await api.patch(`/categories/${id}/status`, { isActive })).data.data;
