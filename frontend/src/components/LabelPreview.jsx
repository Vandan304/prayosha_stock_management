import { Printer } from 'lucide-react';
import JewelleryLabel from './JewelleryLabel';

export default function LabelPreview({ item, onPrint }) {
  if (!item) return null;

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-stone-900">{item.objectId}</p>
          <p className="text-xs text-stone-500">
            {item.objectName} · 35 mm × 15 mm (Face A &amp; Face B)
          </p>
        </div>
        {onPrint && (
          <button
            type="button"
            onClick={() => onPrint(item)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-4 rounded-lg bg-stone-50 p-3">
        <JewelleryLabel item={item} />
      </div>
    </div>
  );
}
