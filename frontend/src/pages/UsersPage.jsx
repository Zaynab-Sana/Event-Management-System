import React, { useEffect, useState, useCallback } from 'react';
import { Search, UserCheck, UserX, X, Users } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import api  from '../services/api';
import toast from 'react-hot-toast';
import { useDebounce } from '../hooks';
import { format } from 'date-fns';

const RoleBadge = ({ role }) => {
  const m = { Admin: 'badge-purple', Organizer: 'badge-blue', Attendee: 'badge-green' };
  return <span className={`badge ${m[role] || 'badge-gray'}`}>{role}</span>;
};

export default function UsersPage() {
  const [users,   setUsers]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [total,   setTotal]   = useState(0);
  const [pages,   setPages]   = useState(0);
  const [page,    setPage]    = useState(1);
  const [search,  setSearch]  = useState('');
  const [role,    setRole]    = useState('');
  const [toggling, setToggling] = useState(null);

  const debouncedSearch = useDebounce(search, 400);

  const loadUsers = useCallback(async (pg = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: pg, limit: 20 });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (role)            params.set('role',   role);
      const res = await api.get(`/admin/users?${params}`);
      setUsers(res.data.data  || []);
      setTotal(res.data.total || 0);
      setPages(res.data.pages || 0);
      setPage(pg);
    } catch { toast.error('Failed to load users.'); }
    finally { setLoading(false); }
  }, [debouncedSearch, role]);

  useEffect(() => { loadUsers(1); }, [debouncedSearch, role]);

  const handleToggle = async (userId, isActive) => {
    setToggling(userId);
    try {
      await api.patch(`/admin/users/${userId}/toggle`);
      toast.success(`User ${isActive ? 'deactivated' : 'activated'}.`);
      setUsers(prev => prev.map(u => u.user_id === userId ? { ...u, is_active: !u.is_active } : u));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed.');
    } finally { setToggling(null); }
  };

  return (
    <DashboardLayout>
      <div className="page-header flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-subtitle">{total} registered user{total !== 1 ? 's' : ''}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-3 mb-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input type="text" placeholder="Search by name or email…"
            value={search} onChange={e => setSearch(e.target.value)}
            className="input-field pl-9" />
          {search && (
            <button onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <select value={role} onChange={e => setRole(e.target.value)} className="input-field w-auto">
          <option value="">All Roles</option>
          <option value="Admin">Admin</option>
          <option value="Organizer">Organizer</option>
          <option value="Attendee">Attendee</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
          </div>
        ) : users.length === 0 ? (
          <div className="py-16 text-center">
            <Users className="w-12 h-12 text-slate-200 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">No users found.</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="table-base">
              <thead><tr>
                <th className="th">User</th>
                <th className="th">Role</th>
                <th className="th">Phone</th>
                <th className="th">Bookings</th>
                <th className="th">Total Spent</th>
                <th className="th">Joined</th>
                <th className="th">Status</th>
                <th className="th">Actions</th>
              </tr></thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.user_id} className="tr-hover">
                    <td className="td">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-brand-100 text-brand-700 font-semibold text-sm flex items-center justify-center shrink-0">
                          {u.full_name?.[0]?.toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-800 truncate">{u.full_name}</p>
                          <p className="text-xs text-slate-400 truncate max-w-[180px]">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="td"><RoleBadge role={u.role_name} /></td>
                    <td className="td text-slate-500 text-sm">{u.phone || '—'}</td>
                    <td className="td text-center font-medium text-slate-700">{u.total_bookings}</td>
                    <td className="td font-medium text-slate-700">
                      {u.total_spent > 0 ? `PKR ${Number(u.total_spent).toLocaleString()}` : '—'}
                    </td>
                    <td className="td text-slate-400 text-xs whitespace-nowrap">
                      {format(new Date(u.created_at), 'MMM d, yyyy')}
                    </td>
                    <td className="td">
                      <span className={`badge ${u.is_active ? 'badge-green' : 'badge-red'}`}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="td">
                      <button
                        onClick={() => handleToggle(u.user_id, u.is_active)}
                        disabled={toggling === u.user_id}
                        className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors disabled:opacity-50 ${
                          u.is_active
                            ? 'text-red-600 bg-red-50 hover:bg-red-100'
                            : 'text-brand-600 bg-brand-50 hover:bg-brand-100'
                        }`}
                      >
                        {toggling === u.user_id ? (
                          <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        ) : u.is_active ? (
                          <><UserX className="w-3.5 h-3.5" /> Deactivate</>
                        ) : (
                          <><UserCheck className="w-3.5 h-3.5" /> Activate</>
                        )}
                      </button>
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
          <button disabled={page <= 1} onClick={() => loadUsers(page - 1)}
            className="btn-secondary py-1.5 px-3 text-xs disabled:opacity-40">← Prev</button>
          {Array.from({ length: Math.min(pages, 5) }, (_, i) => (
            <button key={i+1} onClick={() => loadUsers(i+1)}
              className={`w-8 h-8 rounded-lg text-xs font-medium ${
                i+1 === page ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}>{i+1}</button>
          ))}
          <button disabled={page >= pages} onClick={() => loadUsers(page + 1)}
            className="btn-secondary py-1.5 px-3 text-xs disabled:opacity-40">Next →</button>
        </div>
      )}
    </DashboardLayout>
  );
}
