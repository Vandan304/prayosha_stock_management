import { useEffect, useState } from 'react';
import { Plus, Edit3, Check, X, Trash2, ShieldCheck, Search } from 'lucide-react';
import api from '../../services/api';
import ConfirmDialog from '../../components/ConfirmDialog';

export default function JewelleryTypes() {
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [query, setQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);

  const loadTypes = async (qVal = query) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/jewellery-types', {
        params: qVal.trim() ? { q: qVal.trim() } : undefined,
      });
      setTypes(res.data?.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load jewellery types.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTypes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const res = await api.post('/jewellery-types', { name: newName.trim(), isActive: true });
      setNewName('');
      setShowAdd(false);
      setSuccess(res.data?.message || 'Jewellery type added successfully.');
      loadTypes();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to add jewellery type.');
    }
  };

  const handleSaveEdit = async (id) => {
    setError('');
    setSuccess('');
    try {
      const res = await api.put(`/jewellery-types/${id}`, { name: editName.trim() });
      setEditingId(null);
      setSuccess(res.data?.message || 'Jewellery type updated successfully.');
      loadTypes();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update jewellery type.');
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!statusTarget) return;
    setError('');
    setSuccess('');
    try {
      const res = await api.patch(`/jewellery-types/${statusTarget._id}/status`, {
        isActive: !statusTarget.isActive,
      });
      const updated = res.data?.data;
      if (updated) {
        setTypes((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
      }
      setSuccess(res.data?.message || 'Status updated successfully.');
      setStatusTarget(null);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update status.');
      setStatusTarget(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setError('');
    setSuccess('');
    try {
      const res = await api.delete(`/jewellery-types/${deleteTarget._id}`);
      setSuccess(res.data?.message || 'Jewellery type deleted successfully.');
      setDeleteTarget(null);
      loadTypes();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to delete jewellery type.');
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Jewellery Type Management</h1>
          <p className="text-sm text-stone-500">
            Manage custom jewellery types. Protected default types remain permanently active ({types.length} total).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowAdd(!showAdd);
            setError('');
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800"
        >
          <Plus className="h-4 w-4" /> Add Jewellery Type
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
        >
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Jewellery Type Name (e.g., Antique Gold)"
            className="min-w-[240px] flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-black"
          >
            Save Type
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAdd(false);
              setNewName('');
            }}
            className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            Cancel
          </button>
        </form>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadTypes();
        }}
        className="flex gap-2"
      >
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search jewellery types..."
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

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
            <tr>
              <th className="px-4 py-3">Sr. No.</th>
              <th className="px-4 py-3">Jewellery Type Name</th>
              <th className="px-4 py-3">Kind</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-stone-500">
                  Loading jewellery types...
                </td>
              </tr>
            ) : types.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-stone-400">
                  No jewellery types found.
                </td>
              </tr>
            ) : (
              types.map((t, idx) => (
                <tr key={t._id} className="hover:bg-stone-50">
                  <td className="px-4 py-3 text-stone-600">{idx + 1}</td>
                  <td className="px-4 py-3 font-semibold text-stone-900">
                    {editingId === t._id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="rounded border border-stone-300 px-2 py-1 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(t._id)}
                          className="rounded p-1 text-emerald-700 hover:bg-emerald-50"
                          title="Save"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded p-1 text-stone-500 hover:bg-stone-100"
                          title="Cancel"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      t.name
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {t.isProtected ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        <ShieldCheck className="h-3.5 w-3.5" /> Protected Default
                      </span>
                    ) : (
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600">
                        Custom
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        t.isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {t.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-500">
                    {t.createdAt ? new Date(t.createdAt).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {t.isProtected ? (
                      <span className="text-xs italic text-stone-400">Protected</span>
                    ) : (
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(t._id);
                            setEditName(t.name);
                          }}
                          className="rounded border border-stone-300 p-1 text-stone-600 hover:bg-stone-100"
                          title="Edit"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setStatusTarget(t)}
                          className={`rounded border px-2.5 py-1 text-xs font-medium ${
                            t.isActive
                              ? 'border-amber-300 text-amber-800 hover:bg-amber-50'
                              : 'border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                          }`}
                        >
                          {t.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(t)}
                          className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Jewellery Type"
        message={`Delete "${deleteTarget?.name}"? Types used by existing jewellery items cannot be deleted.`}
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(statusTarget)}
        title={statusTarget?.isActive ? 'Deactivate Jewellery Type?' : 'Activate Jewellery Type?'}
        message={
          statusTarget?.isActive
            ? `Jewellery Type: ${statusTarget.name} | Current Status: ACTIVE | New Status: INACTIVE. This jewellery type will no longer be available for new jewellery entries. Existing inventory records will remain unchanged.`
            : `Jewellery Type: ${statusTarget?.name} | Current Status: INACTIVE | New Status: ACTIVE. This jewellery type will become available for new jewellery entries.`
        }
        confirmLabel={statusTarget?.isActive ? 'Confirm Deactivation' : 'Confirm Activation'}
        onConfirm={handleConfirmToggleStatus}
        onCancel={() => setStatusTarget(null)}
      />
    </div>
  );
}
