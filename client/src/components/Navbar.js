import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import api from '../services/api';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import {
  FaBook,
  FaHome,
  FaPlus,
  FaList,
  FaBookOpen,
  FaUser,
  FaSignOutAlt,
  FaBars,
  FaTimes,
  FaUserShield,
  FaChartPie,
  FaChevronDown,
  FaThLarge,
  FaUsers,
  FaBell,
} from 'react-icons/fa';
import './Navbar.css';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [notifCount, setNotifCount] = useState(0);
  const adminDropdownRef = useRef(null);

  useEffect(() => {
    if (!user || user.is_admin) {
      setNotifCount(0);
      return;
    }
    let cancelled = false;
    api
      .get('/api/notifications')
      .then((res) => {
        if (!cancelled) setNotifCount((res.data || []).length);
      })
      .catch(() => {
        if (!cancelled) setNotifCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [user, location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  useEffect(() => {
    setAdminMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const close = (e) => {
      if (adminDropdownRef.current && !adminDropdownRef.current.contains(e.target)) {
        setAdminMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const standardNavItems = [
    { path: '/dashboard', icon: <FaHome />, label: 'Dashboard' },
    { path: '/analytics', icon: <FaChartPie />, label: 'Analytics' },
    { path: '/add-internship', icon: <FaPlus />, label: 'Add Internship' },
    { path: '/applications', icon: <FaList />, label: 'Applications' },
    { path: '/diary', icon: <FaBookOpen />, label: 'Diary' },
    { path: '/profile', icon: <FaUser />, label: 'Profile' },
  ];

  const isAdmin = user?.is_admin;
  const homeLink = isAdmin ? '/admin' : '/dashboard';

  return (
    <nav className="navbar">
      <motion.div
        className="navbar-brand"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        <Link to={homeLink}>
          <FaBook className="brand-icon" />
          <span>Internship Tracker</span>
        </Link>
      </motion.div>

      {isAdmin ? (
        <div className="navbar-links desktop-links navbar-links--admin">
          <div className="nav-dropdown" ref={adminDropdownRef}>
            <button
              type="button"
              className={`nav-dropdown-trigger${adminMenuOpen ? ' nav-dropdown-trigger--open' : ''}`}
              aria-expanded={adminMenuOpen}
              aria-haspopup="true"
              onClick={() => setAdminMenuOpen((o) => !o)}
            >
              <FaUserShield />
              <span>Admin</span>
              <FaChevronDown className="nav-dropdown-chevron" />
            </button>
            <AnimatePresence>
              {adminMenuOpen && (
                <motion.div
                  className="nav-dropdown-menu"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.15 }}
                >
                  <NavLink
                    to="/admin"
                    end
                    className={({ isActive }) =>
                      `nav-dropdown-item${isActive ? ' nav-dropdown-item--active' : ''}`
                    }
                    onClick={() => setAdminMenuOpen(false)}
                  >
                    <FaThLarge />
                    Platform overview
                  </NavLink>
                  <NavLink
                    to="/admin/users"
                    className={({ isActive }) =>
                      `nav-dropdown-item${isActive ? ' nav-dropdown-item--active' : ''}`
                    }
                    onClick={() => setAdminMenuOpen(false)}
                  >
                    <FaUsers />
                    Manage users
                  </NavLink>
                  <NavLink
                    to="/admin/alerts"
                    className={({ isActive }) =>
                      `nav-dropdown-item${isActive ? ' nav-dropdown-item--active' : ''}`
                    }
                    onClick={() => setAdminMenuOpen(false)}
                  >
                    <FaBell />
                    Manage alert message details
                  </NavLink>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <NavLink
            to="/profile"
            className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}
          >
            <FaUser />
            <span>Profile</span>
          </NavLink>

          <motion.button
            onClick={handleLogout}
            className="btn btn-danger logout-btn"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <FaSignOutAlt />
            <span>Logout</span>
          </motion.button>
        </div>
      ) : (
        <div className="navbar-links desktop-links">
          {standardNavItems.map((item, index) => (
            <motion.div
              key={item.path}
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <NavLink to={item.path} className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}>
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            </motion.div>
          ))}
          <Link to="/dashboard" className="navbar-notif-bell" title="Notifications">
            <FaBell />
            {notifCount > 0 && <span className="navbar-notif-badge">{notifCount > 99 ? '99+' : notifCount}</span>}
          </Link>
          <motion.button
            onClick={handleLogout}
            className="btn btn-danger logout-btn"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <FaSignOutAlt />
            <span>Logout</span>
          </motion.button>
        </div>
      )}

      <button
        className="mobile-menu-toggle"
        type="button"
        aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
      >
        {mobileMenuOpen ? <FaTimes /> : <FaBars />}
      </button>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            className="mobile-menu"
            initial={{ opacity: 0, x: 300 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 300 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          >
            {isAdmin ? (
              <>
                <div className="mobile-menu-section-label">Admin</div>
                <Link
                  to="/admin"
                  className="mobile-nav-link"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <FaThLarge />
                  <span>Platform overview</span>
                </Link>
                <Link
                  to="/admin/users"
                  className="mobile-nav-link"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <FaUsers />
                  <span>Manage users</span>
                </Link>
                <Link
                  to="/admin/alerts"
                  className="mobile-nav-link"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <FaBell />
                  <span>Manage alert details</span>
                </Link>
                <Link
                  to="/profile"
                  className="mobile-nav-link"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <FaUser />
                  <span>Profile</span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/dashboard"
                  className="mobile-nav-link mobile-nav-link--notif"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <FaBell />
                  <span>Notifications</span>
                  {notifCount > 0 && <span className="navbar-notif-badge navbar-notif-badge--inline">{notifCount}</span>}
                </Link>
                {standardNavItems.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    className="mobile-nav-link"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Link>
                ))}
              </>
            )}
            <button
              type="button"
              onClick={() => {
                handleLogout();
                setMobileMenuOpen(false);
              }}
              className="btn btn-danger mobile-logout"
            >
              <FaSignOutAlt />
              <span>Logout</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
