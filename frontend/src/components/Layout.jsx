import React from 'react';
import {
  LayoutDashboard,
  BedDouble,
  CalendarCheck2,
  Package,
  ClipboardCheck,
  Receipt,
  History,
  BarChart3,
  LogOut,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'rooms', label: 'Rooms', icon: BedDouble },
  { id: 'bookings', label: 'Active Bookings', icon: CalendarCheck2, badgeKey: 'activeCount' },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'consumption', label: 'Consumption Log', icon: ClipboardCheck },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'history', label: 'Customer History', icon: History },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

export default function Layout({
  activePage,
  onNavigate,
  activeCount = 0,
  onLogout,
  children,
}) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <div className="brand">
            <img
              src="/favicon.svg"
              alt="Vesta"
              width="34"
              height="34"
              style={{ display: 'block', borderRadius: 6, flexShrink: 0 }}
            />
            <div>
              <div className="brand-name">Vesta</div>
            </div>
          </div>

          <nav className="nav-list" aria-label="Main navigation">
            {NAV_ITEMS.map(({ id, label, icon: Icon, badgeKey }) => (
              <button
                key={id}
                type="button"
                className={`nav-item${activePage === id ? ' active' : ''}`}
                onClick={() => onNavigate(id)}
              >
                <span className="nav-item-left">
                  <Icon size={16} strokeWidth={1.9} />
                  <span>{label}</span>
                </span>
                {badgeKey === 'activeCount' && activeCount > 0 && (
                  <span className="nav-badge">{activeCount}</span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-avatar">AD</div>
            <div>
              <div className="user-label">Admin</div>
              <div className="user-role">Front Desk</div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-icon"
            title="Sign out"
            aria-label="Sign out"
            onClick={onLogout}
          >
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      <main className="main">{children}</main>
    </div>
  );
}
