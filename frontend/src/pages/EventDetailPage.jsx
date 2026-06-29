import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Calendar, MapPin, Users, Star, Clock, Ticket, ArrowLeft,
  Share2, Edit, XCircle, CheckCircle, Globe, User,
} from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import api  from '../services/api';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { format, formatDistanceToNow } from 'date-fns';

const StatusBadge = ({ status }) => {
  const m = { published:'badge-green', upcoming:'badge-blue', ongoing:'badge-purple', completed:'badge-gray', cancelled:'badge-red', draft:'badge-yellow' };
  return <span className={`badge ${m[status]||'badge-gray'} text-xs`}>{status}</span>;
};

export default function EventDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isOrganizer } = useAuth();

  const [event,    setEvent]    = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [booking,  setBooking]  = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [qty,      setQty]      = useState(1);
  const [tab,      setTab]      = useState('about'); // about | sessions | reviews

  useEffect(() => {
    api.get(`/events/${id}`)
      .then(res => {
        setEvent(res.data.data);
        if (res.data.data.tickets?.length > 0) setSelectedTicket(res.data.data.tickets[0]);
      })
      .catch(() => toast.error('Event not found.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleBook = async () => {
    if (!selectedTicket) { toast.error('Please select a ticket type.'); return; }
    setBooking(true);
    try {
      const res = await api.post('/bookings', {
        event_id:  event.event_id,
        ticket_id: selectedTicket.ticket_id,
        quantity:  qty,
      });
      toast.success(`Booking confirmed! Ref: ${res.data.data.booking_ref}`);
      // Refresh event to update seat count
      const fresh = await api.get(`/events/${id}`);
      setEvent(fresh.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Booking failed.');
    } finally { setBooking(false); }
  };

  const canBook = event && ['published','upcoming','ongoing'].includes(event.status)
    && event.available_seats > 0
    && user?.role === 'Attendee';

  const isOwner = isOrganizer && (user?.role === 'Admin' || event?.organizer_id === user?.user_id);

  if (loading) return (
    <DashboardLayout>
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
      </div>
    </DashboardLayout>
  );

  if (!event) return (
    <DashboardLayout>
      <div className="text-center py-20">
        <p className="text-slate-400">Event not found.</p>
        <button onClick={() => navigate('/events')} className="btn-primary mt-4">Back to Events</button>
      </div>
    </DashboardLayout>
  );

  const occupancy = Math.round(((event.total_seats - event.available_seats) / event.total_seats) * 100);

  return (
    <DashboardLayout>
      {/* Back */}
      <button onClick={() => navigate('/events')}
        className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-700 mb-4 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Events
      </button>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* ── Left: main content ── */}
        <div className="xl:col-span-2 space-y-5">
          {/* Banner */}
          <div className="card overflow-hidden">
            <div className="relative h-64 bg-gradient-to-br from-brand-100 to-slate-200">
              {event.banner_url ? (
                <img src={event.banner_url} alt={event.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Calendar className="w-20 h-20 text-brand-200" />
                </div>
              )}
              <div className="absolute top-4 left-4 flex gap-2">
                <StatusBadge status={event.status} />
                <span className={`badge font-semibold ${event.is_free ? 'bg-emerald-500 text-white' : 'bg-white text-slate-800 shadow'}`}>
                  {event.is_free ? 'FREE' : `PKR ${Number(event.ticket_price).toLocaleString()}`}
                </span>
              </div>
              {isOwner && (
                <div className="absolute top-4 right-4 flex gap-2">
                  <button onClick={() => navigate(`/events/${id}/edit`)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white rounded-xl text-xs font-medium text-slate-700 shadow hover:bg-slate-50">
                    <Edit className="w-3.5 h-3.5" /> Edit
                  </button>
                </div>
              )}
            </div>

            <div className="p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="badge badge-blue mb-2">{event.category_name}</span>
                  <h1 className="text-2xl font-bold text-slate-900 leading-tight">{event.title}</h1>
                </div>
                {event.avg_rating > 0 && (
                  <div className="flex items-center gap-1.5 shrink-0 bg-amber-50 px-3 py-1.5 rounded-xl">
                    <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                    <span className="text-sm font-semibold text-amber-700">{Number(event.avg_rating).toFixed(1)}</span>
                    <span className="text-xs text-amber-500">({event.review_count})</span>
                  </div>
                )}
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-600">
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-brand-500 shrink-0" />
                  <span>{format(new Date(event.start_datetime), 'EEEE, MMM d, yyyy')}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{format(new Date(event.start_datetime), 'h:mm a')} – {format(new Date(event.end_datetime), 'h:mm a')}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  {event.is_online
                    ? <><Globe className="w-4 h-4 text-blue-400 shrink-0" /><span>Online Event</span></>
                    : <><MapPin className="w-4 h-4 text-slate-400 shrink-0" /><span>{event.venue_name}, {event.city}</span></>
                  }
                </div>
                <div className="flex items-center gap-2.5">
                  <User className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>By {event.organizer_name}</span>
                </div>
              </div>

              {/* Occupancy bar */}
              <div className="mt-5">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                  <span>{event.available_seats} seats remaining</span>
                  <span>{occupancy}% filled</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${
                    occupancy > 80 ? 'bg-red-500' : occupancy > 50 ? 'bg-amber-500' : 'bg-brand-500'
                  }`} style={{ width: `${occupancy}%` }} />
                </div>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="card overflow-hidden">
            <div className="flex border-b border-slate-100">
              {['about', event.sessions?.length > 0 && 'sessions', event.reviews?.length > 0 && 'reviews']
                .filter(Boolean).map(t => (
                <button key={t} onClick={() => setTab(t)}
                  className={`px-5 py-3.5 text-sm font-medium capitalize transition-colors ${
                    tab === t
                      ? 'text-brand-600 border-b-2 border-brand-600 bg-brand-50/50'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}>
                  {t} {t === 'sessions' ? `(${event.sessions.length})` : t === 'reviews' ? `(${event.reviews.length})` : ''}
                </button>
              ))}
            </div>

            <div className="p-6">
              {tab === 'about' && (
                <div className="prose prose-slate max-w-none text-sm leading-relaxed text-slate-600">
                  {event.description
                    ? event.description.split('\n').map((line, i) => <p key={i}>{line}</p>)
                    : <p className="text-slate-400 italic">No description provided.</p>
                  }
                </div>
              )}

              {tab === 'sessions' && (
                <div className="space-y-3">
                  {event.sessions.map(s => (
                    <div key={s.session_id} className="flex gap-4 p-4 bg-slate-50 rounded-xl">
                      <div className="w-1 bg-brand-400 rounded-full shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold text-slate-800">{s.title}</p>
                          <span className="badge badge-blue text-xs shrink-0">{s.duration_minutes} min</span>
                        </div>
                        {s.speaker_name && <p className="text-sm text-brand-600 mt-0.5">🎤 {s.speaker_name}</p>}
                        {s.description  && <p className="text-xs text-slate-500 mt-1">{s.description}</p>}
                        <div className="flex items-center gap-3 mt-2 text-xs text-slate-400">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {format(new Date(s.start_time), 'h:mm a')} – {format(new Date(s.end_time), 'h:mm a')}
                          </span>
                          {s.room && <span className="flex items-center gap-1">📍 {s.room}</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {tab === 'reviews' && (
                <div className="space-y-4">
                  {event.reviews.map(r => (
                    <div key={r.review_id} className="flex gap-3">
                      <div className="w-9 h-9 rounded-full bg-brand-100 text-brand-700 font-semibold text-sm flex items-center justify-center shrink-0">
                        {r.full_name?.[0]}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-slate-800">{r.full_name}</p>
                          <div className="flex">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star key={i} className={`w-3.5 h-3.5 ${i < r.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-200'}`} />
                            ))}
                          </div>
                          <span className="text-xs text-slate-400">{formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}</span>
                        </div>
                        {r.review_text && <p className="text-sm text-slate-600 mt-1">{r.review_text}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Right: booking panel ── */}
        <div className="space-y-5">
          {/* Booking card */}
          <div className="card p-5 sticky top-6">
            <h2 className="text-lg font-bold text-slate-900 mb-4">Get Tickets</h2>

            {event.status === 'cancelled' ? (
              <div className="flex items-center gap-2 p-3 bg-red-50 rounded-xl text-red-700 text-sm">
                <XCircle className="w-4 h-4 shrink-0" /> This event has been cancelled.
              </div>
            ) : event.available_seats === 0 ? (
              <div className="flex items-center gap-2 p-3 bg-amber-50 rounded-xl text-amber-700 text-sm">
                <Ticket className="w-4 h-4 shrink-0" /> Sold out!
              </div>
            ) : (
              <>
                {/* Ticket types */}
                {event.tickets?.length > 0 && (
                  <div className="space-y-2 mb-4">
                    <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Ticket Type</label>
                    {event.tickets.map(t => (
                      <button key={t.ticket_id}
                        onClick={() => setSelectedTicket(t)}
                        className={`w-full flex items-center justify-between p-3 rounded-xl border-2 text-sm transition-all ${
                          selectedTicket?.ticket_id === t.ticket_id
                            ? 'border-brand-500 bg-brand-50'
                            : 'border-slate-100 hover:border-slate-200'
                        }`}
                      >
                        <div className="text-left">
                          <p className="font-semibold text-slate-800">{t.ticket_type}</p>
                          <p className="text-xs text-slate-400">{t.quantity - (t.sold || 0)} left</p>
                        </div>
                        <span className="font-bold text-brand-600">
                          {t.price == 0 ? 'FREE' : `PKR ${Number(t.price).toLocaleString()}`}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Quantity */}
                <div className="mb-4">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2 block">Quantity</label>
                  <div className="flex items-center gap-3">
                    <button onClick={() => setQty(q => Math.max(1, q - 1))}
                      className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 transition-colors">−</button>
                    <span className="w-10 text-center font-semibold text-slate-800">{qty}</span>
                    <button onClick={() => setQty(q => Math.min(10, q + 1))}
                      className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 transition-colors">+</button>
                  </div>
                </div>

                {/* Total */}
                {selectedTicket && (
                  <div className="flex items-center justify-between p-3 bg-brand-50 rounded-xl mb-4">
                    <span className="text-sm text-slate-600">Total</span>
                    <span className="text-lg font-bold text-brand-700">
                      {selectedTicket.price == 0 ? 'FREE' : `PKR ${Number(selectedTicket.price * qty).toLocaleString()}`}
                    </span>
                  </div>
                )}

                {canBook ? (
                  <button onClick={handleBook} disabled={booking} className="btn-primary w-full justify-center py-3">
                    {booking ? (
                      <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Processing…</>
                    ) : (
                      <><CheckCircle className="w-4 h-4" /> Book Now</>
                    )}
                  </button>
                ) : (
                  <div className="text-center">
                    {user?.role !== 'Attendee'
                      ? <p className="text-xs text-slate-400">Only attendees can book tickets.</p>
                      : <p className="text-xs text-slate-400">Booking not available for this event.</p>
                    }
                  </div>
                )}
              </>
            )}

            {/* Quick stats */}
            <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
              {[
                { label: 'Total bookings', value: event.total_bookings },
                { label: 'Seats capacity', value: event.total_seats },
                { label: 'Available seats', value: event.available_seats },
              ].map(item => (
                <div key={item.label} className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">{item.label}</span>
                  <span className="font-semibold text-slate-700">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
