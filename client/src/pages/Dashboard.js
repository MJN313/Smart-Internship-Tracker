import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FaPlus,
  FaList,
  FaBook,
  FaChartBar,
  FaBell,
  FaCalendarAlt,
  FaCheckCircle,
  FaTimesCircle,
  FaClock,
  FaUserCheck,
  FaExclamationCircle,
} from 'react-icons/fa';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import Navbar from '../components/Navbar';
import api from '../services/api';
import './Dashboard.css';

const Dashboard = () => {
  const [stats, setStats] = useState({
    statusCounts: {},
    total: 0,
    upcomingDeadlines: []
  });
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [showAlertModal, setShowAlertModal] = useState(false);

  const fetchStats = useCallback(async () => {
    try {
      const response = await api.get('/api/applications/stats');
      setStats(response.data);
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const response = await api.get('/api/notifications');
      const next = response.data || [];
      setNotifications((prev) => {
        const prevIds = new Set((prev || []).map((n) => String(n.id)));
        const hasNew = next.some((n) => !prevIds.has(String(n.id)));
        if (hasNew && next.length > 0) {
          setShowAlertModal(true);
        }
        return next;
      });
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    }
  }, []);

  useEffect(() => {
    fetchStats();
    fetchNotifications();
  }, [fetchStats, fetchNotifications]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible') fetchNotifications();
    };
    document.addEventListener('visibilitychange', onVis);
    const t = setInterval(() => fetchNotifications(), 35000);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      clearInterval(t);
    };
  }, [fetchNotifications]);

  const markAsRead = async (id) => {
    try {
      await api.put(`/api/notifications/${id}/read`);
      setNotifications((prev) => prev.filter((n) => String(n.id) !== String(id)));
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  const chartData = [
    { name: 'Applied', value: stats.statusCounts.Applied || 0, color: '#3498db' },
    { name: 'Shortlisted', value: stats.statusCounts.Shortlisted || 0, color: '#f39c12' },
    { name: 'Interview', value: stats.statusCounts.Interview || 0, color: '#9b59b6' },
    { name: 'Selected', value: stats.statusCounts.Selected || 0, color: '#27ae60' },
    { name: 'Rejected', value: stats.statusCounts.Rejected || 0, color: '#e74c3c' }
  ].filter(item => item.value > 0);

  const barChartData = chartData.map(item => ({
    name: item.name,
    count: item.value
  }));

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: { duration: 0.5 }
    }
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

  const trackApplicationPath = (applicationId) =>
    applicationId != null
      ? `/applications?applicationId=${encodeURIComponent(String(applicationId))}`
      : '/applications';

  return (
    <>
      <Navbar />
      <div className="container">
        <AnimatePresence>
          {showAlertModal && notifications.length > 0 && (
            <motion.div
              className="dashboard-alert-overlay"
              role="dialog"
              aria-modal="true"
              aria-labelledby="dashboard-alert-title"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAlertModal(false)}
            >
              <motion.div
                className="dashboard-alert-modal"
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
              >
                <h2 id="dashboard-alert-title" className="dashboard-alert-modal-title">
                  <FaBell style={{ marginRight: '10px', verticalAlign: 'middle' }} />
                  Alert notifications
                </h2>
                <p className="dashboard-alert-modal-sub">
                  You have new alerts from your scheduled times and deadlines. Review them below or open the application.
                </p>
                <div className="dashboard-alert-list">
                  {notifications.map((notif) => (
                    <div key={notif.id} className="dashboard-alert-row">
                      <p className="dashboard-alert-message">{notif.message}</p>
                      <div className="dashboard-alert-actions">
                        <Link
                          to={trackApplicationPath(notif.application_id)}
                          className="btn btn-primary dashboard-track-btn"
                          onClick={() => setShowAlertModal(false)}
                        >
                          Track application
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
                <button type="button" className="btn btn-secondary dashboard-alert-close" onClick={() => setShowAlertModal(false)}>
                  Got it
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          <motion.h1 className="page-title" variants={itemVariants}>
            <FaChartBar style={{ marginRight: '12px' }} />
            Dashboard
          </motion.h1>

          {notifications.length > 0 && (
            <motion.div
              className="notifications-panel"
              variants={itemVariants}
              initial={{ x: -100, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
            >
              <h3>
                <FaBell style={{ marginRight: '8px' }} />
                Alert notifications
              </h3>
              {notifications.map(notif => (
                <motion.div
                  key={notif.id}
                  className="notification-item"
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  whileHover={{ scale: 1.02 }}
                >
                  <span>{notif.message}</span>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <Link
                      to={trackApplicationPath(notif.application_id)}
                      className="btn btn-primary"
                      style={{ padding: '6px 14px', fontSize: '13px' }}
                    >
                      Track application
                    </Link>
                    <button
                      onClick={() => markAsRead(notif.id)}
                      className="btn btn-secondary"
                      style={{ padding: '6px 14px', fontSize: '13px' }}
                    >
                      Dismiss
                    </button>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}

          <motion.div className="stats-grid" variants={containerVariants}>
            <motion.div
              className="stat-card stat-total"
              variants={itemVariants}
              whileHover={{ scale: 1.05, y: -5 }}
            >
              <div className="stat-icon">
                <FaChartBar />
              </div>
              <div className="stat-value">{stats.total}</div>
              <div className="stat-label">Total Applications</div>
            </motion.div>

            <motion.div
              className="stat-card stat-applied"
              variants={itemVariants}
              whileHover={{ scale: 1.05, y: -5 }}
            >
              <div className="stat-icon">
                <FaClock />
              </div>
              <div className="stat-value">{stats.statusCounts.Applied || 0}</div>
              <div className="stat-label">Applied</div>
            </motion.div>

            <motion.div
              className="stat-card stat-shortlisted"
              variants={itemVariants}
              whileHover={{ scale: 1.05, y: -5 }}
            >
              <div className="stat-icon">
                <FaUserCheck />
              </div>
              <div className="stat-value">{stats.statusCounts.Shortlisted || 0}</div>
              <div className="stat-label">Shortlisted</div>
            </motion.div>

            <motion.div
              className="stat-card stat-interview"
              variants={itemVariants}
              whileHover={{ scale: 1.05, y: -5 }}
            >
              <div className="stat-icon">
                <FaCalendarAlt />
              </div>
              <div className="stat-value">{stats.statusCounts.Interview || 0}</div>
              <div className="stat-label">Interview</div>
            </motion.div>

            <motion.div
              className="stat-card stat-selected"
              variants={itemVariants}
              whileHover={{ scale: 1.05, y: -5 }}
            >
              <div className="stat-icon">
                <FaCheckCircle />
              </div>
              <div className="stat-value">{stats.statusCounts.Selected || 0}</div>
              <div className="stat-label">Selected</div>
            </motion.div>

            <motion.div
              className="stat-card stat-rejected"
              variants={itemVariants}
              whileHover={{ scale: 1.05, y: -5 }}
            >
              <div className="stat-icon">
                <FaTimesCircle />
              </div>
              <div className="stat-value">{stats.statusCounts.Rejected || 0}</div>
              <div className="stat-label">Rejected</div>
            </motion.div>
          </motion.div>

          {chartData.length > 0 && (
            <motion.div
              className="charts-container"
              variants={itemVariants}
            >
              <div className="chart-card">
                <h3>Status Distribution</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={100}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="chart-card">
                <h3>Status Overview</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={barChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="count" fill="#667eea" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </motion.div>
          )}

          {stats.upcomingDeadlines.length > 0 && (
            <motion.div
              className="card deadlines-card"
              variants={itemVariants}
            >
              <h2 className="card-title">
                <FaCalendarAlt style={{ marginRight: '8px' }} />
                Upcoming Deadlines
              </h2>
              <div className="deadlines-list">
                {stats.upcomingDeadlines.map((app, index) => (
                  <motion.div
                    key={app.id}
                    className="deadline-item"
                    initial={{ x: -50, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: index * 0.1 }}
                    whileHover={{ scale: 1.02, x: 10 }}
                  >
                    <div>
                      <strong>{app.company_name}</strong> - {app.role}
                    </div>
                    <div className="deadline-date">
                      <FaExclamationCircle style={{ marginRight: '6px' }} />
                      Deadline: {new Date(app.deadline_date).toLocaleDateString()}
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          <motion.div
            className="quick-actions"
            variants={containerVariants}
          >
            <motion.div
              variants={itemVariants}
              whileHover={{ scale: 1.05, y: -10 }}
              whileTap={{ scale: 0.95 }}
            >
              <Link to="/add-internship" className="action-card action-add">
                <motion.div
                  className="action-icon"
                  animate={{ rotate: [0, 10, -10, 0] }}
                  transition={{ duration: 2, repeat: Infinity, repeatDelay: 1 }}
                >
                  <FaPlus />
                </motion.div>
                <h3>Add Internship</h3>
                <p>Add a new internship application</p>
              </Link>
            </motion.div>

            <motion.div
              variants={itemVariants}
              whileHover={{ scale: 1.05, y: -10 }}
              whileTap={{ scale: 0.95 }}
            >
              <Link to="/applications" className="action-card action-list">
                <motion.div
                  className="action-icon"
                  animate={{ y: [0, -5, 0] }}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  <FaList />
                </motion.div>
                <h3>View Applications</h3>
                <p>Manage all your applications</p>
              </Link>
            </motion.div>

            <motion.div
              variants={itemVariants}
              whileHover={{ scale: 1.05, y: -10 }}
              whileTap={{ scale: 0.95 }}
            >
              <Link to="/diary" className="action-card action-diary">
                <motion.div
                  className="action-icon"
                  animate={{ rotate: [0, 5, -5, 0] }}
                  transition={{ duration: 3, repeat: Infinity }}
                >
                  <FaBook />
                </motion.div>
                <h3>Internship Diary</h3>
                <p>Record your daily activities</p>
              </Link>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </>
  );
};

export default Dashboard;
