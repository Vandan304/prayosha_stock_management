import api from './api';

export const fetchItems = async (params = {}) =>
  (await api.get('/items', { params })).data;

export const searchItems = async (params = {}) =>
  (await api.get('/items/search', { params })).data;

export const fetchItemById = async (id) =>
  (await api.get(`/items/${id}`)).data.data;

export const createItem = async (payload) =>
  (await api.post('/items', payload)).data.data;

export const updateItem = async (id, payload) =>
  (await api.put(`/items/${id}`, payload)).data.data;

export const updateItemStatus = async (id, status) =>
  (await api.patch(`/items/${id}/status`, { status })).data.data;

export const archiveItem = async (id) =>
  (await api.patch(`/items/${id}/archive`)).data.data;

export const permanentlyDeleteItem = async (id, reason = '') =>
  (await api.delete(`/items/${id}/permanent`, { data: { reason } })).data;

export const fetchDeletedItems = async (params = {}) =>
  (await api.get('/items/deleted', { params })).data;
