import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Printer, Search, CheckSquare, Square } from 'lucide-react';
import api from '../../services/api';
import LabelPreview from '../../components/LabelPreview';
import JewelleryLabel from '../../components/JewelleryLabel';

export default function LabelPrinting() {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('objectId') || '';

  const [query, setQuery] = useState(initialQuery);
  const [items, setItems] = useState([]);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [printMode, setPrintMode] = useState('both'); // 'both' | 'front' | 'back'

  const searchItems = async (qValue = query) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/items/search', {
        params: { q: qValue.trim(), limit: 50 },
      });
      const fetched = res.data.data || [];
      setItems(fetched);
      if (initialQuery && fetched.length === 1) {
        setSelectedIds(new Set([fetched[0]._id]));
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          'Failed to load items. Please ensure you are logged in as Admin.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    searchItems(initialQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectedItems = items.filter((it) => selectedIds.has(it._id));

  const handlePrintSelected = (modeOverride) => {
    if (selectedItems.length === 0) return;
    if (modeOverride) setPrintMode(modeOverride);
    setTimeout(() => window.print(), 60);
  };

  const handlePrintSingle = (item, modeOverride = printMode) => {
    setSelectedIds(new Set([item._id]));
    setPrintMode(modeOverride);
    setTimeout(() => window.print(), 80);
  };

  const handleTestPrint = () => {
    const first = selectedItems[0] || items[0];
    if (!first) return;
    setSelectedIds(new Set([first._id]));
    setTimeout(() => window.print(), 80);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Jewellery Label Printing
          </h1>
          <p className="text-sm text-stone-500">
            Exact 35 mm × 15 mm labels. Front shows Object ID, G/N weight, optional Size &amp; secure QR. Back shows optional RS Price.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={printMode}
            onChange={(e) => setPrintMode(e.target.value)}
            aria-label="Print mode"
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-700"
          >
            <option value="both">Both Sides (Front &amp; Back / Duplex)</option>
            <option value="front">Front Only</option>
            <option value="back">Back Only (RS Price)</option>
          </select>

          <button
            type="button"
            disabled={items.length === 0}
            onClick={handleTestPrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Test Print
          </button>

          <button
            type="button"
            disabled={selectedItems.length === 0}
            onClick={() => handlePrintSelected()}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            Print Selected ({selectedItems.length})
          </button>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          searchItems();
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Object ID (e.g. LC-0001) or Object Name..."
            className="w-full rounded-lg border border-stone-300 py-2 pl-9 pr-3 text-sm focus:border-amber-600 focus:outline-none"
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
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-stone-500">
          Loading items...
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => {
            const isSelected = selectedIds.has(item._id);
            return (
              <div key={item._id} className="space-y-2">
                <button
                  type="button"
                  onClick={() => toggleSelect(item._id)}
                  className="flex items-center gap-2 text-xs font-medium text-stone-700 hover:text-amber-800"
                >
                  {isSelected ? (
                    <CheckSquare className="h-4 w-4 text-amber-700" />
                  ) : (
                    <Square className="h-4 w-4 text-stone-400" />
                  )}
                  Select for batch print
                </button>
                <LabelPreview item={item} mode={printMode} onPrint={handlePrintSingle} />
              </div>
            );
          })}
        </div>
      )}

      {/* Hidden print-only container */}
      <div className="label-print-area hidden print:block">
        {selectedItems.map((item) => (
          <JewelleryLabel key={item._id} item={item} mode={printMode} />
        ))}
      </div>
    </div>
  );
}
