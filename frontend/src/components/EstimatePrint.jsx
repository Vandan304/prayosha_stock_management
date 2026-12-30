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

  const settlementType = bill.settlementType || '';
  const showFine = settlementType === 'Fine' || settlementType === 'Both';
  const showRateCut = settlementType === 'Rate Cut' || settlementType === 'Both';
  const lastFine = Number(bill.lastFine ?? 0);
  const goldTotalFine = Number(bill.goldTotalFine ?? combinedTotalFine + lastFine);
  const fineWeight = Number(bill.fineWeight ?? 0);
  const rateCutWeight = Number(bill.rateCutWeight ?? 0);
  const receivedFine = Number(
    bill.receivedFine ??
      (showFine ? fineWeight : 0) + (showRateCut ? rateCutWeight : 0)
  );
  const remainingFine = Number(bill.remainingFine ?? goldTotalFine - receivedFine);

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
                      <th className="border-r border-black px-0.5 py-1 text-center w-[4%]">Sr.</th>
                      <th className="border-r border-black px-1 py-1 text-left w-[17%]">Item Description</th>
                      <th className="border-r border-black px-0.5 py-1 text-left w-[13%]">Jewellery Type</th>
                      <th className="border-r border-black px-0.5 py-1 text-center w-[4%]">Pcs</th>
                      <th className="border-r border-black px-0.5 py-1 text-right w-[8%]">G. Wt</th>
                      <th className="border-r border-black px-0.5 py-1 text-right w-[7%]">Less</th>
                      <th className="border-r border-black px-0.5 py-1 text-right w-[8%]">Net Wt</th>
                      <th className="border-r border-black px-0.5 py-1 text-center w-[6%]">Pur.</th>
                      <th className="border-r border-black px-0.5 py-1 text-right w-[6%]">Touch</th>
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
                        </td>
                        <td className="border-r border-black px-0.5 py-1 leading-tight text-[13px]">
                          {it.jewelleryType || '—'}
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
                    {isLastPage &&
                      Array.isArray(bill.chuniEntries) &&
                      bill.chuniEntries.map((c, cIdx) => {
                        const chuniGross = Number(c.grossWeight ?? c.gram ?? 0);
                        const chuniNet = Number(c.netWeight ?? c.gram ?? 0);
                        const chuniLess = Number(
                          c.lessWeight !== undefined && c.lessWeight !== null
                            ? c.lessWeight
                            : Math.max(0, chuniGross - chuniNet)
                        );
                        return (
                          <tr key={`chuni-${cIdx}`} className="border-b border-stone-300">
                            <td className="border-r border-black px-0.5 py-1 text-center" />
                            <td className="border-r border-black px-1 py-1 leading-tight font-semibold">
                              CHUNI
                            </td>
                            <td className="border-r border-black px-0.5 py-1 text-center">-</td>
                            <td className="border-r border-black px-0.5 py-1 text-center">-</td>
                            <td className="border-r border-black px-0.5 py-1 text-right">{chuniGross.toFixed(3)}</td>
                            <td className="border-r border-black px-0.5 py-1 text-right">{chuniLess.toFixed(3)}</td>
                            <td className="border-r border-black px-0.5 py-1 text-right">{chuniNet.toFixed(3)}</td>
                            <td className="border-r border-black px-0.5 py-1 text-center">-</td>
                            <td className="border-r border-black px-0.5 py-1 text-right">{Number(c.touch || 0).toFixed(0)}</td>
                            <td className="border-r border-black px-0.5 py-1 text-right">{Number(c.wastage || 0).toFixed(3)}</td>
                            <td className="border-r border-black px-0.5 py-1 text-right font-semibold">
                              {Number(c.fineWeight || 0).toFixed(3)}
                            </td>
                            <td className="px-0.5 py-1 text-center">-</td>
                          </tr>
                        );
                      })}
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
                        <td className="border-r border-black px-1 py-1 text-right w-[34%]">Received Total</td>
                        <td className="border-r border-black px-0.5 py-1 text-center w-[4%]">{bill.totalPcs}</td>
                        <td className="border-r border-black px-0.5 py-1 text-right w-[8%]">{Number(bill.totalGrossWeight).toFixed(3)}</td>
                        <td className="border-r border-black px-0.5 py-1 text-right w-[7%]">{Number(bill.totalLessWeight || 0).toFixed(3)}</td>
                        <td className="border-r border-black px-0.5 py-1 text-right w-[8%]">{Number(bill.totalNetWeight).toFixed(3)}</td>
                        <td className="border-r border-black px-0.5 py-1 w-[18%]" />
                        <td className="border-r border-black px-0.5 py-1 text-right w-[10%]">{combinedTotalFine.toFixed(3)}</td>
                        <td className="px-0.5 py-1 text-right w-[11%]">{Number(bill.totalAmount || 0).toFixed(2)}</td>
                      </tr>
                    </tfoot>
                  </table>

                  {/* Two-Column GOLD BALANCE Section */}
                  <div className="border-b border-black">
                    <div className="border-b border-black bg-stone-100 px-2 py-0.5 text-center text-[11px] font-bold uppercase tracking-widest">
                      GOLD BALANCE
                    </div>
                    <div className="grid grid-cols-2 divide-x divide-black text-[10.5px] leading-snug">
                      {/* LEFT: Fine / Rate Cut Details strictly matching selection */}
                      <div className="p-1.5 space-y-0.5">
                        <div className="font-bold uppercase text-[9.5px] border-b border-stone-300 pb-0.5 mb-0.5">
                          Fine / Rate Cut Details
                        </div>
                        {showFine && (
                          <div className="flex justify-between">
                            <span>Fine Weight:</span>
                            <span className="font-semibold">{fineWeight.toFixed(3)} gm</span>
                          </div>
                        )}
                        {showRateCut && (
                          <>
                            <div className="flex justify-between">
                              <span>Today&apos;s Rate:</span>
                              <span className="font-semibold">₹ {Number(bill.todaysRate || 0).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Rate Cut Amount:</span>
                              <span className="font-semibold">₹ {Number(bill.rateCutAmount || 0).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Rate Cut Weight:</span>
                              <span className="font-semibold">{rateCutWeight.toFixed(3)} gm</span>
                            </div>
                          </>
                        )}
                        {!showFine && !showRateCut && (
                          <div className="text-[9.5px] italic text-stone-600">—</div>
                        )}
                      </div>

                      {/* RIGHT: Gold Balance */}
                      <div className="p-1.5 space-y-0.5">
                        <div className="font-bold uppercase text-[9.5px] border-b border-stone-300 pb-0.5 mb-0.5">
                          Gold Balance
                        </div>
                        <div className="flex justify-between">
                          <span>Fine:</span>
                          <span className="font-semibold">{combinedTotalFine.toFixed(3)} gm</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Last Fine:</span>
                          <span className="font-semibold">{lastFine.toFixed(3)} gm</span>
                        </div>
                        <div className="flex justify-between border-t border-black pt-0.5 font-bold">
                          <span>Total Fine:</span>
                          <span>{goldTotalFine.toFixed(3)} gm</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Received Fine:</span>
                          <span className="font-semibold">{receivedFine.toFixed(3)} gm</span>
                        </div>
                        <div className="flex justify-between border-t border-black pt-0.5 font-bold">
                          <span>Remaining Fine:</span>
                          <span>{remainingFine.toFixed(3)} gm</span>
                        </div>
                        {Number(bill.creditFine || 0) > 0 && (
                          <div className="flex justify-between font-bold">
                            <span>Credit Fine:</span>
                            <span>{Number(bill.creditFine).toFixed(3)} gm</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Total Amount + Highlighted Due Date (bottom-left above signatures) */}
                  <div className="flex items-end justify-between border-b border-black px-2 py-1.5 text-[11px]">
                    <div>
                      {bill.dueDate && (
                        <div className="inline-block border-[1.5px] border-black bg-stone-100 px-2 py-0.5 text-[10.5px] font-bold">
                          DUE DATE: {formatDDMMYYYY(bill.dueDate)}
                        </div>
                      )}
                    </div>
                    <div className="text-right text-[12px] font-bold">
                      TOTAL AMOUNT: ₹ {Number(bill.subTotal ?? bill.totalAmount ?? 0).toFixed(2)}
                    </div>
                  </div>

                  <div className="px-2 pt-5 pb-1.5 text-[10px]">
                    <div className="flex justify-between items-end">
                      <span className="border-t border-black pt-0.5 pr-4">Receiver Signature</span>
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
    <div className="estimate-print-sheet mx-auto w-full bg-white text-black font-sans">
      <style>{`
        .estimate-print-sheet,
        .estimate-print-sheet * {
          background-color: #ffffff;
          color: #000000;
          box-shadow: none;
        }
        .estimate-dual-row {
          display: flex;
          flex-direction: row;
          align-items: stretch;
          justify-content: center;
          width: 100%;
          gap: 0;
        }
        .estimate-dual-col {
          width: 49%;
          box-sizing: border-box;
        }
        .estimate-cut-line {
          width: 2%;
          display: flex;
          justify-content: center;
        }
        .estimate-cut-line::after {
          content: '';
          border-left: 1px dashed #666666;
          height: 100%;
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
          font-size: 10px;
        }
        .estimate-copy th,
        .estimate-copy td {
          font-size: 9.5px;
        }
        .estimate-page-break {
          height: 12px;
        }
        @media print {
          @page {
            size: A4 landscape;
            margin: 6mm;
          }
          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            width: 297mm !important;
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
            width: 285mm !important;
            margin: 0 !important;
            padding: 0 !important;
            box-sizing: border-box !important;
            background: #ffffff !important;
            z-index: 99999 !important;
          }
          .estimate-dual-col {
            width: 140mm !important;
          }
          .estimate-cut-line {
            width: 5mm !important;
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

      {/* A4 LANDSCAPE: Two identical portrait bills side by side with dashed cutting line */}
      <div className="estimate-dual-row">
        <div className="estimate-dual-col">
          <EstimateCopy bill={bill} />
        </div>
        <div className="estimate-cut-line" />
        <div className="estimate-dual-col">
          <EstimateCopy bill={bill} />
        </div>
      </div>
    </div>
  );
}
