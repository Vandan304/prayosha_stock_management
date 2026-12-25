import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Edit3,
  FilePlus2,
  History,
  Power,
  X,
  AlertCircle,
  CheckCircle2,
  Coins,
} from 'lucide-react';
import api from '../../services/api';

const EMPTY_FORM = {
  jewellerName: '',
  ownerName: '',
  mobile: '',
  city: '',
  openingFineBalance: '',
};

export default function Jewellers() {
  const navigate = useNavigate();
  const [jewellers, setJewellers] = useState([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Gold Balance Ledger & Standalone Fine / Rate Cut modal
  const [ledgerJeweller, setLedgerJeweller] = useState(null);
  const [ledgerBalance, setLedgerBalance] = useState(0);
  const [ledgerTxns, setLedgerTxns] = useState([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerError, setLedgerError] = useState('');
  const [ledgerSuccess, setLedgerSuccess] = useState('');
  const [ledgerFilters, setLedgerFilters] = useState({
    startDate: '',
    endDate: '',
    selectionType: '',
    source: '',
  });
  const [showAddReceipt, setShowAddReceipt] = useState(false);
  const [showEditOpening, setShowEditOpening] = useState(false);
  const [openingEditForm, setOpeningEditForm] = useState({ newOpeningFine: '', reason: '' });
  const [savingOpening, setSavingOpening] = useState(false);
  const [receiptForm, setReceiptForm] = useState({
    selectionType: 'Fine',
    fineWeight: '',
    todaysRate: '',
    rateCutAmount: '',
    transactionDate: new Date().toISOString().slice(0, 10),
    referenceNote: '',
  });
  const [savingReceipt, setSavingReceipt] = useState(false);

  const loadLedger = async (jId, filters = ledgerFilters) => {
    setLedgerLoading(true);
    setLedgerError('');
    try {
      const params = {};
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      if (filters.selectionType) params.selectionType = filters.selectionType;
      if (filters.source) params.source = filters.source;
      const res = await api.get(`/jewellers/${jId}/transactions`, { params });
      setLedgerBalance(Number(res.data.data?.outstandingBalance || 0));
      setLedgerTxns(res.data.data?.transactions || []);
    } catch (err) {
      setLedgerError(err?.response?.data?.message || 'Failed to load gold balance ledger.');
    } finally {
      setLedgerLoading(false);
    }
  };

  const openLedgerModal = (j) => {
    setLedgerJeweller(j);
    setLedgerSuccess('');
    setLedgerError('');
    setShowAddReceipt(false);
    setShowEditOpening(false);
    setOpeningEditForm({
      newOpeningFine: String(Number(j.openingFineBalance || 0).toFixed(3)),
      reason: '',
    });
    const emptyFilters = { startDate: '', endDate: '', selectionType: '', source: '' };
    setLedgerFilters(emptyFilters);
    loadLedger(j._id, emptyFilters);
  };

  const handleSaveOpeningFine = async (e) => {
    e.preventDefault();
    if (!ledgerJeweller) return;
    setSavingOpening(true);
    setLedgerError('');
    setLedgerSuccess('');
    try {
      const res = await api.patch(`/jewellers/${ledgerJeweller._id}/opening-fine`, {
        newOpeningFine: Number(openingEditForm.newOpeningFine),
        reason: openingEditForm.reason.trim(),
      });
      const updatedOpening = res.data.data?.newOpening ?? Number(openingEditForm.newOpeningFine);
      setLedgerJeweller((prev) => ({ ...prev, openingFineBalance: updatedOpening }));
      setLedgerSuccess(
        `Opening fine updated to ${Number(updatedOpening).toFixed(3)} gm and recorded in history.`
      );
      setShowEditOpening(false);
      setOpeningEditForm({ newOpeningFine: String(Number(updatedOpening).toFixed(3)), reason: '' });
      await loadLedger(ledgerJeweller._id, ledgerFilters);
      await loadJewellers();
    } catch (err) {
      setLedgerError(err?.response?.data?.message || 'Failed to adjust opening fine.');
    } finally {
      setSavingOpening(false);
    }
  };

  const computedReceiptRateCutWt = (() => {
    const r = Number(receiptForm.todaysRate);
    const a = Number(receiptForm.rateCutAmount);
    if (!Number.isFinite(r) || r <= 0 || !Number.isFinite(a) || a <= 0) return 0;
    return Number(((a * 10) / r).toFixed(3));
  })();

  const handleSaveReceipt = async (e) => {
    e.preventDefault();
    if (!ledgerJeweller) return;
    setSavingReceipt(true);
    setLedgerError('');
    setLedgerSuccess('');
    try {
      const sendFine = receiptForm.selectionType === 'Fine' || receiptForm.selectionType === 'Both';
      const sendRC = receiptForm.selectionType === 'Rate Cut' || receiptForm.selectionType === 'Both';
      await api.post(`/jewellers/${ledgerJeweller._id}/transactions`, {
        selectionType: receiptForm.selectionType,
        fineWeight: sendFine ? Number(receiptForm.fineWeight) || 0 : 0,
        todaysRate: sendRC ? Number(receiptForm.todaysRate) || 0 : 0,
        rateCutAmount: sendRC ? Number(receiptForm.rateCutAmount) || 0 : 0,
        transactionDate: receiptForm.transactionDate,
        referenceNote: receiptForm.referenceNote.trim(),
      });
      setLedgerSuccess('Gold balance transaction saved successfully.');
      setShowAddReceipt(false);
      setReceiptForm({
        selectionType: 'Fine',
        fineWeight: '',
        todaysRate: '',
        rateCutAmount: '',
        transactionDate: new Date().toISOString().slice(0, 10),
        referenceNote: '',
      });
      await loadLedger(ledgerJeweller._id, ledgerFilters);
      await loadJewellers();
    } catch (err) {
      setLedgerError(err?.response?.data?.message || 'Failed to save transaction.');
    } finally {
      setSavingReceipt(false);
    }
  };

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
    });
    setModalOpen(true);
    setError('');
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
      ...(!editingId
        ? {
            openingFineBalance:
              form.openingFineBalance === '' ? 0 : Number(form.openingFineBalance),
          }
        : {}),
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
              <th className="px-4 py-3 text-right">Gold Bal. (g)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-stone-500">
                  Loading jewellers...
                </td>
              </tr>
            ) : jewellers.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-stone-500">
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
                  <td className="px-4 py-3 text-right font-semibold text-amber-800">
                    {Number(j.currentFineBalance || 0).toFixed(3)}
                  </td>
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
                        onClick={() => openLedgerModal(j)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                        title="Gold Balance & Add Fine / Rate Cut"
                      >
                        <Coins className="h-3.5 w-3.5" />
                        Gold Bal.
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/bills?jeweller=${j._id}`)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                        title="View Bills"
                      >
                        <History className="h-3.5 w-3.5" />
                        Bills
                      </button>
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

      {/* Gold Balance Ledger & Add Fine / Rate Cut Modal */}
      {ledgerJeweller && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  {ledgerJeweller.jewellerName} — Gold Balance Ledger
                </h2>
                <p className="text-xs text-stone-500">
                  Owner: {ledgerJeweller.ownerName} · Mobile: {ledgerJeweller.mobile} · City: {ledgerJeweller.city}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLedgerJeweller(null)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <div>
                <p className="text-xs font-semibold uppercase text-amber-800">Current Outstanding Fine Balance</p>
                <p className="text-2xl font-bold text-amber-900">{ledgerBalance.toFixed(3)} gm</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditOpening((prev) => !prev);
                    setShowAddReceipt(false);
                    setOpeningEditForm({
                      newOpeningFine: String(Number(ledgerJeweller.openingFineBalance || 0).toFixed(3)),
                      reason: '',
                    });
                    setLedgerError('');
                    setLedgerSuccess('');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  {showEditOpening ? 'Close Edit' : 'Edit Opening Fine'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddReceipt((prev) => !prev);
                    setShowEditOpening(false);
                    setLedgerError('');
                    setLedgerSuccess('');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800"
                >
                  <Plus className="h-4 w-4" />
                  {showAddReceipt ? 'Close Form' : 'Add Fine / Rate Cut'}
                </button>
              </div>
            </div>

            {ledgerError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{ledgerError}</span>
              </div>
            )}
            {ledgerSuccess && (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{ledgerSuccess}</span>
              </div>
            )}

            {showEditOpening && (
              <form onSubmit={handleSaveOpeningFine} className="space-y-3 rounded-xl border border-amber-300 bg-amber-50/40 p-4 text-xs">
                <div className="font-bold text-stone-900">
                  Edit Opening Fine (Previous: {Number(ledgerJeweller.openingFineBalance || 0).toFixed(3)} gm)
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-medium text-stone-700">New Opening Fine (g) *</label>
                    <input
                      type="number"
                      min="0"
                      step="0.001"
                      required
                      value={openingEditForm.newOpeningFine}
                      onChange={(e) => setOpeningEditForm({ ...openingEditForm, newOpeningFine: e.target.value })}
                      className="w-full rounded border border-amber-400 bg-white px-2.5 py-1.5 text-sm font-semibold"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-medium text-stone-700">Reason for Correction *</label>
                    <input
                      type="text"
                      required
                      value={openingEditForm.reason}
                      onChange={(e) => setOpeningEditForm({ ...openingEditForm, reason: e.target.value })}
                      placeholder="e.g. Corrected per old account ledger"
                      className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEditOpening(false)}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-medium text-stone-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingOpening}
                    className="rounded-lg bg-amber-700 px-4 py-1.5 font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                  >
                    {savingOpening ? 'Saving...' : 'Save Adjustment'}
                  </button>
                </div>
              </form>
            )}

            {showAddReceipt && (
              <form onSubmit={handleSaveReceipt} className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-stone-800">Record Standalone Fine / Rate Cut</span>
                  <div className="flex gap-4">
                    {['Fine', 'Rate Cut', 'Both'].map((opt) => (
                      <label key={opt} className="inline-flex cursor-pointer items-center gap-1 font-semibold">
                        <input
                          type="radio"
                          name="receiptSelectionType"
                          value={opt}
                          checked={receiptForm.selectionType === opt}
                          onChange={() => setReceiptForm({ ...receiptForm, selectionType: opt })}
                          className="accent-amber-700"
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  {(receiptForm.selectionType === 'Fine' || receiptForm.selectionType === 'Both') && (
                    <div>
                      <label className="mb-1 block font-medium text-stone-700">Fine Weight (g) *</label>
                      <input
                        type="number"
                        min="0"
                        step="0.001"
                        required
                        value={receiptForm.fineWeight}
                        onChange={(e) => setReceiptForm({ ...receiptForm, fineWeight: e.target.value })}
                        className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                      />
                    </div>
                  )}
                  {(receiptForm.selectionType === 'Rate Cut' || receiptForm.selectionType === 'Both') && (
                    <>
                      <div>
                        <label className="mb-1 block font-medium text-stone-700">Today&apos;s Rate (₹/10g) *</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          value={receiptForm.todaysRate}
                          onChange={(e) => setReceiptForm({ ...receiptForm, todaysRate: e.target.value })}
                          className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-stone-700">Rate Cut Amount (₹) *</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          value={receiptForm.rateCutAmount}
                          onChange={(e) => setReceiptForm({ ...receiptForm, rateCutAmount: e.target.value })}
                          className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-stone-700">Rate Cut Wt (Auto, g)</label>
                        <input
                          type="text"
                          readOnly
                          value={computedReceiptRateCutWt.toFixed(3)}
                          className="w-full rounded border border-stone-200 bg-stone-100 px-2.5 py-1.5 text-sm font-bold text-amber-800"
                        />
                      </div>
                    </>
                  )}
                  <div>
                    <label className="mb-1 block font-medium text-stone-700">Transaction Date *</label>
                    <input
                      type="date"
                      required
                      value={receiptForm.transactionDate}
                      onChange={(e) => setReceiptForm({ ...receiptForm, transactionDate: e.target.value })}
                      className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-medium text-stone-700">Reference / Note (Optional)</label>
                    <input
                      type="text"
                      value={receiptForm.referenceNote}
                      onChange={(e) => setReceiptForm({ ...receiptForm, referenceNote: e.target.value })}
                      placeholder="e.g. Cash rate cut / Gold received"
                      className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddReceipt(false)}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-medium text-stone-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingReceipt}
                    className="rounded-lg bg-amber-700 px-4 py-1.5 font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                  >
                    {savingReceipt ? 'Saving...' : 'Save Transaction'}
                  </button>
                </div>
              </form>
            )}

            {/* Ledger Filters */}
            <div className="grid gap-2 sm:grid-cols-5 text-xs">
              <input
                type="date"
                value={ledgerFilters.startDate}
                onChange={(e) => setLedgerFilters({ ...ledgerFilters, startDate: e.target.value })}
                className="rounded border border-stone-300 px-2 py-1.5"
                title="Start Date"
              />
              <input
                type="date"
                value={ledgerFilters.endDate}
                onChange={(e) => setLedgerFilters({ ...ledgerFilters, endDate: e.target.value })}
                className="rounded border border-stone-300 px-2 py-1.5"
                title="End Date"
              />
              <select
                value={ledgerFilters.selectionType}
                onChange={(e) => setLedgerFilters({ ...ledgerFilters, selectionType: e.target.value })}
                className="rounded border border-stone-300 px-2 py-1.5"
              >
                <option value="">All Types</option>
                <option value="Fine">Fine</option>
                <option value="Rate Cut">Rate Cut</option>
                <option value="Both">Both</option>
              </select>
              <select
                value={ledgerFilters.source}
                onChange={(e) => setLedgerFilters({ ...ledgerFilters, source: e.target.value })}
                className="rounded border border-stone-300 px-2 py-1.5"
              >
                <option value="">All Sources</option>
                <option value="Bill">Bill</option>
                <option value="Independent">Independent</option>
              </select>
              <button
                type="button"
                onClick={() => loadLedger(ledgerJeweller._id, ledgerFilters)}
                className="rounded bg-stone-800 px-3 py-1.5 font-semibold text-white"
              >
                Filter
              </button>
            </div>

            {/* Transaction History Table */}
            <div className="overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-200 bg-stone-50 uppercase text-stone-600">
                  <tr>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Txn ID</th>
                    <th className="px-3 py-2">Source</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2 text-right">Bill Fine (+)</th>
                    <th className="px-3 py-2 text-right">Received (-)</th>
                    <th className="px-3 py-2 text-right">Balance</th>
                    <th className="px-3 py-2">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {ledgerLoading ? (
                    <tr><td colSpan={8} className="px-3 py-8 text-center text-stone-500">Loading ledger...</td></tr>
                  ) : ledgerTxns.length === 0 ? (
                    <tr><td colSpan={8} className="px-3 py-8 text-center text-stone-400">No transactions recorded yet.</td></tr>
                  ) : (
                    ledgerTxns.map((t) => (
                      <tr key={t._id} className="hover:bg-stone-50">
                        <td className="px-3 py-2 whitespace-nowrap">{t.transactionDate}</td>
                        <td className="px-3 py-2 font-mono text-[11px]">{t.transactionId}</td>
                        <td className="px-3 py-2">
                          {t.source}{t.billNumber ? ` (#${t.billNumber})` : ''}
                        </td>
                        <td className="px-3 py-2">
                          {t.entryType === 'OPENING'
                            ? 'Opening Balance'
                            : t.entryType === 'OPENING_ADJUSTMENT'
                              ? 'Opening Adjustment'
                              : t.entryType === 'BILL_FINE'
                                ? 'Bill Fine'
                                : t.selectionType}
                        </td>
                        <td className="px-3 py-2 text-right text-amber-800">
                          {t.fineAdded > 0 ? `+${Number(t.fineAdded).toFixed(3)}` : '—'}
                        </td>
                        <td className="px-3 py-2 text-right text-emerald-700">
                          {t.totalReceivedFine > 0 ? `-${Number(t.totalReceivedFine).toFixed(3)}` : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-bold">{Number(t.balanceAfter).toFixed(3)}</td>
                        <td className="px-3 py-2 text-stone-600">{t.referenceNote || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Jeweller Modal (Only 4 required fields) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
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
              {!editingId && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    Opening / Remaining Fine (grams)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.001"
                    placeholder="0.000"
                    value={form.openingFineBalance}
                    onChange={(e) => setForm({ ...form, openingFineBalance: e.target.value })}
                    className="w-full rounded-lg border border-amber-400 px-3 py-2 text-sm font-semibold"
                  />
                  <p className="mt-1 text-[11px] text-stone-500">
                    Optional. Blank defaults to 0.000 gm.
                  </p>
                </div>
              )}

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
