import api from './api';

export const fetchDashboardSummary = async () =>
  (await api.get('/dashboard/summary')).data.data;

export const fetchCategorySummary = async () =>
  (await api.get('/dashboard/category-summary')).data.data;

export const fetchRecentItems = async (limit = 10) =>
  (await api.get('/dashboard/recent-items', { params: { limit } })).data.data;

export const fetchStockReport = async (params = {}) =>
  (await api.get('/reports/stock-summary', { params })).data.data;

export const fetchBusinessFine = async () =>
  (await api.get('/dashboard/business-fine')).data.data;

export const saveBusinessOpeningFine = async (openingFine) =>
  (await api.post('/dashboard/business-fine/opening', { openingFine })).data.data;
