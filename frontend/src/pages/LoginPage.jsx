import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Eye, EyeOff, Mail, Lock, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const [form,    setForm]    = useState({ email: '', password: '' });
  const [show,    setShow]    = useState(false);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  const handleChange = e => { setForm(p => ({ ...p, [e.target.name]: e.target.value })); setError(''); };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!form.email.trim() || !form.password) { setError('Email and password are required.'); return; }
    setLoading(true); setError('');
    try {
      await login(form.email.trim(), form.password);
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Check your credentials.');
    } finally { setLoading(false); }
  };

  const fillDemo = (email, password) => { setForm({ email, password }); setError(''); };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-brand-900 flex">
      {/* Left — branding */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 p-12 bg-sidebar">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-brand-500 rounded-xl flex items-center justify-center">
            <Calendar className="w-5 h-5 text-white" />
          </div>
          <span className="text-white font-bold text-xl">EventHub</span>
        </div>
        <div>
          <h2 className="text-4xl font-bold text-white leading-tight">
            Manage events<br />
            <span className="text-brand-400">effortlessly.</span>
          </h2>
          <p className="mt-4 text-slate-400 text-lg">
            Create, manage, and grow your events with our all-in-one platform.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-4">
            {[
              { label: 'Events Created', value: '2,400+' },
              { label: 'Tickets Sold',   value: '18,000+' },
              { label: 'Organizers',     value: '320+' },
              { label: 'Cities',         value: '15+' },
            ].map(s => (
              <div key={s.label} className="bg-white/5 rounded-2xl p-4">
                <p className="text-2xl font-bold text-brand-400">{s.value}</p>
                <p className="text-slate-400 text-sm mt-1">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="text-slate-600 text-sm">© {new Date().getFullYear()} EventHub. All rights reserved.</p>
      </div>

      {/* Right — form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <div className="w-9 h-9 bg-brand-500 rounded-xl flex items-center justify-center">
              <Calendar className="w-4 h-4 text-white" />
            </div>
            <span className="text-white font-bold text-xl">EventHub</span>
          </div>

          <div className="bg-white rounded-3xl p-8 shadow-2xl">
            <h1 className="text-2xl font-bold text-slate-900">Welcome back</h1>
            <p className="text-slate-500 mt-1 text-sm">Sign in to your account</p>

            {error && (
              <div className="mt-4 flex items-start gap-2.5 p-3 bg-red-50 border border-red-100 rounded-xl text-red-700 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email" name="email" value={form.email} onChange={handleChange}
                    placeholder="you@example.com"
                    className="input-field pl-9"
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type={show ? 'text' : 'password'} name="password" value={form.password} onChange={handleChange}
                    placeholder="••••••••"
                    className="input-field pl-9 pr-10"
                    autoComplete="current-password"
                    required
                  />
                  <button type="button" onClick={() => setShow(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-2.5">
                {loading ? (
                  <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Signing in…</>
                ) : 'Sign In'}
              </button>
            </form>

            {/* Demo accounts */}
            <div className="mt-6">
              <p className="text-xs text-center text-slate-400 mb-3">Demo accounts</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Admin',     email: 'admin@eventhub.com',     pw: 'Admin@123',     color: 'bg-purple-50 text-purple-700 border-purple-100' },
                  { label: 'Organizer', email: 'organizer@eventhub.com', pw: 'Organizer@123', color: 'bg-blue-50 text-blue-700 border-blue-100' },
                  { label: 'Attendee',  email: 'user@eventhub.com',      pw: 'User@123',      color: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
                ].map(d => (
                  <button key={d.label} type="button" onClick={() => fillDemo(d.email, d.pw)}
                    className={`text-xs border rounded-xl py-2 font-medium transition-all hover:opacity-80 ${d.color}`}>
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-6 text-center text-sm text-slate-500">
              Don't have an account?{' '}
              <Link to="/register" className="text-brand-600 font-medium hover:underline">Sign up</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
