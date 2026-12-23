import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { fetchCategories } from '../../services/categoryService';

const PURITIES = ['18K', '19K', '20K', '21K', '22K', '23K'];
const emptyRow = () => ({ category: '', size: '', grossWeight: '', netWeight: '', purity: '22K', purchaseRate: '' });

export default function Purchases() {
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [supplierId, setSupplierId] = useState('');
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState('');
  const [gstRate, setGstRate] = useState('0');
  const [rows, setRows] = useState([emptyRow()]);

  const loadAll = async () => {
    try {
      const [purRes, supRes, cats] = await Promise.all([
        api.get('/purchases', { params: { limit: 50 } }),
        api.get('/suppliers', { params: { isActive: true, limit: 100 } }),
        fetchCategories({ isActive: true }),
      ]);
      setPurchases(purRes.data.data || []);
      setSuppliers(supRes.data.data || []);
      setCategories(cats || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load purchases.');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreatePurchase = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const res = await api.post('/purchases', {
        supplierId,
        supplierInvoiceNumber,
        gstRate: Number(gstRate) || 0,
        items: rows.map((r) => ({
          ...r,
          grossWeight: Number(r.grossWeight),
          netWeight: Number(r.netWeight),
          purchaseRate: Number(r.purchaseRate),
          rateUnit: 'per_gram',
          weightBasis: 'net',
        })),
      });
      setSuccess(`Purchase ${res.data.data.purchaseNumber} created with ${res.data.data.items.length} stock item(s).`);
      setRows([emptyRow()]);
      setSupplierInvoiceNumber('');
      setShowNew(false);
      loadAll();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to create purchase.');
    }
  };

  const handlePayBalance = async (p) => {
    const amountStr = window.prompt(`Enter payment amount for ${p.purchaseNumber} (Balance: ₹${p.balanceDue}):`, String(p.balanceDue));
    if (!amountStr) return;
    try {
      await api.post(`/purchases/${p._id}/payments`, { amount: Number(amountStr), paymentMethod: 'Bank Transfer' });
      setSuccess(`Payment recorded for ${p.purchaseNumber}.`);
      loadAll();
    } catch (err) {
      setError(err?.response?.data?.message || 'Payment failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Purchases</h1>
          <p className="text-sm text-stone-500">Multi-item jewellery purchases with automatic stock &amp; QR creation.</p>
        </div>
        <button type="button" onClick={() => setShowNew(!showNew)} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800">
          <Plus className="h-4 w-4" /> New Purchase
        </button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {success && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{success}</div>}

      {showNew && (
        <form onSubmit={handleCreatePurchase} className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="grid gap-3 sm:grid-cols-3">
            <select required value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="rounded-lg border border-stone-300 px-3 py-2 text-sm">
              <option value="">Select Supplier *</option>
              {suppliers.map((s) => (
                <option key={s._id} value={s._id}>{s.name} ({s.supplierCode})</option>
              ))}
            </select>
            <input placeholder="Supplier Invoice No." value={supplierInvoiceNumber} onChange={(e) => setSupplierInvoiceNumber(e.target.value)} className="rounded-lg border border-stone-300 px-3 py-2 text-sm" />
            <input type="number" step="0.01" min="0" placeholder="GST % (optional)" value={gstRate} onChange={(e) => setGstRate(e.target.value)} className="rounded-lg border border-stone-300 px-3 py-2 text-sm" />
          </div>

          <div className="space-y-2">
            {rows.map((row, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-7">
                <select required value={row.category} onChange={(e) => { const n = [...rows]; n[idx].category = e.target.value; setRows(n); }} className="rounded border border-stone-300 px-2 py-1.5 text-xs sm:col-span-2">
                  <option value="">Category *</option>
                  {categories.map((c) => <option key={c._id} value={c._id}>{c.name} ({c.prefix})</option>)}
                </select>
                <input type="number" step="0.001" required placeholder="Gross (g)" value={row.grossWeight} onChange={(e) => { const n = [...rows]; n[idx].grossWeight = e.target.value; setRows(n); }} className="rounded border border-stone-300 px-2 py-1.5 text-xs" />
                <input type="number" step="0.001" required placeholder="Net (g)" value={row.netWeight} onChange={(e) => { const n = [...rows]; n[idx].netWeight = e.target.value; setRows(n); }} className="rounded border border-stone-300 px-2 py-1.5 text-xs" />
                <select value={row.purity} onChange={(e) => { const n = [...rows]; n[idx].purity = e.target.value; setRows(n); }} className="rounded border border-stone-300 px-2 py-1.5 text-xs">
                  {PURITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
                <input type="number" step="0.01" required placeholder="Rate / g (₹)" value={row.purchaseRate} onChange={(e) => { const n = [...rows]; n[idx].purchaseRate = e.target.value; setRows(n); }} className="rounded border border-stone-300 px-2 py-1.5 text-xs" />
                <button type="button" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, i) => i !== idx))} className="inline-flex items-center justify-center rounded border border-stone-300 text-red-600 disabled:opacity-30">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-between">
            <button type="button" onClick={() => setRows([...rows, emptyRow()])} className="text-xs font-medium text-amber-700 hover:underline">
              + Add Another Item
            </button>
            <button type="submit" className="rounded-lg bg-amber-700 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-800">
              Save Purchase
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
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Total (₹)</th>
                <th className="px-4 py-3">Paid (₹)</th>
                <th className="px-4 py-3">Balance (₹)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {purchases.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-stone-400">No purchases recorded yet.</td></tr>
              ) : (
                purchases.map((p) => (
                  <tr key={p._id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-semibold text-amber-800">{p.purchaseNumber}</td>
                    <td className="px-4 py-3">{p.supplierNameSnapshot}</td>
                    <td className="px-4 py-3">{p.items?.length || 0}</td>
                    <td className="px-4 py-3">₹{Number(p.totalAmount).toFixed(2)}</td>
                    <td className="px-4 py-3 text-emerald-700">₹{Number(p.amountPaid).toFixed(2)}</td>
                    <td className="px-4 py-3 text-red-700">₹{Number(p.balanceDue).toFixed(2)}</td>
                    <td className="px-4 py-3 text-xs font-medium">{p.paymentStatus}</td>
                    <td className="px-4 py-3 text-right">
                      {p.balanceDue > 0 && (
                        <button type="button" onClick={() => handlePayBalance(p)} className="text-xs font-medium text-amber-700 hover:underline">
                          Record Payment
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
