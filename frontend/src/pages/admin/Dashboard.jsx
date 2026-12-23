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
} from 'lucide-react';
import {
  fetchCategorySummary,
  fetchDashboardSummary,
  fetchRecentItems,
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      setError('');
      try {
        const [sum, cats, recent] = await Promise.all([
          fetchDashboardSummary(),
          fetchCategorySummary(),
          fetchRecentItems(10),
        ]);
        setSummary(sum);
        setCategories(cats);
        setRecentItems(recent);
      } catch (err) {
        setError(err?.response?.data?.message || 'Failed to load dashboard.');
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, []);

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
    </div>
  );
}
