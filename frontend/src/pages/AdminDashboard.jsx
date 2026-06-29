import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, Calendar, DollarSign, Ticket,
  TrendingUp, ArrowUpRight, Clock, CheckCircle,
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import DashboardLayout from '../components/common/DashboardLayout';
import api from '../services/api';
import { format } from 'date-fns';

const StatCard = ({ icon: Icon, label, value, sub, color }) => (
  <div className="stat-card">
    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${color}`}>
      <Icon className="w-5 h-5 text-white" />
    </div>
    <div className="min-w-0">
      <p className="text-sm text-slate-500 font-medium">{label}</p>
      <p className="text-2xl font-bold text-slate-900 mt-0.5">{value ?? '—'}</p>
      {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
    </div>
  </div>
);

const StatusBadge = ({ status }) => {
  const map = {
    published: 'badge-green',  upcoming:  'badge-blue',
    ongoing:   'badge-purple', completed: 'badge-gray',
    cancelled: 'badge-red',    draft:     'badge-yellow',
    confirmed: 'badge-green',  pending:   'badge-yellow',
    refunded:  'badge-blue',
  };
  return <span className={`badge ${map[status] || 'badge-gray'}`}>{status}</span>;
};

export default function AdminDashboard() {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/dashboard/admin')
      .then(res => setData(res.data.data))
      .catch(err => console.error('Dashboard error:', err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <DashboardLayout>
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
      </div>
    </DashboardLayout>
  );

  const s = data?.summary || {};
  const monthly = data?.monthly_revenue || [];

  return (
    <DashboardLayout>
      <div className="page-header flex items-center justify-between">
        <div>
          <h1 className="page-title">Admin Dashboard</h1>
          <p className="page-subtitle">Platform overview — {format(new Date(), 'MMMM d, yyyy')}</p>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Users}       label="Total Users"    value={s.total_users?.toLocaleString()}   sub={`+${s.new_users_today || 0} today`}  color="bg-blue-500" />
        <StatCard icon={Calendar}    label="Total Events"   value={s.total_events?.toLocaleString()}  sub={`${s.published_events || 0} active`} color="bg-brand-600" />
        <StatCard icon={Ticket}      label="Total Bookings" value={s.total_bookings?.toLocaleString()} sub={`${s.bookings_today || 0} today`}  color="bg-purple-500" />
        <StatCard icon={DollarSign}  label="Total Revenue"  value={`PKR ${Number(s.total_revenue||0).toLocaleString()}`} sub="All time" color="bg-amber-500" />
      </div>

      {/* Event status summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Upcoming',  value: s.upcoming_events,  color: 'text-blue-600',   bg: 'bg-blue-50'   },
          { label: 'Ongoing',   value: s.ongoing_events,   color: 'text-purple-600', bg: 'bg-purple-50' },
          { label: 'Completed', value: s.completed_events, color: 'text-slate-600',  bg: 'bg-slate-50'  },
          { label: 'Published', value: s.published_events, color: 'text-brand-600',  bg: 'bg-brand-50'  },
        ].map(item => (
          <div key={item.label} className={`card p-4 ${item.bg}`}>
            <p className={`text-2xl font-bold ${item.color}`}>{item.value ?? 0}</p>
            <p className="text-sm text-slate-500 mt-0.5">{item.label} Events</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        {/* Revenue chart */}
        <div className="card p-5 xl:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <h2 className="section-title mb-0">Revenue Trend</h2>
            <span className="text-xs text-slate-400">Last 6 months</span>
          </div>
          {monthly.length === 0 ? (
            <div className="h-48 flex items-center justify-center">
              <p className="text-sm text-slate-400">No revenue data yet.</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={monthly} margin={{ top: 5, right: 10, bottom: 0, left: 10 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#16a34a" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false}
                       tickFormatter={v => `PKR ${(v/1000).toFixed(0)}k`} />
                <Tooltip
                  formatter={(v) => [`PKR ${Number(v).toLocaleString()}`, 'Revenue']}
                  contentStyle={{ fontSize: 12, borderRadius: 12, border: '1px solid #e2e8f0' }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#16a34a" strokeWidth={2.5}
                      fill="url(#revGrad)" dot={{ r: 4, fill: '#16a34a' }} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Top events */}
        <div className="card p-5">
          <h2 className="section-title">Top Events</h2>
          <div className="space-y-3">
            {(data?.top_events || []).length === 0 ? (
              <p className="text-sm text-slate-400">No events yet.</p>
            ) : (data?.top_events || []).map((e, i) => (
              <div key={e.event_id} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-brand-100 text-brand-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <button onClick={() => navigate(`/events/${e.event_id}`)}
                    className="text-sm font-medium text-slate-800 hover:text-brand-600 truncate text-left w-full">
                    {e.title}
                  </button>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-slate-500">{e.total_bookings} bookings</span>
                    <span className="text-xs text-brand-600 font-medium">PKR {Number(e.revenue).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Recent bookings */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-slate-100">
            <h2 className="section-title mb-0">Recent Bookings</h2>
            <button onClick={() => navigate('/admin/bookings')}
              className="text-xs text-brand-600 hover:underline font-medium">View all</button>
          </div>
          <div className="table-wrapper">
            <table className="table-base">
              <thead><tr>
                <th className="th">Attendee</th>
                <th className="th">Event</th>
                <th className="th">Amount</th>
                <th className="th">Status</th>
              </tr></thead>
              <tbody>
                {(data?.recent_bookings || []).length === 0 ? (
                  <tr><td colSpan={4} className="td text-center text-slate-400">No bookings yet.</td></tr>
                ) : (data?.recent_bookings || []).map(b => (
                  <tr key={b.booking_id} className="tr-hover">
                    <td className="td">
                      <p className="font-medium text-slate-800">{b.attendee_name}</p>
                      <p className="text-xs text-slate-400">{b.attendee_email}</p>
                    </td>
                    <td className="td text-slate-600 truncate max-w-[140px]">{b.event_title}</td>
                    <td className="td font-medium text-slate-800">PKR {Number(b.total_amount).toLocaleString()}</td>
                    <td className="td"><StatusBadge status={b.booking_status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent users */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-slate-100">
            <h2 className="section-title mb-0">New Users</h2>
            <button onClick={() => navigate('/admin/users')}
              className="text-xs text-brand-600 hover:underline font-medium">View all</button>
          </div>
          <div className="table-wrapper">
            <table className="table-base">
              <thead><tr>
                <th className="th">User</th>
                <th className="th">Role</th>
                <th className="th">Joined</th>
              </tr></thead>
              <tbody>
                {(data?.recent_users || []).length === 0 ? (
                  <tr><td colSpan={3} className="td text-center text-slate-400">No users yet.</td></tr>
                ) : (data?.recent_users || []).map(u => (
                  <tr key={u.user_id} className="tr-hover">
                    <td className="td">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 text-sm font-semibold flex items-center justify-center shrink-0">
                          {u.full_name?.[0]}
                        </div>
                        <div>
                          <p className="font-medium text-slate-800">{u.full_name}</p>
                          <p className="text-xs text-slate-400 truncate max-w-[140px]">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="td"><StatusBadge status={u.role?.toLowerCase()} /></td>
                    <td className="td text-slate-500 text-xs">{format(new Date(u.created_at), 'MMM d, yyyy')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
