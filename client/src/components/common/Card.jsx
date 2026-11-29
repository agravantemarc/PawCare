import React from 'react';
import { PawPrint } from 'lucide-react';

export const Card = ({ 
  children, 
  className = '', 
  hover = false,
  onClick,
  ...props 
}) => {
  return (
    <div 
      className={`card p-6 ${hover ? 'hover:shadow-md transition-shadow cursor-pointer' : ''} ${className}`}
      onClick={onClick}
      {...props}
    >
      {children}
    </div>
  );
};

export const StatCard = ({ 
  title, 
  value, 
  icon: Icon, 
  trend,
  trendUp = true,
  color = 'primary' 
}) => {
  const colors = {
    primary: 'bg-primary-50 text-primary-600',
    success: 'bg-green-50 text-green-600',
    warning: 'bg-amber-50 text-amber-600',
    danger: 'bg-red-50 text-red-600',
    info: 'bg-blue-50 text-blue-600'
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500 mb-1">{title}</p>
          <p className="text-2xl font-bold text-slate-800">{value}</p>
          {trend && (
            <p className={`text-sm mt-1 ${trendUp ? 'text-green-600' : 'text-red-600'}`}>
              {trendUp ? '↑' : '↓'} {trend}
            </p>
          )}
        </div>
        {Icon && (
          <div className={`w-12 h-12 rounded-xl ${colors[color]} flex items-center justify-center`}>
            <Icon className="w-6 h-6" />
          </div>
        )}
      </div>
    </div>
  );
};

export const PawBackground = ({ className = '' }) => {
  return (
    <div className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`}>
      <div className="absolute top-10 left-10 opacity-5">
        <PawPrint className="w-32 h-32" />
      </div>
      <div className="absolute bottom-20 right-20 opacity-5">
        <PawPrint className="w-24 h-24" />
      </div>
      <div className="absolute top-1/2 left-1/4 opacity-5">
        <PawPrint className="w-20 h-20" />
      </div>
    </div>
  );
};

export default Card;
