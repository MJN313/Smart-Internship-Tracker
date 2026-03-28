import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FaRocket, FaChartLine, FaBook, FaBell, FaArrowRight } from 'react-icons/fa';
import './Landing.css';

const Landing = () => {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.2
      }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: {
        duration: 0.6,
        ease: "easeOut"
      }
    }
  };

  const features = [
    {
      icon: <FaChartLine />,
      title: "Track Applications",
      description: "Keep track of all your internship applications in one place",
      color: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
    },
    {
      icon: <FaBook />,
      title: "Daily Diary",
      description: "Maintain a comprehensive record of your internship journey",
      color: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
    },
    {
      icon: <FaBell />,
      title: "Smart Reminders",
      description: "Get notified about upcoming deadlines and important dates",
      color: "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
    }
  ];

  return (
    <div className="landing-page">
      <motion.div
        className="landing-container"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div className="landing-content" variants={itemVariants}>
          <motion.div
            className="floating-shapes"
            animate={{
              y: [0, -20, 0],
              rotate: [0, 5, 0],
            }}
            transition={{
              duration: 6,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            <div className="shape shape-1"></div>
            <div className="shape shape-2"></div>
            <div className="shape shape-3"></div>
          </motion.div>

          <motion.h1
            className="landing-title"
            variants={itemVariants}
            whileHover={{ scale: 1.05 }}
          >
            <FaRocket className="title-icon" />
            Smart Internship Tracker
          </motion.h1>

          <motion.p
            className="landing-subtitle"
            variants={itemVariants}
          >
            Track your internship applications, maintain a daily diary, and never miss a deadline
          </motion.p>

          <motion.div
            className="features"
            variants={containerVariants}
          >
            {features.map((feature, index) => (
              <motion.div
                key={index}
                className="feature-card"
                variants={itemVariants}
                whileHover={{
                  scale: 1.05,
                  y: -10,
                  transition: { duration: 0.3 }
                }}
                style={{ '--gradient': feature.color }}
              >
                <motion.div
                  className="feature-icon"
                  whileHover={{ rotate: 360 }}
                  transition={{ duration: 0.6 }}
                >
                  {feature.icon}
                </motion.div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </motion.div>
            ))}
          </motion.div>

          <motion.div
            className="landing-actions"
            variants={itemVariants}
          >
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Link to="/register" className="btn btn-primary btn-large">
                Get Started <FaArrowRight style={{ marginLeft: '8px' }} />
              </Link>
            </motion.div>
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Link to="/login" className="btn btn-secondary btn-large">
                Login
              </Link>
            </motion.div>
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default Landing;
