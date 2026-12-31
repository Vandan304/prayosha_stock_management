import { useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Trash2, X } from 'lucide-react';
import api from '../../services/api';

const round3 = (v) => Number((Number(v) || 0).toFixed(3));

const getPurchaseGross = (p) => Number(p?.grossWeight ?? p?.totalGrossWeight ?? 0);
const getPurchaseNet = (p) => Number(p?.netWeight ?? p?.totalNetWeight ?? 0);
const getPurchaseLess = (p) => {
  if (p?.lessWeight !== undefined && p?.lessWeight !== null) return Number(p.lessWeight);
  if (p?.totalLessWeight !== undefined && p?.totalLessWeight !== null) return Number(p.totalLessWeight);
  return round3(Math.max(0, getPurchaseGross(p) - getPurchaseNet(p)));
};
const formatFineRate = (rate) => {
  if (rate === undefined || rate === null || rate === '') return '-';
  const num = Number(rate);
  if (!Number.isFinite(num)) return '-';
  return num.toFixed(2);
};

const todayInput = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const toDateInput = (value) => {
  if (!value) return todayInput();
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return todayInput();
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
};

const emptyForm = () => ({
  supplierId: '',
  purchaseDate: todayInput(),
  supplierInvoiceNumber: '',
  gstRate: '',
  grossWeight: '',
  netWeight: '',
  wst: '',
  fineRate: '',
});

