import React, { useState, useEffect } from 'react';
import { Shell } from '../components/layout/Shell';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input, Textarea, Select } from '../components/common/Input';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { Table, Pagination } from '../components/common/Table';
import { Loading, TableSkeleton } from '../components/common/Loading';
import { EmptyState } from '../components/common/EmptyState';
import { PageError } from '../components/common/PageError';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import * as api from '../api/mockApi';
import { Plus, Search, Edit, Archive, PawPrint } from 'lucide-react';

const todayString = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const PetsPage = () => {
  const { addToast } = useApp();
  const { user } = useAuth();
  const canManage = user?.Role === 'Admin';
  const [pets, setPets] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSpecies, setFilterSpecies] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingPet, setEditingPet] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    loadData();
    const refreshPets = () => loadData(false);
    window.addEventListener('pawcare:data-changed', refreshPets);
    const refreshTimer = window.setInterval(refreshPets, 5000);
    return () => {
      window.removeEventListener('pawcare:data-changed', refreshPets);
      window.clearInterval(refreshTimer);
    };
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterSpecies]);

  const loadData = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const [petsData, customers] = await Promise.all([api.getPets(), api.getCustomers()]);
      const customersData = customers.filter(c => c.Status_ID === 1);
      
      let filteredPets = petsData;
      
      // Add customer name
      filteredPets = filteredPets.map(p => {
        const customer = customersData.find(c => c.Customer_ID === p.Customer_ID);
        return {
          ...p,
          Customer_Name: customer ? `${customer.First_Name} ${customer.Last_Name}` : 'Unknown'
        };
      });
      
      setPets(filteredPets);
      setCustomers(customersData);
    } catch (error) {
      setError(error);
      addToast(error.message, 'error');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  const handleSavePet = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
      Customer_ID: parseInt(formData.get('Customer_ID')),
      Pet_Name: formData.get('Pet_Name'),
      Species: formData.get('Species'),
      Breed: formData.get('Breed'),
      Gender: formData.get('Gender'),
      Birth_Date: formData.get('Birth_Date'),
      Color: formData.get('Color'),
      Weight_Kg: formData.get('Weight_Kg'),
      Special_Notes: formData.get('Special_Notes')
    };

    const weight = formData.get('Weight_Kg');
    if (weight && !(Number(weight) > 0 && Number(weight) <= 999.99)) {
      setFormErrors({ general: 'Weight must be greater than 0 and not more than 999.99 kg.' });
      return;
    }

    const birthDate = formData.get('Birth_Date');
    if (birthDate && birthDate > todayString()) {
      setFormErrors({ general: 'Birth date cannot be in the future.' });
      return;
    }

    try {
      if (editingPet) {
        await api.updatePet(editingPet.Pet_ID, data);
        addToast('Pet updated successfully', 'success');
      } else {
        await api.createPet(data);
        addToast('Pet added successfully', 'success');
      }
      setShowAddModal(false);
      setEditingPet(null);
      setFormErrors({});
      loadData(false);
    } catch (error) {
      setFormErrors({ general: error.message });
    }
  };

  const handleToggleStatus = async (pet) => {
    try {
      await api.togglePetStatus(pet.Pet_ID);
      addToast(
        pet.Status_ID === 1 ? 'Pet archived' : 'Pet restored',
        'success'
      );
      loadData(false);
    } catch (error) {
      addToast(error.message, 'error');
    }
  };

  const visiblePets = pets.filter(p => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch = !q || [p.Pet_Name, p.Breed, p.Species, p.Customer_Name]
      .some(v => (v || '').toLowerCase().includes(q));
    const matchesSpecies = !filterSpecies || (p.Species || '').toLowerCase() === filterSpecies;
    return matchesSearch && matchesSpecies;
  });

  const columns = [
    {
      header: 'Pet',
      accessor: 'Pet_Name',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
            <PawPrint className="w-5 h-5 text-primary-600" />
          </div>
          <div>
            <p className="font-medium text-slate-800">{row.Pet_Name}</p>
            <p className="text-xs text-slate-500">{row.Breed}</p>
          </div>
        </div>
      )
    },
    {
      header: 'Owner',
      accessor: 'Customer_Name',
      render: (row) => (
        <span className="text-sm text-slate-600">{row.Customer_Name}</span>
      )
    },
    {
      header: 'Species',
      accessor: 'Species',
      render: (row) => (
        <Badge variant="default">{row.Species}</Badge>
      )
    },
    {
      header: 'Gender',
      accessor: 'Gender',
      render: (row) => (
        <span className="text-sm text-slate-600">{row.Gender || '-'}</span>
      )
    },
    {
      header: 'Weight',
      accessor: 'Weight_Kg',
      render: (row) => (
        <span className="text-sm text-slate-600">{row.Weight_Kg} kg</span>
      )
    },
    {
      header: 'Status',
      accessor: 'Status_Name',
      render: (row) => (
        <Badge variant={row.Status_ID === 1 ? 'active' : 'inactive'}>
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
          {canManage && <>
            <button 
              onClick={(e) => { e.stopPropagation(); setEditingPet(row); setShowAddModal(true); }}
              className="p-2 hover:bg-slate-100 rounded-lg text-slate-500"
              title="Edit"
            >
              <Edit className="w-4 h-4" />
            </button>
            <button 
              onClick={(e) => { e.stopPropagation(); handleToggleStatus(row); }}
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

  return (
    <Shell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Pets</h1>
        <p className="text-slate-500 mt-1">Manage all registered pets</p>
      </div>

      {/* Toolbar */}
      <Card className="p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-4 justify-between">
          <div className="flex flex-1 gap-4 items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by name or breed..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input pl-10"
              />
            </div>
            <Select
              placeholder="All Species"
              options={[
                { value: 'dog', label: 'Dogs' },
                { value: 'cat', label: 'Cats' },
                { value: 'bird', label: 'Birds' },
                { value: 'rabbit', label: 'Rabbits' }
              ]}
              value={filterSpecies}
              onChange={(e) => setFilterSpecies(e.target.value)}
              className="w-44 !mb-0"
            />
          </div>
          {canManage && <Button 
            onClick={() => { setEditingPet(null); setShowAddModal(true); }}
            className="flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Pet
          </Button>}
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6">
            <TableSkeleton rows={5} cols={6} />
          </div>
        ) : visiblePets.length === 0 ? (
          <EmptyState
            title="No pets found"
            description={searchQuery || filterSpecies ? "Try adjusting your filters" : "Add your first pet to get started"}
            action={!searchQuery && !filterSpecies && canManage ? () => setShowAddModal(true) : undefined}
            actionText={canManage ? 'Add Pet' : undefined}
          />
        ) : (
          <>
            <Table columns={columns} data={visiblePets.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)} />
            {visiblePets.length > itemsPerPage && (
              <Pagination
                currentPage={currentPage}
                totalPages={Math.ceil(visiblePets.length / itemsPerPage)}
                onPageChange={setCurrentPage}
                totalItems={visiblePets.length}
                itemsPerPage={itemsPerPage}
              />
            )}
          </>
        )}
      </Card>

      {/* Add/Edit Pet Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => { setShowAddModal(false); setEditingPet(null); setFormErrors({}); }}
        title={editingPet ? 'Edit Pet' : 'Add New Pet'}
        size="md"
      >
        <form onSubmit={handleSavePet}>
          {formErrors.general && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
              {formErrors.general}
            </div>
          )}
          
          {!editingPet && (
            <Select
              name="Customer_ID"
              label="Owner"
              required
              options={customers.map(c => ({
                value: c.Customer_ID.toString(),
                label: `${c.First_Name} ${c.Last_Name}`
              }))}
            />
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
              min="0.01"
              max="999.99"
              onKeyDown={(e) => { if (["-", "+", "e", "E"].includes(e.key)) e.preventDefault(); }}
              defaultValue={editingPet?.Weight_Kg}
            />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <Input
              name="Birth_Date"
              label="Birth Date"
              type="date"
              max={todayString()}
              defaultValue={editingPet?.Birth_Date}
            />
            <Input
              name="Color"
              label="Color"
              defaultValue={editingPet?.Color}
            />
          </div>
          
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
              onClick={() => { setShowAddModal(false); setEditingPet(null); }}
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

export default PetsPage;
