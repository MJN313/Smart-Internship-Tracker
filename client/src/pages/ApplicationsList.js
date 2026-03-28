import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FaPlus, FaSearch, FaEdit, FaTrash, FaFilter, FaBell, FaTimes } from 'react-icons/fa';
import Navbar from '../components/Navbar';
import api from '../services/api';
import { formatReminderForDisplay, utcIsoToDatetimeLocalValue, localDatetimeLocalToUtcIso } from '../utils/datetime';
import './ApplicationsList.css';

const ApplicationsList = () => {
  const [searchParams] = useSearchParams();
  const highlightApplicationId = searchParams.get('applicationId');

  const [applications, setApplications] = useState([]);
  const [filteredApplications, setFilteredApplications] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(true);

  useEffect(() => {
    fetchApplications();
    fetchNotifications();
  }, []);

  useEffect(() => {
    filterApplications();
  }, [applications, statusFilter, searchTerm]);

  useEffect(() => {
    if (!highlightApplicationId) return;
    const t = window.setTimeout(() => {
      const el = document.getElementById(`application-row-${highlightApplicationId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 300);
    return () => window.clearTimeout(t);
  }, [highlightApplicationId, filteredApplications]);

  const fetchApplications = async () => {
    try {
      const response = await api.get('/api/applications');
      setApplications(response.data);
      setFilteredApplications(response.data);
    } catch (error) {
      console.error('Failed to fetch applications:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchNotifications = async () => {
    try {
      const response = await api.get('/api/notifications');
      setNotifications(response.data || []);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    }
  };

  const markAsRead = async (id) => {
    try {
      await api.put(`/api/notifications/${id}/read`);
      setNotifications((prev) => prev.filter((notif) => notif.id !== id));
    } catch (error) {
      console.error('Failed to dismiss notification:', error);
    }
  };

  const filterApplications = () => {
    let filtered = applications;

    if (statusFilter !== 'All') {
      filtered = filtered.filter(app => app.status === statusFilter);
    }

    if (searchTerm) {
      filtered = filtered.filter(app =>
        app.company_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        app.role.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredApplications(filtered);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this application?')) {
      try {
        await api.delete(`/api/applications/${id}`);
        setApplications(applications.filter(app => app.id !== id));
      } catch (error) {
        alert('Failed to delete application');
      }
    }
  };

  const handleEdit = (application) => {
    setEditingId(application.id);
    setEditForm({
      company_name: application.company_name,
      role: application.role,
      platform: application.platform,
      application_date: application.application_date,
      deadline_date: application.deadline_date || '',
      status: application.status,
      notes: application.notes || '',
      reminder_id: application.reminder_id != null ? Number(application.reminder_id) : null,
      reminder_datetime_local: utcIsoToDatetimeLocalValue(application.interview_reminder_at),
      reminder_description: application.reminder_description || '',
    });
  };

  const handleUpdate = async (id) => {
    try {
      const appPayload = {
        company_name: editForm.company_name,
        role: editForm.role,
        platform: editForm.platform,
        application_date: editForm.application_date,
        deadline_date: editForm.deadline_date || null,
        status: editForm.status,
        notes: editForm.notes,
      };
      await api.put(`/api/applications/${id}`, appPayload);

      const utcIso = localDatetimeLocalToUtcIso(editForm.reminder_datetime_local);
      const reminderTitle = `${editForm.company_name} - ${editForm.role} Reminder`;

      if (utcIso) {
        if (editForm.reminder_id) {
          await api.put(`/api/reminders/${editForm.reminder_id}`, {
            title: reminderTitle,
            description: editForm.reminder_description || '',
            event_datetime: utcIso,
          });
        } else {
          await api.post('/api/reminders', {
            title: reminderTitle,
            description: editForm.reminder_description || '',
            event_datetime: utcIso,
            application_id: id,
          });
        }
      } else if (editForm.reminder_id) {
        await api.delete(`/api/reminders/${editForm.reminder_id}`);
      }

      await fetchApplications();
      setEditingId(null);
      setEditForm({});
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to update application');
    }
  };

  const getStatusBadgeClass = (status) => {
    if (!status) return 'badge';
    return `badge badge-${String(status).toLowerCase().replace(/\s+/g, '-')}`;
  };

  const formatDateApplied = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
  };

  const formatTimeColumn = (app) => {
    if (app.interview_reminder_at) {
      return formatReminderForDisplay(app.interview_reminder_at);
    }
    if (app.deadline_date) {
      const d = new Date(app.deadline_date);
      if (!Number.isNaN(d.getTime())) {
        return `Deadline ${d.toLocaleDateString()}`;
      }
    }
    return '—';
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="container">
          <div style={{ textAlign: 'center', padding: '40px', color: '#1e293b' }}>
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              style={{ display: 'inline-block', fontSize: '48px' }}
            >
              ⏳
            </motion.div>
            <p style={{ marginTop: '20px', fontSize: '18px' }}>Loading...</p>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="container">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px', flexWrap: 'wrap', gap: '20px' }}>
            <motion.h1
              className="page-title"
              initial={{ x: -50, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
            >
              My Applications
            </motion.h1>
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Link to="/add-internship" className="btn btn-primary">
                <FaPlus style={{ marginRight: '8px' }} />
                Add New
              </Link>
            </motion.div>
          </div>

          <motion.div
            className="applications-notification-bar"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <button
              type="button"
              className="applications-bell-btn"
              onClick={() => setShowNotifications((prev) => !prev)}
            >
              <FaBell />
              <span>Notifications</span>
              {notifications.length > 0 && (
                <span className="applications-notification-count">{notifications.length}</span>
              )}
            </button>
            <p className="applications-notification-help">
              Stay updated with upcoming deadlines and scheduled alerts.
            </p>
          </motion.div>

          <AnimatePresence>
            {showNotifications && (
              <motion.div
                className="applications-notification-panel"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                {notifications.length === 0 ? (
                  <div className="applications-notification-empty">
                    <FaBell />
                    <span>No unread notifications right now.</span>
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div key={notif.id} className="applications-notification-item">
                      <div>
                        <p>{notif.message}</p>
                        <Link
                          to={
                            notif.application_id != null
                              ? `/applications?applicationId=${encodeURIComponent(String(notif.application_id))}`
                              : '/applications'
                          }
                          className="applications-track-link"
                        >
                          Track application
                        </Link>
                      </div>
                      <button
                        type="button"
                        className="applications-dismiss-btn"
                        onClick={() => markAsRead(notif.id)}
                        title="Dismiss"
                      >
                        <FaTimes />
                      </button>
                    </div>
                  ))
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div
            className="card filter-card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            style={{ marginBottom: '20px' }}
          >
            <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: '200px', position: 'relative' }}>
                <FaSearch style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: '#999' }} />
                <input
                  type="text"
                  placeholder="Search by company or role..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '14px 16px 14px 45px',
                    borderRadius: '12px',
                    border: '2px solid #e0e0e0',
                    fontSize: '16px',
                    transition: 'all 0.3s ease'
                  }}
                  onFocus={(e) => e.target.style.borderColor = '#667eea'}
                  onBlur={(e) => e.target.style.borderColor = '#e0e0e0'}
                />
              </div>
              <div style={{ position: 'relative' }}>
                <FaFilter style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: '#999', zIndex: 1 }} />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{
                    padding: '14px 16px 14px 45px',
                    borderRadius: '12px',
                    border: '2px solid #e0e0e0',
                    fontSize: '16px',
                    background: 'white',
                    cursor: 'pointer',
                    minWidth: '180px'
                  }}
                >
                  <option value="All">All Status</option>
                  <option value="Applied">Applied</option>
                  <option value="Shortlisted">Shortlisted</option>
                  <option value="Interview">Interview</option>
                  <option value="Selected">Selected</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
            </div>
          </motion.div>

          <AnimatePresence mode="wait">
            {filteredApplications.length === 0 ? (
              <motion.div
                key="empty"
                className="card"
                style={{ textAlign: 'center', padding: '60px 40px' }}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
              >
                <div style={{ fontSize: '64px', marginBottom: '20px' }}>📋</div>
                <p style={{ fontSize: '18px', color: '#666', marginBottom: '20px' }}>No applications found.</p>
                <Link to="/add-internship" className="btn btn-primary">
                  Add Your First Application
                </Link>
              </motion.div>
            ) : (
              <motion.div
                key="table"
                className="table-container"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <table className="apps-table">
                  <thead>
                    <tr>
                      <th>Company</th>
                      <th>Role</th>
                      <th>Date applied</th>
                      <th>Status</th>
                      <th>Time</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredApplications.map((app, index) => (
                      <motion.tr
                        id={`application-row-${app.id}`}
                        key={app.id}
                        className={
                          highlightApplicationId && String(app.id) === String(highlightApplicationId)
                            ? 'apps-table-row--highlight'
                            : ''
                        }
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                        whileHover={{ backgroundColor: '#f8f9fa' }}
                      >
                        {editingId === app.id ? (
                          <>
                            <td>
                              <input
                                type="text"
                                value={editForm.company_name}
                                onChange={(e) => setEditForm({ ...editForm, company_name: e.target.value })}
                                style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '2px solid #667eea' }}
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                value={editForm.role}
                                onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                                style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '2px solid #667eea' }}
                              />
                            </td>
                            <td>
                              <input
                                type="date"
                                value={editForm.application_date || ''}
                                onChange={(e) => setEditForm({ ...editForm, application_date: e.target.value })}
                                style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '2px solid #667eea' }}
                              />
                            </td>
                            <td>
                              <select
                                value={editForm.status}
                                onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                                style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '2px solid #667eea' }}
                              >
                                <option value="Applied">Applied</option>
                                <option value="Shortlisted">Shortlisted</option>
                                <option value="Interview">Interview</option>
                                <option value="Selected">Selected</option>
                                <option value="Rejected">Rejected</option>
                              </select>
                            </td>
                            <td style={{ minWidth: '220px', verticalAlign: 'top' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                  Scheduled alert (date and time)
                                </label>
                                <input
                                  type="datetime-local"
                                  value={editForm.reminder_datetime_local || ''}
                                  onChange={(e) =>
                                    setEditForm({ ...editForm, reminder_datetime_local: e.target.value })
                                  }
                                  style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '2px solid #667eea', fontSize: '13px' }}
                                />
                                <label style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                  Alert message (optional)
                                </label>
                                <textarea
                                  value={editForm.reminder_description || ''}
                                  onChange={(e) =>
                                    setEditForm({ ...editForm, reminder_description: e.target.value })
                                  }
                                  placeholder="Interview / exam notes (shown in your notification)"
                                  rows={2}
                                  style={{
                                    width: '100%',
                                    padding: '8px',
                                    borderRadius: '6px',
                                    border: '2px solid #e2e8f0',
                                    fontSize: '13px',
                                    resize: 'vertical',
                                  }}
                                />
                                <label style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                  Application deadline (date)
                                </label>
                                <input
                                  type="date"
                                  value={editForm.deadline_date || ''}
                                  onChange={(e) => setEditForm({ ...editForm, deadline_date: e.target.value })}
                                  style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '2px solid #e2e8f0', fontSize: '13px' }}
                                />
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                <motion.button
                                  type="button"
                                  onClick={() => handleUpdate(app.id)}
                                  className="btn btn-success"
                                  style={{ padding: '6px 12px', fontSize: '12px' }}
                                  whileHover={{ scale: 1.05 }}
                                  whileTap={{ scale: 0.95 }}
                                >
                                  Save
                                </motion.button>
                                <motion.button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="btn btn-secondary"
                                  style={{ padding: '6px 12px', fontSize: '12px' }}
                                  whileHover={{ scale: 1.05 }}
                                  whileTap={{ scale: 0.95 }}
                                >
                                  Cancel
                                </motion.button>
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td><strong>{app.company_name}</strong></td>
                            <td>{app.role}</td>
                            <td>{formatDateApplied(app.application_date)}</td>
                            <td>
                              <span className={getStatusBadgeClass(app.status)}>
                                {app.status}
                              </span>
                            </td>
                            <td style={{ fontSize: '14px', color: '#475569' }}>{formatTimeColumn(app)}</td>
                            <td>
                              <div style={{ display: 'flex', gap: '8px' }}>
                                <motion.button
                                  type="button"
                                  onClick={() => handleEdit(app)}
                                  className="btn btn-secondary"
                                  style={{ padding: '6px 12px', fontSize: '12px' }}
                                  whileHover={{ scale: 1.05 }}
                                  whileTap={{ scale: 0.95 }}
                                >
                                  <FaEdit />
                                </motion.button>
                                <motion.button
                                  type="button"
                                  onClick={() => handleDelete(app.id)}
                                  className="btn btn-danger"
                                  style={{ padding: '6px 12px', fontSize: '12px' }}
                                  whileHover={{ scale: 1.05 }}
                                  whileTap={{ scale: 0.95 }}
                                >
                                  <FaTrash />
                                </motion.button>
                              </div>
                            </td>
                          </>
                        )}
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </>
  );
};

export default ApplicationsList;