export default function Purchases() {
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewingPurchase, setViewingPurchase] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const loadPurchases = async () => {
    try {
      const [purRes, supRes] = await Promise.all([
        api.get('/purchases', { params: { limit: 50 } }),
        api.get('/suppliers', { params: { isActive: true, limit: 100 } }),
      ]);
      setPurchases(purRes.data.data || []);
      setSuppliers(supRes.data.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load purchases.');
    }
  };

  useEffect(() => {
    loadPurchases();
  }, []);

  const computedLessWeight = useMemo(() => {
    const gw = Number(form.grossWeight);
    const nw = Number(form.netWeight);
    if (!Number.isFinite(gw) || !Number.isFinite(nw) || form.grossWeight === '' || form.netWeight === '') {
      return null;
    }
    if (nw > gw) return null;
    return round3(Math.max(0, gw - nw));
  }, [form.grossWeight, form.netWeight]);

  const computedFineWeight = useMemo(() => {
    const nw = Number(form.netWeight);
    const wst = form.wst === '' ? 0 : Number(form.wst);
    if (!Number.isFinite(nw) || nw <= 0 || !Number.isFinite(wst) || wst < 0) {
      return 0;
    }
    return round3((nw * wst) / 100);
  }, [form.netWeight, form.wst]);

  const resetForm = () => {
    setForm(emptyForm());
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const gw = Number(form.grossWeight);
    const nw = Number(form.netWeight);
    if (form.grossWeight === '' || !Number.isFinite(gw) || gw <= 0) {
      setError('Gross Weight (G) is required and must be greater than zero.');
      return;
    }
    if (form.netWeight === '' || !Number.isFinite(nw) || nw <= 0) {
      setError('Net Weight (G) is required and must be greater than zero.');
      return;
    }
    if (nw > gw) {
      setError('Net Weight (G) cannot be greater than Gross Weight (G).');
      return;
    }

    let wstPayload = 0;
    if (String(form.wst).trim() !== '') {
      const wstVal = Number(form.wst);
      if (!Number.isFinite(wstVal) || wstVal < 0) {
        setError('Wst must be a valid non-negative number.');
        return;
      }
      wstPayload = round3(wstVal);
    }

    let fineRatePayload = null;
    if (String(form.fineRate).trim() !== '') {
      const fr = Number(form.fineRate);
      if (!Number.isFinite(fr) || fr < 0) {
        setError('Rate must be a valid non-negative number.');
        return;
      }
      fineRatePayload = Number(fr.toFixed(2));
    }

    let gstRatePayload = 0;
    if (String(form.gstRate).trim() !== '') {
      const gst = Number(form.gstRate);
      if (!Number.isFinite(gst) || gst < 0) {
        setError('GST % must be a valid non-negative number.');
        return;
      }
      gstRatePayload = Number(gst.toFixed(2));
    }

    setSaving(true);
    try {
      const payload = {
        supplierId: form.supplierId || null,
        purchaseDate: form.purchaseDate || todayInput(),
        supplierInvoiceNumber: String(form.supplierInvoiceNumber || '').trim(),
        gstRate: gstRatePayload,
        grossWeight: round3(gw),
        netWeight: round3(nw),
        wst: wstPayload,
        fineRate: fineRatePayload,
      };
      if (editingId) {
        const res = await api.put(`/purchases/${editingId}`, payload);
        setSuccess(`Purchase ${res.data.data.purchaseNumber} updated successfully.`);
      } else {
        const res = await api.post('/purchases', payload);
        setSuccess(`Purchase ${res.data.data.purchaseNumber} saved successfully.`);
      }
      resetForm();
      loadPurchases();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to save purchase.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (p) => {
    setError('');
    setSuccess('');
    setEditingId(p._id);
    setForm({
      supplierId: p.supplier?._id || p.supplier || '',
      purchaseDate: toDateInput(p.purchaseDate || p.createdAt),
      supplierInvoiceNumber: p.supplierInvoiceNumber || '',
      gstRate: p.gstRate !== undefined && p.gstRate !== null && Number(p.gstRate) > 0 ? String(p.gstRate) : '',
      grossWeight: String(getPurchaseGross(p)),
      netWeight: String(getPurchaseNet(p)),
      wst: p.wst !== undefined && p.wst !== null && Number(p.wst) > 0 ? String(p.wst) : '',
      fineRate: p.fineRate !== undefined && p.fineRate !== null ? String(p.fineRate) : '',
    });
    setShowForm(true);
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete purchase ${p.purchaseNumber}?`)) return;
    setError('');
    setSuccess('');
    try {
      await api.delete(`/purchases/${p._id}`);
      setSuccess(`Purchase ${p.purchaseNumber} deleted.`);
      if (viewingPurchase?._id === p._id) setViewingPurchase(null);
      loadPurchases();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to delete purchase.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Purchases</h1>
          <p className="text-sm text-stone-500">Record purchases with Gross Weight, Net Weight, automatic Less Weight, and optional Fine Rate.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showForm && !editingId) {
              resetForm();
            } else {
              setEditingId(null);
              setForm(emptyForm());
              setShowForm(true);
            }
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800"
        >
          <Plus className="h-4 w-4" /> New Purchase
        </button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {success && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{success}</div>}

      {showForm && (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-900">{editingId ? 'Edit Purchase' : 'Add Purchase'}</h2>
            <button type="button" onClick={resetForm} className="rounded p-1 hover:bg-stone-100">
              <X className="h-4 w-4 text-stone-500" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">Purchase Date *</label>
              <input
                type="date"
                required
                value={form.purchaseDate}
                onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">Supplier</label>
              <select
                value={form.supplierId}
                onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              >
                <option value="">Select Supplier</option>
                {suppliers.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.supplierCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">Supplier Invoice No.</label>
              <input
                type="text"
                placeholder="e.g., INV-101"
                value={form.supplierInvoiceNumber}
                onChange={(e) => setForm({ ...form, supplierInvoiceNumber: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">GST % (Optional)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Optional"
                value={form.gstRate}
                onChange={(e) => setForm({ ...form, gstRate: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-6">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">Gross Weight (G) *</label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                required
                placeholder="e.g., 100.000"
                value={form.grossWeight}
                onChange={(e) => setForm({ ...form, grossWeight: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">Net Weight (G) *</label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                required
                placeholder="e.g., 95.000"
                value={form.netWeight}
                onChange={(e) => setForm({ ...form, netWeight: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">Less Weight (G)</label>
              <div className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-semibold text-stone-700">
                {computedLessWeight !== null ? computedLessWeight.toFixed(3) : '-'}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">Wst (%)</label>
              <input
                type="number"
                step="0.001"
                min="0"
                placeholder="e.g., 92.000"
                value={form.wst}
                onChange={(e) => setForm({ ...form, wst: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">Fine (G) (Auto)</label>
              <div className="w-full rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-900">
                {computedFineWeight.toFixed(3)}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">Rate / Charges (Optional)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Optional"
                value={form.fineRate}
                onChange={(e) => setForm({ ...form, fineRate: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={resetForm} className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-amber-700 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-800 disabled:opacity-60">
              {saving ? 'Saving...' : editingId ? 'Update Purchase' : 'Save Purchase'}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Purchase #</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3 text-right">GST %</th>
                <th className="px-4 py-3 text-right">Gross Weight (G)</th>
                <th className="px-4 py-3 text-right">Net Weight (G)</th>
                <th className="px-4 py-3 text-right">Less Weight (G)</th>
                <th className="px-4 py-3 text-right">Wst</th>
                <th className="px-4 py-3 text-right">Fine (G)</th>
                <th className="px-4 py-3 text-right">Rate</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {purchases.length === 0 ? (
                <tr><td colSpan={11} className="px-4 py-8 text-center text-stone-400">No purchases recorded yet.</td></tr>
              ) : (
                purchases.map((p) => (
                  <tr key={p._id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-semibold text-amber-800">{p.purchaseNumber}</td>
                    <td className="px-4 py-3 text-stone-700">{p.supplierNameSnapshot || '-'}</td>
                    <td className="px-4 py-3 text-stone-600">{p.supplierInvoiceNumber || '-'}</td>
                    <td className="px-4 py-3 text-right">{Number(p.gstRate) > 0 ? `${Number(p.gstRate).toFixed(2)}%` : '-'}</td>
                    <td className="px-4 py-3 text-right">{getPurchaseGross(p).toFixed(3)}</td>
                    <td className="px-4 py-3 text-right">{getPurchaseNet(p).toFixed(3)}</td>
                    <td className="px-4 py-3 text-right font-medium">{getPurchaseLess(p).toFixed(3)}</td>
                    <td className="px-4 py-3 text-right">{Number(p.wst) > 0 ? Number(p.wst).toFixed(3) : '-'}</td>
                    <td className="px-4 py-3 text-right font-semibold text-amber-800">{Number(p.fineWeight || 0).toFixed(3)}</td>
                    <td className="px-4 py-3 text-right">{formatFineRate(p.fineRate)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button type="button" onClick={() => setViewingPurchase(p)} className="text-stone-600 hover:text-amber-700" title="View Details">
                          <Eye className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => handleEdit(p)} className="text-amber-700 hover:text-amber-900" title="Edit">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => handleDelete(p)} className="text-red-600 hover:text-red-800" title="Delete">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {viewingPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">Purchase Details — {viewingPurchase.purchaseNumber}</h3>
              <button type="button" onClick={() => setViewingPurchase(null)} className="rounded p-1 hover:bg-stone-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between border-b border-stone-100 py-1.5">
                <span className="text-stone-500">Date</span>
                <span className="font-medium text-stone-900">{viewingPurchase.purchaseDate ? new Date(viewingPurchase.purchaseDate).toLocaleDateString() : '-'}</span>
              </div>
              <div className="flex justify-between border-b border-stone-100 py-1.5">
                <span className="text-stone-500">Supplier</span>
                <span className="font-medium text-stone-900">{viewingPurchase.supplierNameSnapshot || '-'}</span>
              </div>
              <div className="flex justify-between border-b border-stone-100 py-1.5">
                <span className="text-stone-500">Supplier Invoice No.</span>
                <span className="font-medium text-stone-900">{viewingPurchase.supplierInvoiceNumber || '-'}</span>
              </div>
              <div className="flex justify-between border-b border-stone-100 py-1.5">
                <span className="text-stone-500">GST %</span>
                <span className="font-medium text-stone-900">{Number(viewingPurchase.gstRate) > 0 ? `${Number(viewingPurchase.gstRate).toFixed(2)}%` : '-'}</span>
              </div>
              <div className="flex justify-between border-b border-stone-100 py-1.5">
                <span className="text-stone-500">Gross Weight (G)</span>
                <span className="font-medium text-stone-900">{getPurchaseGross(viewingPurchase).toFixed(3)}</span>
              </div>
              <div className="flex justify-between border-b border-stone-100 py-1.5">
                <span className="text-stone-500">Net Weight (G)</span>
                <span className="font-medium text-stone-900">{getPurchaseNet(viewingPurchase).toFixed(3)}</span>
              </div>
              <div className="flex justify-between border-b border-stone-100 py-1.5">
                <span className="text-stone-500">Less Weight (G)</span>
                <span className="font-semibold text-amber-800">{getPurchaseLess(viewingPurchase).toFixed(3)}</span>
              </div>
              <div className="flex justify-between border-b border-stone-100 py-1.5">
                <span className="text-stone-500">Wst</span>
                <span className="font-medium text-stone-900">{Number(viewingPurchase.wst) > 0 ? Number(viewingPurchase.wst).toFixed(3) : '-'}</span>
              </div>
              <div className="flex justify-between border-b border-stone-100 py-1.5">
                <span className="text-stone-500">Fine (G)</span>
                <span className="font-semibold text-amber-800">{Number(viewingPurchase.fineWeight || 0).toFixed(3)}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-stone-500">Rate / Charges</span>
                <span className="font-medium text-stone-900">{formatFineRate(viewingPurchase.fineRate)}</span>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const p = viewingPurchase;
                  setViewingPurchase(null);
                  handleEdit(p);
                }}
                className="rounded-lg border border-amber-700 px-4 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-50"
              >
                Edit
              </button>
              <button type="button" onClick={() => setViewingPurchase(null)} className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
