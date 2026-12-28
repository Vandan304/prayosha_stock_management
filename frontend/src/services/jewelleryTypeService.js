import api from './api';

export const fetchJewelleryTypes = async (params = {}) =>
  (await api.get('/jewellery-types', { params })).data.data;

export const fetchActiveJewelleryTypes = async () =>
  (await api.get('/jewellery-types', { params: { active: 'true' } })).data.data;

export const createJewelleryType = async (payload) =>
  (await api.post('/jewellery-types', payload)).data.data;

export const updateJewelleryType = async (id, payload) =>
  (await api.put(`/jewellery-types/${id}`, payload)).data.data;

export const updateJewelleryTypeStatus = async (id, isActive) =>
  (await api.patch(`/jewellery-types/${id}/status`, { isActive })).data.data;
