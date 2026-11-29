import React from 'react';
import { TopBar } from './TopBar';
import { Sidebar } from './Sidebar';
import { ToastContainer } from '../common/Toast';

export const Shell = ({ children }) => {
  return (
    <div className="min-h-screen bg-slate-50">
      <TopBar />
      <Sidebar />
      
      <main className="lg:ml-64 min-h-[calc(100vh-64px)]">
        <div className="p-6">
          {children}
        </div>
      </main>
      
      <ToastContainer />
    </div>
  );
};

export default Shell;
