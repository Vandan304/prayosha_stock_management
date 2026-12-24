import { Printer } from 'lucide-react';
import JewelleryLabel from './JewelleryLabel';

export default function LabelPreview({ item, mode = 'both', onPrint }) {
  if (!item) return null;

  const hasRsPrice =
    item.rsPrice !== null &&
    item.rsPrice !== undefined &&
    item.rsPrice !== '' &&
    Number(item.rsPrice) > 0;

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-stone-900">{item.objectId}</p>
          <p className="text-xs text-stone-500">
            {item.objectName} · 35 mm × 15 mm
            {hasRsPrice ? ` · RS. ${item.rsPrice}` : ' · No backside price'}
          </p>
        </div>
        {onPrint && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onPrint(item, 'front')}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Front
            </button>
            {hasRsPrice && (
              <button
                type="button"
                onClick={() => onPrint(item, 'back')}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                <Printer className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => onPrint(item, mode)}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-start gap-4 rounded-lg bg-stone-50 p-3">
        <JewelleryLabel item={item} mode={mode} />
      </div>
    </div>
  );
}
