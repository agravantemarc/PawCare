import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import * as api from '../../api/mockApi';
import { 
  LayoutDashboard, 
  Users, 
  PawPrint, 
  Scissors, 
  UserCog, 
  Calendar, 
  Receipt, 
  BarChart3, 
  Settings,
  X,
  ExternalLink
} from 'lucide-react';

const NavItem = ({ to, icon: Icon, label, badge }) => {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-150 ${
          isActive 
            ? 'bg-primary-50 text-primary-700 font-medium' 
            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
        }`
      }
    >
      <Icon className="w-5 h-5" />
      <span className="flex-1">{label}</span>
      {badge && (
        <span className="px-2 py-0.5 text-xs font-medium bg-primary-100 text-primary-700 rounded-full">
          {badge}
        </span>
      )}
    </NavLink>
  );
};

export const Sidebar = () => {
  const { user } = useAuth();
  const { sidebarOpen, setSidebarOpen } = useApp();
  const location = useLocation();

  const isAdmin = user?.Role === 'Admin';
  const isGroomer = user?.Role === 'Groomer';
  const isCashier = user?.Role === 'Cashier';
  const canSeeCashier = isAdmin || isCashier;
  const [pendingPayments, setPendingPayments] = useState(0);

  // Count completed appointments that have not been invoiced yet
  useEffect(() => {
    if (!canSeeCashier) return undefined;
    let active = true;
    const refresh = async () => {
      try {
        const list = await api.getCompletedAppointmentsForCashier();
        if (active) setPendingPayments(Array.isArray(list) ? list.length : 0);
      } catch {
        if (active) setPendingPayments(0);
      }
    };
    refresh();
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener('pawcare:data-changed', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('pawcare:data-changed', refresh);
    };
  }, [canSeeCashier]);

  const navItems = [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/customers', icon: Users, label: 'Customers' },
    { to: '/pets', icon: PawPrint, label: 'Pets' },
    { to: '/services', icon: Scissors, label: 'Services' },
    { to: '/groomers', icon: UserCog, label: 'Groomers' },
    { to: '/appointments', icon: Calendar, label: 'Appointments' },
    ...(isAdmin ? [{ to: '/users', icon: UserCog, label: 'Users' }] : []),
    ...((isAdmin || isCashier) ? [{ to: '/cashier', icon: Receipt, label: 'Cashier Queue', badge: pendingPayments > 0 ? 'NEW' : undefined }] : []),
    ...(isAdmin ? [{ to: '/reports', icon: BarChart3, label: 'Reports' }] : []),
    ...(isAdmin ? [{ to: '/status', icon: Settings, label: 'Status Reference' }] : []),
  ];

  return (
    <>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/30 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside 
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 transform transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center">
                <img src="/paw.svg" alt="PawCare" className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-primary-700">PawCare</h1>
                <p className="text-xs text-slate-500">Pet Grooming System</p>
              </div>
            </div>
            <button 
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-2 hover:bg-slate-100 rounded-lg"
            >
              <X className="w-5 h-5 text-slate-500" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto p-4 space-y-1 scrollbar-thin">
            {navItems.map((item, i) => (
              <NavItem key={i} {...item} />
            ))}
            
            {/* Link to Customer Booking */}
            <div className="pt-4 mt-4 border-t border-slate-200">
              <a
                href="/book"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-150 text-primary-600 hover:bg-primary-50"
              >
                <ExternalLink className="w-5 h-5" />
                <span className="flex-1">Customer Booking</span>
                <span className="px-2 py-0.5 text-xs font-medium bg-primary-100 text-primary-700 rounded-full">
                  Public
                </span>
              </a>
            </div>
          </nav>

          {/* Footer */}
          <div className="p-4 border-t border-slate-100">
            <p className="text-xs text-slate-400 text-center">
              PawCare v1.2 © 2026
            </p>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
