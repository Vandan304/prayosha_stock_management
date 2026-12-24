import { useEffect, useState } from 'react';
import '../styles/label-print.css';
import api from '../services/api';

const hasValidSize = (size) => {
  if (typeof size !== 'string') return false;
  const cleaned = size.trim();
  return cleaned.length > 0 && cleaned.toLowerCase() !== 'n/a' && cleaned.toLowerCase() !== 'null';
};

const hasValidRsPrice = (rsPrice) => {
  if (rsPrice === null || rsPrice === undefined || rsPrice === '') return false;
  const num = Number(rsPrice);
  return Number.isFinite(num) && num > 0;
};

const formatRsAmount = (amount) => {
  const num = Number(amount);
  return Number.isInteger(num) ? String(num) : num.toFixed(2);
};

export default function JewelleryLabel({ item, mode = 'both' }) {
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    if (!item?.qrToken || mode === 'back') {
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
  }, [item?.qrToken, mode]);

  if (!item || !item.qrToken) return null;

  const showFront = mode === 'both' || mode === 'front';
  const showBack = (mode === 'both' || mode === 'back') && hasValidRsPrice(item.rsPrice);
  const showSize = hasValidSize(item.size);

  if (!showFront && !showBack) return null;

  return (
    <div className="flex flex-col gap-2">
      {showFront && (
        <div className="jewellery-label-face" data-face="front" data-object-id={item.objectId}>
          <div className="jewellery-label-left">
            <div className="jewellery-label-id">{item.objectId}</div>
            <div className="jewellery-label-weight">
              G: {Number(item.grossWeight).toFixed(3)}
            </div>
            <div className="jewellery-label-weight">
              N: {Number(item.netWeight).toFixed(3)}
            </div>
          </div>

          <div className="jewellery-label-right">
            {showSize && (
              <div className="jewellery-label-size">Size: {item.size.trim()}</div>
            )}
            {qrUrl ? (
              <img
                src={qrUrl}
                alt={`QR ${item.objectId}`}
                className={`jewellery-label-qr ${showSize ? 'jewellery-label-qr--with-size' : ''}`}
              />
            ) : (
              <div
                className={`jewellery-label-qr bg-stone-100 ${showSize ? 'jewellery-label-qr--with-size' : ''}`}
              />
            )}
          </div>
        </div>
      )}

      {showBack && (
        <div
          className="jewellery-label-face jewellery-label-back"
          data-face="back"
          data-object-id={item.objectId}
        >
          <div className="jewellery-label-price">
            RS. {formatRsAmount(item.rsPrice)}
          </div>
        </div>
      )}
    </div>
  );
}
