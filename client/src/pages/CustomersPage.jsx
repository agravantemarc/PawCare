import React, { useState, useEffect } from 'react';
import { Shell } from '../components/layout/Shell';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input, Textarea, Select } from '../components/common/Input';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { Table, Pagination } from '../components/common/Table';
import { Drawer } from '../components/common/Drawer';
import { Loading, TableSkeleton } from '../components/common/Loading';
import { EmptyState } from '../components/common/EmptyState';
import { PageError } from '../components/common/PageError';
import { ConfirmModal } from '../components/common/Modal';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import * as api from '../api/mockApi';
import { Plus, Search, Eye, Edit, Archive, Phone, Mail, MapPin, Calendar, PawPrint } from 'lucide-react';

export const CustomersPage = () => {
  const { addToast } = useApp();
  const { user } = useAuth();
  const canManage = user?.Role === 'Admin';
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showCustomerDrawer, setShowCustomerDrawer] = useState(false);
  const [showPetDrawer, setShowPetDrawer] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [editingPet, setEditingPet] = useState(null);
  const [customerPets, setCustomerPets] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAddPetModal, setShowAddPetModal] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [customerAppointments, setCustomerAppointments] = useState([]);

  // Load the selected customer's appointments (the API returns a promise)
  useEffect(() => {
    if (!selectedCustomer) {
      setCustomerAppointments([]);
      return undefined;
    }
    let cancelled = false;
    const customerId = selectedCustomer.Customer_ID;
    api.getAppointmentsByCustomer(customerId)
      .then(list => {
        if (!cancelled) {
          setCustomerAppointments((Array.isArray(list) ? list : []).filter(apt => apt.Customer_ID === customerId));
        }
      })
      .catch(() => {
        if (!cancelled) setCustomerAppointments([]);
      });
    return () => { cancelled = true; };
  }, [selectedCustomer?.Customer_ID]);
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    loadCustomers();
    const refreshCustomers = () => loadCustomers(false);
    window.addEventListener('pawcare:data-changed', refreshCustomers);
    const refreshTimer = window.setInterval(refreshCustomers, 5000);
    return () => {
      window.removeEventListener('pawcare:data-changed', refreshCustomers);
      window.clearInterval(refreshTimer);
    };
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const loadCustomers = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const data = await api.getCustomers();
      setCustomers(data);
    } catch (error) {
      setError(error);
      addToast(error.message, 'error');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  const formatRegistrationDate = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value || '-';
    return new Intl.DateTimeFormat('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).format(date);
  };


  const loadCustomerPets = async (customerId) => {
    const pets = await api.getPetsByCustomer(customerId);
    setCustomerPets(pets);
  };

  const handleViewCustomer = (customer) => {
    setSelectedCustomer(customer);
    loadCustomerPets(customer.Customer_ID);
    setShowCustomerDrawer(true);
  };

  const handleEditCustomer = (customer) => {
    setEditingCustomer(customer);
    setShowAddModal(true);
  };

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
      First_Name: formData.get('First_Name'),
      Last_Name: formData.get('Last_Name'),
      Contact_Number: formData.get('Contact_Number'),
      Email: formData.get('Email'),
      Address: formData.get('Address')
    };

    try {
      if (editingCustomer) {
        await api.updateCustomer(editingCustomer.Customer_ID, data);
        addToast('Customer updated successfully', 'success');
      } else {
        await api.createCustomer(data);
        addToast('Customer created successfully', 'success');
      }
      setShowAddModal(false);
      setEditingCustomer(null);
      setFormErrors({});
      loadCustomers(false);
    } catch (error) {
      setFormErrors({ general: error.message });
    }
  };

  const handleToggleCustomerStatus = async (customer) => {
    try {
      await api.toggleCustomerStatus(customer.Customer_ID);
      addToast(
        customer.Status_ID === 1 ? 'Customer archived' : 'Customer restored',
        'success'
      );
      loadCustomers(false);
      if (selectedCustomer?.Customer_ID === customer.Customer_ID) {
        setSelectedCustomer(prev => ({
          ...prev,
          Status_ID: prev.Status_ID === 1 ? 2 : 1,
          Status_Name: prev.Status_ID === 1 ? 'Inactive' : 'Active'
        }));
      }
    } catch (error) {
      addToast(error.message, 'error');
    }
  };

  const handleSavePet = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
      Customer_ID: selectedCustomer?.Customer_ID || editingPet?.Customer_ID,
      Pet_Name: formData.get('Pet_Name'),
      Species: formData.get('Species'),
      Breed: formData.get('Breed'),
      Gender: formData.get('Gender'),
      Birth_Date: formData.get('Birth_Date'),
      Color: formData.get('Color'),
      Weight_Kg: formData.get('Weight_Kg'),
      Special_Notes: formData.get('Special_Notes')
    };

    try {
      if (editingPet) {
        api.updatePet(editingPet.Pet_ID, data);
        addToast('Pet updated successfully', 'success');
      } else {
        api.createPet(data);
        addToast('Pet added successfully', 'success');
      }
      setShowAddPetModal(false);
      setShowPetDrawer(false);
      setEditingPet(null);
      loadCustomerPets(selectedCustomer.Customer_ID);
      loadCustomers(false);
    } catch (error) {
      setFormErrors({ general: error.message });
    }
  };

  const columns = [
    {
      header: 'Name',
      accessor: 'Full_Name',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">{row.First_Name} {row.Last_Name}</p>
          <p className="text-xs text-slate-500">{row.Email}</p>
        </div>
      )
    },
    {
      header: 'Contact',
      accessor: 'Contact_Number',
      render: (row) => (
        <div className="flex items-center gap-2">
          <Phone className="w-4 h-4 text-slate-400" />
          <span className="text-sm">{api.formatPhone(row.Contact_Number)}</span>
        </div>
      )
    },
    {
      header: 'Registered',
      accessor: 'Registration_Date',
      render: (row) => (
        <span className="text-sm text-slate-600">{formatRegistrationDate(row.Registration_Date)}</span>
      )
    },
    {
      header: 'Status',
      accessor: 'Status_Name',
      render: (row) => (
        <Badge variant={row.Status_Name === 'Active' ? 'active' : 'inactive'}>
          {row.Status_Name}
        </Badge>
      )
    },
    {
      header: 'Actions',
      accessor: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="flex items-center justify-end gap-2">
          <button 
            onClick={(e) => { e.stopPropagation(); handleViewCustomer(row); }}
            className="p-2 hover:bg-slate-100 rounded-lg text-slate-500"
            title="View details"
          >
            <Eye className="w-4 h-4" />
          </button>
          {canManage && <>
            <button 
              onClick={(e) => { e.stopPropagation(); handleEditCustomer(row); }}
              className="p-2 hover:bg-slate-100 rounded-lg text-slate-500"
              title="Edit"
            >
              <Edit className="w-4 h-4" />
            </button>
            <button 
              onClick={(e) => { e.stopPropagation(); handleToggleCustomerStatus(row); }}
              className={`p-2 hover:bg-slate-100 rounded-lg ${row.Status_ID === 1 ? 'text-amber-500' : 'text-green-500'}`}
              title={row.Status_ID === 1 ? 'Archive' : 'Restore'}
            >
              <Archive className="w-4 h-4" />
            </button>
          </>}
        </div>
      )
    }
  ];

  const filteredCustomers = customers.filter(c => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const digits = q.replace(/\D/g, '');
    const textMatch = [c.First_Name, c.Last_Name, `${c.First_Name || ''} ${c.Last_Name || ''}`, c.Email, c.Address]
      .some(v => (v || '').toLowerCase().includes(q));
    const phoneMatch = digits.length > 0 && (c.Contact_Number || '').replace(/\D/g, '').includes(digits);
    return textMatch || phoneMatch;
  });

  const paginatedCustomers = filteredCustomers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  if (error && customers.length === 0) {
    return (
      <Shell>
        <PageError error={error} onRetry={loadCustomers} />
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Customers</h1>
        <p className="text-slate-500 mt-1">Manage customer profiles and their pets</p>
      </div>

      {/* Toolbar */}
      <Card className="p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-4 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, contact, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input pl-10"
            />
          </div>
          {canManage && <Button 
            onClick={() => { setEditingCustomer(null); setShowAddModal(true); }}
            className="flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Customer
          </Button>}
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6">
            <TableSkeleton rows={5} cols={5} />
          </div>
        ) : filteredCustomers.length === 0 ? (
          <EmptyState
            title="No customers found"
            description={searchQuery ? "Try adjusting your search" : "Add your first customer to get started"}
            action={!searchQuery && canManage ? () => setShowAddModal(true) : undefined}
            actionText={canManage ? 'Add Customer' : undefined}
          />
        ) : (
          <>
            <Table 
              columns={columns} 
              data={paginatedCustomers} 
              onRowClick={handleViewCustomer}
            />
            {filteredCustomers.length > itemsPerPage && (
              <Pagination
                currentPage={currentPage}
                totalPages={Math.ceil(filteredCustomers.length / itemsPerPage)}
                onPageChange={setCurrentPage}
                totalItems={filteredCustomers.length}
                itemsPerPage={itemsPerPage}
              />
            )}
          </>
        )}
      </Card>

      {/* Add/Edit Customer Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => { setShowAddModal(false); setEditingCustomer(null); setFormErrors({}); }}
        title={editingCustomer ? 'Edit Customer' : 'Add New Customer'}
        size="md"
      >
        <form onSubmit={handleSaveCustomer}>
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
              defaultValue={editingCustomer?.First_Name}
            />
            <Input
              name="Last_Name"
              label="Last Name"
              required
              defaultValue={editingCustomer?.Last_Name}
            />
          </div>
          
          <Input
            name="Contact_Number"
            label="Contact Number"
            required
            placeholder="09XX-XXX-XXXX"
            defaultValue={editingCustomer?.Contact_Number}
          />
          
          <Input
            name="Email"
            label="Email"
            type="email"
            defaultValue={editingCustomer?.Email}
          />
          
          <Textarea
            name="Address"
            label="Address"
            rows={2}
            defaultValue={editingCustomer?.Address}
          />
          
          <div className="flex justify-end gap-3 mt-6">
            <Button 
              type="button" 
              variant="ghost"
              onClick={() => { setShowAddModal(false); setEditingCustomer(null); }}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editingCustomer ? 'Update Customer' : 'Add Customer'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Customer Detail Drawer */}
      <Drawer
        isOpen={showCustomerDrawer}
        onClose={() => { setShowCustomerDrawer(false); setSelectedCustomer(null); }}
        title="Customer Details"
        width="lg"
      >
        {selectedCustomer && (
          <div className="space-y-6">
            {/* Customer Info */}
            <div className="bg-slate-50 rounded-xl p-4">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-primary-100 rounded-full flex items-center justify-center text-primary-700 font-bold text-xl">
                    {selectedCustomer.First_Name[0]}{selectedCustomer.Last_Name[0]}
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-slate-800">
                      {selectedCustomer.First_Name} {selectedCustomer.Last_Name}
                    </h3>
                    <Badge variant={selectedCustomer.Status_ID === 1 ? 'active' : 'inactive'}>
                      {selectedCustomer.Status_Name}
                    </Badge>
                  </div>
                </div>
                {canManage && <Button 
                  variant="secondary" 
                  size="sm"
                  onClick={() => { 
                    handleEditCustomer(selectedCustomer); 
                    setShowCustomerDrawer(false);
                  }}
                  className="flex items-center gap-1"
                >
                  <Edit className="w-4 h-4" /> Edit
                </Button>}
              </div>
              
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-slate-600">
                  <Phone className="w-4 h-4" />
                  {api.formatPhone(selectedCustomer.Contact_Number)}
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Mail className="w-4 h-4" />
                  {selectedCustomer.Email || 'No email'}
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <MapPin className="w-4 h-4" />
                  {selectedCustomer.Address || 'No address'}
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Calendar className="w-4 h-4" />
                  Registered: {formatRegistrationDate(selectedCustomer.Registration_Date)}
                </div>
              </div>
            </div>

            {/* Pets Section */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-semibold text-slate-800 flex items-center gap-2">
                  <PawPrint className="w-4 h-4" /> Pets ({customerPets.length})
                </h4>
                {canManage && <Button 
                  size="sm" 
                  variant="ghost"
                  onClick={() => { setEditingPet(null); setShowAddPetModal(true); }}
                  className="flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Add Pet
                </Button>}
              </div>
              
              {customerPets.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">
                  No pets registered
                </p>
              ) : (
                <div className="space-y-3">
                  {customerPets.map(pet => (
                    <div 
                      key={pet.Pet_ID}
                      className="p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-slate-800">{pet.Pet_Name}</p>
                          <p className="text-xs text-slate-500">
                            {pet.Species} • {pet.Breed} • {pet.Gender}
                          </p>
                          {pet.Special_Notes && (
                            <p className="text-xs text-amber-600 mt-1">
                              Note: {pet.Special_Notes}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <Badge variant={pet.Status_ID === 3 ? 'active' : 'inactive'}>
                            {pet.Status_Name}
                          </Badge>
                          <p className="text-xs text-slate-500 mt-1">{pet.Weight_Kg} kg</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Appointments */}
            <div>
              <h4 className="font-semibold text-slate-800 mb-3">Recent Appointments</h4>
              {(() => {
                const appointments = customerAppointments;
                return appointments.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-4">
                    No appointments yet
                  </p>
                ) : (
                  <div className="space-y-2">
                    {appointments.slice(0, 5).map(apt => (
                      <div key={apt.Appointment_ID} className="p-3 bg-slate-50 rounded-lg">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-slate-800">
                              {apt.Appointment_Date} at {apt.Appointment_Time}
                            </p>
                            <p className="text-xs text-slate-500">
                              {apt.Pet_Name} • {apt.Services?.length || 0} services
                            </p>
                          </div>
                          <Badge variant={apt.Status_Name?.toLowerCase()}>
                            {apt.Status_Name}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
            </div>
        )}
      </Drawer>

      {/* Add/Edit Pet Modal */}
      <Modal
        isOpen={showAddPetModal}
        onClose={() => { setShowAddPetModal(false); setEditingPet(null); setFormErrors({}); }}
        title={editingPet ? 'Edit Pet' : 'Add New Pet'}
        size="md"
      >
        <form onSubmit={handleSavePet}>
          {formErrors.general && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
              {formErrors.general}
            </div>
          )}
          
          <Input
            name="Pet_Name"
            label="Pet Name"
            required
            defaultValue={editingPet?.Pet_Name}
          />
          
          <div className="grid grid-cols-2 gap-4">
            <Select
              name="Species"
              label="Species"
              required
              options={[
                { value: 'dog', label: 'Dog' },
                { value: 'cat', label: 'Cat' },
                { value: 'bird', label: 'Bird' },
                { value: 'rabbit', label: 'Rabbit' },
                { value: 'other', label: 'Other' }
              ]}
              defaultValue={editingPet?.Species}
            />
            <Input
              name="Breed"
              label="Breed"
              defaultValue={editingPet?.Breed}
            />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <Select
              name="Gender"
              label="Gender"
              options={[
                { value: 'Male', label: 'Male' },
                { value: 'Female', label: 'Female' }
              ]}
              defaultValue={editingPet?.Gender}
            />
            <Input
              name="Weight_Kg"
              label="Weight (kg)"
              type="number"
              step="0.01"
              min="0"
              max="999.99"
              defaultValue={editingPet?.Weight_Kg}
            />
          </div>
          
          <Input
            name="Birth_Date"
            label="Birth Date"
            type="date"
            defaultValue={editingPet?.Birth_Date}
          />
          
          <Input
            name="Color"
            label="Color"
            defaultValue={editingPet?.Color}
          />
          
          <Textarea
            name="Special_Notes"
            label="Special Notes"
            rows={3}
            placeholder="Any allergies, sensitivities, or special handling instructions..."
            defaultValue={editingPet?.Special_Notes}
          />
          
          <div className="flex justify-end gap-3 mt-6">
            <Button 
              type="button" 
              variant="ghost"
              onClick={() => { setShowAddPetModal(false); setEditingPet(null); }}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editingPet ? 'Update Pet' : 'Add Pet'}
            </Button>
          </div>
        </form>
      </Modal>
    </Shell>
  );
};

export default CustomersPage;
