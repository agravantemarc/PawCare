import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle, LogIn, PawPrint, Shield } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

const setupGet = async (path) => {
  const response = await fetch(`${API_BASE}${path}`);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Error ${response.status}`);
  return data;
};

const setupPost = async (path, body) => {
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Error ${response.status}`);
  return data;
};

export const AdminSetupPage = () => {
  const [setupToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') || '');
  const [hasUsers, setHasUsers] = useState(null);
  const [statusError, setStatusError] = useState('');
  const [form, setForm] = useState({
    username: '', password: '', confirmPassword: '', firstName: '', lastName: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    setupGet('/admin-setup/status')
      .then(data => setHasUsers(data.hasUsers))
      .catch(error => setStatusError(error.message));
  }, []);

  useEffect(() => {
    if (setupToken) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  }, [setupToken]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await setupPost('/admin-setup/register', {
        setupToken,
        username: form.username.trim(),
        password: form.password,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
      });
      setComplete(true);
      setHasUsers(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-slate-700 rounded-2xl mb-4 shadow-lg border border-slate-600">
            <Shield className="w-10 h-10 text-amber-400" />
          </div>
          <h1 className="text-3xl font-bold text-white">PawCare</h1>
          <p className="text-slate-400 mt-1">First Administrator Setup</p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-8 border border-slate-200">
          {statusError ? (
            <div className="text-center py-4">
              <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-slate-800 mb-2">Setup service unavailable</h2>
              <p className="text-slate-500">{statusError}</p>
            </div>
          ) : hasUsers === null ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full" />
            </div>
          ) : complete ? (
            <div className="text-center py-4">
              <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h2 className="text-xl font-bold text-slate-800 mb-2">Administrator account created</h2>
              <p className="text-slate-500 mb-6">
                Your account is saved. Sign in through the staff portal to enroll groomers and cashiers.
              </p>
              <Link to="/login" className="flex items-center justify-center gap-2 w-full py-3 bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition-colors font-medium">
                <LogIn className="w-5 h-5" /> Go to Staff Login
              </Link>
            </div>
          ) : !hasUsers && !setupToken ? (
            <div className="text-center py-4">
              <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-slate-800 mb-2">Private setup link required</h2>
              <p className="text-slate-500 mb-6">
                Open the exclusive first-administrator link provided by the system operator.
              </p>
              <Link to="/login" className="text-sm text-primary-600 hover:underline flex items-center justify-center gap-1">
                <LogIn className="w-4 h-4" /> Staff Login
              </Link>
            </div>
          ) : hasUsers ? (
            <div className="text-center py-4">
              <Shield className="w-12 h-12 text-slate-400 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-slate-800 mb-2">Setup is closed</h2>
              <p className="text-slate-500 mb-6">
                An account has already been created. Administrators manage staff from User Management after signing in.
              </p>
              <Link to="/login" className="flex items-center justify-center gap-2 w-full py-3 bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition-colors font-medium">
                <LogIn className="w-5 h-5" /> Go to Staff Login
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6 p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
                <PawPrint className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-amber-800">
                  This creates the first account and assigns it the Administrator role. Staff accounts are added after sign-in.
                </p>
              </div>
              {error && (
                <div className="mb-5 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-700">{error}</p>
                </div>
              )}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Input label="First Name" value={form.firstName} onChange={e => setForm(f => ({ ...f, firstName: e.target.value }))} required />
                  <Input label="Last Name" value={form.lastName} onChange={e => setForm(f => ({ ...f, lastName: e.target.value }))} required />
                </div>
                <Input label="Username" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} maxLength={30} autoComplete="username" required />
                <Input label="Password" type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} autoComplete="new-password" required />
                <Input label="Confirm Password" type="password" value={form.confirmPassword} onChange={e => setForm(f => ({ ...f, confirmPassword: e.target.value }))} autoComplete="new-password" required />
                <Button type="submit" variant="primary" className="w-full !mt-6" loading={loading}>
                  Create First Administrator
                </Button>
              </form>
            </>
          )}
        </div>

        <p className="text-center text-sm text-slate-500 mt-6">© 2026 PawCare. All rights reserved.</p>
      </div>
    </div>
  );
};

export default AdminSetupPage;
