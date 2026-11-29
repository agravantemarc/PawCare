import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { PawPrint, Eye, EyeOff, AlertCircle, Calendar, WifiOff, Info, CheckCircle } from 'lucide-react';

export const LoginPage = () => {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isNetworkError, setIsNetworkError] = useState(false);
  const [loading, setLoading] = useState(false);
  // One-time notice set by TopBar (password changed / logged out)
  const [notice, setNotice] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem('pawcare_login_notice'));
    } catch {
      return null;
    }
  });

  useEffect(() => {
    sessionStorage.removeItem('pawcare_login_notice');
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotice(null);
    setError('');
    setIsNetworkError(false);
    setLoading(true);

    try {
      const result = await login(username, password);
      if (!result.success) {
        setError(result.error);
        setIsNetworkError(result.isNetworkError === true);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-sky-50 flex items-center justify-center p-4">
      {/* Decorative elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-20 opacity-10">
          <PawPrint className="w-48 h-48 text-primary-600" />
        </div>
        <div className="absolute bottom-20 right-20 opacity-10">
          <PawPrint className="w-32 h-32 text-primary-600" />
        </div>
        <div className="absolute top-1/3 right-1/4 opacity-5">
          <PawPrint className="w-24 h-24 text-primary-600" />
        </div>
      </div>

      <div className="w-full max-w-md relative">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-primary-100 rounded-2xl mb-4 shadow-lg">
            <img src="/paw.svg" alt="PawCare" className="w-12 h-12" />
          </div>
          <h1 className="text-3xl font-bold text-slate-800">PawCare</h1>
          <p className="text-slate-500 mt-1">Pet Grooming Appointment System</p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8 border border-slate-100">
          <h2 className="text-xl font-semibold text-slate-800 mb-6">Staff Login</h2>

          {/* Notice from password change / logout */}
          {notice?.text && (
            <div className={`mb-6 p-4 rounded-xl flex items-start gap-3 border ${notice.type === 'success' ? 'bg-green-50 border-green-200' : 'bg-blue-50 border-blue-200'}`}>
              {notice.type === 'success'
                ? <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                : <Info className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />}
              <p className={`text-sm font-medium ${notice.type === 'success' ? 'text-green-700' : 'text-blue-700'}`}>{notice.text}</p>
            </div>
          )}

          {/* Error banner — differentiated by type */}
          {error && (
            <div className={`mb-6 p-4 rounded-xl flex items-start gap-3 border ${isNetworkError ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-200'}`}>
              {isNetworkError
                ? <WifiOff className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                : <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />}
              <div>
                <p className={`text-sm font-medium ${isNetworkError ? 'text-amber-800' : 'text-red-700'}`}>
                  {isNetworkError ? 'Server unreachable' : 'Sign in failed'}
                </p>
                <p className={`text-sm mt-0.5 ${isNetworkError ? 'text-amber-700' : 'text-red-600'}`}>{error}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <Input
              label="Username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your username"
              required
              autoComplete="username"
            />

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-9 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>


            <Button
              type="submit"
              variant="primary"
              className="w-full"
              loading={loading}
            >
              Sign In
            </Button>
          </form>

          {/* Customer Booking Link */}
          <div className="mt-6 pt-6 border-t border-slate-100">
            <p className="text-sm text-slate-500 mb-3 text-center">Are you a pet owner?</p>
            <Link 
              to="/book"
              className="flex items-center justify-center gap-2 w-full py-3 bg-primary-50 text-primary-700 rounded-xl hover:bg-primary-100 transition-colors font-medium"
            >
              <Calendar className="w-5 h-5" />
              Book an Appointment Online
            </Link>
          </div>

        </div>

        <p className="text-center text-sm text-slate-400 mt-6">
          © 2026 PawCare. All rights reserved.
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
