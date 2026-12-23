import { useEffect, useState } from 'react';
import { fetchStockReport } from '../../services/dashboardService';

export default function Reports() {
  const [report, setReport] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const data = await fetchStockReport(params);
      setReport(data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Stock Reports</h1>
          <p className="text-sm text-stone-500">Aggregated inventory &amp; weight analytics</p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadReport();
          }}
          className="flex flex-wrap items-center gap-2 text-xs"
        >
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-1.5"
          />
          <span className="text-stone-400">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-1.5"
          />
          <button
            type="submit"
            className="rounded-lg bg-amber-700 px-3.5 py-1.5 font-medium text-white hover:bg-amber-800"
          >
            Apply
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading || !report ? (
        <div className="py-12 text-center text-sm text-stone-500">Loading reports...</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-4">
            {[
              { label: 'Total Stock', value: report.summary.total },
              { label: 'Available', value: report.summary.available },
              { label: 'Sold', value: report.summary.sold },
              { label: 'Archived', value: report.summary.archived },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-stone-500">{s.label}</p>
                <p className="mt-1 text-2xl font-bold text-stone-900">{s.value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-base font-semibold text-stone-900">Category-wise Summary</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-stone-200 text-stone-500">
                    <tr>
                      <th className="py-2">Category</th>
                      <th className="py-2">Count</th>
                      <th className="py-2">Gross (g)</th>
                      <th className="py-2">Net (g)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {report.byCategory.map((c) => (
                      <tr key={c.prefix}>
                        <td className="py-2 font-medium text-stone-800">{c.name} ({c.prefix})</td>
                        <td className="py-2">{c.count}</td>
                        <td className="py-2">{Number(c.grossWeight).toFixed(3)}</td>
                        <td className="py-2">{Number(c.netWeight).toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-base font-semibold text-stone-900">Purity-wise Summary</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-stone-200 text-stone-500">
                    <tr>
                      <th className="py-2">Purity</th>
                      <th className="py-2">Count</th>
                      <th className="py-2">Gross (g)</th>
                      <th className="py-2">Net (g)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {report.byPurity.map((p) => (
                      <tr key={p.purity}>
                        <td className="py-2 font-semibold text-amber-800">{p.purity}</td>
                        <td className="py-2">{p.count}</td>
                        <td className="py-2">{Number(p.grossWeight).toFixed(3)}</td>
                        <td className="py-2">{Number(p.netWeight).toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
