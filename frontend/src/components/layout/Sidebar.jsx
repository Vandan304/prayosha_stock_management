import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  PlusCircle,
  Tags,
  QrCode,
  Printer,
  BarChart3,
  Settings,
  ShoppingBag,
  ArrowLeftRight,
  ShieldCheck,
  Trash2,
  Truck,
  Receipt,
  Users,
  FileText,
  Gem,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/items', label: 'All Jewellery Stock', icon: Package },
  { to: '/admin/items/add', label: 'Add New Jewellery', icon: PlusCircle },
  { to: '/admin/sales', label: 'Sales & Returns', icon: ShoppingBag },
  { to: '/admin/jewellers', label: 'Jewellers (Billing)', icon: Users },
  { to: '/admin/bills', label: 'Bill History', icon: FileText },
  { to: '/admin/suppliers', label: 'Suppliers', icon: Truck },
  { to: '/admin/purchases', label: 'Purchases', icon: Receipt },
  { to: '/admin/movements', label: 'Stock Movements', icon: ArrowLeftRight },
  { to: '/admin/categories', label: 'Categories', icon: Tags },
  { to: '/admin/jewellery-types', label: 'Jewellery Types', icon: Gem },
  { to: '/admin/scan', label: 'QR Scanner', icon: QrCode },
  { to: '/admin/labels', label: 'Label Printing', icon: Printer },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldCheck },
  { to: '/admin/deleted-items', label: 'Deleted Items', icon: Trash2 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-stone-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-stone-200 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Gem className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-wide text-stone-900">
                PRAYOSHA
              </p>
              <p className="text-[11px] font-medium text-amber-700">
                Jewellers Stock
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-500 hover:bg-stone-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/admin/items'}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-amber-50 text-amber-800'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}
