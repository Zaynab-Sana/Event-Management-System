import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../services/api';

// ── Debounce any value ───────────────────────────────────────
export const useDebounce = (value, delay = 400) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
};

// ── Notifications with auto-refresh ─────────────────────────
export const useNotifications = (pollInterval = 60000) => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount,   setUnreadCount]   = useState(0);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data    || []);
      setUnreadCount(  res.data.unread_count || 0);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, []);

  const markRead = useCallback(async (id) => {
    await api.patch(`/notifications/${id}/read`);
    setNotifications(prev => prev.map(n => n.notification_id === id ? { ...n, is_read: true } : n));
    setUnreadCount(prev => Math.max(0, prev - 1));
  }, []);

  const markAllRead = useCallback(async () => {
    await api.patch('/notifications/read-all');
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    setUnreadCount(0);
  }, []);

  useEffect(() => {
    fetch();
    timerRef.current = setInterval(fetch, pollInterval);
    return () => clearInterval(timerRef.current);
  }, [fetch, pollInterval]);

  return { notifications, unreadCount, loading, fetch, markRead, markAllRead };
};

// ── Paginated data fetcher ───────────────────────────────────
export const usePaginated = (fetchFn, deps = []) => {
  const [data,    setData]    = useState([]);
  const [total,   setTotal]   = useState(0);
  const [pages,   setPages]   = useState(0);
  const [page,    setPage]    = useState(1);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  const load = useCallback(async (pg = page) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchFn(pg);
      setData(  res.data.data  || res.data || []);
      setTotal( res.data.total || 0);
      setPages( res.data.pages || 0);
      setPage(pg);
    } catch (err) {
      setError(err.message || 'Failed to load data.');
    } finally { setLoading(false); }
  }, [fetchFn, page]);

  useEffect(() => { load(1); }, deps); // eslint-disable-line

  return { data, total, pages, page, loading, error, load, setPage: (p) => load(p) };
};
