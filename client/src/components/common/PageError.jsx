import React from 'react';
import { useNavigate } from 'react-router-dom';
import { WifiOff, ServerCrash, AlertCircle, RefreshCw, Home } from 'lucide-react';

/**
 * PageError — shown in place of page content when data loading fails.
 * Distinguishes between network-offline errors and other server/data errors.
 *
 * Props:
 *   error      {Error|string}  — the caught error object or message string
 *   onRetry    {function}      — callback to re-trigger data load
 *   showHome   {boolean}       — show a "Back to Dashboard" link (default true)
 */
export const PageError = ({ error, onRetry, showHome = true }) => {
  const navigate = useNavigate();

  const isNetworkError =
    error?.isNetworkError === true ||
    error?.message?.includes('Failed to fetch') ||
    error?.message?.includes('NetworkError') ||
    error?.message?.includes('network') ||
    error?.message?.includes('Unable to reach the server');

  const Icon = isNetworkError ? WifiOff : ServerCrash;
  const title = isNetworkError
    ? 'Cannot reach the server'
    : 'Failed to load data';
  const message = isNetworkError
    ? 'The backend server is not reachable. Make sure it is running on port 5000, then try again.'
    : (typeof error === 'string' ? error : error?.message) || 'An unexpected error occurred while loading this page.';

  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] px-4 text-center">
      <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-4 ${isNetworkError ? 'bg-amber-50' : 'bg-red-50'}`}>
        <Icon className={`w-8 h-8 ${isNetworkError ? 'text-amber-500' : 'text-red-500'}`} />
      </div>
      <h2 className="text-xl font-semibold text-slate-800 mb-2">{title}</h2>
      <p className="text-slate-500 max-w-sm mb-6 text-sm">{message}</p>
      <div className="flex flex-col sm:flex-row gap-3">
        {onRetry && (
          <button
            onClick={onRetry}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition-colors font-medium text-sm"
          >
            <RefreshCw className="w-4 h-4" />
            Try Again
          </button>
        )}
        {showHome && (
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl hover:bg-slate-50 transition-colors font-medium text-sm"
          >
            <Home className="w-4 h-4" />
            Back to Dashboard
          </button>
        )}
      </div>
    </div>
  );
};

export default PageError;
