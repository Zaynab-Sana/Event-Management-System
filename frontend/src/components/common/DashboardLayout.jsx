import React, { useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Calendar, Users, BookOpen, BarChart3,
  Bell, Search, ChevronDown, LogOut, User, Settings,
  Menu, X, Plus, Home, Ticket,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications, useDebounce } from '../../hooks';
import api from '../../services/api';
import { formatDistanceToNow } from 'date-fns';

// ── Nav definitions ──────────────────────────────────────────
const adminNav = [
  { label: 'Dashboard',    icon: LayoutDashboard, to: '/admin/dashboard'  },
  { label: 'Events',       icon: Calendar,        to: '/events'           },
  { label: 'Bookings',     icon: Ticket,          to: '/admin/bookings'   },
  { label: 'Users',        icon: Users,           to: '/admin/users'      },
  { label: 'Reports',      icon: BarChart3,       to: '/admin/reports'    },
];

const organizerNav = [
  { label: 'Dashboard',    icon: LayoutDashboard, to: '/organizer/dashboard' },
  { label: 'My Events',    icon: Calendar,        to: '/events'              },
  { label: 'Bookings',     icon: Ticket,          to: '/organizer/bookings'  },
  { label: 'Reports',      icon: BarChart3,       to: '/organizer/reports'   },
];

const attendeeNav = [
  { label: 'Browse Events', icon: Home,     to: '/events'      },
  { label: 'My Bookings',   icon: BookOpen, to: '/bookings/my' },
];

