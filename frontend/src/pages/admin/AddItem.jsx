import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Printer, PlusCircle, AlertCircle } from 'lucide-react';
import { fetchCategories } from '../../services/categoryService';
import { createItem } from '../../services/itemService';
import api from '../../services/api';

const PURITIES = ['18K', '19K', '20K', '21K', '22K', '23K'];
const DEFAULT_JEWELLERY_TYPES = ['Plain Gold', 'Plain Casting', 'Diamond Casting'];
const isPendalButtiName = (name) =>
  /pendal.*butti|pandal.*butti/i.test(String(name || '').trim());

export default function AddItem() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdItem, setCreatedItem] = useState(null);

  const [form, setForm] = useState({
    objectName: '',
    category: '',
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
    notes: '',
  });

  const isPB = isPendalButtiName(form.objectName);
  const pbTotalGross = (
    (Number(form.pendalGrossWeight) || 0) + (Number(form.buttiGrossWeight) || 0)
  ).toFixed(3);
  const pbTotalNet = (
    (Number(form.pendalNetWeight) || 0) + (Number(form.buttiNetWeight) || 0)
  ).toFixed(3);

  useEffect(() => {
    fetchCategories({ isActive: true })
      .then(setCategories)
      .catch(() => setError('Failed to load active categories.'));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const gross = Number(form.grossWeight);
    const net = Number(form.netWeight);

    if (!form.objectName.trim()) {
      setError('Object Name is required.');
      return;
    }
    if (!form.category) {
      setError('Please select a Category.');
      return;
    }
    if (!form.jewelleryType) {
      setError('Please select a Jewellery Type.');
      return;
    }
    let payload;
    if (isPB) {
      const pG = Number(form.pendalGrossWeight);
      const pN = Number(form.pendalNetWeight);
      const bG = Number(form.buttiGrossWeight);
      const bN = Number(form.buttiNetWeight);

      if (form.pendalGrossWeight === '' || !Number.isFinite(pG) || pG < 0) {
        setError('Pendal Gross Weight must be a valid non-negative number.');
        return;
      }
      if (form.pendalNetWeight === '' || !Number.isFinite(pN) || pN < 0) {
        setError('Pendal Net Weight must be a valid non-negative number.');
        return;
      }
      if (pN > pG) {
        setError('Pendal Net Weight cannot exceed Pendal Gross Weight.');
        return;
      }
      if (form.buttiGrossWeight === '' || !Number.isFinite(bG) || bG < 0) {
        setError('Butti Gross Weight must be a valid non-negative number.');
        return;
      }
      if (form.buttiNetWeight === '' || !Number.isFinite(bN) || bN < 0) {
        setError('Butti Net Weight must be a valid non-negative number.');
        return;
      }
      if (bN > bG) {
        setError('Butti Net Weight cannot exceed Butti Gross Weight.');
        return;
      }
      const totalG = Number((pG + bG).toFixed(3));
      const totalN = Number((pN + bN).toFixed(3));
      if (totalG <= 0 || totalN <= 0) {
        setError('Combined Pendal Butti weights must be greater than zero.');
        return;
      }
      payload = {
        objectName: form.objectName.trim(),
        category: form.category,
        jewelleryType: form.jewelleryType,
        size: form.size.trim(),
        pendalGrossWeight: Number(pG.toFixed(3)),
        pendalNetWeight: Number(pN.toFixed(3)),
        buttiGrossWeight: Number(bG.toFixed(3)),
        buttiNetWeight: Number(bN.toFixed(3)),
        grossWeight: totalG,
        netWeight: totalN,
        purity: form.purity,
        is916: form.purity === '22K',
        rsPrice: form.rsPrice.trim() === '' ? null : Number(form.rsPrice),
        notes: form.notes.trim(),
      };
    } else {
      if (!Number.isFinite(gross) || gross <= 0) {
        setError('Gross Weight must be greater than zero.');
        return;
      }
      if (!Number.isFinite(net) || net <= 0) {
        setError('Net Weight must be greater than zero.');
        return;
      }
      if (net > gross) {
        setError('Net Weight cannot exceed Gross Weight.');
        return;
      }
      payload = {
        objectName: form.objectName.trim(),
        category: form.category,
        jewelleryType: form.jewelleryType,
        size: form.size.trim(),
        grossWeight: Number(gross.toFixed(3)),
        netWeight: Number(net.toFixed(3)),
        purity: form.purity,
        is916: form.purity === '22K',
        rsPrice: form.rsPrice.trim() === '' ? null : Number(form.rsPrice),
        notes: form.notes.trim(),
      };
    }

    setSubmitting(true);
    try {
      const item = await createItem(payload);
      setCreatedItem(item);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to add jewellery item.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setCreatedItem(null);
    setError('');
    setForm({
      objectName: '',
      category: '',
      jewelleryType: '',
      size: '',
      grossWeight: '',
      netWeight: '',
      purity: '22K',
      rsPrice: '',
      notes: '',
    });
  };

  if (createdItem) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3 text-emerald-700">
          <CheckCircle2 className="h-7 w-7" />
          <h1 className="text-xl font-bold text-stone-900">
            Jewellery Item Created
          </h1>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 rounded-xl bg-stone-50 p-5 text-sm">
          <div>
            <p className="text-xs text-stone-500">Object ID</p>
            <p className="text-lg font-bold text-amber-800">{createdItem.objectId}</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Object Name</p>
            <p className="font-semibold text-stone-900">{createdItem.objectName}</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Category</p>
            <p className="font-medium text-stone-800">{createdItem.categoryNameSnapshot}</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Jewellery Type</p>
            <p className="font-medium text-stone-800">{createdItem.jewelleryType}</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Purity</p>
            <p className="font-medium text-stone-800">{createdItem.purity}</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Gross Weight</p>
            <p className="font-medium text-stone-800">{Number(createdItem.grossWeight).toFixed(3)} g</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Net Weight</p>
            <p className="font-medium text-stone-800">{Number(createdItem.netWeight).toFixed(3)} g</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={resetForm}
            className="inline-flex items-center gap-2 rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            <PlusCircle className="h-4 w-4" />
            Add Another Item
          </button>
          <button
            type="button"
            onClick={() =>
              navigate(`/admin/labels?objectId=${encodeURIComponent(createdItem.objectId)}`)
            }
            className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800"
          >
            <Printer className="h-4 w-4" />
            Print Jewellery Label
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Add New Jewellery</h1>
        <p className="text-sm text-stone-500">
          Object ID and secure QR token are generated automatically by the server.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">
              Category *
            </label>
            <select
              required
              value={form.category}
              onChange={(e) => {
                const catId = e.target.value;
                const selectedCat = categories.find((c) => c._id === catId);
                setForm({
                  ...form,
                  category: catId,
                  objectName: selectedCat ? selectedCat.name : '',
                });
              }}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            >
              <option value="">Select Category</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name} ({cat.prefix})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">
              Object Name (Auto-populated)
            </label>
            <input
              type="text"
              readOnly
              value={form.objectName}
              placeholder="Select a category first"
              className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">
              Jewellery Type *
            </label>
            <select
              required
              value={form.jewelleryType}
              onChange={(e) => setForm({ ...form, jewelleryType: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            >
              <option value="">Select Jewellery Type</option>
              {jewelleryTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">
              Size (Optional)
            </label>
            <input
              type="text"
              value={form.size}
              onChange={(e) => setForm({ ...form, size: e.target.value })}
              placeholder="e.g. 20"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            />
          </div>

          {isPB ? (
            <div className="sm:col-span-2 grid gap-4 rounded-xl border border-amber-200 bg-amber-50/50 p-4 sm:grid-cols-2">
              <div className="sm:col-span-2 text-xs font-semibold uppercase tracking-wide text-amber-800">
                Pendal Details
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
                  value={form.pendalGrossWeight}
                  onChange={(e) => setForm({ ...form, pendalGrossWeight: e.target.value })}
                  placeholder="0.000"
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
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
                  value={form.pendalNetWeight}
                  onChange={(e) => setForm({ ...form, pendalNetWeight: e.target.value })}
                  placeholder="0.000"
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2 pt-1 text-xs font-semibold uppercase tracking-wide text-amber-800">
                Butti Details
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
                  value={form.buttiGrossWeight}
                  onChange={(e) => setForm({ ...form, buttiGrossWeight: e.target.value })}
                  placeholder="0.000"
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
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
                  value={form.buttiNetWeight}
                  onChange={(e) => setForm({ ...form, buttiNetWeight: e.target.value })}
                  placeholder="0.000"
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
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
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Gross Weight (grams) *
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={form.grossWeight}
                  onChange={(e) => setForm({ ...form, grossWeight: e.target.value })}
                  placeholder="0.000"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Net Weight (grams) *
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={form.netWeight}
                  onChange={(e) => setForm({ ...form, netWeight: e.target.value })}
                  placeholder="0.000"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">
              Purity *
            </label>
            <select
              required
              value={form.purity}
              onChange={(e) => setForm({ ...form, purity: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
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
            <label className="mb-1 block text-xs font-medium text-stone-700">
              RS Price (Optional)
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={form.rsPrice}
              onChange={(e) => setForm({ ...form, rsPrice: e.target.value })}
              placeholder="e.g. 25000"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">
              Stock Status
            </label>
            <input
              type="text"
              value="Available"
              disabled
              className="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-500"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-stone-700">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional remarks..."
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-stone-100 pt-4">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-amber-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
          >
            {submitting ? 'Saving...' : 'Save Jewellery Item'}
          </button>
        </div>
      </form>
    </div>
  );
}
