import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import * as api from '../../api/mockApi';
import { Badge } from '../common/Badge';
import { ChangePasswordModal } from '../common/ChangePasswordModal';
import { Bell, Menu, LogOut, X, ChevronDown, KeyRound } from 'lucide-react';

const NOTICE_KEY = 'pawcare_login_notice';

export const TopBar = () => {
  const { user, logout } = useAuth();
  const { toggleSidebar } = useApp();
  const navigate = useNavigate();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!showUserMenu) return undefined;
    const onClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setShowUserMenu(false);
    };
    const onEscape = (e) => {
      if (e.key === 'Escape') setShowUserMenu(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onEscape);
    };
  }, [showUserMenu]);

  const handleLogout = () => {
    setShowUserMenu(false);
    sessionStorage.setItem(NOTICE_KEY, JSON.stringify({ type: 'info', text: 'You have been logged out.' }));
    logout();
  };

  const handlePasswordChanged = () => {
    setShowPasswordModal(false);
    sessionStorage.setItem(NOTICE_KEY, JSON.stringify({
      type: 'success',
      text: 'Password changed successfully. Please sign in with your new password.'
    }));
    logout();
  };

  const initials = `${user?.First_Name?.[0] || ''}${user?.Last_Name?.[0] || ''}`.toUpperCase();
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [readNotifications, setReadNotifications] = useState(() => {
    try {
      const stored = localStorage.getItem(`pawcare_read_notifications_${user?.User_ID || 'guest'}`);
      return new Set(stored ? JSON.parse(stored) : []);
    } catch {
      return new Set();
    }
  });

  const roleBadgeVariant = {
    Admin: 'admin',
    Groomer: 'groomer',
    Cashier: 'cashier'
  };

  useEffect(() => {
    const refreshNotifications = async () => {
      try {
        const allNotifications = await api.getNotifications();
        setNotifications(user?.Role === 'Groomer'
          ? allNotifications.filter(notification => notification.groomerId === (user.Groomer_ID ?? user.User_ID))
          : allNotifications);
      } catch {
        setNotifications([]);
      }
    };
    refreshNotifications();

    window.addEventListener('pawcare:data-changed', refreshNotifications);
    window.addEventListener('storage', refreshNotifications);
    const refreshTimer = window.setInterval(refreshNotifications, 5000);

    return () => {
      window.removeEventListener('pawcare:data-changed', refreshNotifications);
      window.removeEventListener('storage', refreshNotifications);
      window.clearInterval(refreshTimer);
    };
  }, [user]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(`pawcare_read_notifications_${user?.User_ID || 'guest'}`);
      setReadNotifications(new Set(stored ? JSON.parse(stored) : []));
    } catch {
      setReadNotifications(new Set());
    }
  }, [user]);

  const unreadCount = notifications.filter(notification => !readNotifications.has(notification.id)).length;

  const formatNotificationTime = (time) => {
    if (!time) return '';
    const date = new Date(time);
    if (Number.isNaN(date.getTime())) return time;
    const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  const handleNotificationClick = (notification) => {
    const next = new Set(readNotifications).add(notification.id);
    localStorage.setItem(
      `pawcare_read_notifications_${user?.User_ID || 'guest'}`,
      JSON.stringify([...next])
    );
    setReadNotifications(next);
    setShowNotifications(false);
    navigate(notification.href);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-sm">
      <div className="flex items-center justify-between px-6 py-3">
        <div className="flex items-center gap-4">
          <button 
            onClick={toggleSidebar}
            className="lg:hidden p-2 hover:bg-slate-100 rounded-lg"
          >
            <Menu className="w-5 h-5 text-slate-600" />
          </button>
          
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-6 h-6 text-primary-600">
                <circle cx="50" cy="65" r="20" fill="currentColor"/>
                <circle cx="30" cy="40" r="10" fill="currentColor"/>
                <circle cx="70" cy="40" r="10" fill="currentColor"/>
                <circle cx="20" cy="60" r="8" fill="currentColor"/>
                <circle cx="80" cy="60" r="8" fill="currentColor"/>
              </svg>
            </div>
            <div className="hidden sm:block">
              <h1 className="text-lg font-bold text-primary-700">PawCare</h1>
              <p className="text-xs text-slate-500">Pet Grooming System</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative">
            <button 
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2 hover:bg-slate-100 rounded-lg transition-colors"
              title="Notifications"
            >
              <Bell className="w-5 h-5 text-slate-600" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-red-500 text-white text-[10px] leading-4 text-center rounded-full">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Notifications Dropdown */}
            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-slate-200 z-50">
                <div className="p-4 border-b border-slate-100">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-slate-800">Notifications</h3>
                    <button 
                      onClick={() => setShowNotifications(false)}
                      className="p-1 hover:bg-slate-100 rounded"
                    >
                      <X className="w-4 h-4 text-slate-500" />
                    </button>
                  </div>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifications.length > 0 ? (
                    notifications.map(notif => (
                      <button
                        key={notif.id}
                        type="button"
                        onClick={() => handleNotificationClick(notif)}
                        className={`w-full text-left p-4 border-b border-slate-100 hover:bg-slate-50 transition-colors flex items-start gap-3 ${readNotifications.has(notif.id) ? 'bg-white' : 'bg-primary-50/40'}`}
                      >
                        <span
                          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${readNotifications.has(notif.id) ? 'bg-transparent' : 'bg-primary-600'}`}
                          aria-label={readNotifications.has(notif.id) ? 'Read' : 'Unread'}
                        />
                        <div className="min-w-0">
                          <p className={`text-sm ${readNotifications.has(notif.id) ? 'text-slate-500' : 'text-slate-800 font-semibold'}`}>{notif.message}</p>
                          <p className="text-xs text-slate-500 mt-1">{formatNotificationTime(notif.time)}{notif.detail ? ` · ${notif.detail}` : ''}</p>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="p-4 text-center text-slate-500">
                      <p className="text-sm">No notifications</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div ref={menuRef} className="relative pl-4 border-l border-slate-200">
            <button
              type="button"
              onClick={() => setShowUserMenu(prev => !prev)}
              className="flex items-center gap-3 px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors"
              aria-haspopup="menu"
              aria-expanded={showUserMenu}
            >
              <div className="sm:hidden w-8 h-8 rounded-full bg-primary-100 text-primary-700 text-sm font-semibold flex items-center justify-center">
                {initials}
              </div>
              <div className="hidden sm:block text-right">
                <p className="text-sm font-medium text-slate-800">
                  {user?.First_Name} {user?.Last_Name}
                </p>
                <Badge variant={roleBadgeVariant[user?.Role] || 'default'}>
                  {user?.Role}
                </Badge>
              </div>
              <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
            </button>

            {showUserMenu && (
              <div role="menu" className="absolute right-0 mt-2 w-52 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-50">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setShowUserMenu(false); setShowPasswordModal(true); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <KeyRound className="w-4 h-4 text-slate-500" />
                  Change Password
                </button>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <ChangePasswordModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        userId={user?.User_ID}
        onSuccess={handlePasswordChanged}
      />
    </header>
  );
};

export default TopBar;
