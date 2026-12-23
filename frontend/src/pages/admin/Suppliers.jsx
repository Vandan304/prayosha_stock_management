import { useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import api from '../../services/api';

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState([]);
  const [q, setQ] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    name: '',
    mobile: '',
    businessName: '',
    gstNumber: '',
    city: '',
    state: '',
  });

  const loadSuppliers = async (search = q) => {
    setLoading(true);
    setError('');
    try {
      const params = { limit: 50 };
      if (search.trim()) params.q = search.trim();
      const res = await api.get('/suppliers', { params });
      setSuppliers(res.data.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load suppliers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const res = await api.post('/suppliers', form);
      setSuccess(`Supplier ${res.data.data.supplierCode} added.`);
      setForm({ name: '', mobile: '', businessName: '', gstNumber: '', city: '', state: '' });
      setShowAdd(false);
      loadSuppliers('');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to add supplier.');
    }
  };

  const toggleActive = async (sup) => {
    try {
      await api.put(`/suppliers/${sup._id}`, { isActive: !sup.isActive });
      loadSuppliers(q);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update supplier.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Suppliers</h1>
          <p className="text-sm text-stone-500">Manage jewellery suppliers and purchase balances.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800"
        >
          <Plus className="h-4 w-4" /> Add Supplier
        </button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {success && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{success}</div>}

      {showAdd && (
        <form onSubmit={handleCreate} className="grid gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:grid-cols-3">
          <input required placeholder="Supplier Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-lg border border-stone-300 px-3 py-2 text-sm" />
          <input required placeholder="Mobile Number *" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="rounded-lg border border-stone-300 px-3 py-2 text-sm" />
          <input placeholder="Business Name" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className="rounded-lg border border-stone-300 px-3 py-2 text-sm" />
          <input placeholder="GST Number (optional)" value={form.gstNumber} onChange={(e) => setForm({ ...form, gstNumber: e.target.value })} className="rounded-lg border border-stone-300 px-3 py-2 text-sm uppercase" />
          <input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="rounded-lg border border-stone-300 px-3 py-2 text-sm" />
          <button type="submit" className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-white hover:bg-stone-900">
            Save Supplier
          </button>
        </form>
      )}

      <form onSubmit={(e) => { e.preventDefault(); loadSuppliers(q); }} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search supplier name, code, mobile, or city..." className="w-full rounded-lg border border-stone-300 py-2 pl-9 pr-3 text-sm" />
        </div>
        <button type="submit" className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-white">Search</button>
      </form>

      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Supplier Name</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">Total Value</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-stone-500">Loading...</td></tr>
              ) : suppliers.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-stone-400">No suppliers registered yet.</td></tr>
              ) : (
                suppliers.map((sup) => (
                  <tr key={sup._id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-semibold text-amber-800">{sup.supplierCode}</td>
                    <td className="px-4 py-3 font-medium">{sup.name}</td>
                    <td className="px-4 py-3">{sup.mobile}</td>
                    <td className="px-4 py-3 text-stone-600">{sup.city || '—'}</td>
                    <td className="px-4 py-3">₹{Number(sup.totalPurchaseValue || 0).toFixed(2)}</td>
                    <td className="px-4 py-3 font-medium text-red-700">₹{Number(sup.outstandingBalance || 0).toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${sup.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-500'}`}>
                        {sup.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => toggleActive(sup)} className="text-xs font-medium text-amber-700 hover:underline">
                        {sup.isActive ? 'Deactivate' : 'Activate'}
                      </button>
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
