import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit3, Printer } from 'lucide-react';
import { fetchItemById } from '../../services/itemService';
import api from '../../services/api';

export default function ItemDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [qrUrl, setQrUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchItemById(id)
      .then(setItem)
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

  return (
    <div className="mx-auto max-w-4xl space-y-6">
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

        <div className="flex gap-2">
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
    </div>
  );
}
