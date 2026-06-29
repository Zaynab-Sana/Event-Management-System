import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, Clock, AlertCircle, Calendar, Info } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import api  from '../services/api';
import toast from 'react-hot-toast';

const initialSession = () => ({
  id: Date.now(),
  title: '', speaker_name: '', description: '',
  start_time: '', end_time: '', room: '',
});

export default function CreateEventPage() {
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [venues,     setVenues]     = useState([]);
  const [loading,    setLoading]    = useState(false);
  const [errors,     setErrors]     = useState({});

  const [form, setForm] = useState({
    title: '', category_id: '', venue_id: '', description: '',
    start_datetime: '', end_datetime: '',
    ticket_price: '0', total_seats: '', ticket_type: 'General',
    status: 'draft',
  });
  const [banner,   setBanner]   = useState(null);
  const [preview,  setPreview]  = useState(null);
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    Promise.all([api.get('/categories'), api.get('/venues')])
      .then(([cat, ven]) => {
        setCategories(cat.data.data || []);
        setVenues(    ven.data.data || []);
      })
      .catch(() => toast.error('Failed to load form options.'));
  }, []);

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

  // Sessions
  const addSession = () => setSessions(p => [...p, initialSession()]);
  const removeSession = id => setSessions(p => p.filter(s => s.id !== id));
  const updateSession = (id, key, value) =>
    setSessions(p => p.map(s => s.id === id ? { ...s, [key]: value } : s));

  const validateSessionDuration = (start, end) => {
    if (!start || !end) return null;
    const diff = (new Date(end) - new Date(start)) / 60000;
    if (diff <= 0) return 'End must be after start.';
    if (diff > 30) return 'Max 30 minutes per session.';
    return null;
  };

  const validate = () => {
    const e = {};
    if (!form.title.trim())       e.title       = 'Title is required.';
    if (!form.category_id)        e.category_id = 'Category is required.';
    if (!form.venue_id)           e.venue_id    = 'Venue is required.';
    if (!form.start_datetime)     e.start_datetime = 'Start date/time is required.';
    if (!form.end_datetime)       e.end_datetime   = 'End date/time is required.';
    if (!form.total_seats || parseInt(form.total_seats) < 1) e.total_seats = 'At least 1 seat required.';
    if (parseFloat(form.ticket_price) < 0) e.ticket_price = 'Price cannot be negative.';

    const now = new Date();
    if (form.start_datetime && new Date(form.start_datetime) <= now)
      e.start_datetime = 'Start date must be in the future.';
    if (form.start_datetime && form.end_datetime && new Date(form.end_datetime) <= new Date(form.start_datetime))
      e.end_datetime = 'End time must be after start time.';

    // Session validation
    sessions.forEach((s, i) => {
      const err = validateSessionDuration(s.start_time, s.end_time);
      if (err) e[`session_${s.id}`] = `Session ${i+1}: ${err}`;
      if (!s.title.trim()) e[`session_title_${s.id}`] = `Session ${i+1}: Title required.`;
    });

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!validate()) { toast.error('Please fix the errors below.'); return; }

    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (banner)           fd.append('banner', banner);
      if (sessions.length > 0) fd.append('sessions', JSON.stringify(sessions));

      const res = await api.post('/events', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Event created successfully!');
      navigate(`/events/${res.data.event_id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create event.');
    } finally { setLoading(false); }
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto">
        <div className="page-header">
          <h1 className="page-title">Create New Event</h1>
          <p className="page-subtitle">Fill in the details to publish your event.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info */}
          <div className="card p-6 space-y-4">
            <h2 className="section-title">Basic Information</h2>

            <Field label="Event Title" error={errors.title} required>
              <input name="title" value={form.title} onChange={handleChange}
                placeholder="e.g. TechFest Lahore 2025" className="input-field"
                maxLength={300} />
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
                rows={4} placeholder="Describe your event…"
                className="input-field resize-none" />
            </Field>
          </div>

          {/* Date & Time */}
          <div className="card p-6 space-y-4">
            <h2 className="section-title">Date & Time</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Start Date & Time" error={errors.start_datetime} required>
                <input type="datetime-local" name="start_datetime" value={form.start_datetime}
                  onChange={handleChange} className="input-field"
                  min={new Date().toISOString().slice(0,16)} />
              </Field>
              <Field label="End Date & Time" error={errors.end_datetime} required>
                <input type="datetime-local" name="end_datetime" value={form.end_datetime}
                  onChange={handleChange} className="input-field"
                  min={form.start_datetime || new Date().toISOString().slice(0,16)} />
              </Field>
            </div>
          </div>

          {/* Tickets */}
          <div className="card p-6 space-y-4">
            <h2 className="section-title">Tickets & Pricing</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Ticket Type">
                <input name="ticket_type" value={form.ticket_type} onChange={handleChange}
                  placeholder="e.g. General, VIP" className="input-field" />
              </Field>
              <Field label="Price (PKR)" error={errors.ticket_price}>
                <input type="number" name="ticket_price" value={form.ticket_price}
                  onChange={handleChange} min="0" step="1" placeholder="0 = Free"
                  className="input-field" />
              </Field>
              <Field label="Total Seats" error={errors.total_seats} required>
                <input type="number" name="total_seats" value={form.total_seats}
                  onChange={handleChange} min="1" placeholder="e.g. 200"
                  className="input-field" />
              </Field>
            </div>

            <Field label="Publish Status">
              <select name="status" value={form.status} onChange={handleChange} className="input-field">
                <option value="draft">Draft — Save without publishing</option>
                <option value="published">Published — Live now</option>
                <option value="upcoming">Upcoming — Show as upcoming</option>
              </select>
            </Field>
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
                  <p className="text-sm text-slate-500 mb-1">Upload event banner</p>
                  <p className="text-xs text-slate-400">JPG, PNG, WebP · Max 5MB</p>
                </div>
              )}
              <input type="file" accept="image/*" onChange={handleBanner}
                className="absolute inset-0 opacity-0 cursor-pointer" />
            </div>
          </div>

          {/* Sessions */}
          <div className="card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="section-title mb-0">Event Sessions</h2>
                <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                  <Info className="w-3.5 h-3.5" /> Each session max 30 minutes
                </p>
              </div>
              <button type="button" onClick={addSession} className="btn-secondary text-xs py-1.5 px-3">
                <Plus className="w-3.5 h-3.5" /> Add Session
              </button>
            </div>

            {sessions.length === 0 ? (
              <p className="text-sm text-slate-400 py-4 text-center">No sessions added yet.</p>
            ) : sessions.map((s, i) => (
              <div key={s.id} className="border border-slate-200 rounded-xl p-4 space-y-3 relative">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-700">Session {i + 1}</p>
                  <button type="button" onClick={() => removeSession(s.id)}
                    className="text-red-400 hover:text-red-600 p-1">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Session Title" error={errors[`session_title_${s.id}`]} required>
                    <input value={s.title} onChange={e => updateSession(s.id, 'title', e.target.value)}
                      placeholder="e.g. Keynote: AI Trends" className="input-field text-sm" />
                  </Field>
                  <Field label="Speaker Name">
                    <input value={s.speaker_name} onChange={e => updateSession(s.id, 'speaker_name', e.target.value)}
                      placeholder="Speaker (optional)" className="input-field text-sm" />
                  </Field>
                  <Field label="Start Time" error={errors[`session_${s.id}`]} required>
                    <input type="datetime-local" value={s.start_time}
                      onChange={e => updateSession(s.id, 'start_time', e.target.value)}
                      className="input-field text-sm"
                      min={form.start_datetime} max={form.end_datetime} />
                  </Field>
                  <Field label="End Time" required>
                    <input type="datetime-local" value={s.end_time}
                      onChange={e => updateSession(s.id, 'end_time', e.target.value)}
                      className="input-field text-sm"
                      min={s.start_time || form.start_datetime} max={form.end_datetime} />
                  </Field>
                  <Field label="Room / Location">
                    <input value={s.room} onChange={e => updateSession(s.id, 'room', e.target.value)}
                      placeholder="e.g. Hall A" className="input-field text-sm" />
                  </Field>
                </div>

                {/* Duration warning */}
                {s.start_time && s.end_time && (() => {
                  const d = validateSessionDuration(s.start_time, s.end_time);
                  if (!d) {
                    const mins = Math.round((new Date(s.end_time) - new Date(s.start_time)) / 60000);
                    return (
                      <div className="flex items-center gap-1.5 text-xs text-brand-600">
                        <Clock className="w-3.5 h-3.5" /> Duration: {mins} min
                      </div>
                    );
                  }
                  return (
                    <div className="flex items-center gap-1.5 text-xs text-red-600">
                      <AlertCircle className="w-3.5 h-3.5" /> {d}
                    </div>
                  );
                })()}
              </div>
            ))}
          </div>

          {/* Submit */}
          <div className="flex items-center gap-3 justify-end">
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="btn-primary px-8">
              {loading ? (
                <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Creating…</>
              ) : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}

// Helper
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
