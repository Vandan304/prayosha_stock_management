import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  CheckCircle2,
  ShoppingBag,
  Archive,
  PlusCircle,
  QrCode,
  Printer,
  Eye,
  Scale,
  X,
} from 'lucide-react';
import {
  fetchBusinessFine,
  fetchCategorySummary,
  fetchDashboardSummary,
  fetchRecentItems,
  saveBusinessOpeningFine,
} from '../../services/dashboardService';

export default function Dashboard() {
  const [summary, setSummary] = useState({
    total: 0,
    available: 0,
    sold: 0,
    archived: 0,
  });
  const [categories, setCategories] = useState([]);
  const [recentItems, setRecentItems] = useState([]);
  const [businessFine, setBusinessFine] = useState({
    isConfigured: true,
    openingFine: 0,
    totalFineReceived: 0,
    totalFineGiven: 0,
    currentFineBalance: 0,
    configuredAt: null,
    ledger: [],
  });
  const [showOpeningModal, setShowOpeningModal] = useState(false);
  const [openingInput, setOpeningInput] = useState('');
  const [openingError, setOpeningError] = useState('');
  const [openingSaving, setOpeningSaving] = useState(false);
  const [showFineLedgerModal, setShowFineLedgerModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      setError('');
      try {
        const [sum, cats, recent, fineData] = await Promise.all([
          fetchDashboardSummary(),
          fetchCategorySummary(),
          fetchRecentItems(10),
          fetchBusinessFine(),
        ]);
        setSummary(sum);
        setCategories(cats);
        setRecentItems(recent);
        setBusinessFine(fineData);
        if (!fineData?.isConfigured) {
          setShowOpeningModal(true);
        }
      } catch (err) {
        setError(err?.response?.data?.message || 'Failed to load dashboard.');
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, []);

  const handleSaveOpeningFine = async (e) => {
    e.preventDefault();
    setOpeningError('');
    if (String(openingInput).trim() === '') {
      setOpeningError('Please enter your Opening Fine (G). Enter 0.000 if starting from zero.');
      return;
    }
    const num = Number(openingInput);
    if (!Number.isFinite(num) || num < 0) {
      setOpeningError('Opening Fine (G) must be a valid non-negative number.');
      return;
    }
    setOpeningSaving(true);
    try {
      const updated = await saveBusinessOpeningFine(Number(num.toFixed(3)));
      setBusinessFine(updated);
      setShowOpeningModal(false);
      setOpeningInput('');
    } catch (err) {
      setOpeningError(err?.response?.data?.message || 'Failed to save opening fine.');
    } finally {
      setOpeningSaving(false);
    }
  };

  const cards = [
    { label: 'Total Jewellery Items', value: summary.total, icon: Package, tone: 'text-stone-800 bg-stone-100' },
    { label: 'Available Items', value: summary.available, icon: CheckCircle2, tone: 'text-emerald-700 bg-emerald-50' },
    { label: 'Sold Items', value: summary.sold, icon: ShoppingBag, tone: 'text-amber-800 bg-amber-50' },
    { label: 'Archived Items', value: summary.archived, icon: Archive, tone: 'text-stone-500 bg-stone-100' },
  ];

  const totalForChart = Math.max(1, summary.total);

  if (loading) {
    return <div className="py-16 text-center text-sm text-stone-500">Loading dashboard...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Dashboard</h1>
          <p className="text-sm text-stone-500">Real-time Prayosha Jewellers inventory overview</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/admin/items/add" className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800">
            <PlusCircle className="h-4 w-4" /> Add Jewellery
          </Link>
          <Link to="/admin/items" className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50">
            <Package className="h-4 w-4" /> View All Stock
          </Link>
          <Link to="/admin/scan" className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50">
            <QrCode className="h-4 w-4" /> Scan QR Code
          </Link>
          <Link to="/admin/labels" className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50">
            <Printer className="h-4 w-4" /> Print Label
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-stone-500">{label}</p>
              <div className={`rounded-lg p-2 ${tone}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-stone-900">{value}</p>
          </div>
        ))}
      </div>

      {/* HOW MUCH FINE DO I HAVE? Card */}
      <button
        type="button"
        onClick={() => {
          if (!businessFine.isConfigured) {
            setShowOpeningModal(true);
          } else {
            setShowFineLedgerModal(true);
          }
        }}
        className="w-full rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50/90 to-white p-5 text-left shadow-sm transition hover:border-amber-400 hover:shadow-md"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
                <Scale className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  HOW MUCH FINE DO I HAVE?
                </p>
                <p className="text-xs text-stone-500">
                  {businessFine.isConfigured
                    ? 'Click to view detailed business fine ledger'
                    : 'Click to set your one-time Opening Fine'}
                </p>
              </div>
            </div>
            <p className={`mt-3 text-3xl font-extrabold ${businessFine.currentFineBalance < 0 ? 'text-red-700' : 'text-stone-900'}`}>
              {Number(businessFine.currentFineBalance || 0).toFixed(3)} G
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-stone-200 bg-white px-3 py-2">
              <p className="text-[10px] font-semibold uppercase text-stone-500">Opening Fine</p>
              <p className="mt-0.5 text-sm font-bold text-stone-900">
                {businessFine.isConfigured ? `${Number(businessFine.openingFine || 0).toFixed(3)} G` : 'Not Set'}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2">
              <p className="text-[10px] font-semibold uppercase text-emerald-700">Fine Received (Jewellers)</p>
              <p className="mt-0.5 text-sm font-bold text-emerald-800">
                {Number(businessFine.totalFineReceived || 0).toFixed(3)} G
              </p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2">
              <p className="text-[10px] font-semibold uppercase text-amber-700">Fine Given (Suppliers)</p>
              <p className="mt-0.5 text-sm font-bold text-amber-900">
                {Number(businessFine.totalFineGiven || 0).toFixed(3)} G
              </p>
            </div>
            <div className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2">
              <p className="text-[10px] font-semibold uppercase text-stone-600">Current Fine Balance</p>
              <p className="mt-0.5 text-sm font-bold text-stone-900">
                {Number(businessFine.currentFineBalance || 0).toFixed(3)} G
              </p>
            </div>
          </div>
        </div>
      </button>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Stock Status Distribution */}
        <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-stone-900">Stock Status Overview</h2>
          <div className="mt-4 space-y-4">
            {[
              { label: 'Available', count: summary.available, color: 'bg-emerald-600' },
              { label: 'Sold', count: summary.sold, color: 'bg-amber-600' },
              { label: 'Archived', count: summary.archived, color: 'bg-stone-400' },
            ].map((row) => (
              <div key={row.label}>
                <div className="mb-1 flex justify-between text-xs font-medium text-stone-700">
                  <span>{row.label}</span>
                  <span>{row.count} ({Math.round((row.count / totalForChart) * 100)}%)</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                  <div
                    className={`h-full rounded-full ${row.color}`}
                    style={{ width: `${(row.count / totalForChart) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Category-wise Stock Overview */}
        <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="text-base font-semibold text-stone-900">Category-wise Stock Overview</h2>
          <div className="mt-4 grid max-h-64 grid-cols-2 gap-2.5 overflow-y-auto sm:grid-cols-3 md:grid-cols-4">
            {categories.map((cat) => (
              <div key={cat._id} className="rounded-lg border border-stone-100 bg-stone-50 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-800">{cat.prefix}</span>
                  <span className="text-xs font-bold text-stone-900">{cat.totalItems}</span>
                </div>
                <p className="mt-1 truncate text-xs text-stone-600" title={cat.name}>
                  {cat.name}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent 10 Items */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-stone-900">Recent Jewellery Items</h2>
        {recentItems.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-400">No jewellery items added yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 text-xs uppercase text-stone-500">
                <tr>
                  <th className="py-2.5 pr-4">Object ID</th>
                  <th className="py-2.5 pr-4">Object Name</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4">Gross (g)</th>
                  <th className="py-2.5 pr-4">Net (g)</th>
                  <th className="py-2.5 pr-4">Purity</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Created</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {recentItems.map((item) => (
                  <tr key={item._id} className="hover:bg-stone-50">
                    <td className="py-2.5 pr-4 font-semibold text-stone-900">{item.objectId}</td>
                    <td className="py-2.5 pr-4 text-stone-700">{item.objectName}</td>
                    <td className="py-2.5 pr-4 text-stone-600">{item.categoryNameSnapshot}</td>
                    <td className="py-2.5 pr-4">{Number(item.grossWeight).toFixed(3)}</td>
                    <td className="py-2.5 pr-4">{Number(item.netWeight).toFixed(3)}</td>
                    <td className="py-2.5 pr-4">{item.purity}</td>
                    <td className="py-2.5 pr-4">
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                        {item.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-stone-500">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 text-right">
                      <Link
                        to={`/admin/items/${item._id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* One-Time Opening Fine Setup Modal */}
      {showOpeningModal && !businessFine.isConfigured && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-stone-900">SET YOUR OPENING FINE</h2>
              <button
                type="button"
                onClick={() => setShowOpeningModal(false)}
                className="rounded p-1 hover:bg-stone-100"
              >
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>
            <p className="mb-4 text-sm text-stone-600">
              Enter the amount of gold fine already available with your business before starting to use this software.
            </p>
            {openingError && (
              <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {openingError}
              </div>
            )}
            <form onSubmit={handleSaveOpeningFine} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Opening Fine (G) *
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  required
                  placeholder="e.g., 50.000"
                  value={openingInput}
                  onChange={(e) => setOpeningInput(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-stone-400">
                  This is asked only once and cannot be reset later. Enter 0.000 if starting from zero.
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={openingSaving}
                  className="w-full rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-800 disabled:opacity-60"
                >
                  {openingSaving ? 'SAVING...' : 'SAVE OPENING FINE'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detailed Business Fine Ledger Modal */}
      {showFineLedgerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-stone-900">HOW MUCH FINE DO I HAVE? — Detailed Ledger</h2>
                <p className="text-xs text-stone-500">
                  Formula: Opening Fine + Total Fine Received from Jewellers − Total Fine Given to Suppliers
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFineLedgerModal(false)}
                className="rounded p-1.5 hover:bg-stone-100"
              >
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 border-b border-stone-200 bg-stone-50 px-6 py-3 sm:grid-cols-4">
              <div className="rounded-lg border border-stone-200 bg-white px-3 py-2">
                <p className="text-[10px] font-semibold uppercase text-stone-500">Opening Fine (Read-Only)</p>
                <p className="text-sm font-bold text-stone-900">
                  {Number(businessFine.openingFine || 0).toFixed(3)} G
                </p>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
                <p className="text-[10px] font-semibold uppercase text-emerald-700">Total Fine Received</p>
                <p className="text-sm font-bold text-emerald-800">
                  {Number(businessFine.totalFineReceived || 0).toFixed(3)} G
                </p>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                <p className="text-[10px] font-semibold uppercase text-amber-700">Total Fine Given</p>
                <p className="text-sm font-bold text-amber-900">
                  {Number(businessFine.totalFineGiven || 0).toFixed(3)} G
                </p>
              </div>
              <div className="rounded-lg border border-amber-300 bg-amber-100/70 px-3 py-2">
                <p className="text-[10px] font-semibold uppercase text-amber-900">Current Fine Balance</p>
                <p className="text-sm font-extrabold text-stone-900">
                  {Number(businessFine.currentFineBalance || 0).toFixed(3)} G
                </p>
              </div>
            </div>

            <div className="overflow-auto p-6">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-200 bg-stone-50 uppercase text-stone-500">
                  <tr>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Transaction Type</th>
                    <th className="px-3 py-2">Description</th>
                    <th className="px-3 py-2">Jeweller / Supplier</th>
                    <th className="px-3 py-2 text-right">Fine Received (G)</th>
                    <th className="px-3 py-2 text-right">Fine Given (G)</th>
                    <th className="px-3 py-2 text-right">Running Balance (G)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {(businessFine.ledger || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-8 text-center text-stone-400">
                        No fine transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    businessFine.ledger.map((row) => (
                      <tr key={row.id} className="hover:bg-stone-50">
                        <td className="px-3 py-2 whitespace-nowrap text-stone-600">
                          <div>
                            {row.date
                              ? new Date(row.date).toLocaleDateString('en-IN', {
                                  timeZone: 'Asia/Kolkata',
                                })
                              : '-'}
                          </div>
                          {row.transactionType !== 'OPENING FINE' && row.createdAt && (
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
                        <td className="px-3 py-2 font-semibold text-stone-900">{row.transactionType}</td>
                        <td className="px-3 py-2 text-stone-600">{row.description}</td>
                        <td className="px-3 py-2 text-stone-700">{row.partyName}</td>
                        <td className="px-3 py-2 text-right font-medium text-emerald-700">
                          {row.fineReceived > 0 ? Number(row.fineReceived).toFixed(3) : '-'}
                        </td>
                        <td className="px-3 py-2 text-right font-medium text-amber-800">
                          {row.fineGiven > 0 ? Number(row.fineGiven).toFixed(3) : '-'}
                        </td>
                        <td className={`px-3 py-2 text-right font-bold ${row.runningBalance < 0 ? 'text-red-700' : 'text-stone-900'}`}>
                          {Number(row.runningBalance || 0).toFixed(3)}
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
