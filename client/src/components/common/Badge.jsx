import React from 'react';

export const Badge = ({ children, variant = 'default', className = '' }) => {
  const variants = {
    default: 'bg-slate-100 text-slate-700',
    pending: 'badge-pending',
    confirmed: 'badge-confirmed',
    completed: 'badge-completed',
    cancelled: 'badge-cancelled',
    inactive: 'badge-inactive',
    active: 'bg-green-100 text-green-800',
    available: 'bg-green-100 text-green-800',
    unavailable: 'bg-red-100 text-red-800',
    admin: 'bg-purple-100 text-purple-800',
    staff: 'bg-blue-100 text-blue-800',
    groomer: 'bg-teal-100 text-teal-800',
    cashier: 'bg-amber-100 text-amber-800'
  };

  return (
    <span className={`badge ${variants[variant] || variants.default} ${className}`}>
      {children}
    </span>
  );
};

export default Badge;
