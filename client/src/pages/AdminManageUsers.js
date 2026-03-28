import React, { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FaUserShield, FaSearch, FaUsers } from 'react-icons/fa';
import Navbar from '../components/Navbar';
import api from '../services/api';
import './AdminPages.css';

const getStatusBadgeClass = (status) => {
  if (!status) return 'badge';
  return `badge badge-${String(status).toLowerCase().replace(/\s+/g, '-')}`;
};

function initials(name) {
  if (!name || typeof name !== 'string') return '?';
  const p = name.trim().split(/\s+/);
  if (p.length >= 2) return (p[0][0] + p[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function formatJoined(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString();
}

const AdminManageUsers = () => {
  const [currentUser, setCurrentUser] = useState(null);
  const [data, setData] = useState({ users: [], applications: [], diaryEntries: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/api/profile');
        setCurrentUser(res.data);
      } catch (e) {
        setCurrentUser(null);
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/api/admin/overview');
        setData(res.data);
      } catch (e) {
        setError(e.response?.data?.error || 'Failed to load users');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const appsByUser = useMemo(() => {
    const map = {};
    data.applications.forEach((app) => {
      const uid = app.user_id;
      if (!map[uid]) map[uid] = [];
      map[uid].push(app);
    });
    return map;
  }, [data.applications]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.users;
    return data.users.filter(
      (u) =>
        (u.full_name && u.full_name.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q))
    );
  }, [data.users, search]);

  const toggleSuspicious = async (userId, isSuspicious) => {
    try {
      await api.put(`/api/admin/users/${userId}/suspicious`, { is_suspicious: isSuspicious });
      setData((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, is_suspicious: isSuspicious } : u)),
      }));
    } catch (e) {
      alert('Failed to update suspicious flag');
    }
  };

  const deleteUser = async (userId) => {
    if (!window.confirm('Are you sure you want to delete this user permanently?')) {
      return;
    }
    try {
      await api.delete(`/api/admin/users/${userId}`);
      setData((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== userId),
      }));
      alert('User deleted successfully');
    } catch (e) {
      alert(e.response?.data?.error || 'Failed to delete user');
    }
  };

  const approveUser = async (userId, role) => {
    try {
      await api.put(`/api/admin/users/${userId}/approve`, { role });
      setData((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId
            ? { ...u, registration_status: 'approved', is_admin: role === 'admin' }
            : u
        ),
      }));
    } catch (e) {
      alert(e.response?.data?.error || 'Failed to approve user');
    }
  };

  const rejectUser = async (userId) => {
    if (!window.confirm('Reject this registration? They will not be able to log in.')) {
      return;
    }
    try {
      await api.put(`/api/admin/users/${userId}/reject`);
      setData((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, registration_status: 'rejected', is_admin: false } : u
        ),
      }));
    } catch (e) {
      alert(e.response?.data?.error || 'Failed to reject user');
    }
  };

  const regLabel = (u) => (u.registration_status || 'approved').toLowerCase();

  if (currentUser && !currentUser.is_admin) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <>
      <Navbar />
      <div className="admin-page">
        <div className="container">
          <div className="admin-alert-strip">
            <FaUserShield aria-hidden />
            Admin access only — manage accounts and moderation flags.
          </div>

          <div className="admin-manage-header">
            <h1>
              <FaUserShield />
              Manage users
            </h1>
            <p>View user information, application activity, and platform access.</p>
            <div className="admin-search">
              <FaSearch aria-hidden />
              <input
                type="search"
                placeholder="Search users by name or email…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search users"
              />
            </div>
          </div>

          {error && (
            <div className="admin-error" role="alert">
              {error}
            </div>
          )}

          {loading ? (
            <div className="admin-loading">
              <div className="admin-spinner" aria-hidden />
              <span>Loading users…</span>
            </div>
          ) : (
            <motion.section
              className="admin-panel"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="admin-panel-head">
                <h2>
                  <FaUsers className="admin-panel-head-icon" />
                  Users
                </h2>
                <span className="admin-panel-meta">
                  {filteredUsers.length} shown
                  {search.trim() ? ` of ${data.users.length}` : ''}
                </span>
              </div>
              {filteredUsers.length === 0 ? (
                <div className="admin-empty">
                  <strong>No users match</strong>
                  Try a different search or clear the filter.
                </div>
              ) : (
                <div className="admin-table-scroll">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Applications</th>
                        <th>Joined</th>
                        <th>Registration</th>
                        <th>Access</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((user) => {
                        const apps = appsByUser[user.id] || [];
                        return (
                          <tr key={user.id}>
                            <td>
                              <div className="admin-user-cell">
                                <div className="admin-avatar">{initials(user.full_name)}</div>
                                <div>
                                  <strong>{user.full_name}</strong>
                                  <span>{user.email}</span>
                                </div>
                              </div>
                            </td>
                            <td>
                              {apps.length === 0 ? (
                                <span className="admin-app-empty">None yet</span>
                              ) : (
                                <div className="admin-app-nest">
                                  {apps.slice(0, 6).map((app) => (
                                    <div key={app.id} className="admin-app-chip">
                                      <strong>{app.company_name}</strong>
                                      <span className="muted">{app.role}</span>
                                      <span className={getStatusBadgeClass(app.status)}>{app.status}</span>
                                    </div>
                                  ))}
                                  {apps.length > 6 && (
                                    <span className="admin-cell-muted">
                                      +{apps.length - 6} more
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="admin-cell-muted">{formatJoined(user.created_at)}</td>
                            <td>
                              <span
                                className={`admin-pill ${
                                  regLabel(user) === 'pending'
                                    ? 'admin-pill--pending'
                                    : regLabel(user) === 'rejected'
                                      ? 'admin-pill--rejected'
                                      : 'admin-pill--yes'
                                }`}
                              >
                                {regLabel(user) === 'pending'
                                  ? 'Pending'
                                  : regLabel(user) === 'rejected'
                                    ? 'Rejected'
                                    : 'Approved'}
                              </span>
                            </td>
                            <td>
                              {regLabel(user) === 'approved' ? (
                                <span className="admin-pill admin-pill--no">
                                  {user.is_admin ? 'Admin' : 'Student'}
                                </span>
                              ) : (
                                <span className="admin-cell-muted">—</span>
                              )}
                            </td>
                            <td>
                              <div className="admin-actions">
                                {regLabel(user) === 'pending' && (
                                  <>
                                    <button
                                      type="button"
                                      className="admin-btn admin-btn--outline"
                                      onClick={() => approveUser(user.id, 'student')}
                                    >
                                      Approve as student
                                    </button>
                                    <button
                                      type="button"
                                      className="admin-btn admin-btn--outline"
                                      onClick={() => approveUser(user.id, 'admin')}
                                    >
                                      Approve as admin
                                    </button>
                                    <button
                                      type="button"
                                      className="admin-btn admin-btn--danger"
                                      onClick={() => rejectUser(user.id)}
                                    >
                                      Reject
                                    </button>
                                  </>
                                )}
                                {regLabel(user) === 'approved' && (
                                  <>
                                    <button
                                      type="button"
                                      className="admin-btn admin-btn--outline"
                                      onClick={() => approveUser(user.id, 'student')}
                                      disabled={currentUser?.id === user.id}
                                    >
                                      Set student
                                    </button>
                                    <button
                                      type="button"
                                      className="admin-btn admin-btn--outline"
                                      onClick={() => approveUser(user.id, 'admin')}
                                      disabled={currentUser?.id === user.id}
                                    >
                                      Set admin
                                    </button>
                                  </>
                                )}
                                {regLabel(user) === 'rejected' && (
                                  <button
                                    type="button"
                                    className="admin-btn admin-btn--outline"
                                    onClick={() => approveUser(user.id, 'student')}
                                  >
                                    Approve as student
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--amber"
                                  onClick={() => toggleSuspicious(user.id, !user.is_suspicious)}
                                >
                                  {user.is_suspicious ? 'Clear flag' : 'Flag'}
                                </button>
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--danger"
                                  onClick={() => deleteUser(user.id)}
                                  disabled={currentUser?.id === user.id}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </motion.section>
          )}
        </div>
      </div>
    </>
  );
};

export default AdminManageUsers;
