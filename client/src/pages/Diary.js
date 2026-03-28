import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FaPlus, FaEdit, FaTrash, FaBook, FaCalendarAlt, FaCode, FaComments } from 'react-icons/fa';
import Navbar from '../components/Navbar';
import api from '../services/api';

const Diary = () => {
  const [entries, setEntries] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    work_done: '',
    skills_learned: '',
    remarks: ''
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchEntries();
  }, []);

  const fetchEntries = async () => {
    try {
      const response = await api.get('/api/diary');
      setEntries(response.data);
    } catch (error) {
      console.error('Failed to fetch diary entries:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/api/diary/${editingId}`, formData);
      } else {
        await api.post('/api/diary', formData);
      }
      await fetchEntries();
      resetForm();
    } catch (error) {
      alert('Failed to save diary entry');
    }
  };

  const handleEdit = (entry) => {
    setEditingId(entry.id);
    setFormData({
      date: entry.date,
      work_done: entry.work_done || '',
      skills_learned: entry.skills_learned || '',
      remarks: entry.remarks || ''
    });
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this diary entry?')) {
      try {
        await api.delete(`/api/diary/${id}`);
        await fetchEntries();
      } catch (error) {
        alert('Failed to delete diary entry');
      }
    }
  };

  const resetForm = () => {
    setFormData({
      date: new Date().toISOString().split('T')[0],
      work_done: '',
      skills_learned: '',
      remarks: ''
    });
    setEditingId(null);
    setShowForm(false);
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
              <FaBook style={{ marginRight: '12px' }} />
              Internship Diary
            </motion.h1>
            <motion.button
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="btn btn-primary"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <FaPlus style={{ marginRight: '8px' }} />
              Add Entry
            </motion.button>
          </div>

          <AnimatePresence>
            {showForm && (
              <motion.div
                className="card diary-form-card"
                initial={{ opacity: 0, y: -20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.95 }}
                style={{ marginBottom: '30px' }}
              >
                <h2 className="card-title">
                  {editingId ? 'Edit Entry' : 'New Diary Entry'}
                </h2>
                <form onSubmit={handleSubmit}>
                  <div className="form-group">
                    <label>
                      <FaCalendarAlt style={{ marginRight: '8px' }} />
                      Date
                    </label>
                    <input
                      type="date"
                      name="date"
                      value={formData.date}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>
                      <FaCode style={{ marginRight: '8px' }} />
                      Work Done
                    </label>
                    <textarea
                      name="work_done"
                      value={formData.work_done}
                      onChange={handleChange}
                      placeholder="Describe what you worked on today..."
                      rows="4"
                      className="form-textarea"
                    />
                  </div>
                  <div className="form-group">
                    <label>
                      <FaCode style={{ marginRight: '8px' }} />
                      Skills Learned
                    </label>
                    <textarea
                      name="skills_learned"
                      value={formData.skills_learned}
                      onChange={handleChange}
                      placeholder="List the skills you learned or improved..."
                      rows="3"
                      className="form-textarea"
                    />
                  </div>
                  <div className="form-group">
                    <label>
                      <FaComments style={{ marginRight: '8px' }} />
                      Remarks
                    </label>
                    <textarea
                      name="remarks"
                      value={formData.remarks}
                      onChange={handleChange}
                      placeholder="Any additional notes or thoughts..."
                      rows="3"
                      className="form-textarea"
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <motion.button
                      type="submit"
                      className="btn btn-primary"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      {editingId ? 'Update Entry' : 'Save Entry'}
                    </motion.button>
                    <motion.button
                      type="button"
                      onClick={resetForm}
                      className="btn btn-secondary"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      Cancel
                    </motion.button>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait">
            {entries.length === 0 ? (
              <motion.div
                key="empty"
                className="card"
                style={{ textAlign: 'center', padding: '60px 40px' }}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
              >
                <div style={{ fontSize: '64px', marginBottom: '20px' }}>📝</div>
                <p style={{ fontSize: '18px', color: '#666', marginBottom: '20px' }}>
                  No diary entries yet. Start documenting your journey!
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="entries"
                style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                {entries.map((entry, index) => (
                  <motion.div
                    key={entry.id}
                    className="card diary-entry-card"
                    initial={{ opacity: 0, x: -50 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    whileHover={{ scale: 1.02, y: -5 }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', flexWrap: 'wrap', gap: '20px' }}>
                      <div style={{ flex: 1 }}>
                        <motion.h3
                          style={{
                            marginBottom: '16px',
                            color: '#667eea',
                            fontSize: '20px',
                            fontWeight: '700'
                          }}
                          whileHover={{ color: '#764ba2' }}
                        >
                          {new Date(entry.date).toLocaleDateString('en-US', {
                            weekday: 'long',
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })}
                        </motion.h3>
                        {entry.work_done && (
                          <div style={{ marginBottom: '20px' }}>
                            <strong style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: '#333' }}>
                              <FaCode /> Work Done:
                            </strong>
                            <p style={{ marginTop: '8px', color: '#555', lineHeight: '1.6', paddingLeft: '24px' }}>
                              {entry.work_done}
                            </p>
                          </div>
                        )}
                        {entry.skills_learned && (
                          <div style={{ marginBottom: '20px' }}>
                            <strong style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: '#333' }}>
                              <FaCode /> Skills Learned:
                            </strong>
                            <p style={{ marginTop: '8px', color: '#555', lineHeight: '1.6', paddingLeft: '24px' }}>
                              {entry.skills_learned}
                            </p>
                          </div>
                        )}
                        {entry.remarks && (
                          <div>
                            <strong style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: '#333' }}>
                              <FaComments /> Remarks:
                            </strong>
                            <p style={{ marginTop: '8px', color: '#555', lineHeight: '1.6', paddingLeft: '24px' }}>
                              {entry.remarks}
                            </p>
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '10px' }}>
                        <motion.button
                          onClick={() => handleEdit(entry)}
                          className="btn btn-secondary"
                          style={{ padding: '10px 20px' }}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          <FaEdit style={{ marginRight: '6px' }} />
                          Edit
                        </motion.button>
                        <motion.button
                          onClick={() => handleDelete(entry.id)}
                          className="btn btn-danger"
                          style={{ padding: '10px 20px' }}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          <FaTrash style={{ marginRight: '6px' }} />
                          Delete
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </>
  );
};

export default Diary;
