import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiConfig, apiPost } from '../api/apiConfig';

const AuthContext = createContext(null);

const IDLE_LIMIT_MS = 5 * 60 * 1000; // auto logout after 5 minutes of inactivity
const LAST_ACTIVITY_KEY = 'pawcare_last_activity';
const IDLE_NOTICE = { type: 'info', text: 'You were logged out after 5 minutes of inactivity.' };

const normalizeUser = (value) => {
  const source = value?.user || value;
  if (!source) return null;
  const userData = { ...source };
  delete userData.token;
  const rawRole = source.Role ?? source.role ?? source.userRole;
  const role = typeof rawRole === 'string'
    ? ['Admin', 'Groomer', 'Cashier'].find(item => item.toLowerCase() === rawRole.trim().toLowerCase())
    : undefined;

  return {
    ...userData,
    Role: role || rawRole
  };
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    localStorage.removeItem('pawcare_data');
    localStorage.removeItem('pawcare_counters');
    localStorage.removeItem('pawcare_initialized');
    // Check for existing session
    const storedUser = localStorage.getItem('pawcare_user');
    const storedToken = localStorage.getItem('pawcare_token');
    const lastActivity = Number(localStorage.getItem(LAST_ACTIVITY_KEY)) || 0;
    if (storedUser && (!storedToken || (lastActivity && Date.now() - lastActivity > IDLE_LIMIT_MS))) {
      localStorage.removeItem('pawcare_user');
      localStorage.removeItem('pawcare_token');
      localStorage.removeItem(LAST_ACTIVITY_KEY);
      if (storedToken) sessionStorage.setItem('pawcare_login_notice', JSON.stringify(IDLE_NOTICE));
      setLoading(false);
      return;
    }
    if (storedUser) {
      try {
        const normalizedUser = normalizeUser(JSON.parse(storedUser));
        setUser(normalizedUser);
        if (normalizedUser) {
          localStorage.setItem('pawcare_user', JSON.stringify(normalizedUser));
        }
      } catch {
        localStorage.removeItem('pawcare_user');
      }
    }
    setLoading(false);
  }, []);

  // Log out automatically after 5 minutes without user activity
  useEffect(() => {
    if (!user) return;
    let timer;
    let lastWrite = 0;
    const expire = () => {
      sessionStorage.setItem('pawcare_login_notice', JSON.stringify(IDLE_NOTICE));
      localStorage.removeItem('pawcare_user');
      localStorage.removeItem('pawcare_token');
      localStorage.removeItem(LAST_ACTIVITY_KEY);
      setUser(null);
    };
    const reset = () => {
      const now = Date.now();
      if (now - lastWrite > 1000) {
        localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
        lastWrite = now;
      }
      clearTimeout(timer);
      timer = setTimeout(expire, IDLE_LIMIT_MS);
    };
    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach(e => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach(e => window.removeEventListener(e, reset));
    };
  }, [user?.User_ID]);

  const login = async (username, password) => {
    try {
      const userData = await apiPost(`${apiConfig.endpoints.users}/login`, {
        username,
        password
      });
      const normalizedUser = normalizeUser(userData);
      setUser(normalizedUser);
      localStorage.setItem('pawcare_user', JSON.stringify(normalizedUser));
      localStorage.setItem('pawcare_token', userData.token);
      return { success: true };
    } catch (error) {
      const isNetworkError =
        error?.isNetworkError === true ||
        error instanceof TypeError ||
        error?.message === 'Failed to fetch';

      if (isNetworkError) {
        return {
          success: false,
          error: 'Cannot reach the server. Please make sure the backend is running.',
          isNetworkError: true,
        };
      }

      // Server responded with an error (e.g. 401 wrong password)
      return {
        success: false,
        error: error?.message || 'Invalid username or password.',
        isNetworkError: false,
      };
    }
  };

  const logout = () => {
    localStorage.removeItem(LAST_ACTIVITY_KEY);
    setUser(null);
    localStorage.removeItem('pawcare_user');
    localStorage.removeItem('pawcare_token');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
