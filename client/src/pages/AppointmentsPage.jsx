import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Shell } from '../components/layout/Shell';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input, Select } from '../components/common/Input';
import { Modal, ConfirmModal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { Table, Pagination } from '../components/common/Table';
import { Drawer } from '../components/common/Drawer';
import { Loading, TableSkeleton } from '../components/common/Loading';
import { EmptyState } from '../components/common/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import * as api from '../api/mockApi';
import { 
  Calendar, List, ChevronLeft, ChevronRight, Clock, User, PawPrint,
  CheckCircle, XCircle, AlertCircle, Edit, Eye
} from 'lucide-react';
import { format, addDays, subDays, startOfWeek, addWeeks } from 'date-fns';

export const AppointmentsPage = () => {
  const { user } = useAuth();
  const { addToast } = useApp();
  const navigate = useNavigate();
  const { appointmentId } = useParams();
  
  const [appointments, setAppointments] = useState([]);
  const [groomers, setGroomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('list'); // list or calendar
  const [selectedDate, setSelectedDate] = useState(new Date());
  
  // Filters
  const [filterDate, setFilterDate] = useState('');
  const [filterGroomer, setFilterGroomer] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  
  // Detail drawer
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  
  // Confirm modal
  const [confirmAction, setConfirmAction] = useState(null);
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const canConfirmOrDecline = user?.Role === 'Groomer';
  const canComplete = user?.Role === 'Cashier';
  const isGroomer = user?.Role === 'Groomer';
  const canCancelAppointment = user?.Role === 'Admin' || isGroomer;

  useEffect(() => {
    loadData();
    window.addEventListener('pawcare:data-changed', loadData);
    const refreshTimer = window.setInterval(loadData, 5000);
    return () => {
      window.removeEventListener('pawcare:data-changed', loadData);
      window.clearInterval(refreshTimer);
    };
  }, [filterDate, filterGroomer, filterStatus, appointmentId]);

  const loadData = async () => {
    try {
      let data = await api.getAppointments();

      if (user?.Role === 'Groomer') {
        data = data.filter(appointment => appointment.Groomer_ID === (user.Groomer_ID ?? user.User_ID));
      }
      
      // Apply filters
      if (filterDate) {
        data = data.filter(a => a.Appointment_Date === filterDate);
      }
      if (filterGroomer) {
        data = data.filter(a => a.Groomer_ID === parseInt(filterGroomer));
      }
      if (filterStatus) {
        data = data.filter(a => a.Status_Name === filterStatus);
      }
      
      // Sort by date and time
      data.sort((a, b) => {
        const dateCompare = a.Appointment_Date.localeCompare(b.Appointment_Date);
        if (dateCompare !== 0) return dateCompare;
        return a.Appointment_Time.localeCompare(b.Appointment_Time);
      });
      
      setAppointments(data);
      setGroomers(await api.getGroomers());
      if (appointmentId) {
        const requestedAppointment = data.find(item => item.Appointment_ID === parseInt(appointmentId));
        if (requestedAppointment) {
          setSelectedAppointment(requestedAppointment);
          setShowDetail(true);
        }
      }
    } catch (error) {
      addToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleViewAppointment = (appointment) => {
    setSelectedAppointment(appointment);
    setShowDetail(true);
  };

  const handleCloseDetail = () => {
    setShowDetail(false);
    setSelectedAppointment(null);
    if (appointmentId) {
      navigate('/appointments', { replace: true });
    }
  };

  const handleUpdateStatus = async (appointment, newStatus) => {
    try {
      await api.updateAppointmentStatus(appointment.Appointment_ID, newStatus, user?.User_ID);
      addToast(`Appointment ${newStatus === 13 ? 'completed' : newStatus === 12 ? 'confirmed' : 'declined'}`, 'success');
      await loadData(false);
      if (selectedAppointment?.Appointment_ID === appointment.Appointment_ID) {
        const updated = await api.getAppointmentById(appointment.Appointment_ID);
        setSelectedAppointment(updated);
      }
      setConfirmAction(null);
    } catch (error) {
      addToast(error.message, 'error');
    }
  };

  const getStatusBadge = (statusName) => {
    const variants = {
      'Pending': 'pending',
      'Confirmed': 'confirmed',
      'Completed': 'completed',
      'Declined': 'cancelled',
      'Cancelled': 'cancelled'
    };
    return <Badge variant={variants[statusName] || 'default'}>{statusName}</Badge>;
  };

  // Calendar view helpers
  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const getAppointmentsForDate = (date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return appointments.filter(a => a.Appointment_Date === dateStr);
  };

  const columns = [
    {
      header: 'Date & Time',
      accessor: 'Appointment_Date',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">{row.Appointment_Date}</p>
          <p className="text-sm text-primary-600">{row.Appointment_Time} - {row.End_Time}</p>
        </div>
      )
    },
    {
      header: 'Customer',
      accessor: 'Customer_Name',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">{row.Customer_Name}</p>
          <p className="text-xs text-slate-500">{row.Customer_Contact}</p>
        </div>
      )
    },
    {
      header: 'Pet',
      accessor: 'Pet_Name',
      render: (row) => (
        <div className="flex items-center gap-2">
          <PawPrint className="w-4 h-4 text-primary-400" />
          <div>
            <p className="font-medium text-slate-800">{row.Pet_Name}</p>
            <p className="text-xs text-slate-500 capitalize">{row.Pet_Species}</p>
          </div>
        </div>
      )
    },
    {
      header: 'Groomer',
      accessor: 'Groomer_Name',
      render: (row) => (
        <div className="flex items-center gap-2">
          <User className="w-4 h-4 text-slate-400" />
          <span className="text-slate-700">{row.Groomer_Name}</span>
        </div>
      )
    },
    {
      header: 'Services',
      accessor: 'Services',
      render: (row) => (
        <span className="text-sm text-slate-600">
          {row.Services?.length || 0} service{row.Services?.length !== 1 ? 's' : ''}
        </span>
      )
    },
    {
      header: 'Status',
      accessor: 'Status_Name',
      render: (row) => getStatusBadge(row.Status_Name)
    },
    {
      header: 'Actions',
      accessor: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="flex items-center justify-end gap-2">
          <button 
            onClick={(e) => { e.stopPropagation(); handleViewAppointment(row); }}
            className="p-2 hover:bg-slate-100 rounded-lg text-slate-500"
            title="View details"
          >
            <Eye className="w-4 h-4" />
          </button>
          {canConfirmOrDecline && row.Status_Name === 'Pending' && (
            <button 
              onClick={(e) => { e.stopPropagation(); setConfirmAction({ appointment: row, action: 'confirm' }); }}
              className="p-2 hover:bg-blue-50 rounded-lg text-blue-500"
              title="Confirm"
            >
              <CheckCircle className="w-4 h-4" />
            </button>
          )}
          {canComplete && ['Confirmed'].includes(row.Status_Name) && (
            <button 
              onClick={(e) => { e.stopPropagation(); setConfirmAction({ appointment: row, action: 'complete' }); }}
              className="p-2 hover:bg-green-50 rounded-lg text-green-500"
              title="Mark Complete"
            >
              <CheckCircle className="w-4 h-4" />
            </button>
          )}
          {canCancelAppointment && (isGroomer ? row.Status_Name === 'Pending' : ['Pending', 'Confirmed'].includes(row.Status_Name)) && (
            <button 
              onClick={(e) => { e.stopPropagation(); setConfirmAction({ appointment: row, action: isGroomer ? 'decline' : 'cancel' }); }}
              className="p-2 hover:bg-red-50 rounded-lg text-red-500"
              title="Decline"
            >
              <XCircle className="w-4 h-4" />
            </button>
          )}
        </div>
      )
    }
  ];

  const paginatedAppointments = appointments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <Shell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Appointments</h1>
        <p className="text-slate-500 mt-1">Manage and track all grooming appointments</p>
      </div>

      {/* Toolbar */}
      <Card className="p-4 mb-6">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4 justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 bg-slate-100 rounded-lg p-1">
              <button
                onClick={() => setView('list')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md transition-colors ${
                  view === 'list' ? 'bg-white shadow text-primary-600' : 'text-slate-600'
                }`}
              >
                <List className="w-4 h-4" /> List
              </button>
              <button
                onClick={() => setView('calendar')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md transition-colors ${
                  view === 'calendar' ? 'bg-white shadow text-primary-600' : 'text-slate-600'
                }`}
              >
                <Calendar className="w-4 h-4" /> Calendar
              </button>
            </div>

            <Input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-40 !mb-0"
            />
            
            <Select
              placeholder="All Groomers"
              options={[
                ...groomers.map(g => ({ value: g.Groomer_ID.toString(), label: `${g.First_Name} ${g.Last_Name}` }))
              ]}
              value={filterGroomer}
              onChange={(e) => setFilterGroomer(e.target.value)}
              className="w-40 !mb-0"
            />
            
            <Select
              placeholder="All Statuses"
              options={[
                { value: 'Pending', label: 'Pending' },
                { value: 'Confirmed', label: 'Confirmed' },
                { value: 'Completed', label: 'Completed' },
                { value: 'Declined', label: 'Declined' }
              ]}
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-36 !mb-0"
            />
          </div>

          {user?.Role === 'Admin' && (
            <Button onClick={() => navigate('/booking')} className="flex items-center gap-2">
              New Booking
            </Button>
          )}
        </div>
      </Card>

      {/* Content */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6">
            <TableSkeleton rows={5} cols={7} />
          </div>
        ) : view === 'list' ? (
          appointments.length === 0 ? (
            <EmptyState
              title="No appointments found"
              description={filterDate || filterGroomer || filterStatus ? "Try adjusting your filters" : "Create your first appointment"}
              action={!filterDate && !filterGroomer && !filterStatus && user?.Role === 'Admin' ? () => navigate('/booking') : undefined}
              actionText={user?.Role === 'Admin' ? 'New Booking' : undefined}
            />
          ) : (
            <>
              <Table 
                columns={columns} 
                data={paginatedAppointments} 
                onRowClick={handleViewAppointment}
              />
              {appointments.length > itemsPerPage && (
                <Pagination
                  currentPage={currentPage}
                  totalPages={Math.ceil(appointments.length / itemsPerPage)}
                  onPageChange={setCurrentPage}
                  totalItems={appointments.length}
                  itemsPerPage={itemsPerPage}
                />
              )}
            </>
          )
        ) : (
          /* Calendar View */
          <div className="p-4">
            {/* Week Navigation */}
            <div className="flex items-center justify-between mb-4">
              <Button 
                variant="ghost" 
                onClick={() => setSelectedDate(subDays(selectedDate, 7))}
              >
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <h3 className="text-lg font-semibold text-slate-800">
                {format(weekStart, 'MMM d')} - {format(addDays(weekStart, 6), 'MMM d, yyyy')}
              </h3>
              <Button 
                variant="ghost" 
                onClick={() => setSelectedDate(addDays(selectedDate, 7))}
              >
                <ChevronRight className="w-5 h-5" />
              </Button>
            </div>

            {/* Week Grid */}
            <div className="grid grid-cols-7 gap-2">
              {weekDays.map((day) => {
                const dayAppointments = getAppointmentsForDate(day);
                const isToday = format(day, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');
                
                return (
                  <div 
                    key={day.toISOString()}
                    className={`min-h-[200px] rounded-xl p-2 ${
                      isToday ? 'bg-primary-50 border-2 border-primary-200' : 'bg-slate-50'
                    }`}
                  >
                    <div className={`text-center mb-2 pb-2 border-b ${
                      isToday ? 'border-primary-200' : 'border-slate-200'
                    }`}>
                      <p className="text-xs text-slate-500">{format(day, 'EEE')}</p>
                      <p className={`text-lg font-semibold ${isToday ? 'text-primary-600' : 'text-slate-800'}`}>
                        {format(day, 'd')}
                      </p>
                    </div>
                    <div className="space-y-1">
                      {dayAppointments.map(apt => (
                        <div 
                          key={apt.Appointment_ID}
                          onClick={() => handleViewAppointment(apt)}
                          className={`p-1.5 rounded text-xs cursor-pointer ${
                            apt.Status_ID === 8 ? 'bg-green-100 text-green-700' :
                            apt.Status_ID === 6 ? 'bg-blue-100 text-blue-700' :
                            apt.Status_ID === 7 ? 'bg-red-100 text-red-700' :
                            'bg-amber-100 text-amber-700'
                          }`}
                        >
                          <p className="font-medium truncate">{apt.Appointment_Time}</p>
                          <p className="truncate">{apt.Pet_Name}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* Detail Drawer */}
      <Drawer
        isOpen={showDetail}
        onClose={handleCloseDetail}
        title="Appointment Details"
        width="lg"
      >
        {selectedAppointment && (
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Reference</p>
                <p className="text-xl font-bold text-primary-600">
                  APT-{selectedAppointment.Appointment_ID.toString().padStart(4, '0')}
                </p>
              </div>
              {getStatusBadge(selectedAppointment.Status_Name)}
            </div>

            {/* Timeline */}
            <div className="bg-slate-50 rounded-xl p-4">
              <div className="flex items-center gap-4 mb-4">
                <Calendar className="w-5 h-5 text-primary-600" />
                <div>
                  <p className="font-semibold text-slate-800">{selectedAppointment.Appointment_Date}</p>
                  <p className="text-sm text-slate-600">{selectedAppointment.Appointment_Time} - {selectedAppointment.End_Time}</p>
                </div>
                <div className="ml-auto flex items-center gap-1 text-sm text-slate-500">
                  <Clock className="w-4 h-4" />
                  {selectedAppointment.Total_Duration} min
                </div>
              </div>
            </div>

            {/* Customer & Pet */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-50 rounded-xl p-4">
                <p className="text-sm text-slate-500 mb-1">Customer</p>
                <p className="font-semibold text-slate-800">{selectedAppointment.Customer_Name}</p>
                <p className="text-sm text-slate-600">{selectedAppointment.Customer_Contact}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-4">
                <p className="text-sm text-slate-500 mb-1">Pet</p>
                <p className="font-semibold text-slate-800">{selectedAppointment.Pet_Name}</p>
                <p className="text-sm text-slate-600 capitalize">{selectedAppointment.Pet_Species}</p>
              </div>
            </div>

            {/* Groomer */}
            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-sm text-slate-500 mb-1">Groomer</p>
              <p className="font-semibold text-slate-800">{selectedAppointment.Groomer_Name}</p>
              <p className="text-sm text-slate-600">{selectedAppointment.Groomer_Specialization}</p>
            </div>

            {/* Services */}
            <div>
              <h4 className="font-semibold text-slate-800 mb-3">Services</h4>
              <div className="space-y-2">
                {selectedAppointment.Services?.map((service, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <span className="text-slate-700">{service.Service_Name}</span>
                    <span className="font-medium text-slate-800">{api.formatCurrency(service.Unit_Price)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                  <span className="font-semibold text-slate-800">Total</span>
                  <span className="font-bold text-primary-600">{api.formatCurrency(selectedAppointment.Total_Price)}</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-4 border-t border-slate-200">
              {canConfirmOrDecline && selectedAppointment.Status_Name === 'Pending' && (
                <>
                  <Button 
                    variant="secondary"
                    onClick={() => setConfirmAction({ appointment: selectedAppointment, action: 'confirm' })}
                    className="flex-1"
                  >
                    Confirm
                  </Button>
                  {canComplete && <Button 
                    variant="success"
                    onClick={() => setConfirmAction({ appointment: selectedAppointment, action: 'complete' })}
                    className="flex-1"
                  >
                    Complete
                  </Button>}
                  {canCancelAppointment && <Button 
                    variant="danger"
                    onClick={() => setConfirmAction({ appointment: selectedAppointment, action: isGroomer ? 'decline' : 'cancel' })}
                    className="flex-1"
                  >
                    Decline
                  </Button>}
                </>
              )}
              {(canComplete || (canCancelAppointment && !isGroomer)) && selectedAppointment.Status_Name === 'Confirmed' && (
                <>
                  {canComplete && <Button 
                    variant="success"
                    onClick={() => setConfirmAction({ appointment: selectedAppointment, action: 'complete' })}
                    className="flex-1"
                  >
                    Mark Complete
                  </Button>}
                  {canCancelAppointment && !isGroomer && <Button 
                    variant="danger"
                    onClick={() => setConfirmAction({ appointment: selectedAppointment, action: 'cancel' })}
                    className="flex-1"
                  >
                    Decline
                  </Button>}
                </>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Confirm Modal */}
      <ConfirmModal
        isOpen={!!confirmAction}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction?.action === 'confirm') {
            handleUpdateStatus(confirmAction.appointment, 12);
          } else if (confirmAction?.action === 'complete') {
            handleUpdateStatus(confirmAction.appointment, 13);
          } else if (confirmAction?.action === 'cancel') {
            handleUpdateStatus(confirmAction.appointment, 14);
          } else if (confirmAction?.action === 'decline') {
            handleUpdateStatus(confirmAction.appointment, 14);
          }
        }}
        title={
          confirmAction?.action === 'confirm' ? 'Confirm Appointment' :
          confirmAction?.action === 'complete' ? 'Complete Appointment' :
          confirmAction?.action === 'decline' ? 'Decline Appointment' :
          'Decline Appointment'
        }
        message={
          confirmAction?.action === 'confirm' 
            ? `Are you sure you want to confirm this appointment for ${confirmAction?.appointment?.Pet_Name}?`
            : confirmAction?.action === 'complete'
            ? `Mark this appointment as completed? This will allow the cashier to generate an invoice.`
            : confirmAction?.action === 'decline'
            ? `Decline this appointment for ${confirmAction?.appointment?.Pet_Name}?`
            : `Are you sure you want to decline this appointment? This action cannot be undone.`
        }
        confirmText={
          confirmAction?.action === 'confirm' ? 'Confirm' :
          confirmAction?.action === 'complete' ? 'Complete' :
          confirmAction?.action === 'decline' ? 'Decline Appointment' :
          'Decline Appointment'
        }
        variant={
          confirmAction?.action === 'cancel' ? 'danger' :
          confirmAction?.action === 'complete' ? 'success' :
          'primary'
        }
      />
    </Shell>
  );
};

export default AppointmentsPage;
