import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, Filter, Plus, Calendar, MapPin, Tag, Users,
  ChevronDown, X, SlidersHorizontal, Star,
} from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import api  from '../services/api';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks';
import { format } from 'date-fns';

const StatusBadge = ({ status }) => {
  const m = { published:'badge-green', upcoming:'badge-blue', ongoing:'badge-purple', completed:'badge-gray', cancelled:'badge-red', draft:'badge-yellow' };
  return <span className={`badge ${m[status]||'badge-gray'}`}>{status}</span>;
};

const EventCard = ({ event, onView, isOrganizer, onCancel }) => (
  <div className="card hover:shadow-md transition-shadow duration-200 overflow-hidden flex flex-col">
    {/* Banner */}
    <div className="relative h-44 bg-gradient-to-br from-brand-100 to-slate-200 overflow-hidden">
      {event.banner_url ? (
        <img src={event.banner_url} alt={event.title} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <Calendar className="w-12 h-12 text-brand-300" />
        </div>
      )}
      <div className="absolute top-3 left-3"><StatusBadge status={event.status} /></div>
      <div className="absolute top-3 right-3">
        <span className={`badge text-sm font-semibold ${event.is_free ? 'bg-emerald-500 text-white' : 'bg-white text-slate-800 shadow'}`}>
          {event.is_free ? 'FREE' : `PKR ${Number(event.ticket_price).toLocaleString()}`}
        </span>
      </div>
    </div>

    <div className="p-4 flex flex-col flex-1">
      <span className="badge badge-blue mb-2 self-start">{event.category_name}</span>
      <h3 className="font-semibold text-slate-900 line-clamp-2 leading-snug mb-2">{event.title}</h3>

      <div className="space-y-1.5 text-xs text-slate-500 mb-3">
        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-brand-500 shrink-0" />
          {format(new Date(event.start_datetime), 'MMM d, yyyy · h:mm a')}
        </div>
        <div className="flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          {event.is_online ? 'Online' : `${event.venue_name}, ${event.city}`}
        </div>
        <div className="flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          {event.available_seats} seats left
        </div>
      </div>

      {event.avg_rating > 0 && (
        <div className="flex items-center gap-1 mb-3">
          <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
          <span className="text-xs text-slate-600">{Number(event.avg_rating).toFixed(1)} · {event.review_count} reviews</span>
        </div>
      )}

      <div className="mt-auto flex gap-2">
        <button onClick={() => onView(event.event_id)} className="btn-primary flex-1 justify-center text-xs py-2">
          View Details
        </button>
        {isOrganizer && event.status !== 'cancelled' && (
          <button onClick={() => onCancel(event)} className="btn-danger text-xs py-2 px-3">
            Cancel
          </button>
        )}
      </div>
    </div>
  </div>
);

