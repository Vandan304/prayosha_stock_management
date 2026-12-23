import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { fetchDeletedItems } from '../../services/itemService';

export default function DeletedItems() {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDeleted = async (search = q) => {
    setLoading(true);
    setError('');
    try {
      const params = { limit: 50 };
      if (search.trim()) params.q = search.trim();
      const res = await fetchDeletedItems(params);
      setItems(res.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load deleted items history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeleted('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Deleted Items History</h1>
        <p className="text-sm text-stone-500">
          Permanent audit log of deleted jewellery items. Deleted Object IDs are never reused.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadDeleted(q);
        }}
        className="flex gap-2 rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search deleted Object ID or Object Name..."
            className="w-full rounded-lg border border-stone-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-white hover:bg-stone-900"
        >
          Search
        </button>
      </form>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Object ID</th>
                <th className="px-4 py-3">Object Name</th>
                <th className="px-4 py-3">Weight (G/N)</th>
                <th className="px-4 py-3">Purity</th>
                <th className="px-4 py-3">Prev. Status</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Deleted By</th>
                <th className="px-4 py-3">Deleted At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-stone-500">Loading...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-stone-400">No deleted items recorded yet.</td></tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-semibold text-red-700">{item.objectId}</td>
                    <td className="px-4 py-3">{item.objectName}</td>
                    <td className="px-4 py-3 text-xs">
                      {Number(item.grossWeight).toFixed(3)} / {Number(item.netWeight).toFixed(3)} g
                    </td>
                    <td className="px-4 py-3">{item.purity}</td>
                    <td className="px-4 py-3 text-xs">{item.previousStatus}</td>
                    <td className="px-4 py-3 text-xs text-stone-600">{item.reason}</td>
                    <td className="px-4 py-3 text-xs text-stone-600">{item.deletedBy?.name || 'Admin'}</td>
                    <td className="px-4 py-3 text-xs text-stone-500">
                      {new Date(item.deletedAt).toLocaleString()}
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
