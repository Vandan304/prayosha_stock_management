import { useEffect, useState } from 'react';
import { ShoppingBag, RotateCcw, AlertCircle, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';

export default function Sales() {
  const [tab, setTab] = useState('sales');
  const [sales, setSales] = useState([]);
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [saleForm, setSaleForm] = useState({
    objectId: '',
    sellingPrice: '',
    customerName: '',
    customerMobile: '',
    invoiceRef: '',
    notes: '',
  });

  const [returnForm, setReturnForm] = useState({
    objectId: '',
    reason: '',
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [salesRes, retRes] = await Promise.all([
        api.get('/sales', { params: { limit: 50 } }),
        api.get('/sales/returns', { params: { limit: 50 } }),
      ]);
      setSales(salesRes.data.data || []);
      setReturns(retRes.data.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load sales data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRecordSale = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const res = await api.post('/sales', {
        objectId: saleForm.objectId.trim().toUpperCase(),
        sellingPrice: Number(saleForm.sellingPrice),
        customerName: saleForm.customerName.trim(),
        customerMobile: saleForm.customerMobile.trim(),
        invoiceRef: saleForm.invoiceRef.trim(),
        notes: saleForm.notes.trim(),
      });
      setSuccess(`Sale ${res.data.data.saleId} recorded for ${res.data.data.objectId}.`);
      setSaleForm({
        objectId: '',
        sellingPrice: '',
        customerName: '',
        customerMobile: '',
        invoiceRef: '',
        notes: '',
      });
      loadData();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to record sale.');
    }
  };

  const handleRecordReturn = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const res = await api.post('/sales/returns', {
        objectId: returnForm.objectId.trim().toUpperCase(),
        reason: returnForm.reason.trim(),
        notes: returnForm.notes.trim(),
      });
      setSuccess(`Return ${res.data.data.returnId} processed for ${res.data.data.objectId}.`);
      setReturnForm({ objectId: '', reason: '', notes: '' });
      loadData();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to process return.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Sales &amp; Returns</h1>
        <p className="text-sm text-stone-500">
          Record jewellery stock-out sales and process returns safely without deleting sale history.
        </p>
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

      <div className="flex gap-2 border-b border-stone-200">
        <button
          type="button"
          onClick={() => setTab('sales')}
          className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2 text-sm font-medium ${
            tab === 'sales'
              ? 'border-amber-700 text-amber-800'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          <ShoppingBag className="h-4 w-4" /> Record Sale ({sales.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('returns')}
          className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2 text-sm font-medium ${
            tab === 'returns'
              ? 'border-amber-700 text-amber-800'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          <RotateCcw className="h-4 w-4" /> Sales Returns ({returns.length})
        </button>
      </div>

      {tab === 'sales' ? (
        <div className="space-y-6">
          <form
            onSubmit={handleRecordSale}
            className="grid gap-3 rounded-xl border border-stone-200 bg-white p-5 shadow-sm sm:grid-cols-3"
          >
            <input
              type="text"
              required
              value={saleForm.objectId}
              onChange={(e) => setSaleForm({ ...saleForm, objectId: e.target.value })}
              placeholder="Object ID (e.g. LR-0001) *"
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm uppercase"
            />
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={saleForm.sellingPrice}
              onChange={(e) => setSaleForm({ ...saleForm, sellingPrice: e.target.value })}
              placeholder="Selling Price (₹) *"
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={saleForm.invoiceRef}
              onChange={(e) => setSaleForm({ ...saleForm, invoiceRef: e.target.value })}
              placeholder="Invoice / Ref No. (optional)"
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={saleForm.customerName}
              onChange={(e) => setSaleForm({ ...saleForm, customerName: e.target.value })}
              placeholder="Customer Name (optional)"
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={saleForm.customerMobile}
              onChange={(e) => setSaleForm({ ...saleForm, customerMobile: e.target.value })}
              placeholder="Customer Mobile (optional)"
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800"
            >
              Confirm Sale
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Sale ID</th>
                    <th className="px-4 py-3">Object ID</th>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3">Price (₹)</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {loading ? (
                    <tr><td colSpan={7} className="px-4 py-8 text-center text-stone-500">Loading...</td></tr>
                  ) : sales.length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-8 text-center text-stone-400">No sales recorded yet.</td></tr>
                  ) : (
                    sales.map((s) => (
                      <tr key={s._id} className="hover:bg-stone-50">
                        <td className="px-4 py-3 font-semibold text-amber-800">{s.saleId}</td>
                        <td className="px-4 py-3 font-semibold">{s.objectId}</td>
                        <td className="px-4 py-3">{s.objectName}</td>
                        <td className="px-4 py-3">₹{Number(s.sellingPrice).toFixed(2)}</td>
                        <td className="px-4 py-3 text-stone-600">{s.customerName || '—'}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${s.isReturned ? 'bg-stone-100 text-stone-600' : 'bg-emerald-50 text-emerald-700'}`}>
                            {s.isReturned ? 'Returned' : 'Sold'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-stone-500">
                          {new Date(s.saleDate).toLocaleDateString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <form
            onSubmit={handleRecordReturn}
            className="grid gap-3 rounded-xl border border-stone-200 bg-white p-5 shadow-sm sm:grid-cols-3"
          >
            <input
              type="text"
              required
              value={returnForm.objectId}
              onChange={(e) => setReturnForm({ ...returnForm, objectId: e.target.value })}
              placeholder="Sold Object ID (e.g. LR-0001) *"
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm uppercase"
            />
            <input
              type="text"
              required
              value={returnForm.reason}
              onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}
              placeholder="Return Reason *"
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-900"
            >
              Process Return
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Return ID</th>
                    <th className="px-4 py-3">Object ID</th>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {loading ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-stone-500">Loading...</td></tr>
                  ) : returns.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-stone-400">No returns processed yet.</td></tr>
                  ) : (
                    returns.map((r) => (
                      <tr key={r._id} className="hover:bg-stone-50">
                        <td className="px-4 py-3 font-semibold text-amber-800">{r.returnId}</td>
                        <td className="px-4 py-3 font-semibold">{r.objectId}</td>
                        <td className="px-4 py-3">{r.objectName}</td>
                        <td className="px-4 py-3 text-stone-600">{r.reason}</td>
                        <td className="px-4 py-3 text-xs text-stone-500">
                          {new Date(r.returnDate).toLocaleDateString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
