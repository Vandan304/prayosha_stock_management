import { useEffect, useState } from 'react';
import '../styles/label-print.css';
import api from '../services/api';

export default function JewelleryLabel({ item }) {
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

  return (
    <div className="flex flex-col gap-2">
      {/* FACE A – Weight and Object ID */}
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
          <div className="jewellery-label-primary">{item.objectId}</div>
          <div className="jewellery-label-secondary">
            Gross: {Number(item.grossWeight).toFixed(3)} g
          </div>
          <div className="jewellery-label-secondary">
            Net: {Number(item.netWeight).toFixed(3)} g
          </div>
        </div>
      </div>

      {/* FACE B – Object and Purity Details (No 916 field) */}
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
          <div className="jewellery-label-primary">{item.objectName}</div>
          <div className="jewellery-label-secondary">
            Purity: {item.purity}
          </div>
        </div>
      </div>
    </div>
  );
}
