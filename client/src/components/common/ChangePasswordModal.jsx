import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import { changePassword } from '../../api/passwordApi';

const MIN_LENGTH = 8;
const emptyForm = { current: '', next: '', confirm: '' };

const PasswordField = ({ label, value, onChange, error, show, onToggle, autoComplete, autoFocus }) => (
  <div className="mb-4">
    <label className="label">
      {label}
      <span className="text-red-500 ml-1">*</span>
    </label>
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        className={`input pr-11 ${error ? 'input-error' : ''}`}
      />
      <button
        type="button"
        onClick={onToggle}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
        tabIndex={-1}
      >
        {show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
      </button>
    </div>
    {error && <p className="mt-1 text-sm text-red-500">{error}</p>}
  </div>
);

export const ChangePasswordModal = ({ isOpen, onClose, userId, onSuccess }) => {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [show, setShow] = useState({ current: false, next: false, confirm: false });
  const [saving, setSaving] = useState(false);

  const handleClose = () => {
    if (saving) return;
    setForm(emptyForm);
    setErrors({});
    setShow({ current: false, next: false, confirm: false });
    onClose();
  };

  const setField = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    setErrors((prev) => ({ ...prev, [key]: undefined, general: undefined }));
  };

  const toggle = (key) => () => setShow((prev) => ({ ...prev, [key]: !prev[key] }));

  const validate = () => {
    const next = {};
    if (!form.current) next.current = 'Current password is required';
    if (!form.next) next.next = 'New password is required';
    else if (form.next.length < MIN_LENGTH) next.next = `New password must be at least ${MIN_LENGTH} characters`;
    else if (form.next === form.current) next.next = 'New password must be different from the current password';
    if (!form.confirm) next.confirm = 'Please confirm your new password';
    else if (form.confirm !== form.next) next.confirm = 'Passwords do not match';
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validate();
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    setSaving(true);
    try {
      await changePassword(userId, form.current, form.next);
      setForm(emptyForm);
      setErrors({});
      setSaving(false);
      onSuccess();
    } catch (err) {
      setSaving(false);
      if (err?.message === 'Current password is incorrect') {
        setErrors({ current: err.message });
      } else {
        setErrors({ general: err?.message || 'Could not change password. Please try again.' });
      }
    }
  };

  return createPortal(
    <Modal isOpen={isOpen} onClose={handleClose} title="Change Password" size="sm">
      <form onSubmit={handleSubmit} noValidate>
        <div className="flex items-start gap-3 mb-5 p-3 bg-primary-50 rounded-xl">
          <KeyRound className="w-5 h-5 text-primary-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-primary-700">
            After updating, you will be signed out and need to sign in with your new password.
          </p>
        </div>

        {errors.general && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
            {errors.general}
          </div>
        )}

        <PasswordField
          label="Current Password"
          value={form.current}
          onChange={setField('current')}
          error={errors.current}
          show={show.current}
          onToggle={toggle('current')}
          autoComplete="current-password"
          autoFocus
        />
        <PasswordField
          label="New Password"
          value={form.next}
          onChange={setField('next')}
          error={errors.next}
          show={show.next}
          onToggle={toggle('next')}
          autoComplete="new-password"
        />
        <PasswordField
          label="Confirm New Password"
          value={form.confirm}
          onChange={setField('confirm')}
          error={errors.confirm}
          show={show.confirm}
          onToggle={toggle('confirm')}
          autoComplete="new-password"
        />

        <div className="flex justify-end gap-3 mt-2">
          <Button type="button" variant="ghost" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            Update Password
          </Button>
        </div>
      </form>
    </Modal>,
    document.body
  );
};

export default ChangePasswordModal;
