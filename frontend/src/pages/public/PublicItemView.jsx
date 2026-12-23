import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Gem, ShieldCheck, AlertCircle } from 'lucide-react';
import api from '../../services/api';

export default function PublicItemView() {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadItem = async () => {
      setLoading(true);
      setError('');

      try {
        // Automatic Admin/Public detection via existing session cookie
        const adminRes = await api.get(`/qr/admin/${encodeURIComponent(token)}`);
        if (!active) return;
        setIsAdmin(true);
        setItem(adminRes.data.data);
      } catch (adminErr) {
        if (!active) return;

        // If unauthenticated or session expired (401/403), fall back to public endpoint
        const status = adminErr?.response?.status;
        if (status === 401 || status === 403) {
          try {
            const pubRes = await api.get(`/qr/public/${encodeURIComponent(token)}`);
            if (!active) return;
            setIsAdmin(false);
            setItem(pubRes.data.data);
          } catch (pubErr) {
            if (!active) return;
            setError(
              pubErr?.response?.data?.message ||
                'Unable to verify this jewellery QR code.'
            );
          }
        } else {
          setError(
            adminErr?.response?.data?.message ||
              'Unable to verify this jewellery QR code.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    if (token) {
      loadItem();
    } else {
      setError('Invalid QR code.');
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-50 px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-amber-200/80 bg-white p-8 shadow-sm">
        <div className="flex items-center justify-center gap-3 border-b border-stone-100 pb-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-50 text-amber-700">
            <Gem className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-wide text-stone-900">
              PRAYOSHA JEWELLERS
            </h1>
            <p className="text-xs font-medium text-amber-800">
              {isAdmin ? 'Verified Admin Stock View' : 'Jewellery Verification'}
            </p>
          </div>
        </div>

        {loading && (
          <div className="py-10 text-center text-sm text-stone-500">
            Verifying QR code...
          </div>
        )}

        {!loading && error && (
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && item && !isAdmin && (
          <div className="mt-6 space-y-4 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
              <ShieldCheck className="h-4 w-4" />
              Authentic Prayosha Jewellers Item
            </div>
            <div className="rounded-xl bg-stone-50 p-5">
              <p className="text-xs uppercase tracking-wider text-stone-500">
                Object ID
              </p>
              <p className="mt-1 text-2xl font-bold text-stone-900">
                {item.objectId}
              </p>
              <p className="mt-4 text-xs uppercase tracking-wider text-stone-500">
                Item Name
              </p>
              <p className="mt-1 text-lg font-semibold text-amber-900">
                {item.objectName}
              </p>
            </div>
          </div>
        )}

        {!loading && !error && item && isAdmin && (
          <div className="mt-6 space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-stone-50 p-4">
              <div>
                <p className="text-xs text-stone-500">Object ID</p>
                <p className="font-bold text-stone-900">{item.objectId}</p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Status</p>
                <p className="font-semibold text-amber-800">{item.status}</p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Object Name</p>
                <p className="font-medium text-stone-900">{item.objectName}</p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Category</p>
                <p className="font-medium text-stone-900">{item.category}</p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Gross Weight</p>
                <p className="font-medium text-stone-900">
                  {Number(item.grossWeight).toFixed(3)} g
                </p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Net Weight</p>
                <p className="font-medium text-stone-900">
                  {Number(item.netWeight).toFixed(3)} g
                </p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Purity</p>
                <p className="font-medium text-stone-900">{item.purity}</p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Size</p>
                <p className="font-medium text-stone-900">{item.size || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Created</p>
                <p className="text-xs text-stone-700">
                  {new Date(item.createdAt).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Updated</p>
                <p className="text-xs text-stone-700">
                  {new Date(item.updatedAt).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
