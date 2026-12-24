export default function EstimatePrint({ bill }) {
  if (!bill) return null;

  const j = bill.jewellerSnapshot || {};
  const items = bill.items || [];

  return (
    <div className="estimate-print-sheet bg-white p-4 text-black font-sans text-xs">
      <div className="border-2 border-black">
        {/* Header */}
        <div className="border-b-2 border-black px-3 py-2 text-center">
          <h1 className="text-lg font-bold tracking-widest">ESTIMATE</h1>
        </div>

        {/* Jeweller & Bill Info */}
        <div className="grid grid-cols-2 border-b border-black">
          <div className="border-r border-black p-2 space-y-0.5">
            <p className="font-bold text-sm">{j.jewellerName || '—'}</p>
            <p>Owner: {j.ownerName || '—'}</p>
            <p>Mobile: {j.mobile || '—'}</p>
            <p>City: {j.city || '—'}</p>
          </div>
          <div className="p-2 space-y-0.5 text-right">
            <p><span className="font-semibold">Bill No.:</span> {bill.billNumber}</p>
            <p><span className="font-semibold">Date:</span> {bill.billDate}</p>
            <p><span className="font-semibold">Time:</span> {bill.billTime}</p>
            {bill.dueDate && (
              <p><span className="font-semibold">Due Date:</span> {bill.dueDate}</p>
            )}
          </div>
        </div>

        {/* Item Table */}
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-black bg-stone-100">
              <th className="border-r border-black px-1.5 py-1 text-center">Sr.</th>
              <th className="border-r border-black px-2 py-1 text-left">Item Description</th>
              <th className="border-r border-black px-1.5 py-1 text-center">Pcs</th>
              <th className="border-r border-black px-1.5 py-1 text-right">G. Wt</th>
              <th className="border-r border-black px-1.5 py-1 text-right">Less Wt</th>
              <th className="border-r border-black px-1.5 py-1 text-right">Net Wt</th>
              <th className="border-r border-black px-1.5 py-1 text-right">Touch</th>
              <th className="border-r border-black px-1.5 py-1 text-right">Wst</th>
              <th className="border-r border-black px-1.5 py-1 text-right">Fine</th>
              <th className="px-1.5 py-1 text-right">Amt.</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it, idx) => (
              <tr key={`${it.objectId}-${idx}`} className="border-b border-black">
                <td className="border-r border-black px-1.5 py-1 text-center">{it.srNo || idx + 1}</td>
                <td className="border-r border-black px-2 py-1">
                  {it.itemDescription} ({it.objectId})
                </td>
                <td className="border-r border-black px-1.5 py-1 text-center">{it.pcs}</td>
                <td className="border-r border-black px-1.5 py-1 text-right">{Number(it.grossWeight).toFixed(3)}</td>
                <td className="border-r border-black px-1.5 py-1 text-right">{Number(it.lessWeight || 0).toFixed(3)}</td>
                <td className="border-r border-black px-1.5 py-1 text-right">{Number(it.netWeight).toFixed(3)}</td>
                <td className="border-r border-black px-1.5 py-1 text-right">{Number(it.touch || 0).toFixed(2)}</td>
                <td className="border-r border-black px-1.5 py-1 text-right">{Number(it.wst || 0).toFixed(2)}</td>
                <td className="border-r border-black px-1.5 py-1 text-right font-semibold">{Number(it.fineWeight).toFixed(3)}</td>
                <td className="px-1.5 py-1 text-right">{Number(it.amount || 0).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-b border-black font-bold bg-stone-50">
              <td colSpan={2} className="border-r border-black px-2 py-1 text-right">Received Total</td>
              <td className="border-r border-black px-1.5 py-1 text-center">{bill.totalPcs}</td>
              <td className="border-r border-black px-1.5 py-1 text-right">{Number(bill.totalGrossWeight).toFixed(3)}</td>
              <td className="border-r border-black px-1.5 py-1 text-right">{Number(bill.totalLessWeight || 0).toFixed(3)}</td>
              <td className="border-r border-black px-1.5 py-1 text-right">{Number(bill.totalNetWeight).toFixed(3)}</td>
              <td colSpan={2} className="border-r border-black px-1.5 py-1" />
              <td className="border-r border-black px-1.5 py-1 text-right">{Number(bill.totalFineWeight).toFixed(3)}</td>
              <td className="px-1.5 py-1 text-right">{Number(bill.totalAmount || 0).toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>

        {/* Summary & Balances */}
        <div className="grid grid-cols-2 border-b border-black text-[11px]">
          <div className="border-r border-black p-2 space-y-1">
            <p><span className="font-semibold">Remarks:</span> {bill.remarks || '—'}</p>
            <p><span className="font-semibold">Salesman:</span> {bill.salesman || '—'}</p>
            <p><span className="font-semibold">Gold Balance:</span> {bill.goldBalance || '—'}</p>
            <p><span className="font-semibold">Amount Balance:</span> {bill.amountBalance || '—'}</p>
          </div>
          <div className="p-2 space-y-0.5">
            <div className="flex justify-between"><span>Fine Kasar:</span><span>{Number(bill.fineKasar || 0).toFixed(3)}</span></div>
            <div className="flex justify-between"><span>Less / Kasar:</span><span>{Number(bill.lessKasar || 0).toFixed(2)}</span></div>
            <div className="flex justify-between"><span>Rate Cut Weight:</span><span>{Number(bill.rateCutWeight || 0).toFixed(3)}</span></div>
            <div className="flex justify-between"><span>Rate:</span><span>{Number(bill.rate || 0).toFixed(2)}</span></div>
            <div className="flex justify-between"><span>Rate Cut Amt:</span><span>{Number(bill.rateCutAmount || 0).toFixed(2)}</span></div>
            <div className="flex justify-between"><span>HM/RO/Oth. Convert to Fine:</span><span>{Number(bill.hmRoOtherFine || 0).toFixed(3)}</span></div>
            <div className="flex justify-between border-t border-black pt-1 font-bold">
              <span>Sub Total:</span>
              <span>{Number(bill.subTotal ?? bill.totalAmount ?? 0).toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Signatures */}
        <div className="grid grid-cols-2 px-3 pt-8 pb-3 text-[11px]">
          <div>
            <p className="border-t border-black inline-block pt-1 pr-6">Receiver&apos;s Signature</p>
          </div>
          <div className="text-right">
            <p className="border-t border-black inline-block pt-1 pl-6">Authorised Signature</p>
          </div>
        </div>
      </div>
    </div>
  );
}
