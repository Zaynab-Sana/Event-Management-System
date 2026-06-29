import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

// Pages
import LoginPage          from './pages/LoginPage';
import RegisterPage       from './pages/RegisterPage';
import EventsPage         from './pages/EventsPage';
import EventDetailPage    from './pages/EventDetailPage';
import CreateEventPage    from './pages/CreateEventPage';
import EditEventPage      from './pages/EditEventPage';
import AdminDashboard     from './pages/AdminDashboard';
import OrganizerDashboard from './pages/OrganizerDashboard';
import BookingsPage       from './pages/BookingsPage';
import ReportsPage        from './pages/ReportsPage';
import ProfilePage        from './pages/ProfilePage';
import UsersPage          from './pages/UsersPage';
import NotFoundPage       from './pages/NotFoundPage';

// ── Route Guards ─────────────────────────────────────────────
const ProtectedRoute = ({ children, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user)   return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/unauthorized" replace />;
  return children;
};

const GuestRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (user) {
    const dest = { Admin: '/admin/dashboard', Organizer: '/organizer/dashboard', Attendee: '/events' }[user.role] || '/events';
    return <Navigate to={dest} replace />;
  }
  return children;
};

const FullScreenLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-50">
    <div className="flex flex-col items-center gap-3">
      <div className="w-10 h-10 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
      <p className="text-sm text-slate-500">Loading EventHub…</p>
    </div>
  </div>
);

// ── App ───────────────────────────────────────────────────────
const AppRoutes = () => (
  <Routes>
    {/* Public */}
    <Route path="/login"    element={<GuestRoute><LoginPage    /></GuestRoute>} />
    <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />

    {/* Attendee + above */}
    <Route path="/events"      element={<ProtectedRoute><EventsPage /></ProtectedRoute>} />
    <Route path="/events/:id"  element={<ProtectedRoute><EventDetailPage /></ProtectedRoute>} />
    <Route path="/bookings/my" element={<ProtectedRoute><BookingsPage /></ProtectedRoute>} />
    <Route path="/profile"     element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

    {/* Organizer + Admin */}
    <Route path="/organizer/dashboard" element={
      <ProtectedRoute roles={['Organizer','Admin']}><OrganizerDashboard /></ProtectedRoute>
    } />
    <Route path="/events/create" element={
      <ProtectedRoute roles={['Organizer','Admin']}><CreateEventPage /></ProtectedRoute>
    } />
    <Route path="/events/:id/edit" element={
      <ProtectedRoute roles={['Organizer','Admin']}><EditEventPage /></ProtectedRoute>
    } />
    <Route path="/organizer/bookings" element={
      <ProtectedRoute roles={['Organizer','Admin']}><BookingsPage admin /></ProtectedRoute>
    } />
    <Route path="/organizer/reports" element={
      <ProtectedRoute roles={['Organizer','Admin']}><ReportsPage /></ProtectedRoute>
    } />

    {/* Admin only */}
    <Route path="/admin/dashboard" element={
      <ProtectedRoute roles={['Admin']}><AdminDashboard /></ProtectedRoute>
    } />
    <Route path="/admin/users" element={
      <ProtectedRoute roles={['Admin']}><UsersPage /></ProtectedRoute>
    } />
    <Route path="/admin/bookings" element={
      <ProtectedRoute roles={['Admin']}><BookingsPage admin /></ProtectedRoute>
    } />
    <Route path="/admin/reports" element={
      <ProtectedRoute roles={['Admin']}><ReportsPage /></ProtectedRoute>
    } />

    {/* Redirects */}
    <Route path="/"              element={<Navigate to="/events" replace />} />
    <Route path="/unauthorized"  element={<UnauthorizedPage />} />
    <Route path="*"              element={<NotFoundPage />} />
  </Routes>
);

const UnauthorizedPage = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-50">
    <div className="text-center">
      <p className="text-6xl font-bold text-slate-200">403</p>
      <h1 className="mt-2 text-xl font-semibold text-slate-700">Access Denied</h1>
      <p className="mt-1 text-slate-500">You don't have permission to view this page.</p>
      <a href="/events" className="mt-4 inline-block btn-primary">Go Home</a>
    </div>
  </div>
);

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
