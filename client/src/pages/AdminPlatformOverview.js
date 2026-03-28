import React, { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FaChartLine,
  FaUsers,
  FaList,
  FaBook,
  FaExclamationTriangle,
  FaLock,
} from 'react-icons/fa';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import Navbar from '../components/Navbar';
import api from '../services/api';
import './AdminPages.css';

function initials(name) {
  if (!name || typeof name !== 'string') return '?';
  const p = name.trim().split(/\s+/);
  if (p.length >= 2) return (p[0][0] + p[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function formatRelative(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString();
}

function buildSignupActivity(users) {
  const out = [];
  const now = new Date();
  for (let i = 6; i >= 0; i -= 1) {
    const day = new Date(now);
    day.setDate(day.getDate() - i);
    day.setHours(0, 0, 0, 0);
    const next = new Date(day);
    next.setDate(next.getDate() + 1);
    const label = day.toLocaleDateString(undefined, { weekday: 'short' });
    const signups = users.filter((u) => {
      if (!u.created_at) return false;
      const c = new Date(u.created_at);
      return c >= day && c < next;
    }).length;
    out.push({ label, signups });
  }
  return out;
}

const AdminPlatformOverview = () => {
  const [currentUser, setCurrentUser] = useState(null);
  const [data, setData] = useState({ users: [], applications: [], diaryEntries: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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
        setError(e.response?.data?.error || 'Failed to load overview');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const stats = useMemo(() => {
    const flagged = data.users.filter((u) => u.is_suspicious).length;
    return {
      users: data.users.length,
      applications: data.applications.length,
      diary: data.diaryEntries.length,
      flagged,
    };
  }, [data]);

  const chartData = useMemo(() => buildSignupActivity(data.users), [data.users]);

  const recentSignups = useMemo(() => data.users.slice(0, 5), [data.users]);

  if (currentUser && !currentUser.is_admin) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <>
      <Navbar />
      <div className="admin-page">
        <div className="container">
          <div className="admin-alert-strip">
            <FaLock aria-hidden />
            Admin access only — you are viewing platform-wide data.
          </div>

          <header className="admin-overview-header">
            <motion.h1
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <FaChartLine />
              Platform overview
            </motion.h1>
            <p>Monitor signups, applications, and diary usage across the platform.</p>
          </header>

          {error && (
            <div className="admin-error" role="alert">
              {error}
            </div>
          )}

          {loading ? (
            <div className="admin-loading">
              <div className="admin-spinner" aria-hidden />
              <span>Loading overview…</span>
            </div>
          ) : (
            <>
              <div className="admin-stats">
                <div className="admin-stat">
                  <div className="admin-stat-icon admin-stat-icon--users" aria-hidden>
                    <FaUsers />
                  </div>
                  <div>
                    <div className="admin-stat-value">{stats.users}</div>
                    <div className="admin-stat-label">Registered users</div>
                  </div>
                </div>
                <div className="admin-stat">
                  <div className="admin-stat-icon admin-stat-icon--apps" aria-hidden>
                    <FaList />
                  </div>
                  <div>
                    <div className="admin-stat-value">{stats.applications}</div>
                    <div className="admin-stat-label">Internship applications</div>
                  </div>
                </div>
                <div className="admin-stat">
                  <div className="admin-stat-icon admin-stat-icon--diary" aria-hidden>
                    <FaBook />
                  </div>
                  <div>
                    <div className="admin-stat-value">{stats.diary}</div>
                    <div className="admin-stat-label">Diary entries</div>
                  </div>
                </div>
                <div className="admin-stat">
                  <div className="admin-stat-icon admin-stat-icon--flag" aria-hidden>
                    <FaExclamationTriangle />
                  </div>
                  <div>
                    <div className="admin-stat-value">{stats.flagged}</div>
                    <div className="admin-stat-label">Flagged accounts</div>
                  </div>
                </div>
              </div>

              <div className="admin-overview-grid">
                <motion.div
                  className="admin-chart-panel"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 }}
                >
                  <h3>New registrations (last 7 days)</h3>
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#64748b" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#64748b" />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 12,
                          border: '1px solid #e2e8f0',
                          boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                        }}
                        formatter={(value) => [`${value}`, 'Signups']}
                      />
                      <Bar dataKey="signups" fill="#8b5cf6" radius={[8, 8, 0, 0]} maxBarSize={48} />
                    </BarChart>
                  </ResponsiveContainer>
                </motion.div>

                <motion.div
                  className="admin-side-panel"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                >
                  <h3>Recent signups</h3>
                  {recentSignups.length === 0 ? (
                    <p className="admin-app-empty">No users yet.</p>
                  ) : (
                    recentSignups.map((u) => (
                      <div key={u.id} className="admin-signup-row">
                        <div className="admin-avatar">{initials(u.full_name)}</div>
                        <div className="admin-signup-meta">
                          <strong>{u.full_name}</strong>
                          <span>{u.email}</span>
                        </div>
                        <span className="admin-signup-badge">Active</span>
                        <span className="admin-cell-muted" style={{ fontSize: 12 }}>
                          {formatRelative(u.created_at)}
                        </span>
                      </div>
                    ))
                  )}
                </motion.div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default AdminPlatformOverview;
