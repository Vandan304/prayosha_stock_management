import { useAuth } from '../../context/AuthContext';

export default function Settings() {
  const { admin } = useAuth();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Settings</h1>
        <p className="text-sm text-stone-500">Admin profile and system information</p>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-stone-900">Authenticated Admin</h2>
        <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-stone-500">Name</p>
            <p className="font-medium text-stone-900">{admin?.name}</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Email</p>
            <p className="font-medium text-stone-900">{admin?.email}</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Role</p>
            <p className="font-medium uppercase text-amber-800">{admin?.role}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
