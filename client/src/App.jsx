import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider } from './context/AppContext';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { CustomersPage } from './pages/CustomersPage';
import { PetsPage } from './pages/PetsPage';
import { ServicesPage } from './pages/ServicesPage';
import { GroomersPage } from './pages/GroomersPage';
import { BookingPage } from './pages/BookingPage';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { CashierPage } from './pages/CashierPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';
import { StatusPage } from './pages/StatusPage';
import { CustomerBookingPage } from './pages/CustomerBookingPage';
import { AdminSetupPage } from './pages/AdminSetupPage';
import { NotFound } from './components/common/EmptyState';

// Protected Route wrapper
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.Role)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

// Route that redirects to dashboard if already logged in
const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return children;
};

// Main App Routes
const AppRoutes = () => {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/login" element={
        <PublicRoute>
          <LoginPage />
        </PublicRoute>
      } />

      {/* Customer Public Booking - No login required */}
      <Route path="/book" element={<CustomerBookingPage />} />
      <Route path="/book/:serviceId" element={<CustomerBookingPage />} />

      {/* First-admin bootstrap page; registration needs the private one-time link. */}
      <Route path="/admin-setup" element={<AdminSetupPage />} />

      {/* Protected Routes */}
      <Route path="/" element={
        <ProtectedRoute>
          <DashboardPage />
        </ProtectedRoute>
      } />

      <Route path="/customers" element={
        <ProtectedRoute allowedRoles={['Admin', 'Cashier', 'Groomer']}>
          <CustomersPage />
        </ProtectedRoute>
      } />

      <Route path="/pets" element={
        <ProtectedRoute allowedRoles={['Admin', 'Cashier', 'Groomer']}>
          <PetsPage />
        </ProtectedRoute>
      } />

      <Route path="/services" element={
        <ProtectedRoute allowedRoles={['Admin', 'Groomer', 'Cashier']}>
          <ServicesPage />
        </ProtectedRoute>
      } />

      <Route path="/groomers" element={
        <ProtectedRoute allowedRoles={['Admin', 'Groomer', 'Cashier']}>
          <GroomersPage />
        </ProtectedRoute>
      } />

      <Route path="/booking" element={
        <ProtectedRoute allowedRoles={['Admin']}>
          <BookingPage />
        </ProtectedRoute>
      } />

      <Route path="/appointments" element={
        <ProtectedRoute allowedRoles={['Admin', 'Groomer', 'Cashier']}>
          <AppointmentsPage />
        </ProtectedRoute>
      } />

      <Route path="/appointments/:appointmentId" element={
        <ProtectedRoute allowedRoles={['Admin', 'Groomer', 'Cashier']}>
          <AppointmentsPage />
        </ProtectedRoute>
      } />

      <Route path="/cashier" element={
        <ProtectedRoute allowedRoles={['Admin', 'Cashier']}>
          <CashierPage />
        </ProtectedRoute>
      } />

      <Route path="/reports" element={
        <ProtectedRoute allowedRoles={['Admin']}>
          <ReportsPage />
        </ProtectedRoute>
      } />

      <Route path="/users" element={
        <ProtectedRoute allowedRoles={['Admin']}>
          <UsersPage />
        </ProtectedRoute>
      } />

      <Route path="/status" element={
        <ProtectedRoute allowedRoles={['Admin']}>
          <StatusPage />
        </ProtectedRoute>
      } />

      {/* 404 */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

// App wrapper with providers
const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppProvider>
          <AppRoutes />
        </AppProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
