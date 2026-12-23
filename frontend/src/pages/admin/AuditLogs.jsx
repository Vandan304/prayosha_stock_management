import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import api from '../../services/api';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/audit-logs', { params: { limit: 50 } })
      .then((res) => setLogs(res.data.data || []))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load audit logs.'))
      .finally(() => setLoading(false));
  }, []);

  const handleBackupDownload = async () => {
    try {
      const res = await api.get('/audit-logs/backup/export', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `prayosha-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to download backup.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Audit Logs &amp; Backup</h1>
          <p className="text-sm text-stone-500">Append-only record of administrative operations.</p>
        </div>
        <button
          type="button"
          onClick={handleBackupDownload}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800"
        >
          <Download className="h-4 w-4" /> Export Safe Backup (JSON)
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Entity ID</th>
                <th className="px-4 py-3">Performed By</th>
                <th className="px-4 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-stone-500">Loading...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-stone-400">No audit records yet.</td></tr>
              ) : (
                logs.map((log) => (
                  <tr key={log._id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-semibold text-amber-800">{log.action}</td>
                    <td className="px-4 py-3">{log.entityType}</td>
                    <td className="px-4 py-3 font-mono text-xs">{log.entityId}</td>
                    <td className="px-4 py-3 text-stone-600">{log.performedBy?.name || 'Admin'}</td>
                    <td className="px-4 py-3 text-xs text-stone-500">
                      {new Date(log.timestamp).toLocaleString()}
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
