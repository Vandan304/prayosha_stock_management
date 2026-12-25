import { useEffect, useState } from 'react';
import '../styles/label-print.css';
import api from '../services/api';

const formatPurityDisplay = (purity) => {
  const normalized = String(purity || '').trim().toUpperCase();
  if (normalized === '22K') return '92';
  if (normalized === '18K') return 'R';
  return normalized;
};

const hasValue = (val) =>
  val !== undefined && val !== null && String(val).trim() !== '';

export default function JewelleryLabel({ item, mode = 'both' }) {
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    if (!item?.qrToken) {
      setQrUrl('');
      return undefined;
    }

    let objectUrl = '';
    let cancelled = false;

    const loadQrImage = async () => {
      try {
        const res = await api.get(
          `/qr/admin/${encodeURIComponent(item.qrToken)}/image`,
          { responseType: 'blob' }
        );
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.data);
        setQrUrl(objectUrl);
      } catch {
        if (!cancelled) setQrUrl('');
      }
    };

    loadQrImage();

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [item?.qrToken]);

  if (!item || !item.qrToken) return null;

  const showFront = mode === 'both' || mode === 'front';
  const showBack = mode === 'both' || mode === 'back';
  const showSize = hasValue(item.size);
  const showRsPrice =
    hasValue(item.rsPrice) &&
    Number.isFinite(Number(item.rsPrice)) &&
    Number(item.rsPrice) > 0;

  return (
    <div className="flex flex-col gap-2">
      {/* FACE A – Front: QR + Object ID (+ optional Size) + Gross Weight + Net Weight */}
      {showFront && (
        <div className="jewellery-label-face" data-face="A">
          {qrUrl ? (
            <img
              src={qrUrl}
              alt={`QR ${item.objectId}`}
              className="jewellery-label-qr"
            />
          ) : (
            <div className="jewellery-label-qr bg-stone-100" />
          )}
          <div className="jewellery-label-info">
            <div className="jewellery-label-primary-row">
              <div className="jewellery-label-primary">{item.objectId}</div>
              <span className="jewellery-label-brand">PYS</span>
            </div>
            <div className="jewellery-label-secondary">
              Gross: {Number(item.grossWeight).toFixed(3)} g
            </div>
            <div className="jewellery-label-secondary">
              Net: {Number(item.netWeight).toFixed(3)} g
            </div>
            {showSize && (
              <div className="jewellery-label-secondary">
                Size: {String(item.size).trim()}
              </div>
            )}
          </div>
        </div>
      )}

      {/* FACE B – Back: QR + Object Name + Purity (22K→92, 18K→R) (+ optional RS Price) */}
      {showBack && (
        <div className="jewellery-label-face" data-face="B">
          {qrUrl ? (
            <img
              src={qrUrl}
              alt={`QR ${item.objectId}`}
              className="jewellery-label-qr"
            />
          ) : (
            <div className="jewellery-label-qr bg-stone-100" />
          )}
          <div className="jewellery-label-info">
            <div className="jewellery-label-primary-row">
              <div className="jewellery-label-primary">{item.objectName}</div>
              <span className="jewellery-label-brand">PYS</span>
            </div>
            <div className="jewellery-label-secondary">
              Purity: {formatPurityDisplay(item.purity)}
            </div>
            {showRsPrice && (
              <div className="jewellery-label-secondary">
                RS: {item.rsPrice}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
