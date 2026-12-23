import { useEffect, useState } from 'react';
import { Plus, Edit3, Check, X } from 'lucide-react';
import { fetchCategorySummary } from '../../services/dashboardService';
import {
  createCategory,
  updateCategory,
  updateCategoryStatus,
} from '../../services/categoryService';

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [newForm, setNewForm] = useState({ name: '', prefix: '', description: '' });
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  const loadCategories = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchCategorySummary();
      setCategories(data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load categories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await createCategory({
        name: newForm.name.trim(),
        prefix: newForm.prefix.trim().toUpperCase(),
        description: newForm.description.trim(),
      });
      setNewForm({ name: '', prefix: '', description: '' });
      setShowAdd(false);
      loadCategories();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to create category.');
    }
  };

  const handleSaveEdit = async (id) => {
    setError('');
    try {
      await updateCategory(id, { name: editName.trim() });
      setEditingId(null);
      loadCategories();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update category.');
    }
  };

  const handleToggleStatus = async (cat) => {
    setError('');
    try {
      await updateCategoryStatus(cat._id, !cat.isActive);
      loadCategories();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update status.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Categories</h1>
          <p className="text-sm text-stone-500">
            Manage jewellery categories and prefixes ({categories.length} total)
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800"
        >
          <Plus className="h-4 w-4" /> Add Category
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {showAdd && (
        <form onSubmit={handleCreate} className="grid gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:grid-cols-4">
          <input
            type="text"
            required
            value={newForm.name}
            onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
            placeholder="Category Name"
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            value={newForm.prefix}
            onChange={(e) => setNewForm({ ...newForm, prefix: e.target.value.toUpperCase() })}
            placeholder="Prefix (e.g. LR)"
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm uppercase"
          />
          <input
            type="text"
            value={newForm.description}
            onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
            placeholder="Description (optional)"
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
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
                <th className="px-4 py-3">Category Name</th>
                <th className="px-4 py-3">Prefix</th>
                <th className="px-4 py-3">Total Items</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-stone-500">
                    Loading categories...
                  </td>
                </tr>
              ) : (
                categories.map((cat) => (
                  <tr key={cat._id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-medium text-stone-900">
                      {editingId === cat._id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="rounded border border-stone-300 px-2 py-1 text-sm"
                          />
                          <button type="button" onClick={() => handleSaveEdit(cat._id)} className="text-emerald-700">
                            <Check className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => setEditingId(null)} className="text-stone-500">
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        cat.name
                      )}
                    </td>
                    <td className="px-4 py-3 font-bold text-amber-800">{cat.prefix}</td>
                    <td className="px-4 py-3">{cat.totalItems}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          cat.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-stone-100 text-stone-500'
                        }`}
                      >
                        {cat.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-3 text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(cat._id);
                            setEditName(cat.name);
                          }}
                          className="inline-flex items-center gap-1 text-stone-600 hover:text-amber-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(cat)}
                          className={cat.isActive ? 'text-red-600 hover:underline' : 'text-emerald-700 hover:underline'}
                        >
                          {cat.isActive ? 'Deactivate' : 'Activate'}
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
