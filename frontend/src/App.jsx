import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AdminLayout from './components/layout/AdminLayout';
import Login from './pages/Login';
import PublicItemView from './pages/public/PublicItemView';
import Dashboard from './pages/admin/Dashboard';
import AllItems from './pages/admin/AllItems';
import AddItem from './pages/admin/AddItem';
import ItemDetails from './pages/admin/ItemDetails';
import EditItem from './pages/admin/EditItem';
import Categories from './pages/admin/Categories';
import JewelleryTypes from './pages/admin/JewelleryTypes';
import AdminQRScannerPage from './pages/admin/QRScanner';
import LabelPrinting from './pages/admin/LabelPrinting';
import Reports from './pages/admin/Reports';
import Settings from './pages/admin/Settings';
import Sales from './pages/admin/Sales';
import Movements from './pages/admin/Movements';
import AuditLogs from './pages/admin/AuditLogs';
import DeletedItems from './pages/admin/DeletedItems';
import Suppliers from './pages/admin/Suppliers';
import Purchases from './pages/admin/Purchases';
import Jewellers from './pages/admin/Jewellers';
import CreateBill from './pages/admin/CreateBill';
import BillHistory from './pages/admin/BillHistory';

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/scan/:token" element={<PublicItemView />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="items" element={<AllItems />} />
            <Route path="items/add" element={<AddItem />} />
            <Route path="items/:id" element={<ItemDetails />} />
            <Route path="items/:id/edit" element={<EditItem />} />
            <Route path="categories" element={<Categories />} />
            <Route path="jewellery-types" element={<JewelleryTypes />} />
            <Route path="scan" element={<AdminQRScannerPage />} />
            <Route path="labels" element={<LabelPrinting />} />
            <Route path="reports" element={<Reports />} />
            <Route path="sales" element={<Sales />} />
            <Route path="movements" element={<Movements />} />
            <Route path="audit-logs" element={<AuditLogs />} />
            <Route path="deleted-items" element={<DeletedItems />} />
            <Route path="suppliers" element={<Suppliers />} />
            <Route path="purchases" element={<Purchases />} />
            <Route path="jewellers" element={<Jewellers />} />
            <Route path="billing/create/:jewellerId" element={<CreateBill />} />
            <Route path="bills" element={<BillHistory />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;
