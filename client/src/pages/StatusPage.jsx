import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../components/layout/Shell';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Badge } from '../components/common/Badge';
import { Loading } from '../components/common/Loading';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import * as api from '../api/mockApi';
import { Settings, AlertTriangle, CheckCircle, Lock } from 'lucide-react';

export const StatusPage = () => {
  const { addToast } = useApp();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [statuses, setStatuses] = useState([]);
  const [loading, setLoading] = useState(true);

  const hasAppliesTo = statuses.some(s => s.Applies_To);
  const appliesToGroups = hasAppliesTo
    ? ['Customer', 'Pet', 'Groomer', 'Service', 'User', 'Appointment', 'Transaction', 'Payment']
    : ['All Statuses'];

  useEffect(() => {
    // Check if user has admin access
    if (user && user.Role !== 'Admin') {
      addToast('You do not have permission to access Status Admin. Only Admins are allowed.', 'error');
      navigate('/');
      return;
    }
    loadStatuses();
  }, [user, navigate, addToast]);

  const loadStatuses = async () => {
    try {
      const data = await api.getStatuses();
      setStatuses(data);
    } catch (error) {
      addToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const getStatusesByAppliesTo = (appliesTo) => {
    if (appliesTo === 'All Statuses') return statuses;
    return statuses.filter(s => s.Applies_To === appliesTo);
  };

  if (loading) {
    return (
      <Shell>
        <Loading text="Loading status definitions..." />
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Status Reference</h1>
        <p className="text-slate-500 mt-1">Reference list of the status values used throughout the system</p>
      </div>

      {/* Info Banner */}
      <Card className="p-4 mb-6 bg-blue-50 border-blue-200">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-blue-800">About Status Values</p>
            <p className="text-sm text-blue-700 mt-1">
              These are the fixed status values PawCare uses: Active and Inactive for customers, pets and user accounts; Available and Unavailable for groomers and services; and Pending, Confirmed, Declined and Completed for appointments and transactions. This page is a read-only reference, so statuses cannot be added, changed or removed here.
            </p>
          </div>
        </div>
      </Card>

      {/* Status Groups */}
      <div className="space-y-6">
        {appliesToGroups.map(group => {
          const groupStatuses = getStatusesByAppliesTo(group);
          if (groupStatuses.length === 0) return null;

          return (
            <Card key={group} className="overflow-hidden">
              <div className="p-4 bg-slate-50 border-b border-slate-100">
                <h3 className="font-semibold text-slate-800 flex items-center gap-2">
                  <Settings className="w-5 h-5 text-slate-500" />
                  {group}
                </h3>
              </div>
              
              <div className="divide-y divide-slate-100">
                {groupStatuses.map(status => {
                  const name = status.Status_Name;
                  const isGreen = ['Active', 'Available', 'Completed'].includes(name);
                  const isAmber = name === 'Pending';
                  const isBlue = name === 'Confirmed';
                  const isGray = ['Inactive', 'Unavailable'].includes(name);
                  const isRed = ['Declined', 'Cancelled'].includes(name);

                  return (
                    <div key={status.Status_ID} className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-3 h-3 rounded-full ${
                          isGreen ? 'bg-green-500' :
                          isAmber ? 'bg-amber-500' :
                          isBlue ? 'bg-blue-500' :
                          isRed ? 'bg-red-500' :
                          'bg-slate-400'
                        }`} />
                        <div>
                          <p className="font-medium text-slate-800">{status.Status_Name}</p>
                          <p className="text-xs text-slate-500">ID: {status.Status_ID}</p>
                        </div>
                      </div>
                      <Badge variant={
                        isGreen ? 'active' :
                        isAmber ? 'pending' :
                        isBlue ? 'confirmed' :
                        isRed ? 'cancelled' :
                        'inactive'
                      }>
                        {status.Status_Name}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Legend */}
      <Card className="p-6 mt-6">
        <h3 className="font-semibold text-slate-800 mb-4">Status Legend</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-green-500" />
            <span className="text-sm text-slate-600">Active/Available</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-amber-500" />
            <span className="text-sm text-slate-600">Pending</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-blue-500" />
            <span className="text-sm text-slate-600">Confirmed</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-slate-400" />
            <span className="text-sm text-slate-600">Inactive/Archived</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500" />
            <span className="text-sm text-slate-600">Declined/Error</span>
          </div>
        </div>
      </Card>
    </Shell>
  );
};

export default StatusPage;
