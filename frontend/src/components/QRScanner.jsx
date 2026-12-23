import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, RefreshCw, KeyRound } from 'lucide-react';

const extractTokenFromScan = (rawText) => {
  const trimmed = (rawText || '').trim();
  const objIdMatch = trimmed.match(/Object ID:\s*([A-Z0-9-]+)/i);
  if (objIdMatch) return objIdMatch[1].toUpperCase();
  const urlMatch = trimmed.match(/\/scan\/([A-Za-z0-9_-]+)/);
  return urlMatch ? urlMatch[1] : trimmed;
};

export default function QRScanner({ onScanSuccess, onScanError }) {
  const regionId = useId().replace(/:/g, '_');
  const scannerRef = useRef(null);
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualToken, setManualToken] = useState('');

  const stopScanner = async () => {
    const instance = scannerRef.current;
    if (!instance) return;
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
      await instance.clear();
    } catch {
      // Ignore cleanup errors
    } finally {
      scannerRef.current = null;
      setScanning(false);
    }
  };

  const startScanner = async () => {
    setCameraError('');
    await stopScanner();

    try {
      const html5QrCode = new Html5Qrcode(regionId);
      scannerRef.current = html5QrCode;
      setScanning(true);

      await html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          const token = extractTokenFromScan(decodedText);
          await stopScanner();
          if (token) {
            onScanSuccess?.(token);
          }
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
    } catch (err) {
      setScanning(false);
      const msg =
        err?.message ||
        'Camera access denied or unavailable. Use manual token entry below.';
      setCameraError(msg);
      onScanError?.(msg);
    }
  };

  useEffect(() => {
    startScanner();
    return () => {
      stopScanner();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    const token = extractTokenFromScan(manualToken);
    if (!token) return;
    await stopScanner();
    onScanSuccess?.(token);
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border border-stone-200 bg-stone-900">
        <div id={regionId} className="min-h-[260px] w-full" />
      </div>

      {cameraError && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <CameraOff className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{cameraError}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={startScanner}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800"
        >
          {scanning ? (
            <>
              <RefreshCw className="h-4 w-4" />
              Restart Scanner
            </>
          ) : (
            <>
              <Camera className="h-4 w-4" />
              Start Camera Scanner
            </>
          )}
        </button>

        {scanning && (
          <button
            type="button"
            onClick={stopScanner}
            className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            Stop Camera
          </button>
        )}
      </div>

      <form onSubmit={handleManualSubmit} className="flex gap-2 pt-2">
        <div className="relative flex-1">
          <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={manualToken}
            onChange={(e) => setManualToken(e.target.value)}
            placeholder="Or paste QR token / scan URL..."
            className="w-full rounded-lg border border-stone-300 py-2 pl-9 pr-3 text-sm focus:border-amber-600 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-white hover:bg-stone-900"
        >
          Lookup
        </button>
      </form>
    </div>
  );
}
