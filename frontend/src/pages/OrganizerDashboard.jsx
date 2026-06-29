import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Ticket, DollarSign, TrendingUp, Plus } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import DashboardLayout from '../components/common/DashboardLayout';
import api from '../services/api';
import { format } from 'date-fns';

const StatusBadge = ({ status }) => {
  const map = {
    published: 'badge-green', upcoming: 'badge-blue', ongoing: 'badge-purple',
    completed: 'badge-gray',  cancelled: 'badge-red', draft: 'badge-yellow',
    confirmed: 'badge-green', pending: 'badge-yellow',
  };
  return <span className={`badge ${map[status] || 'badge-gray'}`}>{status}</span>;
};

export default function OrganizerDashboard() {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/dashboard/organizer')
      .then(res => setData(res.data.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <DashboardLayout>
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
      </div>
    </DashboardLayout>
  );

  const s       = data?.summary        || {};
  const monthly = data?.monthly_revenue || [];
  const events  = data?.my_events       || [];
  const recent  = data?.recent_bookings || [];

  return (
    <DashboardLayout>
      <div className="page-header flex items-center justify-between">
        <div>
          <h1 className="page-title">Organizer Dashboard</h1>
          <p className="page-subtitle">{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
        </div>
        <button onClick={() => navigate('/events/create')} className="btn-primary">
          <Plus className="w-4 h-4" /> Create Event
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        {[
          { icon: Calendar,     label: 'My Events',      value: s.total_events?.toLocaleString()  || '0', color: 'bg-brand-600' },
          { icon: TrendingUp,   label: 'Active Events',  value: s.active_events?.toLocaleString() || '0', color: 'bg-blue-500' },
          { icon: Ticket,       label: 'Total Bookings', value: s.total_bookings?.toLocaleString() || '0', color: 'bg-purple-500' },
          { icon: DollarSign,   label: 'Total Revenue',  value: `PKR ${Number(s.total_revenue||0).toLocaleString()}`, color: 'bg-amber-500' },
        ].map(c => (
          <div key={c.label} className="stat-card">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${c.color}`}>
              <c.icon className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm text-slate-500 font-medium">{c.label}</p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">{c.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        {/* Revenue chart */}
        <div className="card p-5 xl:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <h2 className="section-title mb-0">Monthly Revenue</h2>
            <span className="text-xs text-slate-400">Last 6 months</span>
          </div>
          {monthly.length === 0 ? (
            <div className="h-48 flex items-center justify-center flex-col gap-2">
              <p className="text-sm text-slate-400">No revenue data yet.</p>
              <button onClick={() => navigate('/events/create')} className="btn-primary text-xs py-1.5">
                Create your first event
              </button>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthly} margin={{ top: 5, right: 10, bottom: 0, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false}
                       tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
                <Tooltip
                  formatter={v => [`PKR ${Number(v).toLocaleString()}`, 'Revenue']}
                  contentStyle={{ fontSize: 12, borderRadius: 12, border: '1px solid #e2e8f0' }}
                />
                <Bar dataKey="revenue" fill="#16a34a" radius={[6,6,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* My Events list */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title mb-0">My Events</h2>
            <button onClick={() => navigate('/events')} className="text-xs text-brand-600 hover:underline font-medium">
              All events
            </button>
          </div>
          <div className="space-y-3">
            {events.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-sm text-slate-400 mb-3">No events yet.</p>
                <button onClick={() => navigate('/events/create')} className="btn-primary text-xs">
                  <Plus className="w-3 h-3" /> Create Event
                </button>
              </div>
            ) : events.map(e => (
              <div key={e.event_id} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors">
                <div className="min-w-0 flex-1">
                  <button onClick={() => navigate(`/events/${e.event_id}`)}
                    className="text-sm font-medium text-slate-800 hover:text-brand-600 truncate block w-full text-left">
                    {e.title}
                  </button>
                  <div className="flex items-center gap-2 mt-1">
                    <StatusBadge status={e.status} />
                    <span className="text-xs text-slate-400">{e.total_bookings} bookings</span>
                  </div>
                </div>
                <span className="text-xs font-semibold text-brand-700 shrink-0">
                  PKR {Number(e.revenue||0).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Bookings */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <h2 className="section-title mb-0">Recent Bookings</h2>
          <button onClick={() => navigate('/organizer/bookings')}
            className="text-xs text-brand-600 hover:underline font-medium">View all</button>
        </div>
        <div className="table-wrapper">
          <table className="table-base">
            <thead><tr>
              <th className="th">Attendee</th>
              <th className="th">Event</th>
              <th className="th">Tickets</th>
              <th className="th">Amount</th>
              <th className="th">Payment</th>
              <th className="th">Date</th>
            </tr></thead>
            <tbody>
              {recent.length === 0 ? (
                <tr><td colSpan={6} className="td text-center text-slate-400 py-8">No bookings yet.</td></tr>
              ) : recent.map(b => (
                <tr key={b.booking_id} className="tr-hover">
                  <td className="td">
                    <p className="font-medium text-slate-800">{b.attendee_name}</p>
                    <p className="text-xs text-slate-400">{b.attendee_email}</p>
                  </td>
                  <td className="td text-slate-600 max-w-[160px] truncate">{b.event_title}</td>
                  <td className="td text-slate-600">{b.quantity}</td>
                  <td className="td font-medium text-slate-800">PKR {Number(b.total_amount).toLocaleString()}</td>
                  <td className="td"><StatusBadge status={b.payment_status} /></td>
                  <td className="td text-slate-400 text-xs">{format(new Date(b.booked_at), 'MMM d, yyyy')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}
