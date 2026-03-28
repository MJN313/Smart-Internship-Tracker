import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FaBuilding, FaBriefcase, FaGlobe, FaCalendarAlt, FaFlag, FaStickyNote, FaPlus, FaBell } from 'react-icons/fa';
import Navbar from '../components/Navbar';
import api from '../services/api';
import { localDatetimeLocalToUtcIso } from '../utils/datetime';

const AddInternship = () => {
  const [formData, setFormData] = useState({
    company_name: '',
    role: '',
    platform: '',
    application_date: '',
    deadline_date: '',
    status: 'Applied',
    notes: ''
  });
  const [reminderData, setReminderData] = useState({
    event_datetime: '',
    description: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
    setSuccess('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const appRes = await api.post('/api/applications', formData);
      const applicationId = appRes.data?.id;

      if (reminderData.event_datetime) {
        const reminderTitle = `${formData.company_name} - ${formData.role || 'Interview'} Reminder`;
        const eventUtcIso = localDatetimeLocalToUtcIso(reminderData.event_datetime);
        await api.post('/api/reminders', {
          title: reminderTitle,
          description: reminderData.description || `Reminder for ${formData.company_name} ${formData.role}`,
          event_datetime: eventUtcIso,
          application_id: applicationId,
        });
      }

      setSuccess(
        reminderData.event_datetime
          ? 'Application saved. You will get an in-app notification on your Dashboard when the scheduled alert time is reached.'
          : 'Internship application added successfully!'
      );
      setTimeout(() => {
        navigate('/applications');
      }, 1500);
    } catch (error) {
      setError(error.response?.data?.error || 'Failed to add application');
    } finally {
      setLoading(false);
    }
  };

  const formVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, x: -20 },
    visible: { opacity: 1, x: 0 }
  };

  return (
    <>
      <Navbar />
      <div className="container">
        <motion.div
          className="form-container"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <motion.div
            className="form-header"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring" }}
          >
            <FaPlus className="form-icon" />
            <h2 className="card-title">Add Internship Application</h2>
          </motion.div>

          <motion.form
            onSubmit={handleSubmit}
            variants={formVariants}
            initial="hidden"
            animate="visible"
          >
            <motion.div className="form-group" variants={itemVariants}>
              <label>
                <FaBuilding style={{ marginRight: '8px' }} />
                Company Name *
              </label>
              <input
                type="text"
                name="company_name"
                value={formData.company_name}
                onChange={handleChange}
                required
                placeholder="Enter company name"
              />
            </motion.div>

            <motion.div className="form-group" variants={itemVariants}>
              <label>
                <FaBriefcase style={{ marginRight: '8px' }} />
                Internship Role *
              </label>
              <input
                type="text"
                name="role"
                value={formData.role}
                onChange={handleChange}
                required
                placeholder="Enter internship role"
              />
            </motion.div>

            <motion.div className="form-group" variants={itemVariants}>
              <label>
                <FaGlobe style={{ marginRight: '8px' }} />
                Platform
              </label>
              <input
                type="text"
                name="platform"
                value={formData.platform}
                onChange={handleChange}
                placeholder="e.g., LinkedIn, Internshala, Company Website"
              />
            </motion.div>

            <motion.div className="form-group" variants={itemVariants}>
              <label>
                <FaCalendarAlt style={{ marginRight: '8px' }} />
                Application Date *
              </label>
              <input
                type="date"
                name="application_date"
                value={formData.application_date}
                onChange={handleChange}
                required
              />
            </motion.div>

            <motion.div className="form-group" variants={itemVariants}>
              <label>
                <FaCalendarAlt style={{ marginRight: '8px' }} />
                Deadline Date
              </label>
              <input
                type="date"
                name="deadline_date"
                value={formData.deadline_date}
                onChange={handleChange}
              />
            </motion.div>

            <motion.div className="form-group" variants={itemVariants}>
              <label>
                <FaFlag style={{ marginRight: '8px' }} />
                Status
              </label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="form-select"
              >
                <option value="Applied">Applied</option>
                <option value="Shortlisted">Shortlisted</option>
                <option value="Interview">Interview</option>
                <option value="Selected">Selected</option>
                <option value="Rejected">Rejected</option>
              </select>
            </motion.div>

            <motion.div className="form-group" variants={itemVariants}>
              <label>
                <FaStickyNote style={{ marginRight: '8px' }} />
                Notes
              </label>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                placeholder="Additional notes about this application..."
                rows="4"
                className="form-textarea"
              />
            </motion.div>

            <motion.div className="card" variants={itemVariants} style={{ marginBottom: '20px' }}>
              <h3
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '16px',
                  color: '#374151',
                }}
              >
                <FaBell style={{ color: '#667eea' }} />
                Scheduled alert (Optional)
              </h3>
              <div className="form-group">
                <label>
                  <FaCalendarAlt style={{ marginRight: '8px' }} />
                  Alert date and time
                </label>
                <input
                  type="datetime-local"
                  value={reminderData.event_datetime}
                  onChange={(e) => setReminderData({ ...reminderData, event_datetime: e.target.value })}
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>
                  <FaStickyNote style={{ marginRight: '8px' }} />
                  Alert details
                </label>
                <textarea
                  value={reminderData.description}
                  onChange={(e) => setReminderData({ ...reminderData, description: e.target.value })}
                  placeholder="Add interview/exam details to remember..."
                  rows="3"
                  className="form-textarea"
                />
              </div>
            </motion.div>

            {error && (
              <motion.div
                className="error-message"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                {error}
              </motion.div>
            )}

            {success && (
              <motion.div
                className="success-message"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                {success}
              </motion.div>
            )}

            <motion.button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={loading}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {loading ? 'Adding...' : 'Add Application'}
            </motion.button>
          </motion.form>
        </motion.div>
      </div>
    </>
  );
};

export default AddInternship;
