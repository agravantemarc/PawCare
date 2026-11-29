import React, { useState, useEffect } from 'react';
import { Shell } from '../components/layout/Shell';
import { Card } from '../components/common/Card';
import { ServiceIcon } from '../components/common/ServiceIcon';
import { Button } from '../components/common/Button';
import { Input, Textarea } from '../components/common/Input';
import { Modal, ConfirmModal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { Loading } from '../components/common/Loading';
import { EmptyState } from '../components/common/EmptyState';
import { PageError } from '../components/common/PageError';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import * as api from '../api/mockApi';
import { Plus, Edit, Archive, Clock, Scissors } from 'lucide-react';

export const ServicesPage = () => {
  const { addToast } = useApp();
  const { user } = useAuth();
  const canManage = user?.Role === 'Admin';
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [confirmDisable, setConfirmDisable] = useState(null);

  useEffect(() => {
    loadServices();
    const refreshServices = () => loadServices(false);
    window.addEventListener('pawcare:data-changed', refreshServices);
    const refreshTimer = window.setInterval(() => loadServices(false), 5000);
    return () => {
      window.removeEventListener('pawcare:data-changed', refreshServices);
      window.clearInterval(refreshTimer);
    };
  }, []);

  const loadServices = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const data = await api.getServices();
      setServices(data);
    } catch (error) {
      setError(error);
      addToast(error.message, 'error');
    } finally {
      if (showLoading) setLoading(false);
    }
  };


  const handleSaveService = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
      Service_Name: formData.get('Service_Name'),
      Description: formData.get('Description'),
      Price: parseFloat(formData.get('Price')),
      Duration_Minutes: parseInt(formData.get('Duration_Minutes'))
    };

    if (!(data.Price > 0) || data.Price > 9999999.99) {
      setFormErrors({ general: 'Price must be greater than 0.' });
      return;
    }

    try {
      if (editingService) {
        await api.updateService(editingService.Service_ID, data);
        addToast('Service updated successfully', 'success');
      } else {
        await api.createService(data);
        addToast('Service created successfully', 'success');
      }
      setShowAddModal(false);
      setEditingService(null);
      setFormErrors({});
      loadServices(false);
    } catch (error) {
      setFormErrors({ general: error.message });
    }
  };

  const handleToggleStatus = async (service) => {
    // Check if service can be disabled
    const check = await api.canDisableService(service.Service_ID);
    
    if (service.Status_ID === 3 && !check.canDisable) {
      addToast(check.reason, 'warning');
      return;
    }
    
    try {
      await api.toggleServiceStatus(service.Service_ID);
      addToast(
        service.Status_ID === 3 ? 'Service marked unavailable' : 'Service marked available',
        'success'
      );
      loadServices(false);
    } catch (error) {
      addToast(error.message, 'error');
    }
  };

  if (loading) {
    return (
      <Shell>
        <Loading text="Loading services..." />
      </Shell>
    );
  }

  if (error) {
    return (
      <Shell>
        <PageError error={error} onRetry={loadServices} />
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Services</h1>
        <p className="text-slate-500 mt-1">Manage grooming services and pricing</p>
      </div>


      {/* Toolbar */}
      <div className="flex justify-end mb-6">
        {canManage && <Button 
          onClick={() => { setEditingService(null); setShowAddModal(true); }}
          className="flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Add Service
        </Button>}
      </div>

      {/* Service Cards */}
      {services.length === 0 ? (
        <EmptyState
          title="No services available"
          description="Add your first grooming service to get started"
          action={() => setShowAddModal(true)}
          actionText="Add Service"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map(service => (
            <Card 
              key={service.Service_ID} 
              className={`p-6 ${service.Status_ID === 4 ? 'opacity-60' : ''}`}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="w-12 h-12 bg-primary-50 rounded-xl flex items-center justify-center">
                  <ServiceIcon name={service.Service_Name} className="w-6 h-6" />
                </div>
                <Badge variant={service.Status_ID === 3 ? 'available' : 'unavailable'}>
                  {service.Status_Name}
                </Badge>
              </div>
              
              <h3 className="text-lg font-semibold text-slate-800 mb-1">
                {service.Service_Name}
              </h3>
              <p className="text-sm text-slate-500 mb-4 line-clamp-2">
                {service.Description || 'No description'}
              </p>
              
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-1 text-slate-600">
                  <Clock className="w-4 h-4" />
                  <span className="text-sm">{service.Duration_Minutes} min</span>
                </div>
                <p className="text-xl font-bold text-primary-600">
                  {api.formatCurrency(service.Price)}
                </p>
              </div>
              
              {canManage && <div className="flex items-center gap-2 pt-4 border-t border-slate-100">
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => { setEditingService(service); setShowAddModal(true); }}
                  className="flex-1 flex items-center justify-center gap-1"
                >
                  <Edit className="w-4 h-4" /> Edit
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => handleToggleStatus(service)}
                  className={`flex-1 flex items-center justify-center gap-1 ${service.Status_ID === 3 ? 'text-amber-600' : 'text-green-600'}`}
                >
                  <Archive className="w-4 h-4" /> 
                  {service.Status_ID === 3 ? 'Disable' : 'Enable'}
                </Button>
              </div>}
            </Card>
          ))}
        </div>
      )}

      {/* Add/Edit Service Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => { setShowAddModal(false); setEditingService(null); setFormErrors({}); }}
        title={editingService ? 'Edit Service' : 'Add New Service'}
        size="md"
      >
        <form onSubmit={handleSaveService}>
          {formErrors.general && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
              {formErrors.general}
            </div>
          )}
          
          <Input
            name="Service_Name"
            label="Service Name"
            required
            maxLength={30}
            defaultValue={editingService?.Service_Name}
          />
          
          <Textarea
            name="Description"
            label="Description"
            rows={3}
            maxLength={100}
            placeholder="Brief description of the service..."
            defaultValue={editingService?.Description}
          />
          
          <div className="grid grid-cols-2 gap-4">
            <Input
              name="Price"
              label="Price (₱)"
              type="number"
              step="0.01"
              min="0.01"
              max="9999999.99"
              onKeyDown={(e) => { if (["-", "+", "e", "E"].includes(e.key)) e.preventDefault(); }}
              required
              defaultValue={editingService?.Price}
            />
            <Input
              name="Duration_Minutes"
              label="Duration (minutes)"
              type="number"
              min="1"
              required
              defaultValue={editingService?.Duration_Minutes}
            />
          </div>
          
          <div className="flex justify-end gap-3 mt-6">
            <Button 
              type="button" 
              variant="ghost"
              onClick={() => { setShowAddModal(false); setEditingService(null); }}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editingService ? 'Update Service' : 'Add Service'}
            </Button>
          </div>
        </form>
      </Modal>
    </Shell>
  );
};

export default ServicesPage;
