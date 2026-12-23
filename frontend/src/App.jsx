import { Gem } from 'lucide-react';
import { Route, Routes } from 'react-router-dom';
import PublicItemView from './pages/public/PublicItemView';
import AdminQRScannerPage from './pages/admin/QRScanner';
import LabelPrinting from './pages/admin/LabelPrinting';

function SetupVerificationPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-50 px-6">
      <div className="w-full max-w-md rounded-2xl border border-amber-200/80 bg-white p-10 text-center shadow-sm">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-700">
          <Gem className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold tracking-wide text-stone-900">
          PRAYOSHA JEWELLERS
        </h1>
        <p className="mt-2 text-base font-medium text-amber-800">
          Stock Management System
        </p>
        <p className="mt-6 text-xs text-stone-500">
          Phase 4: QR Code &amp; Label Printing Ready
        </p>
      </div>
    </main>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/scan/:token" element={<PublicItemView />} />
      <Route path="/admin/scan" element={<AdminQRScannerPage />} />
      <Route path="/admin/labels" element={<LabelPrinting />} />
      <Route path="*" element={<SetupVerificationPage />} />
    </Routes>
  );
}

export default App;
