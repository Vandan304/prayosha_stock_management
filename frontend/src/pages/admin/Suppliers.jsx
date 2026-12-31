import { useEffect, useState } from 'react';
import { Eye, Plus, Search, X } from 'lucide-react';
import api from '../../services/api';

const formatGoldBalanceCell = (balance) => {
  const num = Number(balance || 0);
  if (num > 0) return { text: num.toFixed(3), cls: 'text-emerald-700 font-semibold' };
  if (num < 0) return { text: `DEBIT ${Math.abs(num).toFixed(3)}`, cls: 'text-amber-700 font-semibold' };
  return { text: '0.000', cls: 'text-stone-600' };
};

const todayInput = () => new Date().toISOString().slice(0, 10);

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
    openingGoldBalance: '',
  });

  // Supplier Details & Gold Balance modal state
  const [selectedSupplierId, setSelectedSupplierId] = useState(null);
  const [details, setDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  // Give Fine modal state
  const [showGiveFine, setShowGiveFine] = useState(false);
  const [confirmingGiveFine, setConfirmingGiveFine] = useState(false);
  const [giveFineSaving, setGiveFineSaving] = useState(false);
  const [giveFineError, setGiveFineError] = useState('');
  const [giveFineForm, setGiveFineForm] = useState({
    paymentMode: 'FINE',
    fineWeight: '',
    todaysRate: '',
    rateCutAmount: '',
    transactionDate: todayInput(),
    notes: '',
  });

  const round3 = (v) => Number((Number(v) || 0).toFixed(3));
  const computedRateCutWeight = (() => {
    const r = Number(giveFineForm.todaysRate);
    const a = Number(giveFineForm.rateCutAmount);
    if (!Number.isFinite(r) || r <= 0 || !Number.isFinite(a) || a <= 0) return 0;
    return round3((a * 10) / r);
  })();
  const computedTotalFineGiven = (() => {
    const fw = Number(giveFineForm.fineWeight);
    const validFw = Number.isFinite(fw) && fw > 0 ? round3(fw) : 0;
    if (giveFineForm.paymentMode === 'FINE') return validFw;
    if (giveFineForm.paymentMode === 'RATE_CUT') return computedRateCutWeight;
    return round3(validFw + computedRateCutWeight);
  })();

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

  const loadSupplierDetails = async (supplierId) => {
    setSelectedSupplierId(supplierId);
    setDetailsLoading(true);
    setError('');
    try {
      const res = await api.get(`/suppliers/${supplierId}/gold-balance`);
      setDetails(res.data.data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load supplier details.');
      setSelectedSupplierId(null);
    } finally {
      setDetailsLoading(false);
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
      const payload = {
        ...form,
        openingGoldBalance: form.openingGoldBalance === '' ? 0 : Number(form.openingGoldBalance),
      };
      const res = await api.post('/suppliers', payload);
      setSuccess(`Supplier ${res.data.data.supplierCode} added.`);
      setForm({ name: '', mobile: '', businessName: '', gstNumber: '', city: '', openingGoldBalance: '' });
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

  const openGiveFineModal = () => {
    setGiveFineError('');
    setConfirmingGiveFine(false);
    setGiveFineForm({
      paymentMode: 'FINE',
      fineWeight: '',
      todaysRate: '',
      rateCutAmount: '',
      transactionDate: todayInput(),
      notes: '',
    });
    setShowGiveFine(true);
  };

  const handlePrepareGiveFine = (e) => {
    e.preventDefault();
    setGiveFineError('');
    const mode = giveFineForm.paymentMode;
    if (mode === 'FINE' || mode === 'BOTH') {
      const fw = Number(giveFineForm.fineWeight);
      if (giveFineForm.fineWeight === '' || !Number.isFinite(fw) || fw <= 0) {
        setGiveFineError('Fine Weight (G) must be a number greater than zero.');
        return;
      }
    }
    if (mode === 'RATE_CUT' || mode === 'BOTH') {
      const r = Number(giveFineForm.todaysRate);
      const a = Number(giveFineForm.rateCutAmount);
      if (giveFineForm.todaysRate === '' || !Number.isFinite(r) || r <= 0) {
        setGiveFineError("Today's Gold Rate (₹) must be a number greater than zero.");
        return;
      }
      if (giveFineForm.rateCutAmount === '' || !Number.isFinite(a) || a <= 0) {
        setGiveFineError('Rate Cut Amount (₹) must be a number greater than zero.');
        return;
      }
    }
    setConfirmingGiveFine(true);
  };

  const handleConfirmGiveFine = async () => {
    if (!selectedSupplierId || giveFineSaving) return;
    setGiveFineSaving(true);
    setGiveFineError('');
    try {
      const mode = giveFineForm.paymentMode;
      const payload = {
        paymentMode: mode,
        transactionDate: giveFineForm.transactionDate,
        notes: giveFineForm.notes,
      };
      if (mode === 'FINE' || mode === 'BOTH') {
        payload.fineWeight = Number(giveFineForm.fineWeight);
      }
      if (mode === 'RATE_CUT' || mode === 'BOTH') {
        payload.todaysRate = Number(giveFineForm.todaysRate);
        payload.rateCutAmount = Number(giveFineForm.rateCutAmount);
      }
      const res = await api.post(`/suppliers/${selectedSupplierId}/give-fine`, payload);
      setDetails({
        supplier: res.data.data.supplier,
        summary: res.data.data.summary,
        ledger: res.data.data.ledger,
      });
      setShowGiveFine(false);
      setConfirmingGiveFine(false);
      setSuccess(`Recorded ${Number(res.data.data.transaction.fineWeight).toFixed(3)} G (${mode.replace('_', ' ')}) given to supplier.`);
      loadSuppliers(q);
    } catch (err) {
      setGiveFineError(err?.response?.data?.message || 'Failed to record fine given.');
    } finally {
      setGiveFineSaving(false);
    }
  };

  const summary = details?.summary;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Suppliers</h1>
          <p className="text-sm text-stone-500">Manage jewellery suppliers, gold balances, and fine transactions.</p>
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
          <input type="number" step="0.001" min="0" placeholder="Opening Fine (G) (optional)" value={form.openingGoldBalance} onChange={(e) => setForm({ ...form, openingGoldBalance: e.target.value })} className="rounded-lg border border-stone-300 px-3 py-2 text-sm" />
          <div className="sm:col-span-3 flex justify-end">
            <button type="submit" className="rounded-lg bg-stone-800 px-5 py-2 text-sm font-medium text-white hover:bg-stone-900">
              Save Supplier
            </button>
          </div>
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
                <th className="px-4 py-3 text-right">GOLD BAL. (G)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-stone-500">Loading...</td></tr>
              ) : suppliers.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-stone-400">No suppliers registered yet.</td></tr>
              ) : (
                suppliers.map((sup) => {
                  const gb = formatGoldBalanceCell(sup.goldBalance);
                  return (
                    <tr key={sup._id} className="hover:bg-stone-50">
                      <td className="px-4 py-3 font-semibold text-amber-800">{sup.supplierCode}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => loadSupplierDetails(sup._id)}
                          className="font-medium text-stone-900 hover:text-amber-700 hover:underline text-left"
                        >
                          {sup.name}
                        </button>
                      </td>
                      <td className="px-4 py-3">{sup.mobile}</td>
                      <td className="px-4 py-3 text-stone-600">{sup.city || '—'}</td>
                      <td className={`px-4 py-3 text-right ${gb.cls}`}>{gb.text}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${sup.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-500'}`}>
                          {sup.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-3">
                          <button type="button" onClick={() => loadSupplierDetails(sup._id)} className="inline-flex items-center gap-1 text-xs font-medium text-stone-700 hover:text-amber-700">
                            <Eye className="h-3.5 w-3.5" /> Gold Balance
                          </button>
                          <button type="button" onClick={() => toggleActive(sup)} className="text-xs font-medium text-amber-700 hover:underline">
                            {sup.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Supplier Details Modal */}
      {selectedSupplierId && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h2 className="text-xl font-bold text-stone-900">
                  {details?.supplier?.name || 'Supplier Details'}
                </h2>
                {details?.supplier && (
                  <p className="text-xs text-stone-500">
                    {details.supplier.supplierCode} · {details.supplier.mobile} {details.supplier.city ? `· ${details.supplier.city}` : ''}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => { setSelectedSupplierId(null); setDetails(null); }}
                className="rounded p-1 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailsLoading || !summary ? (
              <div className="py-10 text-center text-sm text-stone-500">Loading supplier gold balance...</div>
            ) : (
              <div className="space-y-6">
                {/* SUPPLIER GOLD BALANCE */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm font-bold uppercase tracking-wide text-stone-700">
                      SUPPLIER GOLD BALANCE
                    </h3>
                    <button
                      type="button"
                      onClick={openGiveFineModal}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-xs font-bold text-white hover:bg-amber-800"
                    >
                      <Plus className="h-3.5 w-3.5" /> GIVE FINE TO SUPPLIER
                    </button>
                  </div>

                  <div className="grid gap-3">
                    <div className={`rounded-xl border p-4 ${summary.balanceStatus === 'SUPPLIER_DEBIT' ? 'border-amber-300 bg-amber-50' : summary.balanceStatus === 'FINE_PAYABLE' ? 'border-emerald-300 bg-emerald-50' : 'border-stone-200 bg-stone-100'}`}>
                      <p className="text-[11px] font-medium uppercase text-stone-600">Current Gold Balance</p>
                      <p className="mt-1 text-2xl font-bold text-stone-900">
                        {summary.balanceStatus === 'SUPPLIER_DEBIT'
                          ? `${Math.abs(summary.currentGoldBalance).toFixed(3)} G`
                          : summary.balanceStatus === 'FINE_PAYABLE'
                            ? `${summary.currentGoldBalance.toFixed(3)} G`
                            : '0.000 G'}
                      </p>
                      <span className={`mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${summary.balanceStatus === 'SUPPLIER_DEBIT' ? 'bg-amber-200 text-amber-900' : summary.balanceStatus === 'FINE_PAYABLE' ? 'bg-emerald-200 text-emerald-900' : 'bg-stone-200 text-stone-700'}`}>
                        {summary.balanceStatus === 'SUPPLIER_DEBIT'
                          ? `SUPPLIER DEBIT: ${Math.abs(summary.currentGoldBalance).toFixed(3)} G`
                          : summary.balanceStatus === 'FINE_PAYABLE'
                            ? 'FINE PAYABLE'
                            : 'BALANCE SETTLED'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* SUPPLIER FINE LEDGER */}
                <div className="space-y-2">
                  <h3 className="text-sm font-bold uppercase tracking-wide text-stone-700">
                    SUPPLIER FINE LEDGER
                  </h3>
                  <div className="overflow-hidden rounded-xl border border-stone-200">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-stone-200 bg-stone-50 uppercase text-stone-500">
                          <tr>
                            <th className="px-3 py-2">Date</th>
                            <th className="px-3 py-2">Transaction Type</th>
                            <th className="px-3 py-2">Description</th>
                            <th className="px-3 py-2 text-right">Purchase Fine (G)</th>
                            <th className="px-3 py-2 text-right">Fine Given (G)</th>
                            <th className="px-3 py-2 text-right">Gold Rate (₹/10G)</th>
                            <th className="px-3 py-2 text-right">Rate Cut Amt (₹)</th>
                            <th className="px-3 py-2 text-right">Rate Cut Wt (G)</th>
                            <th className="px-3 py-2 text-right">Total Fine Given (G)</th>
                            <th className="px-3 py-2 text-right">Balance (G)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                          {details.ledger.length === 0 ? (
                            <tr>
                              <td colSpan={10} className="px-3 py-6 text-center text-stone-400">
                                No fine transactions recorded for this supplier yet.
                              </td>
                            </tr>
                          ) : (
                            details.ledger.map((row) => (
                              <tr key={row.id} className="hover:bg-stone-50">
                                <td className="px-3 py-2 text-stone-600 whitespace-nowrap">
                                  <div>
                                    {row.date
                                      ? new Date(row.date).toLocaleDateString('en-IN', {
                                          timeZone: 'Asia/Kolkata',
                                        })
                                      : '-'}
                                  </div>
                                  {row.transactionType !== 'Opening Fine' && row.createdAt && (
                                    <div className="text-[11px] text-stone-400">
                                      {new Date(row.createdAt).toLocaleTimeString('en-IN', {
                                        timeZone: 'Asia/Kolkata',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                        hour12: true,
                                      })}
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-2 font-medium text-stone-900">{row.transactionType}</td>
                                <td className="px-3 py-2 text-stone-600">
                                  <div>{row.description}</div>
                                  {row.notes && <div className="text-[11px] text-stone-400">{row.notes}</div>}
                                </td>
                                <td className="px-3 py-2 text-right text-emerald-700 font-medium">
                                  {row.transactionType === 'PURCHASE FINE' && (row.purchaseFine || row.fineIn) > 0
                                    ? Number(row.purchaseFine || row.fineIn).toFixed(3)
                                    : '-'}
                                </td>
                                <td className="px-3 py-2 text-right text-amber-800 font-medium">
                                  {row.fineGiven > 0 ? Number(row.fineGiven).toFixed(3) : '-'}
                                </td>
                                <td className="px-3 py-2 text-right text-stone-700 whitespace-nowrap">
                                  {(row.transactionType === 'RATE CUT' || row.transactionType === 'BOTH') && row.todaysRate > 0
                                    ? `₹${Number(row.todaysRate).toLocaleString('en-IN')}`
                                    : '-'}
                                </td>
                                <td className="px-3 py-2 text-right text-stone-700">
                                  {row.rateCutAmount > 0 ? `₹${Number(row.rateCutAmount).toLocaleString('en-IN')}` : '-'}
                                </td>
                                <td className="px-3 py-2 text-right text-stone-700">
                                  {row.rateCutWeight > 0 ? Number(row.rateCutWeight).toFixed(3) : '-'}
                                </td>
                                <td className="px-3 py-2 text-right text-amber-800 font-semibold">
                                  {row.totalFineGiven > 0 ? Number(row.totalFineGiven).toFixed(3) : '-'}
                                </td>
                                <td className={`px-3 py-2 text-right font-bold ${row.balance < 0 ? 'text-amber-700' : row.balance > 0 ? 'text-emerald-700' : 'text-stone-700'}`}>
                                  {row.balance < 0 ? `DEBIT ${Math.abs(row.balance).toFixed(3)}` : row.balance.toFixed(3)}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Give Fine to Supplier Modal */}
      {showGiveFine && details?.supplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">Give Fine to Supplier</h3>
              <button
                type="button"
                onClick={() => { setShowGiveFine(false); setConfirmingGiveFine(false); }}
                className="rounded p-1 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {giveFineError && (
              <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {giveFineError}
              </div>
            )}

            {!confirmingGiveFine ? (
              <form onSubmit={handlePrepareGiveFine} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">Supplier Name</label>
                  <input
                    readOnly
                    value={details.supplier.name}
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">Payment Option</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { value: 'FINE', label: 'Fine' },
                      { value: 'RATE_CUT', label: 'Rate Cut' },
                      { value: 'BOTH', label: 'Both' },
                    ].map((opt) => (
                      <label
                        key={opt.value}
                        className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold ${
                          giveFineForm.paymentMode === opt.value
                            ? 'border-amber-700 bg-amber-50 text-amber-900'
                            : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="supplierPaymentMode"
                          value={opt.value}
                          checked={giveFineForm.paymentMode === opt.value}
                          onChange={() => {
                            setGiveFineError('');
                            setGiveFineForm({ ...giveFineForm, paymentMode: opt.value });
                          }}
                          className="accent-amber-700"
                        />
                        {opt.label}
                      </label>
                    ))}
                  </div>
                </div>

                {(giveFineForm.paymentMode === 'FINE' || giveFineForm.paymentMode === 'BOTH') && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-700">Fine Weight (G) *</label>
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      required
                      placeholder="e.g., 5.000"
                      value={giveFineForm.fineWeight}
                      onChange={(e) => setGiveFineForm({ ...giveFineForm, fineWeight: e.target.value })}
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                    />
                  </div>
                )}

                {(giveFineForm.paymentMode === 'RATE_CUT' || giveFineForm.paymentMode === 'BOTH') && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-stone-700">Today&apos;s Gold Rate (₹) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        placeholder="e.g., 15000"
                        value={giveFineForm.todaysRate}
                        onChange={(e) => setGiveFineForm({ ...giveFineForm, todaysRate: e.target.value })}
                        className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-stone-700">Rate Cut Amount (₹) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        placeholder="e.g., 3000"
                        value={giveFineForm.rateCutAmount}
                        onChange={(e) => setGiveFineForm({ ...giveFineForm, rateCutAmount: e.target.value })}
                        className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-stone-700">Calculated Rate Cut Weight (G)</label>
                      <input
                        type="text"
                        readOnly
                        value={computedRateCutWeight.toFixed(3)}
                        className="w-full rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-900"
                      />
                    </div>
                  </>
                )}

                {giveFineForm.paymentMode === 'BOTH' && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs">
                    <span className="font-semibold text-amber-900">Total Fine Given (G): </span>
                    <span className="font-bold text-amber-950">{computedTotalFineGiven.toFixed(3)} G</span>
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">Transaction Date</label>
                  <input
                    type="date"
                    value={giveFineForm.transactionDate}
                    onChange={(e) => setGiveFineForm({ ...giveFineForm, transactionDate: e.target.value })}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">Notes / Remarks (Optional)</label>
                  <textarea
                    rows={2}
                    value={giveFineForm.notes}
                    onChange={(e) => setGiveFineForm({ ...giveFineForm, notes: e.target.value })}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowGiveFine(false)}
                    className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-bold text-white hover:bg-amber-800"
                  >
                    Continue
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  <p className="font-semibold">Confirm Fine Given Transaction</p>
                  <p className="mt-1 text-xs">
                    Give <strong>{computedTotalFineGiven.toFixed(3)} G</strong> ({giveFineForm.paymentMode.replace('_', ' ')}) to <strong>{details.supplier.name}</strong> on <strong>{giveFineForm.transactionDate}</strong>?
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={giveFineSaving}
                    onClick={() => setConfirmingGiveFine(false)}
                    className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={giveFineSaving}
                    onClick={handleConfirmGiveFine}
                    className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-bold text-white hover:bg-amber-800 disabled:opacity-60"
                  >
                    {giveFineSaving ? 'Saving...' : 'Confirm & Save'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
