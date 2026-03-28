import React, { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FaBell, FaSearch, FaUserShield, FaCalendarCheck, FaPaperPlane } from 'react-icons/fa';
import Navbar from '../components/Navbar';
import api from '../services/api';
import './AdminPages.css';

function formatDt(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function reminderDeliveryLabel(isSent, status) {
  const s = (status || '').toLowerCase();
  if (s === 'sent') return 'Sent';
  if (s === 'pending') return 'Pending';
  if (isSent === true || isSent === 1) return 'Sent';
  return 'Pending';
}

function isNotifRead(v) {
  return v === true || v === 1 || v === 't';
}

const AdminManageAlerts = () => {
  const [currentUser, setCurrentUser] = useState(null);
  const [data, setData] = useState({ reminders: [], notifications: [] });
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

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/admin/alert-details');
      setData({
        reminders: res.data.reminders || [],
        notifications: res.data.notifications || [],
      });
      setError('');
    } catch (e) {
      setError(e.response?.data?.error || 'Failed to load alert details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredReminders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.reminders;
    return data.reminders.filter(
      (r) =>
        (r.user_name && r.user_name.toLowerCase().includes(q)) ||
        (r.user_email && r.user_email.toLowerCase().includes(q)) ||
        (r.title && r.title.toLowerCase().includes(q)) ||
        (r.description && String(r.description).toLowerCase().includes(q))
    );
  }, [data.reminders, search]);

  const filteredNotifications = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.notifications;
    return data.notifications.filter(
      (n) =>
        (n.user_name && n.user_name.toLowerCase().includes(q)) ||
        (n.user_email && n.user_email.toLowerCase().includes(q)) ||
        (n.message && n.message.toLowerCase().includes(q))
    );
  }, [data.notifications, search]);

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
            Admin access only — scheduled alerts and delivered notifications across all students.
          </div>

          <div className="admin-manage-header">
            <h1>
              <FaBell style={{ color: '#4f46e5' }} />
              Manage alert message details
            </h1>
            <p>
              Review scheduled reminder times and every in-app notification delivered to students, with user, application,
              and timestamps.
            </p>
            <div className="admin-search">
              <FaSearch aria-hidden />
              <input
                type="search"
                placeholder="Search by user, email, title, or message…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search alerts"
              />
            </div>
            <button type="button" className="btn btn-secondary" onClick={() => load()} disabled={loading} style={{ marginTop: '12px' }}>
              Refresh data
            </button>
          </div>

          {error && (
            <div className="admin-error" role="alert">
              {error}
            </div>
          )}

          {loading ? (
            <div className="admin-loading">
              <div className="admin-spinner" aria-hidden />
              <span>Loading alert details…</span>
            </div>
          ) : (
            <>
              <motion.section
                className="admin-panel"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="admin-panel-head">
                  <h2>
                    <FaCalendarCheck className="admin-panel-head-icon" style={{ color: '#6366f1' }} />
                    Scheduled alerts (reminders)
                  </h2>
                </div>
                <p className="admin-alert-section-hint">
                  Each row is a date/time a student set. <strong>Delivery status</strong> becomes Sent after that time passes
                  and the in-app notification is created.
                </p>
                <div className="admin-table-scroll">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Application</th>
                        <th>Scheduled for</th>
                        <th>Title / notes</th>
                        <th>Delivery status</th>
                        <th>Reminder row created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredReminders.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', color: '#94a3b8' }}>
                            No scheduled alerts.
                          </td>
                        </tr>
                      ) : (
                        filteredReminders.map((r) => (
                          <tr key={`r-${r.id}`}>
                            <td>
                              <div className="admin-user-cell">
                                <div>
                                  <strong>{r.user_name || '—'}</strong>
                                  <span>{r.user_email}</span>
                                </div>
                              </div>
                            </td>
                            <td>
                              {r.application_company ? (
                                <div>
                                  <strong>{r.application_company}</strong>
                                  <span className="muted" style={{ display: 'block', fontSize: '12px', color: '#64748b' }}>
                                    {r.application_role}
                                  </span>
                                </div>
                              ) : (
                                <span style={{ color: '#94a3b8' }}>—</span>
                              )}
                            </td>
                            <td>{formatDt(r.event_datetime)}</td>
                            <td>
                              <strong style={{ display: 'block' }}>{r.title}</strong>
                              {r.description ? (
                                <span style={{ fontSize: '12px', color: '#475569', whiteSpace: 'pre-wrap' }}>
                                  {r.description}
                                </span>
                              ) : null}
                            </td>
                            <td>
                              <span
                                className={`badge ${
                                  reminderDeliveryLabel(r.is_sent, r.status) === 'Sent'
                                    ? 'badge-applied'
                                    : 'badge-shortlisted'
                                }`}
                              >
                                {reminderDeliveryLabel(r.is_sent, r.status)}
                              </span>
                            </td>
                            <td>{formatDt(r.created_at)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </motion.section>

              <motion.section
                className="admin-panel"
                style={{ marginTop: '24px' }}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
              >
                <div className="admin-panel-head">
                  <h2>
                    <FaPaperPlane className="admin-panel-head-icon" style={{ color: '#059669' }} />
                    Delivered in-app notifications
                  </h2>
                </div>
                <p className="admin-alert-section-hint">
                  <strong>Delivered at</strong> is when the server stored the notification (when the scheduled time was
                  reached). Students see these on the Dashboard and in the bell icon.
                </p>
                <div className="admin-table-scroll">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Application</th>
                        <th>Message</th>
                        <th>Type</th>
                        <th>Read?</th>
                        <th>Delivered at</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredNotifications.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', color: '#94a3b8' }}>
                            No notifications delivered yet.
                          </td>
                        </tr>
                      ) : (
                        filteredNotifications.map((n) => (
                          <tr key={`n-${n.id}`}>
                            <td>
                              <div className="admin-user-cell">
                                <div>
                                  <strong>{n.user_name || '—'}</strong>
                                  <span>{n.user_email}</span>
                                </div>
                              </div>
                            </td>
                            <td>
                              {n.application_company ? (
                                <div>
                                  <strong>{n.application_company}</strong>
                                  <span className="muted" style={{ display: 'block', fontSize: '12px', color: '#64748b' }}>
                                    {n.application_role}
                                  </span>
                                </div>
                              ) : (
                                <span style={{ color: '#94a3b8' }}>—</span>
                              )}
                            </td>
                            <td style={{ maxWidth: '280px', whiteSpace: 'pre-wrap', fontSize: '13px' }}>{n.message}</td>
                            <td>
                              <span className="badge badge-interview">{n.type || '—'}</span>
                            </td>
                            <td>{isNotifRead(n.is_read) ? 'Read' : 'Unread'}</td>
                            <td>{formatDt(n.created_at)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </motion.section>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default AdminManageAlerts;
