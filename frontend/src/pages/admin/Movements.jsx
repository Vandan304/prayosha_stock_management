import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import api from '../../services/api';

const MOVEMENT_TYPES = [
  'Stock Added',
  'Stock Sold',
  'Sales Return',
  'Stock Adjustment',
  'Stock Archived',
  'Stock Restored',
];

export default function Movements() {
  const [movements, setMovements] = useState([]);
  const [q, setQ] = useState('');
  const [movementType, setMovementType] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMovements = async () => {
    setLoading(true);
    setError('');
    try {
      const params = { limit: 50 };
      if (q.trim()) params.q = q.trim();
      if (movementType) params.movementType = movementType;
      const res = await api.get('/movements', { params });
      setMovements(res.data.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load stock movements.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMovements();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movementType]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Stock Movements</h1>
        <p className="text-sm text-stone-500">Permanent history of every inventory status change.</p>
      </div>

      <div className="flex flex-wrap gap-2 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadMovements();
          }}
          className="relative flex-1"
        >
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by Object ID, Object Name, or Movement ID..."
            className="w-full rounded-lg border border-stone-300 py-2 pl-9 pr-3 text-sm"
          />
        </form>
        <select
          value={movementType}
          onChange={(e) => setMovementType(e.target.value)}
          className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
        >
          <option value="">All Types</option>
          {MOVEMENT_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Movement ID</th>
                <th className="px-4 py-3">Object ID</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status Change</th>
                <th className="px-4 py-3">Weight (G/N)</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-stone-500">Loading...</td></tr>
              ) : movements.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-stone-400">No stock movements recorded yet.</td></tr>
              ) : (
                movements.map((m) => (
                  <tr key={m._id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-semibold text-amber-800">{m.movementId}</td>
                    <td className="px-4 py-3 font-semibold">{m.objectId}</td>
                    <td className="px-4 py-3">{m.movementType}</td>
                    <td className="px-4 py-3 text-xs text-stone-600">
                      {m.previousStatus || '—'} → {m.newStatus}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {Number(m.grossWeight).toFixed(3)} / {Number(m.netWeight).toFixed(3)} g
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-600">{m.reason || '—'}</td>
                    <td className="px-4 py-3 text-xs text-stone-500">
                      {new Date(m.timestamp).toLocaleString()}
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
