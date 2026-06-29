import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api  from '../services/api';
import toast from 'react-hot-toast';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // ── Rehydrate from localStorage on mount ──────────────────
  useEffect(() => {
    const token = localStorage.getItem('token');
    const saved = localStorage.getItem('user');
    if (token && saved) {
      try {
        setUser(JSON.parse(saved));
        // Silently verify token is still valid
        api.get('/auth/me')
          .then(res => {
            const fresh = res.data.user;
            setUser(fresh);
            localStorage.setItem('user', JSON.stringify(fresh));
          })
          .catch(() => {
            // Token invalid — clear everything
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            setUser(null);
          })
          .finally(() => setLoading(false));
      } catch {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setLoading(false);
      }
    } else {
      setLoading(false);
    }
  }, []);

  // ── Login ──────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    const res  = await api.post('/auth/login', { email, password });
    const { token, user: userData } = res.data;
    localStorage.setItem('token', token);
    localStorage.setItem('user',  JSON.stringify(userData));
    setUser(userData);

    // Role-based redirect
    const dest = {
      Admin:     '/admin/dashboard',
      Organizer: '/organizer/dashboard',
      Attendee:  '/events',
    }[userData.role] || '/events';

    navigate(dest, { replace: true });
    toast.success(`Welcome back, ${userData.full_name.split(' ')[0]}!`);
    return userData;
  }, [navigate]);

  // ── Register ───────────────────────────────────────────────
  const register = useCallback(async (data) => {
    const res  = await api.post('/auth/register', data);
    const { token, user: userData } = res.data;
    localStorage.setItem('token', token);
    localStorage.setItem('user',  JSON.stringify(userData));
    setUser(userData);
    navigate('/events', { replace: true });
    toast.success('Account created! Welcome to EventHub.');
    return userData;
  }, [navigate]);

  // ── Logout — FIXED: clears all state and redirects ─────────
  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    navigate('/login', { replace: true });
    toast.success('Logged out successfully.');
  }, [navigate]);

  // ── Update local user state (after profile edit) ──────────
  const refreshUser = useCallback(async () => {
    try {
      const res  = await api.get('/auth/me');
      const fresh = res.data.user;
      setUser(fresh);
      localStorage.setItem('user', JSON.stringify(fresh));
      return fresh;
    } catch { /* token expired — interceptor handles */ }
  }, []);

  const isAdmin     = user?.role === 'Admin';
  const isOrganizer = user?.role === 'Organizer' || user?.role === 'Admin';
  const isLoggedIn  = !!user;

  return (
    <AuthContext.Provider value={{
      user, loading, isAdmin, isOrganizer, isLoggedIn,
      login, register, logout, refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
