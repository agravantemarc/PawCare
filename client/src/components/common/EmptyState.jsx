import React from 'react';
import { Link } from 'react-router-dom';
import { PawPrint, FileQuestion, Home, LogIn } from 'lucide-react';

export const EmptyState = ({ 
  icon: Icon = PawPrint, 
  title = 'No data found', 
  description = 'There are no items to display.',
  action,
  actionText,
  className = ''
}) => {
  return (
    <div className={`flex flex-col items-center justify-center py-12 px-4 text-center ${className}`}>
      <div className="w-16 h-16 bg-primary-50 rounded-full flex items-center justify-center mb-4">
        <Icon className="w-8 h-8 text-primary-400" />
      </div>
      <h3 className="text-lg font-medium text-slate-800 mb-2">{title}</h3>
      <p className="text-slate-500 max-w-sm mb-4">{description}</p>
      {action && actionText && (
        <button onClick={action} className="btn btn-primary">
          {actionText}
        </button>
      )}
    </div>
  );
};

export const NotFound = ({ title = 'Page not found', description = 'The page you are looking for does not exist.' }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4 text-center bg-slate-50">
      <div className="w-20 h-20 bg-slate-100 rounded-2xl flex items-center justify-center mb-6">
        <FileQuestion className="w-10 h-10 text-slate-400" />
      </div>
      <h2 className="text-3xl font-bold text-slate-800 mb-2">404 — {title}</h2>
      <p className="text-slate-500 mb-8 max-w-sm">{description}</p>
      <div className="flex flex-col sm:flex-row gap-3">
        <Link
          to="/"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition-colors font-medium"
        >
          <Home className="w-4 h-4" />
          Go to Dashboard
        </Link>
        <Link
          to="/login"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl hover:bg-slate-50 transition-colors font-medium"
        >
          <LogIn className="w-4 h-4" />
          Back to Login
        </Link>
      </div>
    </div>
  );
};

export default EmptyState;