export default function EventsPage() {
  const { isOrganizer, user } = useAuth();
  const navigate = useNavigate();

  const [events,     setEvents]     = useState([]);
  const [categories, setCategories] = useState([]);
  const [venues,     setVenues]     = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [total,      setTotal]      = useState(0);
  const [pages,      setPages]      = useState(0);
  const [page,       setPage]       = useState(1);
  const [showFilter, setShowFilter] = useState(false);

  const [filters, setFilters] = useState({
    search: '', category: '', is_free: '', is_online: '',
    min_price: '', max_price: '', status: 'published,upcoming,ongoing',
    sort: 'start_datetime', dir: 'asc',
  });

  const debouncedSearch = useDebounce(filters.search, 400);

  // Build active filters (for own organizer events view)
  const fetchParams = useCallback((pg = 1) => {
    const p = new URLSearchParams({ page: pg, limit: 12 });
    if (debouncedSearch) p.set('search', debouncedSearch);
    if (filters.category)  p.set('category',  filters.category);
    if (filters.is_free)   p.set('is_free',    filters.is_free);
    if (filters.is_online) p.set('is_online',  filters.is_online);
    if (filters.min_price) p.set('min_price',  filters.min_price);
    if (filters.max_price) p.set('max_price',  filters.max_price);
    if (filters.status)    p.set('status',     filters.status);
    if (filters.sort)      p.set('sort',       filters.sort);
    if (filters.dir)       p.set('dir',        filters.dir);
    // Show organizer their own events only
    if (isOrganizer && user?.role === 'Organizer') p.set('organizer_id', user.user_id);
    return p.toString();
  }, [debouncedSearch, filters, isOrganizer, user]);

  const loadEvents = useCallback(async (pg = 1) => {
    setLoading(true);
    try {
      const res = await api.get(`/events?${fetchParams(pg)}`);
      setEvents(res.data.data  || []);
      setTotal( res.data.total || 0);
      setPages( res.data.pages || 0);
      setPage(pg);
    } catch { toast.error('Failed to load events.'); }
    finally { setLoading(false); }
  }, [fetchParams]);

  useEffect(() => { loadEvents(1); }, [debouncedSearch, filters.category, filters.is_free, filters.is_online,
    filters.min_price, filters.max_price, filters.status, filters.sort, filters.dir]);

  useEffect(() => {
    api.get('/categories').then(r => setCategories(r.data.data || [])).catch(() => {});
  }, []);

  const setFilter = (key, val) => setFilters(p => ({ ...p, [key]: val }));

  const resetFilters = () => setFilters({
    search: '', category: '', is_free: '', is_online: '',
    min_price: '', max_price: '', status: 'published,upcoming,ongoing',
    sort: 'start_datetime', dir: 'asc',
  });

  const handleCancelEvent = async (event) => {
    if (!window.confirm(`Cancel "${event.title}"? All attendees will be notified.`)) return;
    try {
      await api.patch(`/events/${event.event_id}/cancel`, { reason: 'Cancelled by organizer.' });
      toast.success('Event cancelled.');
      loadEvents(page);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to cancel.'); }
  };

  const activeFilterCount = [filters.category, filters.is_free, filters.is_online, filters.min_price, filters.max_price]
    .filter(Boolean).length;

  return (
    <DashboardLayout>
      <div className="page-header flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="page-title">{isOrganizer && user?.role !== 'Admin' ? 'My Events' : 'Browse Events'}</h1>
          <p className="page-subtitle">{total} event{total !== 1 ? 's' : ''} found</p>
        </div>
        {isOrganizer && (
          <button onClick={() => navigate('/events/create')} className="btn-primary">
            <Plus className="w-4 h-4" /> Create Event
          </button>
        )}
      </div>

      {/* Search + controls bar */}
      <div className="card p-3 mb-4 flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text" placeholder="Search events, organizers…"
            value={filters.search}
            onChange={e => setFilter('search', e.target.value)}
            className="input-field pl-9"
          />
          {filters.search && (
            <button onClick={() => setFilter('search', '')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Sort */}
        <div className="flex items-center gap-2">
          <select value={filters.sort} onChange={e => setFilter('sort', e.target.value)}
            className="input-field w-auto text-xs py-2">
            <option value="start_datetime">Date</option>
            <option value="price">Price</option>
            <option value="name">Name</option>
            <option value="revenue">Revenue</option>
            <option value="bookings">Bookings</option>
          </select>
          <button onClick={() => setFilter('dir', filters.dir === 'asc' ? 'desc' : 'asc')}
            className="btn-secondary py-2 px-3 text-xs">
            {filters.dir === 'asc' ? '↑ Asc' : '↓ Desc'}
          </button>

          <button onClick={() => setShowFilter(p => !p)}
            className={`btn-secondary py-2 px-3 text-xs flex items-center gap-1.5 ${activeFilterCount > 0 ? 'border-brand-500 text-brand-600' : ''}`}>
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
            {activeFilterCount > 0 && (
              <span className="w-5 h-5 bg-brand-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Filter panel */}
      {showFilter && (
        <div className="card p-4 mb-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
            <select value={filters.category} onChange={e => setFilter('category', e.target.value)} className="input-field text-xs py-2">
              <option value="">All Categories</option>
              {categories.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Price Type</label>
            <select value={filters.is_free} onChange={e => setFilter('is_free', e.target.value)} className="input-field text-xs py-2">
              <option value="">Any</option>
              <option value="1">Free</option>
              <option value="0">Paid</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Format</label>
            <select value={filters.is_online} onChange={e => setFilter('is_online', e.target.value)} className="input-field text-xs py-2">
              <option value="">Any</option>
              <option value="1">Online</option>
              <option value="0">In-Person</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Min Price (PKR)</label>
            <input type="number" value={filters.min_price} onChange={e => setFilter('min_price', e.target.value)}
              placeholder="0" className="input-field text-xs py-2" min="0" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Max Price (PKR)</label>
            <input type="number" value={filters.max_price} onChange={e => setFilter('max_price', e.target.value)}
              placeholder="Any" className="input-field text-xs py-2" min="0" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
            <select value={filters.status} onChange={e => setFilter('status', e.target.value)} className="input-field text-xs py-2">
              <option value="published,upcoming,ongoing">Active</option>
              <option value="completed">Completed</option>
              <option value="draft">Draft</option>
              <option value="cancelled">Cancelled</option>
              <option value="all">All</option>
            </select>
          </div>
          <div className="flex items-end">
            <button onClick={resetFilters} className="btn-secondary text-xs py-2 w-full">
              <X className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>
      )}

      {/* Events grid */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
        </div>
      ) : events.length === 0 ? (
        <div className="card p-12 text-center">
          <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 font-medium">No events found.</p>
          <p className="text-slate-400 text-sm mt-1">Try adjusting your filters.</p>
          {isOrganizer && (
            <button onClick={() => navigate('/events/create')} className="btn-primary mt-4">
              <Plus className="w-4 h-4" /> Create an Event
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
            {events.map(e => (
              <EventCard key={e.event_id} event={e}
                onView={id => navigate(`/events/${id}`)}
                isOrganizer={isOrganizer && (user?.role === 'Admin' || e.organizer_id === user?.user_id)}
                onCancel={handleCancelEvent}
              />
            ))}
          </div>

          {/* Pagination */}
          {pages > 1 && (
            <div className="flex items-center justify-center gap-2">
              <button disabled={page <= 1} onClick={() => loadEvents(page - 1)} className="btn-secondary py-1.5 px-3 text-xs disabled:opacity-40">
                ← Prev
              </button>
              {Array.from({ length: Math.min(pages, 7) }, (_, i) => {
                const p = i + 1;
                return (
                  <button key={p} onClick={() => loadEvents(p)}
                    className={`w-8 h-8 rounded-lg text-xs font-medium transition-colors ${
                      p === page ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}>{p}</button>
                );
              })}
              <button disabled={page >= pages} onClick={() => loadEvents(page + 1)} className="btn-secondary py-1.5 px-3 text-xs disabled:opacity-40">
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
