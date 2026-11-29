import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shell } from '../components/layout/Shell';
import { Card, StatCard } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Loading } from '../components/common/Loading';
import { PageError } from '../components/common/PageError';
import * as api from '../api/mockApi';
import { 
  Calendar, 
  Users, 
  Receipt, 
  TrendingUp, 
  Clock, 
  Scissors,
  Plus,
  ArrowRight,
  PawPrint
} from 'lucide-react';

export const DashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [groomers, setGroomers] = useState([]);

  useEffect(() => {
    loadDashboard();
    const refreshDashboard = () => loadDashboard(false);
    window.addEventListener('pawcare:data-changed', refreshDashboard);
    return () => {
      window.removeEventListener('pawcare:data-changed', refreshDashboard);
    };
  }, [user?.Role, user?.User_ID, user?.Groomer_ID]);

  const loadDashboard = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const [data, groomerData] = await Promise.all([
        api.getDashboardData(user?.Role, user?.Groomer_ID ?? user?.User_ID),
        api.getGroomers()
      ]);
      setDashboardData(data);
      setGroomers(groomerData || []);
    } catch (error) {
      console.error('Error loading dashboard:', error);
      setError(error);
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  if (loading) {
    return (
      <Shell>
        <Loading text="Loading dashboard..." />
      </Shell>
    );
  }

  if (error) {
    return (
      <Shell>
        <PageError error={error} onRetry={loadDashboard} showHome={false} />
      </Shell>
    );
  }


  // Safe fallback if data fails to load
  const todayAppointments = dashboardData?.todayAppointments || [];
  const byGroomer = dashboardData?.byGroomer || {};
  const hasUpcomingAppointments = Object.values(byGroomer).some(appointments => appointments.length > 0);
  const statusCounts = dashboardData?.statusCounts || { pending: 0, confirmed: 0, completed: 0, cancelled: 0 };
  const todayRevenue = dashboardData?.todayRevenue || 0;
  const appointmentCount = dashboardData?.appointmentCount || 0;
  return (
    <Shell>
      {/* Welcome Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-800">
          Welcome back, {user?.First_Name}! 👋
        </h1>
        <p className="text-slate-500 mt-1">
          Here's what's happening at PawCare today
        </p>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-3 mb-8">
        {user?.Role === 'Admin' && (
          <Button onClick={() => navigate('/booking')} className="flex items-center gap-2">
            <Plus className="w-4 h-4" />
            New Booking
          </Button>
        )}
        {['Admin', 'Cashier'].includes(user?.Role) && (
          <Button variant="secondary" onClick={() => navigate('/cashier')} className="flex items-center gap-2">
            <Receipt className="w-4 h-4" />
            Open Cashier Queue
          </Button>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard
          title="Today's Appointments"
          value={appointmentCount}
          icon={Calendar}
          color="primary"
        />
        <StatCard
          title="Pending"
          value={statusCounts.pending}
          icon={Clock}
          color="warning"
        />
        <StatCard
          title="Confirmed"
          value={statusCounts.confirmed}
          icon={Calendar}
          color="info"
        />
        <StatCard
          title="Today's Revenue"
          value={api.formatCurrency(todayRevenue)}
          icon={TrendingUp}
          color="success"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Timeline */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-slate-800">Ongoing Schedule</h2>
            <Link to="/appointments" className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1">
              View all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {!hasUpcomingAppointments ? (
            <div className="text-center py-8">
              <PawPrint className="w-12 h-12 text-slate-200 mx-auto mb-3" />
              <p className="text-slate-500">No upcoming appointments</p>
            </div>
          ) : (
            <div className="space-y-4">
              {Object.entries(byGroomer).map(([groomerId, appointments]) => {
                const groomer = groomers.find(g => g.Groomer_ID === parseInt(groomerId));
                if (!groomer) return null;
                
                return (
                  <div key={groomerId}>
                    <h3 className="text-sm font-medium text-slate-600 mb-2">
                      {groomer.First_Name} {groomer.Last_Name}
                    </h3>
                    <div className="space-y-2 pl-4 border-l-2 border-primary-200">
                      {appointments
                        .sort((a, b) => a.Appointment_Time.localeCompare(b.Appointment_Time))
                        .map(apt => (
                          <div 
                            key={apt.Appointment_ID}
                            className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                            onClick={() => navigate(`/appointments/${apt.Appointment_ID}`)}
                          >
                            <div className="text-sm font-medium text-primary-600 min-w-[50px]">
                              <div className="text-xs text-slate-500">
                                {String(apt.Appointment_Date).slice(0, 10) === dashboardData?.today
                                  ? 'Today'
                                  : (() => {
                                      const [y, m, d] = String(apt.Appointment_Date).slice(0, 10).split('-').map(Number);
                                      return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                                    })()}
                              </div>
                              {apt.Appointment_Time}
                            </div>
                            <div className="flex-1">
                              <p className="font-medium text-slate-800">{apt.Pet_Name}</p>
                              <p className="text-xs text-slate-500">{apt.Customer_Name}</p>
                            </div>
                            <Badge variant={apt.Status_Name?.toLowerCase()}>
                              {apt.Status_Name}
                            </Badge>
                          </div>
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Quick Stats */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-800 mb-6">Quick Overview</h2>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-green-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <Scissors className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="font-medium text-slate-800">Completed Today</p>
                  <p className="text-sm text-slate-500">All-time: {statusCounts.completed}</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-green-600">{statusCounts.completed}</p>
            </div>

            <div className="flex items-center justify-between p-4 bg-amber-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                  <Clock className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <p className="font-medium text-slate-800">Pending</p>
                  <p className="text-sm text-slate-500">Awaiting confirmation</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-amber-600">{statusCounts.pending}</p>
            </div>

            <div className="flex items-center justify-between p-4 bg-red-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                  <Users className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <p className="font-medium text-slate-800">Declined</p>
                  <p className="text-sm text-slate-500">All-time: {statusCounts.cancelled}</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-red-600">{statusCounts.cancelled}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Available Groomers */}
      <Card className="p-6 mt-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-800">Our Groomers</h2>
          <Link to="/groomers" className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1">
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {groomers.filter(g => [3, 5].includes(g.Status_ID) || ['Active', 'Available'].includes(g.Status_Name)).map(groomer => (
            <div 
              key={groomer.Groomer_ID}
              className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors"
            >
              <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center text-primary-700 font-bold text-lg">
                {groomer.First_Name[0]}{groomer.Last_Name[0]}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-800 truncate">
                  {groomer.First_Name} {groomer.Last_Name}
                </p>
                <p className="text-xs text-slate-500 truncate">{groomer.Specialization}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </Shell>
  );
};

export default DashboardPage;
