import { groupBillItems } from '../utils/groupBillItems';

const formatDDMMYYYY = (dateStr) => {
  if (!dateStr) return '—';
  const parts = String(dateStr).split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateStr;
};

const ITEMS_PER_PAGE = 15;

const chunkItems = (items = []) => {
  if (items.length === 0) return [[]];
  const chunks = [];
  for (let i = 0; i < items.length; i += ITEMS_PER_PAGE) {
    chunks.push(items.slice(i, i + ITEMS_PER_PAGE));
  }
  return chunks;
};

function EstimateCopy({ bill }) {
  const j = bill.jewellerSnapshot || {};
  const groupedItems = groupBillItems(bill.items || []);
  const pages = chunkItems(groupedItems);
  const totalFine22K = Number(bill.totalFine22K ?? bill.summary22K?.totalFineWeight ?? 0);
  const totalFine18K = Number(bill.totalFine18K ?? bill.summary18K?.totalFineWeight ?? 0);
  const combinedTotalFine = Number(bill.totalFineWeight ?? totalFine22K + totalFine18K);

  return (
    <>
      {pages.map((pageItems, pageIdx) => {
        const isLastPage = pageIdx === pages.length - 1;
        return (
          <div key={pageIdx}>
            {pageIdx > 0 && <div className="estimate-page-break" />}
            <div className="estimate-copy border-[1.5px] border-black bg-white text-black">
              {/* Header: ESTIMATE top-left, Selected Jeweller centered */}
              <div className="relative border-b border-black px-2.5 py-1.5">
                <span className="absolute left-2.5 top-1.5 text-[15px] font-bold tracking-widest uppercase">
                  ESTIMATE
                </span>
                <div className="text-center">
                  <h2 className="text-[19px] font-bold uppercase tracking-wide leading-tight">
                    {j.jewellerName || '—'}
                  </h2>
                  <p className="text-[15.5px] leading-tight">
                    Owner: {j.ownerName || '—'} | Mobile: {j.mobile || '—'} | City: {j.city || '—'}
                  </p>
                </div>
              </div>

              {/* Bill No, Date, Time */}
              <div className="flex justify-between border-b border-black px-2.5 py-1 text-[15.5px]">
                <span><strong>Bill No.:</strong> {bill.billNumber}</span>
                <span><strong>Date:</strong> {formatDDMMYYYY(bill.billDate)}</span>
                <span><strong>Time:</strong> {bill.billTime}</span>
              </div>

              {/* Item Table Area (max 15 items per page) */}
              <div>
                <table className="w-full border-collapse text-[14.5px]">
                  <thead>
                    <tr className="border-b border-black bg-stone-100">
                      <th className="border-r border-black px-0.5 py-1 text-center w-[5%]">Sr.</th>
                      <th className="border-r border-black px-1 py-1 text-left w-[24%]">Item Description</th>
                      <th className="border-r border-black px-0.5 py-1 text-center w-[5%]">Pcs</th>
                      <th className="border-r border-black px-0.5 py-1 text-right w-[9%]">G. Wt</th>
                      <th className="border-r border-black px-0.5 py-1 text-right w-[8%]">Less</th>
                      <th className="border-r border-black px-0.5 py-1 text-right w-[9%]">Net Wt</th>
                      <th className="border-r border-black px-0.5 py-1 text-center w-[6%]">Pur.</th>
                      <th className="border-r border-black px-0.5 py-1 text-right w-[7%]">Touch</th>
                      <th className="border-r border-black px-0.5 py-1 text-right w-[6%]">Wst</th>
                      <th className="border-r border-black px-0.5 py-1 text-right w-[10%]">Fine</th>
                      <th className="px-0.5 py-1 text-right w-[11%]">Amt.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((it, idx) => (
                      <tr key={`${it.key || it.objectId}-${idx}`} className="border-b border-stone-300">
                        <td className="border-r border-black px-0.5 py-1 text-center">
                          {it.srNo || pageIdx * ITEMS_PER_PAGE + idx + 1}
                        </td>
                        <td className="border-r border-black px-1 py-1 leading-tight">
                          <div className="font-medium">{it.itemDescription}</div>
                          {it.members?.length === 1 && it.members[0]?.objectId && (
                            <div className="text-[13px] font-semibold">({it.members[0].objectId})</div>
                          )}
                        </td>
                        <td className="border-r border-black px-0.5 py-1 text-center">{it.pcs}</td>
                        <td className="border-r border-black px-0.5 py-1 text-right">{Number(it.grossWeight).toFixed(3)}</td>
                        <td className="border-r border-black px-0.5 py-1 text-right">{Number(it.lessWeight || 0).toFixed(3)}</td>
                        <td className="border-r border-black px-0.5 py-1 text-right">{Number(it.netWeight).toFixed(3)}</td>
                        <td className="border-r border-black px-0.5 py-1 text-center font-semibold">{it.purity}</td>
                        <td className="border-r border-black px-0.5 py-1 text-right">{Number(it.touch || 0).toFixed(0)}</td>
                        <td className="border-r border-black px-0.5 py-1 text-right">{Number(it.wst || 0).toFixed(2)}</td>
                        <td className="border-r border-black px-0.5 py-1 text-right font-semibold">{Number(it.fineWeight).toFixed(3)}</td>
                        <td className="px-0.5 py-1 text-right">{Number(it.amount || 0).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {!isLastPage ? (
                <div className="border-t border-black px-2.5 py-1.5 text-right text-[13px] italic">
                  Continued on next page... (Page {pageIdx + 1} of {pages.length})
                </div>
              ) : (
                /* Totals, Summary & Signatures (only on the last page of each copy) */
                <div className="border-t border-black">
                  <table className="w-full border-collapse text-[14.5px]">
                    <tfoot>
                      <tr className="border-b border-black font-bold bg-stone-50">
                        <td className="border-r border-black px-1 py-1 text-right w-[29%]">Received Total</td>
                        <td className="border-r border-black px-0.5 py-1 text-center w-[5%]">{bill.totalPcs}</td>
                        <td className="border-r border-black px-0.5 py-1 text-right w-[9%]">{Number(bill.totalGrossWeight).toFixed(3)}</td>
                        <td className="border-r border-black px-0.5 py-1 text-right w-[8%]">{Number(bill.totalLessWeight || 0).toFixed(3)}</td>
                        <td className="border-r border-black px-0.5 py-1 text-right w-[9%]">{Number(bill.totalNetWeight).toFixed(3)}</td>
                        <td className="border-r border-black px-0.5 py-1 w-[19%]" />
                        <td className="border-r border-black px-0.5 py-1 text-right w-[10%]">{combinedTotalFine.toFixed(3)}</td>
                        <td className="px-0.5 py-1 text-right w-[11%]">{Number(bill.totalAmount || 0).toFixed(2)}</td>
                      </tr>
                    </tfoot>
                  </table>

                  <div className="grid grid-cols-3 border-b border-black bg-stone-50 px-2.5 py-1 text-[15px] font-semibold">
                    <span>22K Fine: {totalFine22K.toFixed(3)} g</span>
                    <span className="text-center">18K Fine: {totalFine18K.toFixed(3)} g</span>
                    <span className="text-right font-bold">Total Fine: {combinedTotalFine.toFixed(3)} g</span>
                  </div>

                  <div className="grid grid-cols-2 border-b border-black text-[15px]">
                    <div className="border-r border-black px-2.5 py-1.5 space-y-0.5">
                      <p><strong>Remarks:</strong> {bill.remarks || '—'}</p>
                      <p><strong>Salesman:</strong> {bill.salesman || '—'}</p>
                      <p><strong>Gold Balance:</strong> {bill.goldBalance || '—'}</p>
                      <p><strong>Amount Balance:</strong> {bill.amountBalance || '—'}</p>
                    </div>
                    <div className="px-2.5 py-1.5 space-y-0.5">
                      <div className="flex justify-between"><span>Fine Kasar:</span><span>{Number(bill.fineKasar || 0).toFixed(3)}</span></div>
                      <div className="flex justify-between"><span>Less / Kasar:</span><span>{Number(bill.lessKasar || 0).toFixed(2)}</span></div>
                      <div className="flex justify-between"><span>Rate Cut Wt / Rate:</span><span>{Number(bill.rateCutWeight || 0).toFixed(3)} / {Number(bill.rate || 0).toFixed(2)}</span></div>
                      <div className="flex justify-between"><span>Rate Cut Amt:</span><span>{Number(bill.rateCutAmount || 0).toFixed(2)}</span></div>
                      <div className="flex justify-between"><span>HM/RO/Oth. Fine:</span><span>{Number(bill.hmRoOtherFine || 0).toFixed(3)}</span></div>
                      <div className="flex justify-between pt-0.5 text-[16px] font-bold">
                        <span>Total Amount:</span>
                        <span>₹ {Number(bill.subTotal ?? bill.totalAmount ?? 0).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="px-2.5 pt-7 pb-2 text-[15px]">
                    <div className="flex justify-between items-end">
                      <span className="border-t border-black pt-0.5 pr-4">Receiver&apos;s Signature</span>
                      {bill.dueDate && (
                        <span className="font-semibold">Due Date: {formatDDMMYYYY(bill.dueDate)}</span>
                      )}
                      <span className="border-t border-black pt-0.5 pl-4">Authorised Signature</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}

export default function EstimatePrint({ bill }) {
  if (!bill) return null;

  return (
    <div className="estimate-print-sheet mx-auto w-full max-w-[190mm] bg-white text-black font-sans">
      <style>{`
        .estimate-print-sheet,
        .estimate-print-sheet * {
          background-color: #ffffff;
          color: #000000;
          box-shadow: none;
        }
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
        .estimate-copy {
          width: 100%;
          box-sizing: border-box;
          background: #ffffff;
          color: #000000;
        }
        .estimate-page-break {
          height: 16px;
        }
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }
          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            width: 210mm !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          body * {
            visibility: hidden !important;
          }
          .estimate-print-sheet,
          .estimate-print-sheet * {
            visibility: visible !important;
          }
          .estimate-print-sheet {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 210mm !important;
            margin: 0 !important;
            padding: 10mm !important;
            box-sizing: border-box !important;
            background: #ffffff !important;
            z-index: 99999 !important;
          }
          .estimate-copy {
            width: 100% !important;
            box-sizing: border-box !important;
          }
          .estimate-page-break {
            height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            page-break-before: always !important;
            break-before: page !important;
          }
        }
      `}</style>

      {/* PAGE 1 – FIRST COMPLETE BILL COPY */}
      <EstimateCopy bill={bill} />

      {/* PAGE BREAK */}
      <div className="estimate-page-break" />

      {/* PAGE 2 – SECOND IDENTICAL COMPLETE BILL COPY */}
      <EstimateCopy bill={bill} />
    </div>
  );
}
