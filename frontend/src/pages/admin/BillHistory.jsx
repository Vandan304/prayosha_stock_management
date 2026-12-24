import { useEffect, useState } from 'react';
import { Eye, Printer, Search, X } from 'lucide-react';
import api from '../../services/api';
import EstimatePrint from '../../components/EstimatePrint';

export default function BillHistory() {
  const [bills, setBills] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedBill, setSelectedBill] = useState(null);

  const loadBills = async (qVal = query) => {
    setLoading(true);
    try {
      const res = await api.get('/bills', { params: { q: qVal.trim(), limit: 50 } });
      setBills(res.data.data || []);
    } catch {
      setBills([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBills();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="print:hidden">
        <h1 className="text-2xl font-bold text-stone-900">Bill History</h1>
        <p className="text-sm text-stone-500">View and reprint saved or finalized wholesale estimates.</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadBills();
        }}
        className="flex gap-2 print:hidden"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Bill Number or Jeweller Name..."
            className="w-full rounded-lg border border-stone-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <button type="submit" className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-white">
          Search
        </button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm print:hidden">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-600">
            <tr>
              <th className="px-4 py-3">Bill No.</th>
              <th className="px-4 py-3">Jeweller</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Net Wt</th>
              <th className="px-4 py-3">Fine</th>
              <th className="px-4 py-3">Total Amt</th>
              <th className="px-4 py-3">Due Date</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {loading ? (
              <tr><td colSpan={9} className="px-4 py-10 text-center text-stone-500">Loading bills...</td></tr>
            ) : bills.length === 0 ? (
              <tr><td colSpan={9} className="px-4 py-10 text-center text-stone-500">No bills found.</td></tr>
            ) : (
              bills.map((b) => (
                <tr key={b._id} className="hover:bg-stone-50">
                  <td className="px-4 py-3 font-bold text-stone-900">{b.billNumber}</td>
                  <td className="px-4 py-3">{b.jewellerSnapshot?.jewellerName || '—'}</td>
                  <td className="px-4 py-3 text-xs">{b.billDate}</td>
                  <td className="px-4 py-3">{Number(b.totalNetWeight).toFixed(3)} g</td>
                  <td className="px-4 py-3 font-semibold text-amber-800">{Number(b.totalFineWeight).toFixed(3)} g</td>
                  <td className="px-4 py-3">₹ {Number(b.subTotal ?? b.totalAmount ?? 0).toFixed(2)}</td>
                  <td className="px-4 py-3 text-xs">{b.dueDate || '—'}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      {b.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setSelectedBill(b)} className="rounded border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-100" title="View">
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBill(b);
                          setTimeout(() => window.print(), 100);
                        }}
                        className="rounded border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-100"
                        title="Print"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedBill && (
        <>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:hidden">
            <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-stone-900">Estimate — {selectedBill.billNumber}</h3>
                <div className="flex gap-2">
                  <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white">
                    <Printer className="h-3.5 w-3.5" /> Print
                  </button>
                  <button type="button" onClick={() => setSelectedBill(null)} className="rounded p-1 hover:bg-stone-100">
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <EstimatePrint bill={selectedBill} />
            </div>
          </div>
          <div className="hidden print:block">
            <EstimatePrint bill={selectedBill} />
          </div>
        </>
      )}
    </div>
  );
}