export default function DashboardLayout({ children }) {
  const { user, logout, isAdmin, isOrganizer } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searchOpen, setSearchOpen]   = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen,   setNotifOpen]   = useState(false);
  const searchRef  = useRef(null);
  const profileRef = useRef(null);
  const notifRef   = useRef(null);
  const navigate   = useNavigate();

  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const debouncedSearch = useDebounce(searchQuery, 350);

  // Pick nav
  const nav = isAdmin ? adminNav : isOrganizer ? organizerNav : attendeeNav;

  // Search API
  useEffect(() => {
    if (!debouncedSearch.trim() || debouncedSearch.length < 2) {
      setSearchResults(null); return;
    }
    api.get(`/search?q=${encodeURIComponent(debouncedSearch)}`)
      .then(res => setSearchResults(res.data.data))
      .catch(() => setSearchResults(null));
  }, [debouncedSearch]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (!searchRef.current?.contains(e.target))  { setSearchOpen(false); setSearchResults(null); setSearchQuery(''); }
      if (!profileRef.current?.contains(e.target)) setProfileOpen(false);
      if (!notifRef.current?.contains(e.target))   setNotifOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLogout = () => { setProfileOpen(false); logout(); };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* ── Mobile overlay ── */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-20 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ══ SIDEBAR ═════════════════════════════════════════ */}
      <aside className={`
        fixed inset-y-0 left-0 z-30 w-64 bg-sidebar flex flex-col
        transform transition-transform duration-300 ease-in-out
        lg:relative lg:translate-x-0
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Logo */}
        <div className="flex items-center justify-between px-6 h-16 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center">
              <Calendar className="w-4 h-4 text-white" />
            </div>
            <span className="text-white font-bold text-lg tracking-tight">EventHub</span>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-white/60 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User mini-card */}
        <div className="px-4 py-4 border-b border-white/10">
          <div className="flex items-center gap-3 px-2 py-2 rounded-xl bg-white/5">
            <div className="w-9 h-9 rounded-full bg-brand-500 flex items-center justify-center shrink-0">
              {user?.avatar_url
                ? <img src={user.avatar_url} alt="" className="w-9 h-9 rounded-full object-cover" />
                : <span className="text-white text-sm font-semibold">{user?.full_name?.[0]?.toUpperCase()}</span>
              }
            </div>
            <div className="min-w-0">
              <p className="text-white text-sm font-medium truncate">{user?.full_name}</p>
              <p className="text-white/50 text-xs">{user?.role}</p>
            </div>
          </div>
        </div>

        {/* Nav links */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {nav.map(({ label, icon: Icon, to }) => (
            <NavLink
              key={to} to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`
              }
            >
              <Icon className="w-4.5 h-4.5 shrink-0" size={18} />
              {label}
            </NavLink>
          ))}

          {/* Quick create for organizers */}
          {isOrganizer && (
            <button
              onClick={() => { setSidebarOpen(false); navigate('/events/create'); }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
                         text-white/70 hover:text-white hover:bg-white/10 transition-all duration-150 mt-2"
            >
              <Plus size={18} className="shrink-0" />
              Create Event
            </button>
          )}
        </nav>

        {/* Bottom logout */}
        <div className="px-3 pb-4 border-t border-white/10 pt-3">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
                       text-white/70 hover:text-red-400 hover:bg-red-500/10 transition-all duration-150"
          >
            <LogOut size={18} className="shrink-0" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* ══ MAIN AREA ═══════════════════════════════════════ */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* ── TOPBAR ─────────────────────────────────────── */}
        <header className="h-16 bg-white border-b border-slate-100 flex items-center px-4 lg:px-6 gap-4 shrink-0 z-10">
          {/* Mobile hamburger */}
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-slate-500 hover:text-slate-700">
            <Menu className="w-5 h-5" />
          </button>

          {/* Search */}
          <div ref={searchRef} className="relative flex-1 max-w-md">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search events…"
                value={searchQuery}
                onChange={e => { setSearchQuery(e.target.value); setSearchOpen(true); }}
                onFocus={() => setSearchOpen(true)}
                className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl
                           focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white focus:border-transparent"
              />
            </div>

            {/* Search results dropdown */}
            {searchOpen && searchResults && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-100 rounded-xl shadow-lg overflow-hidden z-50">
                {searchResults.events?.length === 0 && searchResults.users?.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-slate-500">No results found.</p>
                ) : (
                  <>
                    {searchResults.events?.length > 0 && (
                      <div>
                        <p className="px-4 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wide bg-slate-50">Events</p>
                        {searchResults.events.map(e => (
                          <button
                            key={e.event_id}
                            onClick={() => { navigate(`/events/${e.event_id}`); setSearchOpen(false); setSearchQuery(''); }}
                            className="w-full flex items-start gap-3 px-4 py-2.5 hover:bg-slate-50 text-left"
                          >
                            <Calendar className="w-4 h-4 text-brand-500 mt-0.5 shrink-0" />
                            <div>
                              <p className="text-sm font-medium text-slate-800">{e.title}</p>
                              <p className="text-xs text-slate-500">{e.category_name} · {e.city}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                    {isAdmin && searchResults.users?.length > 0 && (
                      <div>
                        <p className="px-4 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wide bg-slate-50">Users</p>
                        {searchResults.users.map(u => (
                          <button
                            key={u.user_id}
                            onClick={() => { navigate('/admin/users'); setSearchOpen(false); setSearchQuery(''); }}
                            className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 text-left"
                          >
                            <div className="w-7 h-7 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 text-xs font-semibold shrink-0">
                              {u.full_name?.[0]}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-slate-800">{u.full_name}</p>
                              <p className="text-xs text-slate-500">{u.email}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                onClick={() => setNotifOpen(p => !p)}
                className="relative p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold
                                   rounded-full flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-slate-100 rounded-2xl shadow-xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                    <h3 className="font-semibold text-slate-800 text-sm">Notifications</h3>
                    {unreadCount > 0 && (
                      <button onClick={markAllRead} className="text-xs text-brand-600 hover:text-brand-700 font-medium">
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-50">
                    {notifications.length === 0 ? (
                      <p className="py-8 text-center text-sm text-slate-400">No notifications</p>
                    ) : notifications.map(n => (
                      <button
                        key={n.notification_id}
                        onClick={() => markRead(n.notification_id)}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${!n.is_read ? 'bg-brand-50/50' : ''}`}
                      >
                        <div className="flex items-start gap-2">
                          {!n.is_read && <span className="w-2 h-2 bg-brand-500 rounded-full mt-1.5 shrink-0" />}
                          <div className={!n.is_read ? '' : 'pl-4'}>
                            <p className="text-sm font-medium text-slate-800">{n.title}</p>
                            <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{n.message}</p>
                            <p className="text-xs text-slate-400 mt-1">
                              {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile dropdown */}
            <div ref={profileRef} className="relative">
              <button
                onClick={() => setProfileOpen(p => !p)}
                className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-brand-500 flex items-center justify-center">
                  {user?.avatar_url
                    ? <img src={user.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover" />
                    : <span className="text-white text-xs font-semibold">{user?.full_name?.[0]?.toUpperCase()}</span>
                  }
                </div>
                <span className="hidden md:block text-sm font-medium text-slate-700 max-w-[120px] truncate">
                  {user?.full_name}
                </span>
                <ChevronDown className="w-4 h-4 text-slate-400 hidden md:block" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-full mt-2 w-52 bg-white border border-slate-100 rounded-2xl shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100">
                    <p className="text-sm font-semibold text-slate-800 truncate">{user?.full_name}</p>
                    <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                    <span className="mt-1 badge badge-green">{user?.role}</span>
                  </div>
                  <div className="py-1">
                    <button onClick={() => { navigate('/profile'); setProfileOpen(false); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50">
                      <User className="w-4 h-4" /> My Profile
                    </button>
                    <button onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50">
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ── Page content ──────────────────────────────── */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
