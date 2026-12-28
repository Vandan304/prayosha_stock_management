import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit3, Printer, RotateCcw, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { fetchItemById } from '../../services/itemService';
import api from '../../services/api';

export default function ItemDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [qrUrl, setQrUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [returnHistory, setReturnHistory] = useState([]);
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [selectedReturnComp, setSelectedReturnComp] = useState(null);
  const [returnReason, setReturnReason] = useState('');
  const [returning, setReturning] = useState(false);
  const [returnSuccess, setReturnSuccess] = useState('');
  const [returnError, setReturnError] = useState('');

  const loadReturnHistory = (itemId) => {
    api
      .get(`/items/${itemId}/return-history`)
      .then((res) => setReturnHistory(res.data?.data || []))
      .catch(() => setReturnHistory([]));
  };

  useEffect(() => {
    fetchItemById(id)
      .then((data) => {
        setItem(data);
        if (data?.isPendalButti) {
          loadReturnHistory(data._id);
        }
      })
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load item.'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!item?.qrToken) {
      setQrUrl('');
      return undefined;
    }

    let objectUrl = '';
    let cancelled = false;

    api
      .get(`/qr/admin/${encodeURIComponent(item.qrToken)}/image`, {
        responseType: 'blob',
      })
      .then((res) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.data);
        setQrUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setQrUrl('');
      });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [item?.qrToken]);

  if (loading) {
    return <div className="py-16 text-center text-sm text-stone-500">Loading item details...</div>;
  }

  if (error || !item) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error || 'Item not found.'}
      </div>
    );
  }

  const qrPreviewText = `Token: ${item.qrToken || '—'}`;
  const pendalSold = item.isPendalButti && (item.pendalStatus || 'AVAILABLE') === 'SOLD';
  const buttiSold = item.isPendalButti && (item.buttiStatus || 'AVAILABLE') === 'SOLD';
  const canReturn = item.isPendalButti && (pendalSold || buttiSold);

  const handleConfirmReturn = async () => {
    if (!selectedReturnComp) return;
    setReturning(true);
    setReturnError('');
    setReturnSuccess('');
    try {
      const res = await api.post(`/items/${item._id}/return-component`, {
        component: selectedReturnComp,
        reason: returnReason.trim(),
      });
      setItem(res.data.data);
      setReturnSuccess(res.data.message || 'Component restored to AVAILABLE.');
      setReturnModalOpen(false);
      setSelectedReturnComp(null);
      setReturnReason('');
      loadReturnHistory(item._id);
    } catch (err) {
      setReturnError(err?.response?.data?.message || 'Failed to return component.');
    } finally {
      setReturning(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {returnSuccess && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{returnSuccess}</span>
        </div>
      )}
      {returnError && !returnModalOpen && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{returnError}</span>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/items"
            className="rounded-lg border border-stone-300 p-2 text-stone-600 hover:bg-stone-100"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-stone-900">{item.objectId}</h1>
            <p className="text-sm text-stone-500">{item.objectName}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {canReturn && (
            <button
              type="button"
              onClick={() => {
                setSelectedReturnComp(null);
                setReturnReason('');
                setReturnError('');
                setReturnModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <RotateCcw className="h-4 w-4" /> Return / Restore Availability
            </button>
          )}
          <Link
            to={`/admin/items/${item._id}/edit`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            <Edit3 className="h-4 w-4" /> Edit Item
          </Link>
          <button
            type="button"
            onClick={() =>
              navigate(`/admin/labels?objectId=${encodeURIComponent(item.objectId)}`)
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800"
          >
            <Printer className="h-4 w-4" /> Print Label
          </button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm md:col-span-2">
          <h2 className="text-base font-semibold text-stone-900">Item Specifications</h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-stone-500">Object ID</p>
              <p className="font-bold text-stone-900">{item.objectId}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Object Name</p>
              <p className="font-semibold text-stone-900">{item.objectName}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Category</p>
              <p className="font-medium text-stone-800">{item.categoryNameSnapshot}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Jewellery Type</p>
              <p className="font-medium text-stone-800">{item.jewelleryType || 'Not Assigned'}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Size</p>
              <p className="font-medium text-stone-800">{item.size || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Gross Weight</p>
              <p className="font-semibold text-stone-900">{Number(item.grossWeight).toFixed(3)} g</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Net Weight</p>
              <p className="font-semibold text-stone-900">{Number(item.netWeight).toFixed(3)} g</p>
            </div>
            {item.isPendalButti && (
              <div className="col-span-2 grid gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4 sm:grid-cols-2">
                <div className="space-y-1 rounded-lg bg-white p-3 border border-amber-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-stone-800">Pendal</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        (item.pendalStatus || 'AVAILABLE') === 'SOLD'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {item.pendalStatus || 'AVAILABLE'}
                    </span>
                  </div>
                  <p className="text-xs text-stone-600">
                    Gross: <strong className="text-stone-900">{Number(item.pendalGrossWeight || 0).toFixed(3)} g</strong>
                  </p>
                  <p className="text-xs text-stone-600">
                    Net: <strong className="text-stone-900">{Number(item.pendalNetWeight || 0).toFixed(3)} g</strong>
                  </p>
                </div>
                <div className="space-y-1 rounded-lg bg-white p-3 border border-amber-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-stone-800">Butti</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        (item.buttiStatus || 'AVAILABLE') === 'SOLD'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {item.buttiStatus || 'AVAILABLE'}
                    </span>
                  </div>
                  <p className="text-xs text-stone-600">
                    Gross: <strong className="text-stone-900">{Number(item.buttiGrossWeight || 0).toFixed(3)} g</strong>
                  </p>
                  <p className="text-xs text-stone-600">
                    Net: <strong className="text-stone-900">{Number(item.buttiNetWeight || 0).toFixed(3)} g</strong>
                  </p>
                </div>
              </div>
            )}
            <div>
              <p className="text-xs text-stone-500">Purity</p>
              <p className="font-semibold text-stone-900">{item.purity}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Stock Status</p>
              <p className="font-semibold text-amber-800">{item.status}</p>
            </div>
            {item.rsPrice !== null && item.rsPrice !== undefined && item.rsPrice !== '' && (
              <div>
                <p className="text-xs text-stone-500">RS Price</p>
                <p className="font-semibold text-stone-900">RS: {item.rsPrice}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-stone-500">Created Date</p>
              <p className="text-xs text-stone-700">{new Date(item.createdAt).toLocaleString()}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Updated Date</p>
              <p className="text-xs text-stone-700">{new Date(item.updatedAt).toLocaleString()}</p>
            </div>
            {item.notes && (
              <div className="col-span-2">
                <p className="text-xs text-stone-500">Notes</p>
                <p className="text-stone-700">{item.notes}</p>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-stone-900">QR Code</h2>
          {qrUrl ? (
            <>
              <img
                src={qrUrl}
                alt={`QR ${item.objectId}`}
                className="h-40 w-40 rounded-lg border border-stone-200 p-1"
              />
              <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-stone-50 p-2 text-left text-[11px] text-stone-600">{qrPreviewText}</pre>
            </>
          ) : (
            <p className="text-xs text-stone-400">No QR code assigned</p>
          )}
        </div>
      </div>

      {item.isPendalButti && returnHistory.length > 0 && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-stone-900">Return History</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 bg-stone-50 uppercase text-stone-600">
                <tr>
                  <th className="px-3 py-2">Date & Time</th>
                  <th className="px-3 py-2">Returned Component</th>
                  <th className="px-3 py-2">Status Change</th>
                  <th className="px-3 py-2">Admin</th>
                  <th className="px-3 py-2">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {returnHistory.map((log) => (
                  <tr key={log._id}>
                    <td className="px-3 py-2 text-stone-700">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="px-3 py-2 font-semibold text-stone-900">
                      {log.newData?.component || '—'}
                    </td>
                    <td className="px-3 py-2 text-emerald-700 font-medium">
                      SOLD → AVAILABLE
                    </td>
                    <td className="px-3 py-2 text-stone-700">
                      {log.performedBy?.name || log.performedBy?.username || log.performedBy?.email || 'Admin'}
                    </td>
                    <td className="px-3 py-2 text-stone-600">
                      {log.newData?.reason || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {returnModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">
                {selectedReturnComp ? 'Confirm Component Return' : 'Select Returned Component'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setReturnModalOpen(false);
                  setSelectedReturnComp(null);
                  setReturnError('');
                }}
                className="rounded p-1 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {returnError && (
              <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {returnError}
              </div>
            )}

            {!selectedReturnComp ? (
              <div className="space-y-3">
                <p className="text-xs text-stone-600">
                  {item.objectName} — Object ID: <strong className="text-amber-800">{item.objectId}</strong>
                </p>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg border border-stone-200 p-3">
                    <span>Pendal ({Number(item.pendalGrossWeight || 0).toFixed(3)} g / {Number(item.pendalNetWeight || 0).toFixed(3)} g)</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${pendalSold ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                      {item.pendalStatus || 'AVAILABLE'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-stone-200 p-3">
                    <span>Butti ({Number(item.buttiGrossWeight || 0).toFixed(3)} g / {Number(item.buttiNetWeight || 0).toFixed(3)} g)</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${buttiSold ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                      {item.buttiStatus || 'AVAILABLE'}
                    </span>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  {pendalSold && (
                    <button
                      type="button"
                      onClick={() => setSelectedReturnComp('PENDAL')}
                      className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-amber-800"
                    >
                      Only Pendal
                    </button>
                  )}
                  {buttiSold && (
                    <button
                      type="button"
                      onClick={() => setSelectedReturnComp('BUTTI')}
                      className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-black"
                    >
                      Only Butti
                    </button>
                  )}
                  {pendalSold && buttiSold && (
                    <button
                      type="button"
                      onClick={() => setSelectedReturnComp('BOTH')}
                      className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-emerald-800"
                    >
                      Both
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-stone-700">
                <p><strong>Item:</strong> {item.objectName} ({item.objectId})</p>
                <p>
                  <strong>Selected Component:</strong>{' '}
                  {selectedReturnComp === 'BOTH' ? 'BOTH' : `ONLY ${selectedReturnComp}`}
                </p>
                {(selectedReturnComp === 'PENDAL' || selectedReturnComp === 'BOTH') && (
                  <p>
                    <strong>Pendal Weight:</strong> {Number(item.pendalGrossWeight || 0).toFixed(3)} g Gross / {Number(item.pendalNetWeight || 0).toFixed(3)} g Net
                  </p>
                )}
                {(selectedReturnComp === 'BUTTI' || selectedReturnComp === 'BOTH') && (
                  <p>
                    <strong>Butti Weight:</strong> {Number(item.buttiGrossWeight || 0).toFixed(3)} g Gross / {Number(item.buttiNetWeight || 0).toFixed(3)} g Net
                  </p>
                )}
                <p><strong>Current Status:</strong> <span className="font-semibold text-red-700">SOLD</span></p>
                <p><strong>New Status:</strong> <span className="font-semibold text-emerald-700">AVAILABLE</span></p>
                <div>
                  <label className="mb-1 block font-medium text-stone-700">Return Reason (optional)</label>
                  <input
                    type="text"
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    placeholder="e.g., Returned by jeweller"
                    className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs focus:border-amber-600 focus:outline-none"
                  />
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={returning}
                    onClick={() => setSelectedReturnComp(null)}
                    className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={returning}
                    onClick={handleConfirmReturn}
                    className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    {returning ? 'Restoring...' : 'Confirm Return'}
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
