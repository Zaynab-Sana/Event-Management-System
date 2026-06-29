import React, { useState } from 'react';
import { User, Mail, Phone, Lock, Camera, AlertCircle, CheckCircle } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import api  from '../services/api';
import toast from 'react-hot-toast';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();

  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    phone:     user?.phone     || '',
  });
  const [avatar,   setAvatar]   = useState(null);
  const [preview,  setPreview]  = useState(user?.avatar_url || null);
  const [savingP,  setSavingP]  = useState(false);

  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm: '' });
  const [savingPw, setSavingPw] = useState(false);
  const [pwErrors, setPwErrors] = useState({});
  const [showPw,   setShowPw]   = useState({ current: false, new: false, confirm: false });

  const handleAvatarChange = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be under 5MB.'); return; }
    setAvatar(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleProfileSave = async e => {
    e.preventDefault();
    if (!profileForm.full_name.trim()) { toast.error('Name is required.'); return; }
    setSavingP(true);
    try {
      const fd = new FormData();
      fd.append('full_name', profileForm.full_name.trim());
      if (profileForm.phone) fd.append('phone', profileForm.phone);
      if (avatar) fd.append('avatar', avatar);
      await api.put('/auth/profile', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      await refreshUser();
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile.');
    } finally { setSavingP(false); }
  };

  const handlePasswordSave = async e => {
    e.preventDefault();
    const errs = {};
    if (!pwForm.current_password) errs.current = 'Required.';
    if (pwForm.new_password.length < 6) errs.new = 'Min 6 characters.';
    if (pwForm.new_password !== pwForm.confirm) errs.confirm = 'Passwords do not match.';
    setPwErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingPw(true);
    try {
      await api.put('/auth/change-password', {
        current_password: pwForm.current_password,
        new_password:     pwForm.new_password,
      });
      toast.success('Password changed!');
      setPwForm({ current_password: '', new_password: '', confirm: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password.');
    } finally { setSavingPw(false); }
  };

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="page-header">
          <h1 className="page-title">My Profile</h1>
          <p className="page-subtitle">Manage your account settings</p>
        </div>

        {/* Profile Info */}
        <div className="card p-6">
          <h2 className="section-title">Personal Information</h2>

          {/* Avatar */}
          <div className="flex items-center gap-5 mb-6">
            <div className="relative">
              <div className="w-20 h-20 rounded-2xl bg-brand-100 overflow-hidden flex items-center justify-center">
                {preview
                  ? <img src={preview} alt="Avatar" className="w-full h-full object-cover" />
                  : <span className="text-3xl font-bold text-brand-600">{user?.full_name?.[0]?.toUpperCase()}</span>
                }
              </div>
              <label className="absolute -bottom-1 -right-1 w-7 h-7 bg-brand-600 rounded-full flex items-center justify-center cursor-pointer hover:bg-brand-700 transition-colors shadow-md">
                <Camera className="w-3.5 h-3.5 text-white" />
                <input type="file" accept="image/*" onChange={handleAvatarChange} className="sr-only" />
              </label>
            </div>
            <div>
              <p className="font-semibold text-slate-800 text-lg">{user?.full_name}</p>
              <p className="text-slate-500 text-sm">{user?.email}</p>
              <span className="badge badge-green mt-1">{user?.role}</span>
            </div>
          </div>

          <form onSubmit={handleProfileSave} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input type="text" value={profileForm.full_name}
                  onChange={e => setProfileForm(p => ({ ...p, full_name: e.target.value }))}
                  className="input-field pl-9" maxLength={150} />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input type="email" value={user?.email} disabled className="input-field pl-9 opacity-60" />
              </div>
              <p className="text-xs text-slate-400 mt-1">Email cannot be changed.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Phone</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input type="tel" value={profileForm.phone}
                  onChange={e => setProfileForm(p => ({ ...p, phone: e.target.value }))}
                  placeholder="+92-300-0000000" className="input-field pl-9" />
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={savingP} className="btn-primary px-6">
                {savingP ? (
                  <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving…</>
                ) : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>

        {/* Change Password */}
        <div className="card p-6">
          <h2 className="section-title">Change Password</h2>
          <form onSubmit={handlePasswordSave} className="space-y-4">
            {[
              { key: 'current_password', label: 'Current Password', err: pwErrors.current },
              { key: 'new_password',     label: 'New Password',     err: pwErrors.new    },
              { key: 'confirm',          label: 'Confirm Password', err: pwErrors.confirm },
            ].map(({ key, label, err }) => (
              <div key={key}>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type={showPw[key.split('_')[0]] ? 'text' : 'password'}
                    value={pwForm[key]}
                    onChange={e => { setPwForm(p => ({ ...p, [key]: e.target.value })); setPwErrors(p => ({ ...p, [key.split('_')[0]]: '' })); }}
                    className="input-field pl-9 pr-10"
                  />
                  <button type="button"
                    onClick={() => setShowPw(p => ({ ...p, [key.split('_')[0]]: !p[key.split('_')[0]] }))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs">
                    {showPw[key.split('_')[0]] ? 'Hide' : 'Show'}
                  </button>
                </div>
                {err && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-600">
                    <AlertCircle className="w-3 h-3" /> {err}
                  </p>
                )}
              </div>
            ))}

            <div className="flex justify-end">
              <button type="submit" disabled={savingPw} className="btn-primary px-6">
                {savingPw ? (
                  <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Updating…</>
                ) : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}
