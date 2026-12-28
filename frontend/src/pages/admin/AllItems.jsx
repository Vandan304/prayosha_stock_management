import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Eye,
  Edit3,
  Printer,
  Archive,
  Trash2,
  PlusCircle,
} from 'lucide-react';
import { fetchCategories } from '../../services/categoryService';
import {
  archiveItem,
  fetchItems,
  permanentlyDeleteItem,
  updateItemStatus,
} from '../../services/itemService';
import ConfirmDialog from '../../components/ConfirmDialog';
import api from '../../services/api';

const PURITIES = ['18K', '19K', '20K', '21K', '22K', '23K'];
const STATUSES = ['Available', 'Sold', 'Archived'];

export default function AllItems() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [returnTarget, setReturnTarget] = useState(null);
  const [returning, setReturning] = useState(false);

  const handleConfirmReturn = async () => {
    if (!returnTarget) return;
    setReturning(true);
    setError('');
    try {
      const res = await api.post(`/items/${returnTarget.item._id}/return-component`, {
        component: returnTarget.component,
        reason: 'Returned from All Jewellery Stock page',
      });
      const updated = res.data?.data;
      if (updated) {
        setItems((prev) => prev.map((it) => (it._id === updated._id ? updated : it)));
      }
      setReturnTarget(null);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to return component.');
      setReturnTarget(null);
    } finally {
      setReturning(false);
    }
  };

  const [filters, setFilters] = useState({
    q: '',
    category: '',
    purity: '',
    status: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    page: 1,
    limit: 10,
  });

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
  }, []);

  const loadItems = async (params = filters) => {
    setLoading(true);
    setError('');
    try {
      const cleanParams = Object.fromEntries(
        Object.entries(params).filter(([, v]) => v !== '' && v !== null)
      );
      const res = await fetchItems(cleanParams);
      setItems(res.data || []);
      setPagination(res.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 });
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load stock items.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.page, filters.limit, filters.category, filters.purity, filters.status, filters.sortBy, filters.sortOrder]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setFilters((prev) => ({ ...prev, page: 1 }));
    loadItems({ ...filters, page: 1 });
  };

  const handleStatusChange = async (id, newStatus) => {
    try {
      await updateItemStatus(id, newStatus);
      loadItems(filters);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update status.');
    }
  };

  const handleArchiveConfirm = async () => {
    if (!archiveTarget) return;
    const targetId = archiveTarget._id;
    setArchiveTarget(null);
    try {
      await archiveItem(targetId);
      loadItems(filters);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to archive item.');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget._id;
    setDeleteTarget(null);
    try {
      await permanentlyDeleteItem(targetId, 'Permanently deleted from stock table');
      loadItems(filters);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to permanently delete item.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">All Jewellery Stock</h1>
          <p className="text-sm text-stone-500">
            Total {pagination.total} item(s)
          </p>
        </div>
        <Link
          to="/admin/items/add"
          className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800"
        >
          <PlusCircle className="h-4 w-4" />
          Add New Jewellery
        </Link>
      </div>

      {/* Search & Filters */}
      <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              placeholder="Search by Object ID (e.g. LC-0001) or Object Name..."
              className="w-full rounded-lg border border-stone-300 py-2 pl-9 pr-3 text-sm focus:border-amber-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-white hover:bg-stone-900"
          >
            Search
          </button>
        </form>

        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-5">
          <select
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 1 })}
            className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </select>

          <select
            value={filters.purity}
            onChange={(e) => setFilters({ ...filters, purity: e.target.value, page: 1 })}
            className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
          >
            <option value="">All Purities</option>
            {PURITIES.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
            className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
          >
            <option value="">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={filters.sortBy}
            onChange={(e) => setFilters({ ...filters, sortBy: e.target.value, page: 1 })}
            className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
          >
            <option value="createdAt">Sort: Created Date</option>
            <option value="objectId">Sort: Object ID</option>
            <option value="objectName">Sort: Object Name</option>
            <option value="grossWeight">Sort: Gross Weight</option>
            <option value="netWeight">Sort: Net Weight</option>
          </select>

          <select
            value={filters.sortOrder}
            onChange={(e) => setFilters({ ...filters, sortOrder: e.target.value, page: 1 })}
            className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
          >
            <option value="desc">Order: Descending</option>
            <option value="asc">Order: Ascending</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Object ID</th>
                <th className="px-4 py-3">Object Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Jewellery Type</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Gross (g)</th>
                <th className="px-4 py-3">Net (g)</th>
                <th className="px-4 py-3">Purity</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-stone-500">
                    Loading stock...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-stone-400">
                    No jewellery items found.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-semibold text-stone-900">{item.objectId}</td>
                    <td className="px-4 py-3 text-stone-800">{item.objectName}</td>
                    <td className="px-4 py-3 text-stone-600">{item.categoryNameSnapshot}</td>
                    <td className="px-4 py-3 text-stone-600">{item.jewelleryType || 'Not Assigned'}</td>
                    <td className="px-4 py-3 text-stone-600">{item.size || '—'}</td>
                    <td className="px-4 py-3">{Number(item.grossWeight).toFixed(3)}</td>
                    <td className="px-4 py-3">{Number(item.netWeight).toFixed(3)}</td>
                    <td className="px-4 py-3">{item.purity}</td>
                    <td className="px-4 py-3">
                      {item.isPendalButti ? (
                        (() => {
                          const pStatus = item.pendalStatus || 'AVAILABLE';
                          const bStatus = item.buttiStatus || 'AVAILABLE';
                          const pSold = pStatus === 'SOLD';
                          const bSold = bStatus === 'SOLD';
                          const overall =
                            pSold && bSold
                              ? 'SOLD'
                              : pSold || bSold
                                ? 'PARTIALLY SOLD'
                                : 'AVAILABLE';
                          return (
                            <div className="space-y-1.5 min-w-[155px]">
                              <div className="flex flex-wrap items-center gap-1">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    pSold
                                      ? 'bg-red-100 text-red-700'
                                      : 'bg-emerald-100 text-emerald-700'
                                  }`}
                                >
                                  Pendal: {pStatus}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    bSold
                                      ? 'bg-red-100 text-red-700'
                                      : 'bg-emerald-100 text-emerald-700'
                                  }`}
                                >
                                  Butti: {bStatus}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-semibold text-stone-500">
                                  {overall}
                                </span>
                                {(pSold || bSold) && (
                                  <select
                                    value=""
                                    disabled={returning}
                                    onChange={(e) => {
                                      const comp = e.target.value;
                                      if (!comp) return;
                                      setReturnTarget({ item, component: comp });
                                    }}
                                    className="rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800"
                                  >
                                    <option value="">Return...</option>
                                    {pSold && <option value="PENDAL">RETURN PENDAL</option>}
                                    {bSold && <option value="BUTTI">RETURN BUTTI</option>}
                                    {pSold && bSold && <option value="BOTH">RETURN BOTH</option>}
                                  </select>
                                )}
                              </div>
                            </div>
                          );
                        })()
                      ) : (
                        <select
                          value={item.status}
                          disabled={item.status === 'Archived'}
                          onChange={(e) => handleStatusChange(item._id, e.target.value)}
                          className="rounded border border-stone-200 bg-white px-2 py-1 text-xs font-medium disabled:opacity-60"
                        >
                          <option value="Available">Available</option>
                          <option value="Sold">Sold</option>
                          {item.status === 'Archived' && <option value="Archived">Archived</option>}
                        </select>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-500">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link to={`/admin/items/${item._id}`} title="View" className="text-stone-600 hover:text-amber-700">
                          <Eye className="h-4 w-4" />
                        </Link>
                        <Link to={`/admin/items/${item._id}/edit`} title="Edit" className="text-stone-600 hover:text-amber-700">
                          <Edit3 className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          title="Print Label"
                          onClick={() => navigate(`/admin/labels?objectId=${encodeURIComponent(item.objectId)}`)}
                          className="text-stone-600 hover:text-amber-700"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                        {item.status !== 'Archived' && (
                          <button
                            type="button"
                            title="Archive"
                            onClick={() => setArchiveTarget(item)}
                            className="text-stone-500 hover:text-amber-700"
                          >
                            <Archive className="h-4 w-4" />
                          </button>
                        )}
                        {item.status !== 'Sold' && (
                          <button
                            type="button"
                            title="Permanently Delete"
                            onClick={() => setDeleteTarget(item)}
                            className="text-stone-500 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 px-4 py-3 text-xs text-stone-600">
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              value={filters.limit}
              onChange={(e) => setFilters({ ...filters, limit: Number(e.target.value), page: 1 })}
              className="rounded border border-stone-300 px-2 py-1"
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3">
            <span>
              Page {pagination.page} of {Math.max(1, pagination.totalPages)} ({pagination.total} total)
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
                className="rounded border border-stone-300 px-2.5 py-1 disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
                className="rounded border border-stone-300 px-2.5 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title="Archive Jewellery Item"
        message={`Archive ${archiveTarget?.objectId} (${archiveTarget?.objectName})? Its Object ID will never be reused.`}
        confirmLabel="Archive"
        onConfirm={handleArchiveConfirm}
        onCancel={() => setArchiveTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="DELETE JEWELLERY ITEM?"
        message={`Object ID: ${deleteTarget?.objectId} | Object Name: ${deleteTarget?.objectName} | Gross: ${deleteTarget ? Number(deleteTarget.grossWeight).toFixed(3) : ''} g | Net: ${deleteTarget ? Number(deleteTarget.netWeight).toFixed(3) : ''} g. This action cannot be undone. Its Object ID will never be reused.`}
        confirmLabel="Permanently Delete"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(returnTarget)}
        title="Confirm Component Return"
        message={
          returnTarget
            ? `Object ID: ${returnTarget.item.objectId} | Selected Component: ${returnTarget.component} | Current Status: SOLD | New Status: AVAILABLE. Only the selected component will be restored.`
            : ''
        }
        confirmLabel={returning ? 'Restoring...' : 'Confirm Return'}
        onConfirm={handleConfirmReturn}
        onCancel={() => setReturnTarget(null)}
      />
    </div>
  );
}
