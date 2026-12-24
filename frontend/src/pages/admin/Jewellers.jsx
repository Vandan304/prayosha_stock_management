import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Edit3,
  FilePlus2,
  Power,
  X,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import api from '../../services/api';
import { fetchCategories } from '../../services/categoryService';

const EMPTY_FORM = {
  jewellerName: '',
  ownerName: '',
  mobile: '',
  city: '',
  allowedCategories: [],
  touchesInput: '',
  status: 'Active',
  notes: '',
};

export default function Jewellers() {
  const navigate = useNavigate();
  const [jewellers, setJewellers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadJewellers = async (qVal = query, stVal = statusFilter) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/jewellers', {
        params: { q: qVal.trim(), status: stVal || undefined, limit: 100 },
      });
      setJewellers(res.data.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load jewellers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJewellers();
    fetchCategories({ isActive: true }).then(setCategories).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openAddModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
    setError('');
  };

  const openEditModal = (j) => {
    setEditingId(j._id);
    setForm({
      jewellerName: j.jewellerName || '',
      ownerName: j.ownerName || '',
      mobile: j.mobile || '',
      city: j.city || '',
      allowedCategories: (j.allowedCategories || []).map((c) => c._id || c),
      touchesInput: (j.allowedTouches || []).join(', '),
      status: j.status || 'Active',
      notes: j.notes || '',
    });
    setModalOpen(true);
    setError('');
  };

  const toggleCategory = (catId) => {
    setForm((prev) => {
      const exists = prev.allowedCategories.includes(catId);
      return {
        ...prev,
        allowedCategories: exists
          ? prev.allowedCategories.filter((id) => id !== catId)
          : [...prev.allowedCategories, catId],
      };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    const payload = {
      jewellerName: form.jewellerName.trim(),
      ownerName: form.ownerName.trim(),
      mobile: form.mobile.trim(),
      city: form.city.trim(),
      allowedCategories: form.allowedCategories,
      allowedTouches: form.touchesInput
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n >= 0),
      status: form.status,
      notes: form.notes.trim(),
    };

    try {
      if (editingId) {
        await api.put(`/jewellers/${editingId}`, payload);
        setSuccess('Jeweller updated successfully.');
      } else {
        await api.post('/jewellers', payload);
        setSuccess('Jeweller added successfully.');
      }
      setModalOpen(false);
      await loadJewellers();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to save jeweller.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (j) => {
    const nextStatus = j.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await api.patch(`/jewellers/${j._id}/status`, { status: nextStatus });
      setSuccess(`${j.jewellerName} marked as ${nextStatus}.`);
      await loadJewellers();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update status.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Jeweller List</h1>
          <p className="text-sm text-stone-500">
            Manage wholesale jewellers and click Create Bill to start QR billing.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800"
        >
          <Plus className="h-4 w-4" />
          Add Jeweller
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadJewellers();
        }}
        className="flex flex-wrap gap-2"
      >
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Jeweller Name, Owner, Mobile, City..."
            className="w-full rounded-lg border border-stone-300 py-2 pl-9 pr-3 text-sm focus:border-amber-600 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            loadJewellers(query, e.target.value);
          }}
          className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
        >
          <option value="">All Status</option>
          <option value="Active">Active Only</option>
          <option value="Inactive">Inactive Only</option>
        </select>
        <button
          type="submit"
          className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-white hover:bg-stone-900"
        >
          Search
        </button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-600">
            <tr>
              <th className="px-4 py-3">Sr. No.</th>
              <th className="px-4 py-3">Jeweller Name</th>
              <th className="px-4 py-3">Owner Name</th>
              <th className="px-4 py-3">Mobile</th>
              <th className="px-4 py-3">City</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-stone-500">
                  Loading jewellers...
                </td>
              </tr>
            ) : jewellers.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-stone-500">
                  No jewellers found. Click &quot;Add Jeweller&quot; to register one.
                </td>
              </tr>
            ) : (
              jewellers.map((j, idx) => (
                <tr key={j._id} className="hover:bg-stone-50">
                  <td className="px-4 py-3 text-stone-600">{idx + 1}</td>
                  <td className="px-4 py-3 font-semibold text-stone-900">
                    {j.jewellerName}
                  </td>
                  <td className="px-4 py-3 text-stone-700">{j.ownerName}</td>
                  <td className="px-4 py-3 text-stone-700">{j.mobile}</td>
                  <td className="px-4 py-3 text-stone-700">{j.city}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        j.status === 'Active'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      {j.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      {j.status === 'Active' && (
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/billing/create/${j._id}`)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
                        >
                          <FilePlus2 className="h-3.5 w-3.5" />
                          Create Bill
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(j)}
                        className="rounded-lg border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-100"
                        title="Edit Jeweller"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(j)}
                        className="rounded-lg border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-100"
                        title={j.status === 'Active' ? 'Deactivate' : 'Activate'}
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Jeweller Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-stone-900">
                {editingId ? 'Edit Jeweller' : 'Add Jeweller'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    Jeweller Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.jewellerName}
                    onChange={(e) => setForm({ ...form, jewellerName: e.target.value })}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    Owner Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.ownerName}
                    onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    Owner Mobile Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    City *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Touch Configuration (comma separated, e.g. 4.5, 5.0)
                </label>
                <input
                  type="text"
                  value={form.touchesInput}
                  onChange={(e) => setForm({ ...form, touchesInput: e.target.value })}
                  placeholder="4.5, 5.0"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-stone-700">
                  Allowed Jewellery Categories
                </label>
                <div className="flex flex-wrap gap-2 rounded-lg border border-stone-200 bg-stone-50 p-3">
                  {categories.map((cat) => {
                    const checked = form.allowedCategories.includes(cat._id);
                    return (
                      <label
                        key={cat._id}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                          checked
                            ? 'border-amber-600 bg-amber-50 text-amber-800'
                            : 'border-stone-300 bg-white text-stone-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={checked}
                          onChange={() => toggleCategory(cat._id)}
                        />
                        {cat.name}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingId ? 'Update Jeweller' : 'Save Jeweller'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
