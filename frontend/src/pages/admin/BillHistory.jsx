import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, Printer, Search, X, RotateCcw, Trash2 } from 'lucide-react';
import api from '../../services/api';
import EstimatePrint from '../../components/EstimatePrint';

const formatDDMMYYYY = (dateStr) => {
  if (!dateStr) return '—';
  const parts = String(dateStr).split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateStr;
};

const MONTHS = [
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

export default function BillHistory() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialJeweller = searchParams.get('jeweller') || '';

  const [bills, setBills] = useState([]);
  const [jewellers, setJewellers] = useState([]);
  const [summary, setSummary] = useState({
    totalBills: 0,
    totalFine22K: 0,
    totalFine18K: 0,
    combinedTotalFine: 0,
    totalAmount: 0,
  });

  const [filters, setFilters] = useState({
    q: '',
    jeweller: initialJeweller,
    status: '',
    startDate: '',
    endDate: '',
    month: '',
    year: '',
  });

  const [loading, setLoading] = useState(true);
  const [selectedBill, setSelectedBill] = useState(null);

  const loadBills = async (activeFilters = filters) => {
    setLoading(true);
    try {
      const params = { limit: 100 };
      Object.entries(activeFilters).forEach(([k, v]) => {
        if (v && String(v).trim()) params[k] = String(v).trim();
      });
      const res = await api.get('/bills', { params });
      setBills(res.data.data || []);
      if (res.data.summary) setSummary(res.data.summary);
    } catch {
      setBills([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/jewellers', { params: { limit: 200 } })
      .then((res) => setJewellers(res.data.data || []))
      .catch(() => {});
    loadBills(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeJeweller = jewellers.find((j) => j._id === filters.jeweller);

  const handleClearFilters = () => {
    const empty = { q: '', jeweller: '', status: '', startDate: '', endDate: '', month: '', year: '' };
    setFilters(empty);
    setSearchParams({});
    loadBills(empty);
  };

  const handleDeleteBill = async (bill) => {
    if (!window.confirm(`Delete Bill ${bill.billNumber}? This cannot be undone.`)) return;
    try {
      await api.delete(`/bills/${bill._id}`);
      if (selectedBill?._id === bill._id) setSelectedBill(null);
      await loadBills(filters);
    } catch (err) {
      window.alert(err?.response?.data?.message || 'Failed to delete bill.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            {activeJeweller ? `${activeJeweller.jewellerName} — Bill History` : 'Bill History'}
          </h1>
          <p className="text-sm text-stone-500">
            {activeJeweller
              ? `Owner: ${activeJeweller.ownerName} · Mobile: ${activeJeweller.mobile} · City: ${activeJeweller.city}`
              : 'All jewellers’ wholesale estimates with date, month, and status filters.'}
          </p>
        </div>
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 print:hidden">
        <div className="rounded-xl border border-stone-200 bg-white p-3">
          <p className="text-[11px] text-stone-500">Total Bills</p>
          <p className="text-lg font-bold text-stone-900">{summary.totalBills}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
          <p className="text-[11px] text-amber-800">Total 22K Fine</p>
          <p className="text-lg font-bold text-amber-900">{Number(summary.totalFine22K || 0).toFixed(3)} g</p>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3">
          <p className="text-[11px] text-sky-800">Total 18K Fine</p>
          <p className="text-lg font-bold text-sky-900">{Number(summary.totalFine18K || 0).toFixed(3)} g</p>
        </div>
        <div className="rounded-xl border border-stone-300 bg-white p-3">
          <p className="text-[11px] text-stone-600">Combined Total Fine</p>
          <p className="text-lg font-bold text-stone-900">{Number(summary.combinedTotalFine || 0).toFixed(3)} g</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-3">
          <p className="text-[11px] text-stone-500">Total Amount</p>
          <p className="text-lg font-bold text-stone-900">
            ₹{Number(summary.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadBills();
        }}
        className="grid gap-2 rounded-xl border border-stone-200 bg-white p-3 sm:grid-cols-4 lg:grid-cols-8 print:hidden"
      >
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
            placeholder="Bill No. / Name..."
            className="w-full rounded-lg border border-stone-300 py-1.5 pl-8 pr-2 text-xs"
          />
        </div>
        <select
          value={filters.jeweller}
          onChange={(e) => setFilters({ ...filters, jeweller: e.target.value })}
          className="rounded-lg border border-stone-300 px-2 py-1.5 text-xs"
        >
          <option value="">All Jewellers</option>
          {jewellers.map((j) => (
            <option key={j._id} value={j._id}>{j.jewellerName}</option>
          ))}
        </select>
        <input
          type="date"
          value={filters.startDate}
          onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
          className="rounded-lg border border-stone-300 px-2 py-1.5 text-xs"
          title="Start Date"
        />
        <input
          type="date"
          value={filters.endDate}
          onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
          className="rounded-lg border border-stone-300 px-2 py-1.5 text-xs"
          title="End Date"
        />
        <select
          value={filters.month}
          onChange={(e) => setFilters({ ...filters, month: e.target.value })}
          className="rounded-lg border border-stone-300 px-2 py-1.5 text-xs"
        >
          <option value="">Month</option>
          {MONTHS.map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
        <input
          type="number"
          placeholder="Year"
          value={filters.year}
          onChange={(e) => setFilters({ ...filters, year: e.target.value })}
          className="rounded-lg border border-stone-300 px-2 py-1.5 text-xs"
        />
        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          className="rounded-lg border border-stone-300 px-2 py-1.5 text-xs"
        >
          <option value="">All Status</option>
          <option value="Draft">Draft</option>
          <option value="Finalized">Finalized</option>
          <option value="Cancelled">Cancelled</option>
        </select>
        <div className="flex gap-1.5 lg:col-span-8 justify-end">
          <button
            type="button"
            onClick={handleClearFilters}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Clear Filters
          </button>
          <button type="submit" className="rounded-lg bg-stone-900 px-4 py-1.5 text-xs font-semibold text-white">
            Apply Filters
          </button>
        </div>
      </form>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm print:hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-stone-200 bg-stone-50 uppercase text-stone-600">
            <tr>
              <th className="px-3 py-2.5">Bill No.</th>
              <th className="px-3 py-2.5">Jeweller</th>
              <th className="px-3 py-2.5">Bill Date</th>
              <th className="px-3 py-2.5">Due Date</th>
              <th className="px-3 py-2.5 text-center">Items</th>
              <th className="px-3 py-2.5 text-right">22K Fine</th>
              <th className="px-3 py-2.5 text-right">18K Fine</th>
              <th className="px-3 py-2.5 text-right">Total Fine</th>
              <th className="px-3 py-2.5 text-right">Amount</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {loading ? (
              <tr><td colSpan={11} className="px-4 py-10 text-center text-stone-500">Loading bills...</td></tr>
            ) : bills.length === 0 ? (
              <tr><td colSpan={11} className="px-4 py-10 text-center text-stone-500">No bills found.</td></tr>
            ) : (
              bills.map((b) => (
                <tr key={b._id} className="hover:bg-stone-50">
                  <td className="px-3 py-2.5 font-bold text-stone-900">{b.billNumber}</td>
                  <td className="px-3 py-2.5">{b.jewellerSnapshot?.jewellerName || '—'}</td>
                  <td className="px-3 py-2.5">{formatDDMMYYYY(b.billDate)}</td>
                  <td className="px-3 py-2.5">{formatDDMMYYYY(b.dueDate)}</td>
                  <td className="px-3 py-2.5 text-center">{b.items?.length || 0}</td>
                  <td className="px-3 py-2.5 text-right text-amber-800">{Number(b.totalFine22K || 0).toFixed(3)} g</td>
                  <td className="px-3 py-2.5 text-right text-sky-800">{Number(b.totalFine18K || 0).toFixed(3)} g</td>
                  <td className="px-3 py-2.5 text-right font-bold">{Number(b.totalFineWeight || 0).toFixed(3)} g</td>
                  <td className="px-3 py-2.5 text-right">₹ {Number(b.subTotal ?? b.totalAmount ?? 0).toFixed(2)}</td>
                  <td className="px-3 py-2.5">
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      {b.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="flex justify-end gap-1.5">
                      <button type="button" onClick={() => setSelectedBill(b)} className="rounded border border-stone-300 p-1 text-stone-600 hover:bg-stone-100" title="View">
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBill(b);
                          setTimeout(() => window.print(), 150);
                        }}
                        className="rounded border border-stone-300 p-1 text-stone-600 hover:bg-stone-100"
                        title="Print 2 Copies (A4)"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBill(b)}
                        className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                        title="Delete Bill"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* View / Print Modal + Print-only container */}
      {selectedBill && (
        <>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:hidden">
            <div className="max-h-[92vh] w-full max-w-[210mm] overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-stone-900">Estimate — {selectedBill.billNumber} (2 Copies / A4 Portrait)</h3>
                <div className="flex gap-2">
                  <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white">
                    <Printer className="h-3.5 w-3.5" /> Print A4
                  </button>
                  <button type="button" onClick={() => setSelectedBill(null)} className="rounded p-1 hover:bg-stone-100">
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <EstimatePrint bill={selectedBill} />
            </div>
          </div>
          <div className="hidden print:block">
            <EstimatePrint bill={selectedBill} />
          </div>
        </>
      )}
    </div>
  );
}
