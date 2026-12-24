const formatDDMMYYYY = (dateStr) => {
  if (!dateStr) return '—';
  const parts = String(dateStr).split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateStr;
};

export default function EstimatePrint({ bill }) {
  if (!bill) return null;

  const j = bill.jewellerSnapshot || {};
  const items = bill.items || [];
  const totalFine22K = Number(bill.totalFine22K ?? bill.summary22K?.totalFineWeight ?? 0);
  const totalFine18K = Number(bill.totalFine18K ?? bill.summary18K?.totalFineWeight ?? 0);
  const combinedTotalFine = Number(bill.totalFineWeight ?? totalFine22K + totalFine18K);

  return (
    <div className="estimate-print-sheet mx-auto w-full max-w-[190mm] bg-white p-2 text-black font-sans text-xs">
      <style>{`
        .estimate-print-sheet table {
          width: 100%;
          table-layout: fixed;
          border-collapse: collapse;
        }
        .estimate-print-sheet thead {
          display: table-header-group;
        }
        .estimate-print-sheet tr {
          break-inside: avoid;
          page-break-inside: avoid;
        }
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          html, body {
            width: 210mm !important;
            min-height: 297mm !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          body * {
            visibility: hidden;
          }
          .estimate-print-sheet,
          .estimate-print-sheet * {
            visibility: visible;
          }
          .estimate-print-sheet {
            position: absolute;
            left: 0;
            top: 0;
            width: 190mm !important;
            min-height: 277mm;
            margin: 0 auto !important;
            padding: 0 !important;
            box-sizing: border-box;
            transform: none !important;
          }
        }
      `}</style>
      <div className="border-2 border-black">
        {/* Header: ESTIMATE top-left, Selected Jeweller centered */}
        <div className="relative border-b-2 border-black px-3 py-2">
          <span className="absolute left-3 top-2 text-xs font-bold tracking-widest uppercase">
            ESTIMATE
          </span>
          <div className="text-center">
            <h1 className="text-base font-bold uppercase tracking-wide">
              {j.jewellerName || '—'}
            </h1>
            <p className="text-[11px]">
              Owner: {j.ownerName || '—'} | Mobile: {j.mobile || '—'} | City: {j.city || '—'}
            </p>
          </div>
        </div>

        {/* Bill Number, Date (DD-MM-YYYY), Time */}
        <div className="flex justify-between border-b border-black px-3 py-1.5 text-[11px]">
          <p><span className="font-semibold">Bill No.:</span> {bill.billNumber}</p>
          <p><span className="font-semibold">Date:</span> {formatDDMMYYYY(bill.billDate)}</p>
          <p><span className="font-semibold">Time:</span> {bill.billTime}</p>
        </div>

        {/* Item Table */}
        <table className="w-full border-collapse text-[10.5px]">
          <thead>
            <tr className="border-b border-black bg-stone-100">
              <th className="border-r border-black px-1 py-1 text-center">Sr.</th>
              <th className="border-r border-black px-1.5 py-1 text-left">Item Description</th>
              <th className="border-r border-black px-1 py-1 text-center">Pcs</th>
              <th className="border-r border-black px-1 py-1 text-right">G. Wt</th>
              <th className="border-r border-black px-1 py-1 text-right">Less Wt</th>
              <th className="border-r border-black px-1 py-1 text-right">Net Wt</th>
              <th className="border-r border-black px-1 py-1 text-center">Purity</th>
              <th className="border-r border-black px-1 py-1 text-right">Touch</th>
              <th className="border-r border-black px-1 py-1 text-right">Wst</th>
              <th className="border-r border-black px-1 py-1 text-right">Fine</th>
              <th className="px-1 py-1 text-right">Amt.</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it, idx) => (
              <tr key={`${it.objectId}-${idx}`} className="border-b border-black">
                <td className="border-r border-black px-1 py-1 text-center">{it.srNo || idx + 1}</td>
                <td className="border-r border-black px-1.5 py-1">
                  {it.itemDescription} ({it.objectId})
                </td>
                <td className="border-r border-black px-1 py-1 text-center">{it.pcs}</td>
                <td className="border-r border-black px-1 py-1 text-right">{Number(it.grossWeight).toFixed(3)}</td>
                <td className="border-r border-black px-1 py-1 text-right">{Number(it.lessWeight || 0).toFixed(3)}</td>
                <td className="border-r border-black px-1 py-1 text-right">{Number(it.netWeight).toFixed(3)}</td>
                <td className="border-r border-black px-1 py-1 text-center font-semibold">{it.purity}</td>
                <td className="border-r border-black px-1 py-1 text-right">{Number(it.touch || 0).toFixed(2)}</td>
                <td className="border-r border-black px-1 py-1 text-right">{Number(it.wst || 0).toFixed(2)}</td>
                <td className="border-r border-black px-1 py-1 text-right font-semibold">{Number(it.fineWeight).toFixed(3)}</td>
                <td className="px-1 py-1 text-right">{Number(it.amount || 0).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-b border-black font-bold bg-stone-50">
              <td colSpan={2} className="border-r border-black px-1.5 py-1 text-right">Received Total</td>
              <td className="border-r border-black px-1 py-1 text-center">{bill.totalPcs}</td>
              <td className="border-r border-black px-1 py-1 text-right">{Number(bill.totalGrossWeight).toFixed(3)}</td>
              <td className="border-r border-black px-1 py-1 text-right">{Number(bill.totalLessWeight || 0).toFixed(3)}</td>
              <td className="border-r border-black px-1 py-1 text-right">{Number(bill.totalNetWeight).toFixed(3)}</td>
              <td colSpan={3} className="border-r border-black px-1 py-1" />
              <td className="border-r border-black px-1 py-1 text-right">{combinedTotalFine.toFixed(3)}</td>
              <td className="px-1 py-1 text-right">{Number(bill.totalAmount || 0).toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>

        {/* Separate 22K / 18K Fine Totals & Combined Total Fine */}
        <div className="grid grid-cols-3 border-b border-black bg-stone-50 px-3 py-1.5 text-[11px] font-semibold">
          <div>22K Total Fine: {totalFine22K.toFixed(3)} g</div>
          <div className="text-center">18K Total Fine: {totalFine18K.toFixed(3)} g</div>
          <div className="text-right font-bold">Combined Total Fine: {combinedTotalFine.toFixed(3)} g</div>
        </div>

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
            <div className="flex justify-between pt-1 font-bold">
              <span>Sub Total / Total Amount:</span>
              <span>{Number(bill.subTotal ?? bill.totalAmount ?? 0).toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Signatures & Bottom Due Date */}
        <div className="px-3 pt-8 pb-2 text-[11px]">
          <div className="grid grid-cols-2">
            <div>
              <p className="inline-block border-t border-black pt-1 pr-6">Receiver&apos;s Signature</p>
            </div>
            <div className="text-right">
              <p className="inline-block border-t border-black pt-1 pl-6">Authorised Signature</p>
            </div>
          </div>
          {bill.dueDate && (
            <p className="mt-3 text-center text-[11px] font-semibold">
              Due Date: {formatDDMMYYYY(bill.dueDate)}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
