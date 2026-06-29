import React, { useEffect, useState, useCallback } from 'react';
import { Ticket, Search, Filter, X, Download } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import api  from '../services/api';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks';
import { format } from 'date-fns';

const StatusBadge = ({ status }) => {
  const m = { confirmed:'badge-green', cancelled:'badge-red', attended:'badge-purple', refunded:'badge-blue', pending:'badge-yellow', completed:'badge-green', failed:'badge-red' };
  return <span className={`badge ${m[status]||'badge-gray'}`}>{status}</span>;
};

export default function BookingsPage({ admin: isAdminView = false }) {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [total,    setTotal]    = useState(0);
  const [pages,    setPages]    = useState(0);
  const [page,     setPage]     = useState(1);
  const [search,   setSearch]   = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [cancelling,   setCancelling]   = useState(null);

  const debouncedSearch = useDebounce(search, 400);

  const loadBookings = useCallback(async (pg = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: pg, limit: 20 });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (statusFilter)    params.set('status', statusFilter);

      const endpoint = isAdminView ? `/bookings/admin/all?${params}` : `/bookings/my?${params}`;
      const res = await api.get(endpoint);

      setBookings(res.data.data  || []);
      setTotal(   res.data.total || 0);
      setPages(   res.data.pages || 0);
      setPage(pg);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load bookings.');
    } finally { setLoading(false); }
  }, [debouncedSearch, statusFilter, isAdminView]);

  useEffect(() => { loadBookings(1); }, [debouncedSearch, statusFilter]);

  const handleCancel = async (bookingId) => {
    if (!window.confirm('Cancel this booking?')) return;
    setCancelling(bookingId);
    try {
      await api.delete(`/bookings/${bookingId}`);
      toast.success('Booking cancelled.');
      loadBookings(page);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel.');
    } finally { setCancelling(null); }
  };

  return (
    <DashboardLayout>
      <div className="page-header flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="page-title">{isAdminView ? 'All Bookings' : 'My Bookings'}</h1>
          <p className="page-subtitle">{total} booking{total !== 1 ? 's' : ''}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-3 mb-4 flex flex-col sm:flex-row gap-3">
        {isAdminView && (
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input type="text" placeholder="Search by name, event, ref…"
              value={search} onChange={e => { setSearch(e.target.value); }}
              className="input-field pl-9" />
            {search && (
              <button onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="input-field w-auto">
          <option value="">All Statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="cancelled">Cancelled</option>
          <option value="attended">Attended</option>
          <option value="refunded">Refunded</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
          </div>
        ) : bookings.length === 0 ? (
          <div className="py-16 text-center">
            <Ticket className="w-12 h-12 text-slate-200 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">No bookings found.</p>
            {!isAdminView && <p className="text-slate-400 text-sm mt-1">Browse events and book your first ticket!</p>}
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="table-base">
              <thead><tr>
                <th className="th">Ref</th>
                {isAdminView && <th className="th">Attendee</th>}
                <th className="th">Event</th>
                <th className="th">Tickets</th>
                <th className="th">Amount</th>
                <th className="th">Status</th>
                <th className="th">Payment</th>
                <th className="th">Date</th>
                <th className="th">Actions</th>
              </tr></thead>
              <tbody>
                {bookings.map(b => (
                  <tr key={b.booking_id} className="tr-hover">
                    <td className="td font-mono text-xs text-slate-600">{b.booking_ref}</td>
                    {isAdminView && (
                      <td className="td">
                        <p className="font-medium text-slate-800">{b.attendee_name}</p>
                        <p className="text-xs text-slate-400">{b.attendee_email}</p>
                      </td>
                    )}
                    <td className="td max-w-[180px]">
                      <p className="font-medium text-slate-800 truncate">{b.event_title}</p>
                      <p className="text-xs text-slate-400">{b.ticket_type}</p>
                    </td>
                    <td className="td text-center">{b.quantity}</td>
                    <td className="td font-semibold text-slate-900">PKR {Number(b.total_amount).toLocaleString()}</td>
                    <td className="td"><StatusBadge status={b.booking_status} /></td>
                    <td className="td"><StatusBadge status={b.payment_status} /></td>
                    <td className="td text-slate-400 text-xs whitespace-nowrap">
                      {format(new Date(b.booked_at), 'MMM d, yyyy')}
                    </td>
                    <td className="td">
                      {b.booking_status === 'confirmed' && (
                        <button
                          onClick={() => handleCancel(b.booking_id)}
                          disabled={cancelling === b.booking_id}
                          className="text-xs text-red-600 hover:text-red-700 font-medium disabled:opacity-50"
                        >
                          {cancelling === b.booking_id ? 'Cancelling…' : 'Cancel'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <button disabled={page <= 1} onClick={() => loadBookings(page - 1)} className="btn-secondary py-1.5 px-3 text-xs disabled:opacity-40">← Prev</button>
          {Array.from({ length: Math.min(pages, 5) }, (_, i) => (
            <button key={i+1} onClick={() => loadBookings(i+1)}
              className={`w-8 h-8 rounded-lg text-xs font-medium ${i+1===page?'bg-brand-600 text-white':'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`}>
              {i+1}
            </button>
          ))}
          <button disabled={page >= pages} onClick={() => loadBookings(page + 1)} className="btn-secondary py-1.5 px-3 text-xs disabled:opacity-40">Next →</button>
        </div>
      )}
    </DashboardLayout>
  );
}
