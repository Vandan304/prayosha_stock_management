import '../styles/label-print.css';

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export default function JewelleryLabel({ item }) {
  if (!item || !item.qrToken) return null;

  const qrImageUrl = `${API_BASE}/qr/admin/${encodeURIComponent(
    item.qrToken
  )}/image`;

  return (
    <div className="flex flex-col gap-2">
      {/* FACE A – Weight and Object ID */}
      <div className="jewellery-label-face" data-face="A">
        <img
          src={qrImageUrl}
          alt={`QR ${item.objectId}`}
          className="jewellery-label-qr"
        />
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
        <img
          src={qrImageUrl}
          alt={`QR ${item.objectId}`}
          className="jewellery-label-qr"
        />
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
