import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FaUser, FaEnvelope, FaUniversity, FaLock, FaCalendar, FaSignOutAlt, FaUserShield } from 'react-icons/fa';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

function profileInitials(name) {
  if (!name || typeof name !== 'string') return '?';
  const p = name.trim().split(/\s+/);
  if (p.length >= 2) return (p[0][0] + p[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

const Profile = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const response = await api.get('/api/profile');
      setProfile(response.data);
    } catch (error) {
      console.error('Failed to fetch profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = (e) => {
    setPasswordForm({
      ...passwordForm,
      [e.target.name]: e.target.value
    });
    setMessage('');
    setError('');
  };

  const handlePasswordUpdate = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');

    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setError('New passwords do not match');
      return;
    }

    if (passwordForm.new_password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    try {
      await api.put('/api/profile/password', {
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password
      });
      setMessage('Password updated successfully!');
      setPasswordForm({
        current_password: '',
        new_password: '',
        confirm_password: ''
      });
    } catch (error) {
      setError(error.response?.data?.error || 'Failed to update password');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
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
          <motion.h1
            className="page-title"
            initial={{ x: -50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
          >
            <FaUser style={{ marginRight: '12px' }} />
            Profile
          </motion.h1>

          {profile?.is_admin && (
            <motion.div
              className="admin-profile-card"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
            >
              <div className="admin-profile-avatar" aria-hidden>
                {profileInitials(profile.full_name)}
              </div>
              <div className="admin-profile-card-text">
                <span className="admin-profile-badge">
                  <FaUserShield />
                  Administrator
                </span>
                <h2 className="admin-profile-name">{profile.full_name}</h2>
                <p className="admin-profile-email">{profile.email}</p>
              </div>
            </motion.div>
          )}

          <motion.div
            className="card profile-card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            style={{ marginBottom: '30px' }}
          >
            <h2 className="card-title">Personal Information</h2>
            {profile && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <motion.div
                  whileHover={{ x: 10 }}
                  style={{
                    padding: '16px',
                    background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)',
                    borderRadius: '12px'
                  }}
                >
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: '#333' }}>
                    <FaUser /> Full Name:
                  </strong>
                  <p style={{ marginTop: '8px', fontSize: '18px', color: '#555', paddingLeft: '24px' }}>
                    {profile.full_name}
                  </p>
                </motion.div>

                <motion.div
                  whileHover={{ x: 10 }}
                  style={{
                    padding: '16px',
                    background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)',
                    borderRadius: '12px'
                  }}
                >
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: '#333' }}>
                    <FaEnvelope /> Email:
                  </strong>
                  <p style={{ marginTop: '8px', fontSize: '18px', color: '#555', paddingLeft: '24px' }}>
                    {profile.email}
                  </p>
                </motion.div>

                {profile.college && (
                  <motion.div
                    whileHover={{ x: 10 }}
                    style={{
                      padding: '16px',
                      background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)',
                      borderRadius: '12px'
                    }}
                  >
                    <strong style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: '#333' }}>
                      <FaUniversity /> College/University:
                    </strong>
                    <p style={{ marginTop: '8px', fontSize: '18px', color: '#555', paddingLeft: '24px' }}>
                      {profile.college}
                    </p>
                  </motion.div>
                )}

                <motion.div
                  whileHover={{ x: 10 }}
                  style={{
                    padding: '16px',
                    background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)',
                    borderRadius: '12px'
                  }}
                >
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: '#333' }}>
                    <FaCalendar /> Member Since:
                  </strong>
                  <p style={{ marginTop: '8px', fontSize: '18px', color: '#555', paddingLeft: '24px' }}>
                    {new Date(profile.created_at).toLocaleDateString()}
                  </p>
                </motion.div>
              </div>
            )}
          </motion.div>

          <motion.div
            className="card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <h2 className="card-title">Change Password</h2>
            <form onSubmit={handlePasswordUpdate}>
              <div className="form-group">
                <label>
                  <FaLock style={{ marginRight: '8px' }} />
                  Current Password
                </label>
                <input
                  type="password"
                  name="current_password"
                  value={passwordForm.current_password}
                  onChange={handlePasswordChange}
                  required
                  placeholder="Enter current password"
                />
              </div>
              <div className="form-group">
                <label>
                  <FaLock style={{ marginRight: '8px' }} />
                  New Password
                </label>
                <input
                  type="password"
                  name="new_password"
                  value={passwordForm.new_password}
                  onChange={handlePasswordChange}
                  required
                  minLength={6}
                  placeholder="Enter new password (min 6 characters)"
                />
              </div>
              <div className="form-group">
                <label>
                  <FaLock style={{ marginRight: '8px' }} />
                  Confirm New Password
                </label>
                <input
                  type="password"
                  name="confirm_password"
                  value={passwordForm.confirm_password}
                  onChange={handlePasswordChange}
                  required
                  placeholder="Confirm new password"
                />
              </div>
              {error && (
                <motion.div
                  className="error-message"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  {error}
                </motion.div>
              )}
              {message && (
                <motion.div
                  className="success-message"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  {message}
                </motion.div>
              )}
              <motion.button
                type="submit"
                className="btn btn-primary"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                Update Password
              </motion.button>
            </form>
          </motion.div>

          <motion.div
            style={{ marginTop: '30px', textAlign: 'center' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            <motion.button
              onClick={handleLogout}
              className="btn btn-danger"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <FaSignOutAlt style={{ marginRight: '8px' }} />
              Logout
            </motion.button>
          </motion.div>
        </motion.div>
      </div>
    </>
  );
};

export default Profile;
