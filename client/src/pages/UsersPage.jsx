import React, { useState, useEffect } from 'react';
import { Shell } from '../components/layout/Shell';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Select } from '../components/common/Input';
import { Modal, ConfirmModal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { Table, Pagination } from '../components/common/Table';
import { Loading, TableSkeleton } from '../components/common/Loading';
import { EmptyState } from '../components/common/EmptyState';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import * as api from '../api/mockApi';
import { Plus, Edit, Archive, Shield, UserCog, Calendar, Eye, EyeOff, Search } from 'lucide-react';

// Shows the stored time as YYYY-MM-DD HH:mm:ss (the database value has no time zone, so it is not shifted)
const formatLastLogin = (value) => {
  if (!value) return 'Never';
  const text = String(value).replace('T', ' ').replace(/\.\d+/, '').replace(/Z$/, '');
  return text.slice(0, 19);
};

export const UsersPage = () => {
  const { addToast } = useApp();
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterRole, setFilterRole] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [selectedRole, setSelectedRole] = useState('Cashier');
  const [formErrors, setFormErrors] = useState({});
  const [confirmToggle, setConfirmToggle] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    loadUsers();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterRole]);

  const loadUsers = async () => {
    try {
      const data = await api.getUsers();
      setUsers(data);
    } catch (error) {
      addToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
      Username: (formData.get('Username') || '').trim(),
      Password: formData.get('Password') || undefined,
      First_Name: formData.get('First_Name'),
      Last_Name: formData.get('Last_Name'),
      Role: formData.get('Role'),
      contactNumber: formData.get('Contact_Number')
    };

    // Validate password for new users
    if (!editingUser && !data.Password) {
      setFormErrors({ Password: 'Password is required for new users' });
      return;
    }
    if (data.Password && data.Password.length < 8) {
      setFormErrors({ Password: 'Password must be at least 8 characters' });
      return;
    }
    if (data.Role === 'Groomer' && !/^\d{10,11}$/.test(String(data.contactNumber || ''))) {
      setFormErrors({ Contact_Number: 'Enter a 10-11 digit contact number for groomers' });
      return;
    }
    if (editingUser && editingUser.Role === 'Admin' && editingUser.Status_ID === 1 &&
        data.Role !== 'Admin' && activeAdminCount <= 1) {
      setFormErrors({ general: 'You cannot change the role of the last active admin. Create or activate another admin first.' });
      return;
    }

    try {
      if (editingUser) {
        await api.updateUser(editingUser.User_ID, data);
        addToast('User updated successfully', 'success');
      } else {
        await api.createUser(data);
        addToast('User created successfully', 'success');
      }
      setShowAddModal(false);
      setEditingUser(null);
      setFormErrors({});
      await loadUsers();
    } catch (error) {
      setFormErrors({ general: error.message });
    }
  };

  const handleToggleStatus = async (user) => {
    try {
      await api.toggleUserStatus(user.User_ID);
      addToast(
        user.Status_ID === 1 ? 'User deactivated' : 'User activated',
        'success'
      );
      await loadUsers();
      setConfirmToggle(null);
    } catch (error) {
      setConfirmToggle(null);
      addToast(error.message, 'error');
    }
  };

  const activeAdminCount = users.filter(u => u.Role === 'Admin' && u.Status_ID === 1).length;

  // Reason a user cannot be deactivated (empty string means it is allowed)
  const getDeactivateBlockReason = (u) => {
    if (u.User_ID === currentUser?.User_ID) return 'You cannot deactivate your own account';
    if (u.Role === 'Admin' && u.Status_ID === 1 && activeAdminCount <= 1) return 'At least one active admin is required';
    return '';
  };

  const columns = [
    {
      header: 'User',
      accessor: 'Username',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center text-primary-700 font-bold">
            {row.First_Name[0]}{row.Last_Name[0]}
          </div>
          <div>
            <p className="font-medium text-slate-800">{row.Username}</p>
            <p className="text-xs text-slate-500">{row.First_Name} {row.Last_Name}</p>
          </div>
        </div>
      )
    },
    {
      header: 'Role',
      accessor: 'Role',
      render: (row) => {
        const variants = {
          'Admin': 'admin',
          'Groomer': 'groomer',
          'Cashier': 'cashier'
        };
        return <Badge variant={variants[row.Role] || 'default'}>{row.Role}</Badge>;
      }
    },
    {
      header: 'Password',
      accessor: 'Password',
      render: () => (
        <span className="text-slate-400 text-sm flex items-center gap-1">
          <EyeOff className="w-3 h-3" /> ••••••••
        </span>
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
      header: 'Last Login',
      accessor: 'Last_Login_Date',
      render: (row) => (
        <span className="text-sm text-slate-600">
          {formatLastLogin(row.Last_Login_Date)}
        </span>
      )
    },
    {
      header: 'Actions',
      accessor: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="flex items-center justify-end gap-2">
          <button 
            onClick={(e) => { e.stopPropagation(); setEditingUser(row); setSelectedRole(row.Role); setShowAddModal(true); }}
            className="p-2 hover:bg-slate-100 rounded-lg text-slate-500"
            title="Edit"
          >
            <Edit className="w-4 h-4" />
          </button>
          {(() => {
            const blockReason = row.Status_ID === 1 ? getDeactivateBlockReason(row) : '';
            return (
              <button
                disabled={Boolean(blockReason)}
                onClick={(e) => { e.stopPropagation(); if (!blockReason) setConfirmToggle(row); }}
                className={`p-2 rounded-lg ${blockReason ? 'text-slate-300 cursor-not-allowed' : `hover:bg-slate-100 ${row.Status_ID === 1 ? 'text-amber-500' : 'text-green-500'}`}`}
                title={blockReason || (row.Status_ID === 1 ? 'Deactivate' : 'Activate')}
              >
                <Archive className="w-4 h-4" />
              </button>
            );
          })()}
        </div>
      )
    }
  ];

  const visibleUsers = users.filter(u => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch = !q || [u.Username, u.First_Name, u.Last_Name, `${u.First_Name || ''} ${u.Last_Name || ''}`, u.Role]
      .some(v => (v || '').toLowerCase().includes(q));
    const matchesRole = !filterRole || u.Role === filterRole;
    return matchesSearch && matchesRole;
  });

  const paginatedUsers = visibleUsers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <Shell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">User Management</h1>
        <p className="text-slate-500 mt-1">Manage system users and permissions</p>
      </div>

      {/* Toolbar */}
      <Card className="p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-4 justify-between">
          <div className="flex flex-1 items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by username, name, or role..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input pl-10"
              />
            </div>
            <Select
              placeholder="All Roles"
              options={[
                { value: 'Admin', label: 'Admin' },
                { value: 'Groomer', label: 'Groomer' },
                { value: 'Cashier', label: 'Cashier' }
              ]}
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="w-40 !mb-0"
            />
          </div>
          <Button 
            onClick={() => { setEditingUser(null); setSelectedRole('Cashier'); setShowAddModal(true); setFormErrors({}); }}
            className="flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add User
          </Button>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6">
            <TableSkeleton rows={5} cols={6} />
          </div>
        ) : visibleUsers.length === 0 ? (
          <EmptyState
            title="No users found"
            description={filterRole || searchQuery.trim() ? "Try adjusting your search or filter" : "Add your first user to get started"}
            action={!filterRole && !searchQuery.trim() ? () => setShowAddModal(true) : undefined}
            actionText="Add User"
          />
        ) : (
          <>
            <Table columns={columns} data={paginatedUsers} />
            {visibleUsers.length > itemsPerPage && (
              <Pagination
                currentPage={currentPage}
                totalPages={Math.ceil(visibleUsers.length / itemsPerPage)}
                onPageChange={setCurrentPage}
                totalItems={visibleUsers.length}
                itemsPerPage={itemsPerPage}
              />
            )}
          </>
        )}
      </Card>

      {/* Add/Edit User Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => { setShowAddModal(false); setEditingUser(null); setFormErrors({}); }}
        title={editingUser ? 'Edit User' : 'Add New User'}
        size="md"
      >
        <form onSubmit={handleSaveUser}>
          {formErrors.general && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
              {formErrors.general}
            </div>
          )}
          
          <Input
            name="Username"
            label="Username"
            required
            maxLength={30}
            defaultValue={editingUser?.Username}
          />
          
          <Input
            name="Password"
            label={editingUser ? "New Password (leave blank to keep current)" : "Password"}
            type="password"
            required={!editingUser}
            defaultValue=""
          />
          {formErrors.Password && (
            <p className="text-sm text-red-500 -mt-3 mb-3">{formErrors.Password}</p>
          )}
          
          <div className="grid grid-cols-2 gap-4">
            <Input
              name="First_Name"
              label="First Name"
              required
              defaultValue={editingUser?.First_Name}
            />
            <Input
              name="Last_Name"
              label="Last Name"
              required
              defaultValue={editingUser?.Last_Name}
            />
          </div>

          {selectedRole === 'Groomer' && (
            <Input
              name="Contact_Number"
              label="Groomer Contact Number"
              type="tel"
              inputMode="numeric"
              maxLength={11}
              required
              defaultValue={editingUser?.Contact_Number || ''}
              error={formErrors.Contact_Number}
            />
          )}
          
          <Select
            name="Role"
            label="Role"
            required
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            options={[
              { value: 'Admin', label: 'Admin - Full access' },
              { value: 'Groomer', label: 'Groomer - Own schedule' },
              { value: 'Cashier', label: 'Cashier - Payment processing' }
            ]}
            defaultValue={editingUser?.Role}
          />
          
          <div className="flex justify-end gap-3 mt-6">
            <Button 
              type="button" 
              variant="ghost"
              onClick={() => { setShowAddModal(false); setEditingUser(null); setSelectedRole('Cashier'); }}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editingUser ? 'Update User' : 'Add User'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Toggle Modal */}
      <ConfirmModal
        isOpen={!!confirmToggle}
        onClose={() => setConfirmToggle(null)}
        onConfirm={() => handleToggleStatus(confirmToggle)}
        title={confirmToggle?.Status_ID === 1 ? 'Deactivate User' : 'Activate User'}
        message={
          confirmToggle?.Status_ID === 1
            ? `Are you sure you want to deactivate ${confirmToggle?.Username}? They will not be able to log in.`
            : `Are you sure you want to activate ${confirmToggle?.Username}? They will be able to log in again.`
        }
        confirmText={confirmToggle?.Status_ID === 1 ? 'Deactivate' : 'Activate'}
        variant={confirmToggle?.Status_ID === 1 ? 'danger' : 'success'}
      />
    </Shell>
  );
};

export default UsersPage;
