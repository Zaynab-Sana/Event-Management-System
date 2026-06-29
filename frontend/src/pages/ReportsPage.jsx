import React, { useEffect, useState } from 'react';
import { Download, TrendingUp, DollarSign, Ticket, BarChart3 } from 'lucide-react';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell,
} from 'recharts';
import DashboardLayout from '../components/common/DashboardLayout';
import api  from '../services/api';
import toast from 'react-hot-toast';

const COLORS = ['#16a34a','#3b82f6','#f59e0b','#8b5cf6','#ec4899','#06b6d4','#f97316','#84cc16'];

export default function ReportsPage() {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [exporting, setExporting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (dateRange.start) params.set('start_date', dateRange.start);
      if (dateRange.end)   params.set('end_date',   dateRange.end);
      const res = await api.get(`/reports/revenue?${params}`);
      setData(res.data);
    } catch { toast.error('Failed to load report.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [dateRange.start, dateRange.end]);

  const handleExport = async (type) => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (dateRange.start) params.set('start_date', dateRange.start);
      if (dateRange.end)   params.set('end_date',   dateRange.end);
      const res = await api.get(`/reports/export/${type}?${params}`, { responseType: 'blob' });
      const url  = URL.createObjectURL(new Blob([res.data]));
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `revenue-report.${type === 'excel' ? 'xlsx' : 'pdf'}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch { toast.error('Export failed.'); }
    finally { setExporting(false); }
  };

  if (loading) return (
    <DashboardLayout>
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
      </div>
    </DashboardLayout>
  );

  const events  = data?.data          || [];
  const monthly = data?.monthly_chart || [];

  const totalRevenue  = events.reduce((s, e) => s + (e.net_revenue  || 0), 0);
  const totalBookings = events.reduce((s, e) => s + (e.total_bookings || 0), 0);
  const totalTickets  = events.reduce((s, e) => s + (e.tickets_sold  || 0), 0);

  // Pie chart data — top 6 events
  const pieData = events.slice(0, 6).map(e => ({
    name:  e.event_title.length > 20 ? e.event_title.slice(0, 20) + '…' : e.event_title,
    value: Math.round(e.net_revenue || 0),
  })).filter(d => d.value > 0);

  return (
    <DashboardLayout>
      <div className="page-header flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Revenue Reports</h1>
          <p className="page-subtitle">Detailed financial breakdown</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => handleExport('excel')} disabled={exporting} className="btn-secondary text-xs py-2">
            <Download className="w-3.5 h-3.5" /> Excel
          </button>
          <button onClick={() => handleExport('pdf')} disabled={exporting} className="btn-secondary text-xs py-2">
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </div>

      {/* Date range filter */}
      <div className="card p-4 mb-6 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Start Date</label>
          <input type="date" value={dateRange.start}
            onChange={e => setDateRange(p => ({ ...p, start: e.target.value }))}
            className="input-field text-sm py-2 w-40" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">End Date</label>
          <input type="date" value={dateRange.end}
            onChange={e => setDateRange(p => ({ ...p, end: e.target.value }))}
            className="input-field text-sm py-2 w-40" />
        </div>
        {(dateRange.start || dateRange.end) && (
          <button onClick={() => setDateRange({ start: '', end: '' })}
            className="btn-secondary text-xs py-2">Clear</button>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {[
          { icon: DollarSign, label: 'Total Net Revenue', value: `PKR ${Number(totalRevenue).toLocaleString()}`, color: 'bg-brand-600' },
          { icon: Ticket,     label: 'Total Bookings',    value: totalBookings.toLocaleString(),                 color: 'bg-blue-500' },
          { icon: TrendingUp, label: 'Tickets Sold',      value: totalTickets.toLocaleString(),                  color: 'bg-purple-500' },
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

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
        {/* Monthly revenue */}
        <div className="card p-5">
          <h2 className="section-title">Monthly Revenue Trend</h2>
          {monthly.length === 0 ? (
            <div className="h-48 flex items-center justify-center">
              <p className="text-sm text-slate-400">No data available.</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={monthly} margin={{ top: 5, right: 10, bottom: 0, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false}
                       tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
                <Tooltip
                  formatter={v => [`PKR ${Number(v).toLocaleString()}`, 'Revenue']}
                  contentStyle={{ fontSize: 12, borderRadius: 12, border: '1px solid #e2e8f0' }}
                />
                <Line type="monotone" dataKey="revenue" stroke="#16a34a" strokeWidth={2.5}
                      dot={{ r: 4, fill: '#16a34a' }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Revenue by event — pie */}
        <div className="card p-5">
          <h2 className="section-title">Revenue by Event</h2>
          {pieData.length === 0 ? (
            <div className="h-48 flex items-center justify-center">
              <p className="text-sm text-slate-400">No revenue data yet.</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" outerRadius={90}
                     dataKey="value" nameKey="name"
                     label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                     labelLine={false}>
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={v => [`PKR ${Number(v).toLocaleString()}`, 'Revenue']}
                         contentStyle={{ fontSize: 12, borderRadius: 12, border: '1px solid #e2e8f0' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Event breakdown bar chart */}
      {events.length > 0 && (
        <div className="card p-5 mb-6">
          <h2 className="section-title">Event Revenue Comparison</h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={events.slice(0, 10).map(e => ({
              name:    e.event_title.length > 15 ? e.event_title.slice(0, 15) + '…' : e.event_title,
              gross:   Math.round(e.gross_revenue || 0),
              net:     Math.round(e.net_revenue   || 0),
            }))} margin={{ top: 5, right: 10, bottom: 30, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} tickLine={false} angle={-25} textAnchor="end" />
              <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
              <Tooltip
                formatter={(v, name) => [`PKR ${Number(v).toLocaleString()}`, name === 'gross' ? 'Gross' : 'Net']}
                contentStyle={{ fontSize: 12, borderRadius: 12, border: '1px solid #e2e8f0' }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="gross" fill="#bbf7d0" name="Gross Revenue" radius={[4,4,0,0]} />
              <Bar dataKey="net"   fill="#16a34a" name="Net Revenue"   radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Event detail table */}
      <div className="card overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h2 className="section-title mb-0">Event Detail Breakdown</h2>
        </div>
        {events.length === 0 ? (
          <div className="py-12 text-center">
            <BarChart3 className="w-10 h-10 text-slate-200 mx-auto mb-2" />
            <p className="text-sm text-slate-400">No events to report yet.</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="table-base">
              <thead><tr>
                <th className="th">Event</th>
                <th className="th">Category</th>
                <th className="th">Bookings</th>
                <th className="th">Tickets</th>
                <th className="th">Occupancy</th>
                <th className="th">Gross</th>
                <th className="th">Refunded</th>
                <th className="th">Net</th>
                <th className="th">Rating</th>
              </tr></thead>
              <tbody>
                {events.map((e, i) => (
                  <tr key={i} className="tr-hover">
                    <td className="td max-w-[180px]">
                      <p className="font-medium text-slate-800 truncate">{e.event_title}</p>
                      <p className="text-xs text-slate-400">{e.organizer}</p>
                    </td>
                    <td className="td"><span className="badge badge-blue">{e.category}</span></td>
                    <td className="td text-center">{e.total_bookings}</td>
                    <td className="td text-center">{e.tickets_sold}</td>
                    <td className="td">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-brand-500 rounded-full"
                               style={{ width: `${Math.min(e.occupancy_rate_pct, 100)}%` }} />
                        </div>
                        <span className="text-xs text-slate-600 shrink-0">{e.occupancy_rate_pct}%</span>
                      </div>
                    </td>
                    <td className="td text-slate-700">PKR {Number(e.gross_revenue||0).toLocaleString()}</td>
                    <td className="td text-red-600">PKR {Number(e.refunded_amount||0).toLocaleString()}</td>
                    <td className="td font-semibold text-brand-700">PKR {Number(e.net_revenue||0).toLocaleString()}</td>
                    <td className="td text-amber-600">{e.avg_rating > 0 ? `${Number(e.avg_rating).toFixed(1)} ★` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
