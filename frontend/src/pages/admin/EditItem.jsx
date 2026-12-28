import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { fetchItemById, updateItem, updateItemStatus } from '../../services/itemService';
import api from '../../services/api';

const PURITIES = ['18K', '19K', '20K', '21K', '22K', '23K'];
const DEFAULT_JEWELLERY_TYPES = ['Plain Gold', 'Plain Casting', 'Diamond Casting'];

export default function EditItem() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [jewelleryTypes, setJewelleryTypes] = useState(DEFAULT_JEWELLERY_TYPES);

  useEffect(() => {
    api
      .get('/jewellery-types/active')
      .then((res) => {
        const names = (res.data?.data || []).map((t) => t.name).filter(Boolean);
        if (names.length > 0) setJewelleryTypes(names);
      })
      .catch(() => {});
  }, []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    objectName: '',
    jewelleryType: '',
    size: '',
    grossWeight: '',
    netWeight: '',
    pendalGrossWeight: '',
    pendalNetWeight: '',
    buttiGrossWeight: '',
    buttiNetWeight: '',
    purity: '22K',
    rsPrice: '',
    status: 'Available',
    notes: '',
  });

  useEffect(() => {
    fetchItemById(id)
      .then((data) => {
        setItem(data);
        setForm({
          objectName: data.objectName,
          jewelleryType: data.jewelleryType || '',
          size: data.size || '',
          grossWeight: data.grossWeight,
          netWeight: data.netWeight,
          pendalGrossWeight: data.pendalGrossWeight ?? '',
          pendalNetWeight: data.pendalNetWeight ?? '',
          buttiGrossWeight: data.buttiGrossWeight ?? '',
          buttiNetWeight: data.buttiNetWeight ?? '',
          purity: data.purity,
          rsPrice: data.rsPrice ?? '',
          status: data.status,
          notes: data.notes || '',
        });
      })
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load item.'))
      .finally(() => setLoading(false));
  }, [id]);

  const isPB = Boolean(item?.isPendalButti);
  const pendalSold = isPB && (item?.pendalStatus || 'AVAILABLE') === 'SOLD';
  const buttiSold = isPB && (item?.buttiStatus || 'AVAILABLE') === 'SOLD';
  const bothSold = pendalSold && buttiSold;
  const pbTotalGross = (
    (Number(form.pendalGrossWeight) || 0) + (Number(form.buttiGrossWeight) || 0)
  ).toFixed(3);
  const pbTotalNet = (
    (Number(form.pendalNetWeight) || 0) + (Number(form.buttiNetWeight) || 0)
  ).toFixed(3);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const gross = Number(form.grossWeight);
    const net = Number(form.netWeight);
    if (net > gross) {
      setError('Net Weight cannot exceed Gross Weight.');
      return;
    }

    if (!form.jewelleryType) {
      setError('Please select a Jewellery Type.');
      return;
    }

    let updatePayload;
    if (isPB) {
      if (bothSold) {
        setError('Both Pendal and Butti are SOLD. Editing is not allowed.');
        return;
      }
      const pG = Number(form.pendalGrossWeight);
      const pN = Number(form.pendalNetWeight);
      const bG = Number(form.buttiGrossWeight);
      const bN = Number(form.buttiNetWeight);
      if (!pendalSold && (pN > pG || pG < 0 || pN < 0)) {
        setError('Pendal Net Weight must be non-negative and cannot exceed Pendal Gross Weight.');
        return;
      }
      if (!buttiSold && (bN > bG || bG < 0 || bN < 0)) {
        setError('Butti Net Weight must be non-negative and cannot exceed Butti Gross Weight.');
        return;
      }
      updatePayload = {
        objectName: form.objectName.trim(),
        jewelleryType: form.jewelleryType,
        size: form.size.trim(),
        purity: form.purity,
        is916: form.purity === '22K',
        rsPrice: String(form.rsPrice).trim() === '' ? null : Number(form.rsPrice),
        notes: form.notes.trim(),
      };
      if (!pendalSold) {
        updatePayload.pendalGrossWeight = Number(pG.toFixed(3));
        updatePayload.pendalNetWeight = Number(pN.toFixed(3));
      }
      if (!buttiSold) {
        updatePayload.buttiGrossWeight = Number(bG.toFixed(3));
        updatePayload.buttiNetWeight = Number(bN.toFixed(3));
      }
    } else {
      updatePayload = {
        objectName: form.objectName.trim(),
        jewelleryType: form.jewelleryType,
        size: form.size.trim(),
        grossWeight: Number(gross.toFixed(3)),
        netWeight: Number(net.toFixed(3)),
        purity: form.purity,
        is916: form.purity === '22K',
        rsPrice: String(form.rsPrice).trim() === '' ? null : Number(form.rsPrice),
        notes: form.notes.trim(),
      };
    }

    setSaving(true);
    try {
      await updateItem(id, updatePayload);

      if (!isPB && form.status !== item.status) {
        await updateItemStatus(id, form.status);
      }

      navigate(`/admin/items/${id}`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update item.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-stone-500">Loading item...</div>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          to={`/admin/items/${id}`}
          className="rounded-lg border border-stone-300 p-2 text-stone-600 hover:bg-stone-100"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Edit {item?.objectId}</h1>
          <p className="text-xs text-stone-500">
            Object ID and QR token remain unchanged.
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-stone-700">Object Name *</label>
            <input
              type="text"
              required
              value={form.objectName}
              onChange={(e) => setForm({ ...form, objectName: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">Jewellery Type *</label>
            <select
              required
              value={form.jewelleryType}
              onChange={(e) => setForm({ ...form, jewelleryType: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            >
              <option value="">Select Jewellery Type</option>
              {form.jewelleryType &&
                !jewelleryTypes.includes(form.jewelleryType) && (
                  <option value={form.jewelleryType}>
                    {form.jewelleryType} (Inactive)
                  </option>
                )}
              {jewelleryTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">Size</label>
            <input
              type="text"
              value={form.size}
              onChange={(e) => setForm({ ...form, size: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">Purity</label>
            <select
              value={form.purity}
              onChange={(e) => setForm({ ...form, purity: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            >
              {PURITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            {(form.purity === '22K' || form.purity === '18K') && (
              <p className="mt-1 text-[11px] text-amber-800">
                Backside label will display: Purity: {form.purity === '22K' ? '92' : 'R'}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">RS Price (Optional)</label>
            <input
              type="number"
              min="0"
              step="1"
              value={form.rsPrice}
              onChange={(e) => setForm({ ...form, rsPrice: e.target.value })}
              placeholder="e.g. 25000"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          {isPB ? (
            <div className="sm:col-span-2 grid gap-4 rounded-xl border border-amber-200 bg-amber-50/50 p-4 sm:grid-cols-2">
              <div className="sm:col-span-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                  Pendal Details
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    pendalSold
                      ? 'bg-red-100 text-red-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {pendalSold ? 'SOLD (Locked)' : 'AVAILABLE'}
                </span>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Pendal Gross Weight (g) *
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  required
                  disabled={pendalSold}
                  value={form.pendalGrossWeight}
                  onChange={(e) => setForm({ ...form, pendalGrossWeight: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm disabled:bg-stone-100 disabled:text-stone-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Pendal Net Weight (g) *
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  required
                  disabled={pendalSold}
                  value={form.pendalNetWeight}
                  onChange={(e) => setForm({ ...form, pendalNetWeight: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm disabled:bg-stone-100 disabled:text-stone-500"
                />
              </div>

              <div className="sm:col-span-2 flex items-center justify-between pt-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                  Butti Details
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    buttiSold
                      ? 'bg-red-100 text-red-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {buttiSold ? 'SOLD (Locked)' : 'AVAILABLE'}
                </span>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Butti Gross Weight (g) *
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  required
                  disabled={buttiSold}
                  value={form.buttiGrossWeight}
                  onChange={(e) => setForm({ ...form, buttiGrossWeight: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm disabled:bg-stone-100 disabled:text-stone-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Butti Net Weight (g) *
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  required
                  disabled={buttiSold}
                  value={form.buttiNetWeight}
                  onChange={(e) => setForm({ ...form, buttiNetWeight: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm disabled:bg-stone-100 disabled:text-stone-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-stone-600">
                  Total Gross Weight (Auto)
                </label>
                <input
                  type="text"
                  readOnly
                  value={`${pbTotalGross} g`}
                  className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm font-semibold text-amber-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-600">
                  Total Net Weight (Auto)
                </label>
                <input
                  type="text"
                  readOnly
                  value={`${pbTotalNet} g`}
                  className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm font-semibold text-amber-900"
                />
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">Gross Weight (g) *</label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={form.grossWeight}
                  onChange={(e) => setForm({ ...form, grossWeight: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">Net Weight (g) *</label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={form.netWeight}
                  onChange={(e) => setForm({ ...form, netWeight: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">Stock Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            >
              <option value="Available">Available</option>
              <option value="Sold">Sold</option>
              <option value="Archived">Archived</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-stone-700">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-stone-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-amber-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
