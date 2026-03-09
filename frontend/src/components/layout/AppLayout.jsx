import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../ui/Button';

const navItems = [
  { path: '/dashboard', label: 'Dashboard' },
  { path: '/productions/new', label: 'Productions', minRole: 'admin' },
  { path: '/settings', label: 'Settings' },
];

const ROLE_HIERARCHY = { stakeholder: 0, member: 1, viewer: 1, user: 1, admin: 2, super_admin: 3 };

function hasMinimumRole(userRole, minRole) {
  const userLevel = ROLE_HIERARCHY[userRole || ''] ?? -1;
  const minLevel = ROLE_HIERARCHY[minRole] ?? 0;
  return userLevel >= minLevel;
}

function RoleBadge({ role }) {
  const styles = {
    super_admin: 'bg-purple-600/30 text-purple-300',
    admin: 'bg-indigo-600/30 text-indigo-300',
    member: 'bg-slate-600/30 text-slate-300',
    user: 'bg-slate-600/30 text-slate-300',
    viewer: 'bg-slate-700/50 text-slate-400',
  };
  const label = role ? role.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '';
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${styles[role] || styles.viewer}`}>
      {label}
    </span>
  );
}

export default function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const userRole = user?.role_name || user?.role;
  const filteredNav = navItems.filter((item) => {
    if (!item.minRole) return true;
    return hasMinimumRole(userRole, item.minRole);
  });

  return (
    <div className="min-h-screen bg-[var(--color-surface)]">
      {/* Top navbar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-700 bg-[var(--color-surface-alt)] px-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setSidebarOpen((o) => !o)}
            className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700"
            aria-label="Toggle menu"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <Link to="/dashboard" className="text-lg font-semibold text-slate-200">
            meVidiReview
          </Link>
        </div>

        <div className="flex items-center gap-3">
          {userRole === 'super_admin' && (
            <Link
              to="/super-admin"
              className="text-sm text-purple-400 hover:text-purple-300"
            >
              Super Admin
            </Link>
          )}
          <Link
            to="/settings"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700"
            aria-label="Settings"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </Link>
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-sm text-slate-300">{user?.name || user?.email}</span>
            <RoleBadge role={userRole} />
          </div>
          <Button variant="ghost" size="sm" onClick={logout}>
            Log out
          </Button>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside
          className={`
            fixed inset-y-0 left-0 z-30 w-56
            lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] lg:shrink-0
            bg-[var(--color-surface-alt)] border-r border-slate-700
            transform transition-transform duration-200 ease-in-out
            flex flex-col
            ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          `}
        >
          <div className="flex h-14 items-center px-4 lg:hidden border-b border-slate-700">
            <span className="font-semibold text-slate-200">Menu</span>
          </div>
          <nav className="flex-1 overflow-y-auto p-4 space-y-1">
            {filteredNav.map((item) => {
              const isActive = location.pathname === item.path ||
                (item.path.startsWith('/productions') && location.pathname.startsWith('/productions'));
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={`
                    flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium
                    transition-colors duration-200
                    ${isActive
                      ? 'bg-[var(--color-primary)]/20 text-indigo-300'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'}
                  `}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="shrink-0 px-4 py-3 border-t border-slate-700/50 text-center">
            <p className="text-[10px] text-slate-500 leading-relaxed">
              Developed by: Michael Kintner
            </p>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              CNerd Inc
            </p>
            <p className="text-[10px] text-slate-600 mt-0.5">
              v{__APP_VERSION__}
            </p>
          </div>
          {sidebarOpen && (
            <div
              className="fixed inset-0 bg-black/40 lg:hidden"
              onClick={() => setSidebarOpen(false)}
              aria-hidden="true"
            />
          )}
        </aside>

        {/* Main content */}
        <main className="flex-1 min-w-0 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
