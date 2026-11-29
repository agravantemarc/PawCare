import React, { useState, useEffect } from 'react';
import { Shell } from '../components/layout/Shell';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input, Textarea } from '../components/common/Input';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { Loading } from '../components/common/Loading';
import { EmptyState } from '../components/common/EmptyState';
import { PageError } from '../components/common/PageError';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import * as api from '../api/mockApi';
import { Plus, Edit, Archive, Phone, Mail, Calendar, Clock } from 'lucide-react';

export const GroomersPage = () => {
  const { addToast } = useApp();
  const { user } = useAuth();
  const canManage = user?.Role === 'Admin';
  const [groomers, setGroomers] = useState([]);
  const [appointmentsByGroomer, setAppointmentsByGroomer] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingGroomer, setEditingGroomer] = useState(null);
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    loadGroomers();
    const refreshGroomers = () => loadGroomers(false);
    window.addEventListener('pawcare:data-changed', refreshGroomers);
    const refreshTimer = window.setInterval(() => loadGroomers(false), 5000);
    return () => {
      window.removeEventListener('pawcare:data-changed', refreshGroomers);
      window.clearInterval(refreshTimer);
    };
  }, []);

  const loadGroomers = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const [data, appointments] = await Promise.all([
        api.getGroomers(),
        api.getAppointments()
      ]);
      setGroomers(data);
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const groupedAppointments = appointments
        .filter(appointment => String(appointment.Appointment_Date).slice(0, 10) >= today && ![4, 7, 8].includes(appointment.Status_ID))
        .reduce((groups, appointment) => ({
          ...groups,
          [appointment.Groomer_ID]: [...(groups[appointment.Groomer_ID] || []), appointment]
        }), {});
      setAppointmentsByGroomer(groupedAppointments);
    } catch (error) {
      setError(error);
      addToast(error.message, 'error');
    } finally {
      if (showLoading) setLoading(false);
    }
  };


  const handleSaveGroomer = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
      First_Name: formData.get('First_Name'),
      Last_Name: formData.get('Last_Name'),
      Contact_Number: formData.get('Contact_Number'),
      Email: formData.get('Email'),
      Specialization: formData.get('Specialization')
    };

    try {
      if (editingGroomer) {
        await api.updateGroomer(editingGroomer.Groomer_ID, data);
        addToast('Groomer updated successfully', 'success');
      } else {
        await api.createGroomer(data);
        addToast('Groomer added successfully', 'success');
      }
      setShowAddModal(false);
      setEditingGroomer(null);
      setFormErrors({});
      loadGroomers(false);
    } catch (error) {
      setFormErrors({ general: error.message });
    }
  };

  const handleToggleStatus = async (groomer) => {
    try {
      await api.toggleGroomerStatus(groomer.Groomer_ID);
      addToast(
        groomer.Status_ID === 3 ? 'Groomer set to Unavailable' : 'Groomer set to Available',
        'success'
      );
      loadGroomers(false);
    } catch (error) {
      addToast(error.message, 'error');
    }
  };

  const getGroomerAppointments = (groomerId) => {
    return (appointmentsByGroomer[groomerId] || [])
      .slice()
      .sort((a, b) => a.Appointment_Time.localeCompare(b.Appointment_Time));
  };

  if (loading) {
    return (
      <Shell>
        <Loading text="Loading groomers..." />
      </Shell>
    );
  }

  if (error) {
    return (
      <Shell>
        <PageError error={error} onRetry={loadGroomers} />
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Groomers</h1>
        <p className="text-slate-500 mt-1">Manage grooming staff and their schedules</p>
      </div>


      {/* Toolbar */}
      <div className="flex justify-end mb-6">
        {canManage && <Button 
          onClick={() => { setEditingGroomer(null); setShowAddModal(true); }}
          className="flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Add Groomer
        </Button>}
      </div>

      {/* Groomer Cards */}
      {groomers.length === 0 ? (
        <EmptyState
          title="No groomers available"
          description="Add your first groomer to get started"
          action={() => setShowAddModal(true)}
          actionText="Add Groomer"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {groomers.map(groomer => {
            const appointments = getGroomerAppointments(groomer.Groomer_ID);
            
            return (
              <Card key={groomer.Groomer_ID} className="p-6">
                <div className="flex items-start gap-4 mb-4">
                  <div className="w-16 h-16 bg-gradient-to-br from-primary-100 to-primary-200 rounded-2xl flex items-center justify-center text-primary-700 font-bold text-2xl">
                    {groomer.First_Name[0]}{groomer.Last_Name[0]}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-lg font-semibold text-slate-800">
                          {groomer.First_Name} {groomer.Last_Name}
                        </h3>
                        <Badge variant={groomer.Status_ID === 3 ? 'active' : 'inactive'}>
                          {groomer.Status_Name}
                        </Badge>
                      </div>
                      {canManage && <div className="flex gap-2">
                        <button 
                          onClick={() => { setEditingGroomer(groomer); setShowAddModal(true); }}
                          className="p-2 hover:bg-slate-100 rounded-lg text-slate-500"
                          title="Edit"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleToggleStatus(groomer)}
                          className={`p-2 hover:bg-slate-100 rounded-lg ${groomer.Status_ID === 3 ? 'text-amber-500' : 'text-green-500'}`}
                          title={groomer.Status_ID === 3 ? 'Set as Unavailable' : 'Set as Available'}
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      </div>}
                    </div>
                  </div>
                </div>
                
                <div className="space-y-2 mb-4 text-sm">
                  <div className="flex items-center gap-2 text-slate-600">
                    <Phone className="w-4 h-4 text-slate-400" />
                    {api.formatPhone(groomer.Contact_Number)}
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <Mail className="w-4 h-4 text-slate-400" />
                    {groomer.Email || 'No email'}
                  </div>
                  <div className="flex items-start gap-2 text-slate-600">
                    <Calendar className="w-4 h-4 text-slate-400 mt-0.5" />
                    <span>{groomer.Specialization || 'No specialization'}</span>
                  </div>
                </div>

                {/* Today's Schedule */}
                <div className="pt-4 border-t border-slate-100">
                  <div className="flex items-center gap-2 mb-3">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span className="text-sm font-medium text-slate-700">Upcoming Schedule</span>
                  </div>
                  
                  {appointments.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-2">No upcoming appointments</p>
                  ) : (
                    <div className="space-y-2">
                      {appointments.map(apt => (
                        <div 
                          key={apt.Appointment_ID}
                          className="flex items-center gap-3 p-2 bg-slate-50 rounded-lg"
                        >
                          <span className="text-sm font-medium text-primary-600 min-w-[45px]">
                            <span className="block text-xs text-slate-500">{String(apt.Appointment_Date).slice(5, 10)}</span>
                            {apt.Appointment_Time}
                          </span>
                          <div className="flex-1">
                            <p className="text-sm font-medium text-slate-700">{apt.Pet_Name}</p>
                            <p className="text-xs text-slate-500">{apt.Customer_Name}</p>
                          </div>
                          <Badge variant={apt.Status_Name?.toLowerCase()} className="text-xs">
                            {apt.Status_Name}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add/Edit Groomer Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => { setShowAddModal(false); setEditingGroomer(null); setFormErrors({}); }}
        title={editingGroomer ? 'Edit Groomer' : 'Add New Groomer'}
        size="md"
      >
        <form onSubmit={handleSaveGroomer}>
          {formErrors.general && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
              {formErrors.general}
            </div>
          )}
          
          <div className="grid grid-cols-2 gap-4">
            <Input
              name="First_Name"
              label="First Name"
              required
              defaultValue={editingGroomer?.First_Name}
            />
            <Input
              name="Last_Name"
              label="Last Name"
              required
              defaultValue={editingGroomer?.Last_Name}
            />
          </div>
          
          <Input
            name="Contact_Number"
            label="Contact Number"
            required
            placeholder="09XX-XXX-XXXX"
            defaultValue={editingGroomer?.Contact_Number}
          />
          
          <Input
            name="Email"
            label="Email"
            type="email"
            defaultValue={editingGroomer?.Email}
          />
          
          <Textarea
            name="Specialization"
            label="Specialization"
            rows={2}
            placeholder="e.g., Small dogs, Cats, Deshedding..."
            defaultValue={editingGroomer?.Specialization}
          />
          
          <div className="flex justify-end gap-3 mt-6">
            <Button 
              type="button" 
              variant="ghost"
              onClick={() => { setShowAddModal(false); setEditingGroomer(null); }}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editingGroomer ? 'Update Groomer' : 'Add Groomer'}
            </Button>
          </div>
        </form>
      </Modal>
    </Shell>
  );
};

export default GroomersPage;
