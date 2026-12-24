import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  QrCode,
  Printer,
  Edit3,
  Archive,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import api from '../../services/api';
import QRScannerWidget from '../../components/QRScanner';
import ConfirmDialog from '../../components/ConfirmDialog';

export default function AdminQRScannerPage() {
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    objectName: '',
    size: '',
    grossWeight: '',
    netWeight: '',
    rsPrice: '',
    notes: '',
  });

  const fetchAdminItem = async (scannedValue) => {
    const cleaned = String(scannedValue || '').trim();
    if (!cleaned) return;

    setLoading(true);
    setError('');
    setSuccessMsg('');
    setItem(null);
    setEditing(false);

    // Detect new plain-text Object ID format (e.g. LR-0001) vs legacy QR token
    const isObjectId = /^[A-Z0-9]+-\d+$/i.test(cleaned);
    const endpoint = isObjectId
      ? `/qr/admin/by-object-id/${encodeURIComponent(cleaned.toUpperCase())}`
      : `/qr/admin/${encodeURIComponent(cleaned)}`;

    try {
      const res = await api.get(endpoint);
      setItem(res.data.data);
      setEditForm({
        objectName: res.data.data.objectName,
        size: res.data.data.size || '',
        grossWeight: res.data.data.grossWeight,
        netWeight: res.data.data.netWeight,
        rsPrice:
          res.data.data.rsPrice !== null && res.data.data.rsPrice !== undefined
            ? String(res.data.data.rsPrice)
            : '',
        notes: res.data.data.notes || '',
      });
    } catch (err) {
      setItem(null);
      setError(
        err?.response?.data?.message || 'Failed to fetch item for this QR code.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!item) return;
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.patch(`/items/${item.id}/status`, {
        status: newStatus,
      });
      setItem((prev) => ({
        ...prev,
        status: res.data.data.status,
        updatedAt: res.data.data.updatedAt,
      }));
      setSuccessMsg(`Status updated to ${newStatus}.`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update status.');
    }
  };

  const handleArchiveConfirm = async () => {
    if (!item) return;
    setArchiveOpen(false);
    setError('');
    setSuccessMsg('');
    try {
      await api.patch(`/items/${item.id}/archive`);
      setItem((prev) => ({ ...prev, status: 'Archived' }));
      setSuccessMsg(`Item ${item.objectId} has been archived.`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to archive item.');
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!item) return;
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.put(`/items/${item.id}`, {
        objectName: editForm.objectName,
        size: editForm.size,
        grossWeight: Number(editForm.grossWeight),
        netWeight: Number(editForm.netWeight),
        rsPrice: String(editForm.rsPrice).trim() === '' ? null : Number(editForm.rsPrice),
        notes: editForm.notes.trim(),
      });
      setItem((prev) => ({
        ...prev,
        objectName: res.data.data.objectName,
        size: res.data.data.size,
        grossWeight: res.data.data.grossWeight,
        netWeight: res.data.data.netWeight,
        rsPrice: res.data.data.rsPrice ?? null,
        notes: res.data.data.notes || '',
        updatedAt: res.data.data.updatedAt,
      }));
      setEditing(false);
      setSuccessMsg('Item updated successfully.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update item.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div className="flex items-center gap-3">
        <QrCode className="h-7 w-7 text-amber-700" />
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Admin QR Scanner
          </h1>
          <p className="text-sm text-stone-500">
            Scan a Prayosha Jewellers label QR code to inspect or manage stock.
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <QRScannerWidget onScanSuccess={fetchAdminItem} />
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          {loading && (
            <p className="py-10 text-center text-sm text-stone-500">
              Loading item details...
            </p>
          )}

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {!loading && !item && !error && (
            <p className="py-10 text-center text-sm text-stone-400">
              Scan a QR code or enter a token to view item details.
            </p>
          )}

          {!loading && item && (
            <div className="space-y-4">
              <div className="flex items-start justify-between border-b border-stone-100 pb-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                    {item.category}
                  </span>
                  <h2 className="text-xl font-bold text-stone-900">
                    {item.objectId}
                  </h2>
                  <p className="text-sm font-medium text-stone-700">
                    {item.objectName}
                  </p>
                </div>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                  {item.status}
                </span>
              </div>

              {!editing ? (
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-stone-500">Gross Weight</p>
                    <p className="font-semibold">
                      {Number(item.grossWeight).toFixed(3)} g
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-stone-500">Net Weight</p>
                    <p className="font-semibold">
                      {Number(item.netWeight).toFixed(3)} g
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-stone-500">Purity</p>
                    <p className="font-semibold">
                      {item.is916 ? `916 / ${item.purity}` : item.purity}
                    </p>
                  </div>
                  {item.size && item.size.trim() && (
                    <div>
                      <p className="text-xs text-stone-500">Size</p>
                      <p className="font-semibold">{item.size}</p>
                    </div>
                  )}
                  {item.rsPrice !== null && item.rsPrice !== undefined && Number(item.rsPrice) > 0 && (
                    <div>
                      <p className="text-xs text-stone-500">RS Price</p>
                      <p className="font-semibold">₹{item.rsPrice}</p>
                    </div>
                  )}
                  {item.notes && item.notes.trim() && (
                    <div className="col-span-2">
                      <p className="text-xs text-stone-500">Notes</p>
                      <p className="font-medium text-stone-800 whitespace-pre-wrap">{item.notes}</p>
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleEditSave} className="space-y-3 text-sm">
                  <input
                    type="text"
                    value={editForm.objectName}
                    onChange={(e) =>
                      setEditForm({ ...editForm, objectName: e.target.value })
                    }
                    placeholder="Object Name"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                    required
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={editForm.size}
                      onChange={(e) =>
                        setEditForm({ ...editForm, size: e.target.value })
                      }
                      placeholder="Size"
                      className="rounded-lg border border-stone-300 px-3 py-2"
                    />
                    <input
                      type="number"
                      step="0.001"
                      value={editForm.grossWeight}
                      onChange={(e) =>
                        setEditForm({ ...editForm, grossWeight: e.target.value })
                      }
                      placeholder="Gross (g)"
                      className="rounded-lg border border-stone-300 px-3 py-2"
                      required
                    />
                    <input
                      type="number"
                      step="0.001"
                      value={editForm.netWeight}
                      onChange={(e) =>
                        setEditForm({ ...editForm, netWeight: e.target.value })
                      }
                      placeholder="Net (g)"
                      className="rounded-lg border border-stone-300 px-3 py-2"
                      required
                    />
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editForm.rsPrice}
                    onChange={(e) =>
                      setEditForm({ ...editForm, rsPrice: e.target.value })
                    }
                    placeholder="RS Price (optional, ₹)"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                  <textarea
                    rows={2}
                    value={editForm.notes}
                    onChange={(e) =>
                      setEditForm({ ...editForm, notes: e.target.value })
                    }
                    placeholder="Notes (optional)"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="flex flex-wrap gap-2 border-t border-stone-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Item
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/admin/labels?objectId=${encodeURIComponent(item.objectId)}`)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Reprint Label
                </button>
                <select
                  value={item.status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium text-stone-700"
                >
                  <option value="Available">Available</option>
                  <option value="Sold">Sold</option>
                </select>
                {item.status !== 'Archived' && (
                  <button
                    type="button"
                    onClick={() => setArchiveOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Archive
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={archiveOpen}
        title="Archive Jewellery Item"
        message={`Are you sure you want to archive ${item?.objectId} (${item?.objectName})? Archived items cannot be scanned as active stock, and their Object ID will never be reused.`}
        confirmLabel="Archive Item"
        onConfirm={handleArchiveConfirm}
        onCancel={() => setArchiveOpen(false)}
      />
    </div>
  );
}
