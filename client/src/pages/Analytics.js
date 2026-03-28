import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { FaClock, FaPercentage, FaUserCheck } from 'react-icons/fa';
import Navbar from '../components/Navbar';
import api from '../services/api';
import './Analytics.css';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Legend,
  PieChart,
  Pie,
  Cell
} from 'recharts';

const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const Analytics = () => {
  const [applications, setApplications] = useState([]);
  const [diaryEntries, setDiaryEntries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [appsRes, diaryRes] = await Promise.all([
          api.get('/api/applications'),
          api.get('/api/diary')
        ]);
        setApplications(appsRes.data || []);
        setDiaryEntries(diaryRes.data || []);
      } catch (e) {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const totals = useMemo(() => {
    const total = applications.length;
    const interviews = applications.filter(a => a.status === 'Interview' || a.status === 'Shortlisted').length;
    const selected = applications.filter(a => a.status === 'Selected').length;
    const successRate = interviews > 0 ? Math.round((selected / interviews) * 100) : 0;
    return { total, interviews, successRate };
  }, [applications]);

  const appsPerMonth = useMemo(() => {
    const counts = new Array(12).fill(0);
    applications.forEach(a => {
      if (a.application_date) {
        const d = new Date(a.application_date);
        if (!Number.isNaN(d.getTime())) counts[d.getMonth()] += 1;
      }
    });
    return monthNames.map((m, i) => ({ month: m, applications: counts[i] }));
  }, [applications]);

  const appsVsInterviews = useMemo(() => {
    const apps = new Array(12).fill(0);
    const interviews = new Array(12).fill(0);
    applications.forEach(a => {
      if (!a.application_date) return;
      const d = new Date(a.application_date);
      const m = d.getMonth();
      apps[m] += 1;
      if (a.status === 'Interview' || a.status === 'Shortlisted') interviews[m] += 1;
    });
    return monthNames.map((m, i) => ({ month: m, applications: apps[i], interviews: interviews[i] }));
  }, [applications]);

  const skillsData = useMemo(() => {
    const counts = { React: 0, JavaScript: 0, 'CSS/Tailwind': 0, 'Node.js': 0, Other: 0 };
    diaryEntries.forEach(d => {
      const raw = d.skills_learned || d.work_done || '';
      const skills = raw.split(',').map(s => s.trim()).filter(Boolean);
      skills.forEach(s => {
        const name = s.toLowerCase();
        if (name.includes('react')) counts['React'] += 1;
        else if (name.includes('javascript') || name.includes('js')) counts['JavaScript'] += 1;
        else if (name.includes('css') || name.includes('tailwind')) counts['CSS/Tailwind'] += 1;
        else if (name.includes('node')) counts['Node.js'] += 1;
        else counts['Other'] += 1;
      });
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [diaryEntries]);

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="container">
          <div style={{ textAlign: 'center', padding: '40px' }}>Loading analytics…</div>
        </div>
      </>
    );
  }

  const skillColors = ['#5850EC', '#3B82F6', '#06B6D4', '#6366F1', '#E5E7EB'];

  return (
    <>
      <Navbar />
      <div className="container">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="analytics-title">
            <span className="analytics-dot" /> Analytics Dashboard
          </h1>
          <p className="analytics-subtitle">
            Visualize your internship application metrics and skill growth.
          </p>

          <div className="analytics-cards">
            <div className="analytics-card">
              <div className="analytics-card-label">TOTAL APPLICATIONS</div>
              <div className="analytics-card-value">{totals.total}</div>
              <div className="analytics-card-foot"><FaClock /> ↑ data reflects all time</div>
            </div>
            <div className="analytics-card">
              <div className="analytics-card-label">INTERVIEWS SECURED</div>
              <div className="analytics-card-value">{totals.interviews}</div>
              <div className="analytics-card-foot"><FaUserCheck /> ↑ based on status</div>
            </div>
            <div className="analytics-card">
              <div className="analytics-card-label">INTERVIEW SUCCESS RATE</div>
              <div className="analytics-card-value">{totals.successRate}%</div>
              <div className="analytics-progress">
                <div className="analytics-progress-bar" style={{ width: `${totals.successRate}%` }} />
              </div>
              <div className="analytics-card-foot"><FaPercentage /> Selected / Interviews</div>
            </div>
          </div>

          <div className="analytics-grid">
            <div className="analytics-panel">
              <h3>Applications per Month</h3>
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={appsPerMonth}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="applications" stroke="#6366F1" strokeWidth={3} fillOpacity={0.2} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="analytics-panel">
              <h3>Applications vs Interviews</h3>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={appsVsInterviews}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="applications" fill="#4F46E5" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="interviews" fill="#8B5CF6" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="analytics-panel">
            <h3>Skills Learned During Internships (Mentions)</h3>
            <div className="skills-row">
              <ResponsiveContainer width="50%" height={320}>
                <PieChart>
                  <Pie
                    data={skillsData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={70}
                    outerRadius={110}
                    paddingAngle={2}
                  >
                    {skillsData.map((_, i) => (
                      <Cell key={i} fill={skillColors[i % skillColors.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="skills-legend">
                {skillsData.map((s, i) => (
                  <div key={s.name} className="skills-legend-item">
                    <span className="skills-swatch" style={{ background: skillColors[i % skillColors.length] }} />
                    <span className="skills-name">{s.name}</span>
                    <span className="skills-value">{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </>
  );
};

export default Analytics;
