import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';

const ROLE_META = {
  student: {
    portalTitle: 'Student Dashboard',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
    summary: 'Submit new maintenance requests and follow repairs in your dorm or faculty.',
  },
  staff: {
    portalTitle: 'Staff Dashboard',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    summary: 'Report office or lab facility problems and monitor resolution progress.',
  },
  technician: {
    portalTitle: 'Technician Portal',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    summary: 'View assigned maintenance jobs, update work status, and record progress notes.',
  },
  admin: {
    portalTitle: 'Administrator Portal',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    summary: 'Review incoming campus requests, assign technicians, and manage operations.',
  },
};

export function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const roleInfo = ROLE_META[user?.role] || ROLE_META.student;

  useEffect(() => {
    document.title = `${roleInfo.portalTitle} | Campus Maintenance System`;
  }, [roleInfo.portalTitle]);

  function handleLogout() {
    logout();
    toast.success('You have been logged out.');
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                className="h-5 w-5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63"
                />
              </svg>
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">
                Campus Maintenance System
              </p>
              <p className="text-xs text-slate-500">{roleInfo.portalTitle}</p>
            </div>
          </div>

          <Button type="button" variant="secondary" onClick={handleLogout}>
            Log out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold capitalize ${roleInfo.badgeClass}`}
              >
                Role: {user?.role}
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Welcome, {user?.name}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
                {roleInfo.summary}
              </p>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Signed in as
              </dt>
              <dd className="mt-1 truncate text-sm font-semibold text-slate-900">
                {user?.name}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Account Role
              </dt>
              <dd className="mt-1 text-sm font-semibold capitalize text-slate-900">
                {user?.role}
              </dd>
            </div>
          </dl>
        </section>

      </main>
    </div>
  );
}
