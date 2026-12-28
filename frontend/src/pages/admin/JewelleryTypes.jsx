import { useEffect, useState } from 'react';
import { Plus, Edit3, Check, X } from 'lucide-react';
import {
  createJewelleryType,
  fetchJewelleryTypes,
  updateJewelleryType,
  updateJewelleryTypeStatus,
} from '../../services/jewelleryTypeService';

export default function JewelleryTypes() {
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  const loadTypes = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchJewelleryTypes();
      setTypes(data || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load jewellery types.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTypes();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    const clean = newName.trim().replace(/\s+/g, ' ');
    if (!clean) {
      setError('Jewellery Type name is required.');
      return;
    }
    try {
      await createJewelleryType({ name: clean });
      setNewName('');
      setShowAdd(false);
      await loadTypes();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to create jewellery type.');
    }
  };

  const handleSaveEdit = async (id) => {
    setError('');
    const clean = editName.trim().replace(/\s+/g, ' ');
    if (!clean) {
      setError('Jewellery Type name cannot be empty.');
      return;
    }
    try {
      await updateJewelleryType(id, { name: clean });
      setEditingId(null);
      await loadTypes();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update jewellery type.');
    }
  };

  const handleToggleStatus = async (jt) => {
    setError('');
    try {
      await updateJewelleryTypeStatus(jt._id, !jt.isActive);
      await loadTypes();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update status.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Jewellery Type Management</h1>
          <p className="text-sm text-stone-500">
            Manage dynamic jewellery types for Add &amp; Edit Jewellery ({types.length} total)
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800"
        >
          <Plus className="h-4 w-4" /> ADD JEWELLERY TYPE
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {showAdd && (
        <form onSubmit={handleCreate} className="flex flex-wrap gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Jewellery Type Name (e.g. Plain Gold, Antique Gold)"
            className="flex-1 min-w-[240px] rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-white hover:bg-stone-900"
          >
            Create
          </button>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Jewellery Type Name</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={3} className="px-4 py-10 text-center text-stone-500">
                    Loading jewellery types...
                  </td>
                </tr>
              ) : types.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-10 text-center text-stone-400">
                    No jewellery types yet. Click &quot;ADD JEWELLERY TYPE&quot; to create one.
                  </td>
                </tr>
              ) : (
                types.map((jt) => (
                  <tr key={jt._id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-medium text-stone-900">
                      {editingId === jt._id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="rounded border border-stone-300 px-2 py-1 text-sm"
                          />
                          <button type="button" onClick={() => handleSaveEdit(jt._id)} className="text-emerald-700">
                            <Check className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => setEditingId(null)} className="text-stone-500">
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        jt.name
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          jt.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-stone-100 text-stone-500'
                        }`}
                      >
                        {jt.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(jt._id);
                            setEditName(jt.name);
                          }}
                          className="rounded border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                          title="Edit"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(jt)}
                          className="rounded border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
                        >
                          {jt.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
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
