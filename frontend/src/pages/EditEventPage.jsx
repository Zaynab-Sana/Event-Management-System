import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, Trash2, Calendar, Save } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import api  from '../services/api';
import toast from 'react-hot-toast';

const Field = ({ label, error, required, children }) => (
  <div>
    <label className="block text-sm font-medium text-slate-700 mb-1.5">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    {children}
    {error && (
      <p className="mt-1 flex items-center gap-1 text-xs text-red-600">
        <AlertCircle className="w-3 h-3 shrink-0" /> {error}
      </p>
    )}
  </div>
);

export default function EditEventPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [venues,     setVenues]     = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [saving,     setSaving]     = useState(false);
  const [errors,     setErrors]     = useState({});

  const [form, setForm] = useState({
    title: '', category_id: '', venue_id: '', description: '',
    start_datetime: '', end_datetime: '',
    ticket_price: '0', total_seats: '', status: 'draft',
  });
  const [banner,  setBanner]  = useState(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get(`/events/${id}`),
      api.get('/categories'),
      api.get('/venues'),
    ]).then(([evt, cats, vens]) => {
      const e = evt.data.data;
      setForm({
        title:          e.title          || '',
        category_id:    e.category_id    || '',
        venue_id:       e.venue_id       || '',
        description:    e.description    || '',
        start_datetime: e.start_datetime ? e.start_datetime.slice(0, 16) : '',
        end_datetime:   e.end_datetime   ? e.end_datetime.slice(0, 16)   : '',
        ticket_price:   e.ticket_price   != null ? String(e.ticket_price) : '0',
        total_seats:    e.total_seats    || '',
        status:         e.status         || 'draft',
      });
      if (e.banner_url) setPreview(e.banner_url);
      setCategories(cats.data.data || []);
      setVenues(    vens.data.data || []);
    }).catch(() => toast.error('Failed to load event.'))
    .finally(() => setLoading(false));
  }, [id]);

  const handleChange = e => {
    const { name, value } = e.target;
    setForm(p => ({ ...p, [name]: value }));
    setErrors(p => ({ ...p, [name]: '' }));
  };

  const handleBanner = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be under 5MB.'); return; }
    setBanner(file);
    setPreview(URL.createObjectURL(file));
  };

  const validate = () => {
    const e = {};
    if (!form.title.trim())   e.title       = 'Title is required.';
    if (!form.category_id)    e.category_id = 'Category is required.';
    if (!form.venue_id)       e.venue_id    = 'Venue is required.';
    if (!form.start_datetime) e.start_datetime = 'Start date is required.';
    if (!form.end_datetime)   e.end_datetime   = 'End date is required.';
    if (form.start_datetime && form.end_datetime &&
        new Date(form.end_datetime) <= new Date(form.start_datetime))
      e.end_datetime = 'End must be after start.';
    if (!form.total_seats || parseInt(form.total_seats) < 1)
      e.total_seats = 'At least 1 seat required.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!validate()) { toast.error('Please fix the errors.'); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (banner) fd.append('banner', banner);
      await api.put(`/events/${id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Event updated successfully!');
      navigate(`/events/${id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update event.');
    } finally { setSaving(false); }
  };

  if (loading) return (
    <DashboardLayout>
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
      </div>
    </DashboardLayout>
  );

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto">
        <div className="page-header">
          <h1 className="page-title">Edit Event</h1>
          <p className="page-subtitle">Update the event details below.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info */}
          <div className="card p-6 space-y-4">
            <h2 className="section-title">Basic Information</h2>
            <Field label="Event Title" error={errors.title} required>
              <input name="title" value={form.title} onChange={handleChange}
                placeholder="Event title" className="input-field" maxLength={300} />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Category" error={errors.category_id} required>
                <select name="category_id" value={form.category_id} onChange={handleChange} className="input-field">
                  <option value="">Select category</option>
                  {categories.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Venue" error={errors.venue_id} required>
                <select name="venue_id" value={form.venue_id} onChange={handleChange} className="input-field">
                  <option value="">Select venue</option>
                  {venues.map(v => (
                    <option key={v.venue_id} value={v.venue_id}>
                      {v.name} — {v.is_online ? 'Online' : v.city}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Description">
              <textarea name="description" value={form.description} onChange={handleChange}
                rows={4} className="input-field resize-none" />
            </Field>
          </div>

          {/* Date & Time */}
          <div className="card p-6 space-y-4">
            <h2 className="section-title">Date & Time</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Start Date & Time" error={errors.start_datetime} required>
                <input type="datetime-local" name="start_datetime" value={form.start_datetime}
                  onChange={handleChange} className="input-field" />
              </Field>
              <Field label="End Date & Time" error={errors.end_datetime} required>
                <input type="datetime-local" name="end_datetime" value={form.end_datetime}
                  onChange={handleChange} className="input-field" />
              </Field>
            </div>
          </div>

          {/* Tickets */}
          <div className="card p-6 space-y-4">
            <h2 className="section-title">Tickets & Pricing</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Price (PKR)" error={errors.ticket_price}>
                <input type="number" name="ticket_price" value={form.ticket_price}
                  onChange={handleChange} min="0" step="1" className="input-field" />
              </Field>
              <Field label="Total Seats" error={errors.total_seats} required>
                <input type="number" name="total_seats" value={form.total_seats}
                  onChange={handleChange} min="1" className="input-field" />
              </Field>
              <Field label="Status">
                <select name="status" value={form.status} onChange={handleChange} className="input-field">
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </Field>
            </div>
          </div>

          {/* Banner */}
          <div className="card p-6 space-y-3">
            <h2 className="section-title">Event Banner</h2>
            <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center relative">
              {preview ? (
                <div className="relative">
                  <img src={preview} alt="Preview" className="w-full h-48 object-cover rounded-xl" />
                  <button type="button" onClick={() => { setBanner(null); setPreview(null); }}
                    className="absolute top-2 right-2 w-7 h-7 bg-red-500 text-white rounded-full flex items-center justify-center">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div>
                  <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm text-slate-500">Click to upload a new banner</p>
                </div>
              )}
              <input type="file" accept="image/*" onChange={handleBanner}
                className="absolute inset-0 opacity-0 cursor-pointer" />
            </div>
          </div>

          <div className="flex items-center gap-3 justify-end">
            <button type="button" onClick={() => navigate(`/events/${id}`)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary px-8">
              {saving ? (
                <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving…</>
              ) : (
                <><Save className="w-4 h-4" /> Save Changes</>
              )}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
