const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const cron = require('node-cron');
const sqlite3 = require('sqlite3').verbose();

// Load env from either server/.env or project-root/.env (some setups keep it at root)
const serverEnvPath = path.join(__dirname, '.env');
const rootEnvPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(serverEnvPath)) {
  dotenv.config({ path: serverEnvPath });
} else if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else {
  dotenv.config(); // fallback to default behavior
}
const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Parse request bodies and allow cross-origin requests from the React client.
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

let USE_SQLITE = process.env.USE_SQLITE === 'true' || !process.env.DATABASE_URL;
let dbClient;

const setupDatabase = async () => {
  if (!USE_SQLITE) {
    const { Pool } = require('pg');
    dbClient = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
    });

    try {
      await dbClient.query('SELECT 1');
      // eslint-disable-next-line no-console
      console.log('✅ Connected to Postgres (use DATABASE_URL in .env to point at Supabase; admin data reads from this same database)');
      return;
    } catch (error) {
      // eslint-disable-next-line no-console
      console.warn('⚠️ Postgres connection failed; falling back to SQLite:', error.message || error);
      USE_SQLITE = true;
      if (dbClient && dbClient.end) {
        dbClient.end().catch(() => {});
      }
    }
  }

  if (USE_SQLITE) {
    const dbPath = path.join(__dirname, 'database.sqlite');
    await new Promise((resolve, reject) => {
      dbClient = new sqlite3.Database(dbPath, (err) => {
        if (err) {
          // eslint-disable-next-line no-console
          console.error('Failed to open SQLite database:', err);
          reject(err);
        }
        // eslint-disable-next-line no-console
        console.log('✅ Using SQLite (database.sqlite). Set DATABASE_URL in server/.env to use Supabase so admin panel sees the same users as production.');
        resolve();
      });
    });
  }
};

const INIT_ADMIN_EMAIL = process.env.INIT_ADMIN_EMAIL || 'manikantasainallamilli@gmail.com';

async function dbQuery(sql, params = []) {
  if (USE_SQLITE) {
    const sqliteSql = sql.replace(/\$(\d+)/g, '?');
    
    return new Promise((resolve, reject) => {
      try {
        const isSelect = /^\s*select/i.test(sql);

        if (isSelect) {
          // SELECT queries
          dbClient.all(sqliteSql, params, (err, rows) => {
            if (err) {
              // eslint-disable-next-line no-console
              console.error('[SQLite SELECT ERROR]', err.message, 'SQL:', sqliteSql, 'Params:', params);
              return reject(err);
            }
            resolve({ rows: rows || [] });
          });
          return;
        }

        // Non-SELECT queries (INSERT/UPDATE/DELETE)
        dbClient.run(sqliteSql, params, function (err) {
          if (err) {
            // eslint-disable-next-line no-console
            console.error('[SQLite RUN ERROR]', err.message, 'SQL:', sqliteSql, 'Params:', params);
            return reject(err);
          }
          resolve({ lastID: this.lastID, changes: this.changes, rows: [] });
        });
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('[SQLite EXCEPTION]', error);
        reject(error);
      }
    });
  }

  return dbClient.query(sql, params);
}

async function ensureSchema() {
  if (USE_SQLITE) {
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        college TEXT,
        password TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        is_admin INTEGER NOT NULL DEFAULT 0,
        is_suspicious INTEGER NOT NULL DEFAULT 0
      );
    `);

    await dbQuery(`
      CREATE TABLE IF NOT EXISTS internship_applications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        company_name TEXT NOT NULL,
        role TEXT NOT NULL,
        platform TEXT,
        application_date TEXT NOT NULL,
        deadline_date TEXT,
        deadline_email_sent INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'Applied',
        notes TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);

    try {
      await dbQuery('ALTER TABLE internship_applications ADD COLUMN deadline_email_sent INTEGER NOT NULL DEFAULT 0');
    } catch (e) {
      /* column may already exist */
    }

    await dbQuery(`
      CREATE TABLE IF NOT EXISTS diary_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        date TEXT NOT NULL,
        work_done TEXT,
        skills_learned TEXT,
        remarks TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);

    await dbQuery(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        message TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'deadline',
        is_read INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);

    try {
      await dbQuery('ALTER TABLE notifications ADD COLUMN application_id INTEGER');
    } catch (e) {
      /* column may already exist */
    }

    await dbQuery(`
      CREATE TABLE IF NOT EXISTS reminders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        event_datetime TEXT NOT NULL,
        is_sent INTEGER NOT NULL DEFAULT 0,
        email TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        application_id INTEGER,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (application_id) REFERENCES internship_applications(id) ON DELETE SET NULL
      );
    `);

    try {
      await dbQuery('ALTER TABLE reminders ADD COLUMN application_id INTEGER');
    } catch (e) {
      /* column may already exist */
    }

    try {
      await dbQuery('ALTER TABLE reminders ADD COLUMN email TEXT');
    } catch (e) {
      /* column may already exist */
    }

    try {
      await dbQuery("ALTER TABLE reminders ADD COLUMN status TEXT NOT NULL DEFAULT 'pending'");
    } catch (e) {
      /* column may already exist */
    }

    await dbQuery(`UPDATE reminders SET status = 'sent' WHERE is_sent = 1`);
    await dbQuery(`UPDATE reminders SET status = 'pending' WHERE status IS NULL OR status = ''`);

    try {
      await dbQuery("ALTER TABLE users ADD COLUMN registration_status TEXT DEFAULT 'approved'");
    } catch (e) {
      /* column may already exist */
    }
    await dbQuery("UPDATE users SET registration_status = 'approved' WHERE registration_status IS NULL OR registration_status = ''");

    return;
  }

  await dbQuery(`
    create table if not exists public.users (
      id bigserial primary key,
      full_name text not null,
      email text not null unique,
      college text,
      password text not null,
      created_at timestamptz not null default now(),
      is_admin boolean not null default false
    );
  `);

  // safety: in case table existed without is_admin or is_suspicious columns
  await dbQuery(`
    alter table public.users
    add column if not exists is_admin boolean not null default false;
  `);

  await dbQuery(`
    alter table public.users
    add column if not exists is_suspicious boolean not null default false;
  `);

  await dbQuery(`
    alter table public.users
    add column if not exists registration_status text not null default 'approved';
  `);

  await dbQuery(`
    update public.users set registration_status = 'approved' 
    where registration_status is null or registration_status = '';
  `);

  await dbQuery(`
    create table if not exists public.internship_applications (
      id bigserial primary key,
      user_id bigint not null references public.users(id) on delete cascade,
      company_name text not null,
      role text not null,
      platform text,
      application_date text not null,
      deadline_date text,
      status text not null default 'Applied',
      notes text,
      created_at timestamptz not null default now()
    );
  `);

  await dbQuery(`
    create table if not exists public.diary_entries (
      id bigserial primary key,
      user_id bigint not null references public.users(id) on delete cascade,
      date text not null,
      work_done text,
      skills_learned text,
      remarks text,
      created_at timestamptz not null default now()
    );
  `);

  await dbQuery(`
    create table if not exists public.notifications (
      id bigserial primary key,
      user_id bigint not null references public.users(id) on delete cascade,
      message text not null,
      type text not null default 'deadline',
      is_read boolean not null default false,
      created_at timestamptz not null default now()
    );
  `);

  await dbQuery(`
    alter table public.notifications
    add column if not exists application_id bigint references public.internship_applications(id) on delete set null;
  `);

  await dbQuery(`
    create table if not exists public.reminders (
      id bigserial primary key,
      user_id bigint not null references public.users(id) on delete cascade,
      title text not null,
      description text,
      event_datetime timestamptz not null,
      is_sent boolean not null default false,
      created_at timestamptz not null default now()
    );
  `);

  await dbQuery(`
    alter table public.reminders
    add column if not exists application_id bigint references public.internship_applications(id) on delete set null;
  `);

  await dbQuery(`
    alter table public.reminders
    add column if not exists email text;
  `);

  await dbQuery(`
    alter table public.reminders
    add column if not exists status text not null default 'pending';
  `);

  await dbQuery(`
    update public.reminders set status = 'sent' where is_sent is true;
  `);

  await dbQuery(`
    update public.reminders set status = 'pending' where status is null or status = '';
  `);

  await dbQuery(`
    alter table public.internship_applications
    add column if not exists deadline_email_sent boolean not null default false;
  `);
}

// Middleware to verify JWT and block non-approved accounts on every protected route
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = decoded;
    (async () => {
      try {
        const result = await dbQuery('SELECT registration_status FROM users WHERE id = $1', [decoded.userId]);
        const row = result.rows?.[0];
        if (!row) {
          return res.status(403).json({ error: 'Invalid or expired token' });
        }
        const regStatus = (row.registration_status || 'approved').toLowerCase();
        if (regStatus === 'pending') {
          return res.status(403).json({
            error: 'Your account is not yet approved - Please contact admin',
          });
        }
        if (regStatus === 'rejected') {
          return res.status(403).json({
            error: 'Your registration was not approved. Contact support if you need help.',
          });
        }
        next();
      } catch (e) {
        return res.status(500).json({ error: 'Server error' });
      }
    })();
  });
};

// Admin-only middleware (must match login.ts "effective" admin: INIT_ADMIN_EMAIL)
const requireAdmin = async (req, res, next) => {
  try {
    const result = await dbQuery(
      'SELECT is_admin, email, registration_status FROM users WHERE id = $1',
      [req.user.userId]
    );
    const user = result.rows?.[0];
    const regStatus = (user?.registration_status || 'approved').toLowerCase();
    if (!user || regStatus !== 'approved') {
      return res.status(403).json({ error: 'Admin access only' });
    }
    const effectiveAdmin =
      user && (user.is_admin === true || user.is_admin === 1 || user.email === INIT_ADMIN_EMAIL);
    if (!effectiveAdmin) {
      return res.status(403).json({ error: 'Admin access only' });
    }
    next();
  } catch (error) {
    return res.status(500).json({ error: 'Server error' });
  }
};
// ========== AUTHENTICATION ROUTES ==========

// Register
app.post('/api/register', async (req, res) => {
  const { full_name, email, college, password, confirm_password } = req.body;

  if (!full_name || !email || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  if (password !== confirm_password) {
    return res.status(400).json({ error: 'Passwords do not match' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);

    const isInitAdmin = email === INIT_ADMIN_EMAIL;
    const regStatus = isInitAdmin ? 'approved' : 'pending';
    const isAdminFlag = isInitAdmin ? 1 : 0;
    let id;
    let is_admin;

    if (USE_SQLITE) {
      const insertResult = await dbQuery(
        'INSERT INTO users (full_name, email, college, password, is_admin, registration_status) VALUES ($1, $2, $3, $4, $5, $6)',
        [full_name, email, college || '', hashedPassword, isInitAdmin ? 1 : 0, regStatus]
      );
      id = insertResult.lastID;
      const userResult = await dbQuery('SELECT id, is_admin FROM users WHERE id = ?', [id]);
      is_admin = userResult.rows?.[0]?.is_admin;
    } else {
      const result = await dbQuery(
        'INSERT INTO users (full_name, email, college, password, is_admin, registration_status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, is_admin',
        [full_name, email, college || '', hashedPassword, isInitAdmin, regStatus]
      );
      id = result.rows?.[0]?.id;
      is_admin = result.rows?.[0]?.is_admin;
    }

    if (regStatus === 'pending') {
      return res.status(201).json({
        message:
          'Registration successful. Please wait for an administrator to approve your account before you can log in.',
        pending: true,
      });
    }

    const token = jwt.sign({ userId: id, email }, JWT_SECRET);
    res.status(201).json({
      message: 'Registration successful',
      token,
      user: { id, full_name, email, college, is_admin },
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Registration error:', error);
    // Postgres unique violation
    if (error && error.code === '23505') {
      return res.status(400).json({ error: 'Email already registered' });
    }
    // SQLite unique constraint violation
    if (error && error.message && error.message.includes('UNIQUE constraint failed')) {
      return res.status(400).json({ error: 'Email already registered' });
    }
    res.status(500).json({ error: 'Server error' });
  }
});

// Login
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  (async () => {
    try {
      const result = await dbQuery('SELECT * FROM users WHERE email = $1', [email]);
      const user = result.rows?.[0];

      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const isValid = await bcrypt.compare(password, user.password);
      if (!isValid) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const regStatus = (user.registration_status || 'approved').toLowerCase();
      if (regStatus === 'pending') {
        return res.status(403).json({
          error: 'Your account is not yet approved - Please contact admin',
        });
      }
      if (regStatus === 'rejected') {
        return res.status(403).json({ error: 'Your registration was not approved. Contact support if you need help.' });
      }

      const effectiveIsAdmin = user.is_admin || user.email === INIT_ADMIN_EMAIL;

      const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET);
      return res.json({
        message: 'Login successful',
        token,
        user: {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          college: user.college,
          is_admin: effectiveIsAdmin,
        },
      });
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Login error:', error);
      return res.status(500).json({ error: 'Server error' });
    }
  })();
});

// Get user profile
app.get('/api/profile', authenticateToken, (req, res) => {
  (async () => {
    try {
      const result = await dbQuery(
        'SELECT id, full_name, email, college, created_at, is_admin, registration_status FROM users WHERE id = $1',
        [req.user.userId]
      );
      const user = result.rows?.[0];
      if (!user) return res.status(404).json({ error: 'User not found' });
      const effectiveIsAdmin = user.is_admin || user.email === INIT_ADMIN_EMAIL;
      return res.json({
        ...user,
        is_admin: effectiveIsAdmin,
        registration_status: user.registration_status || 'approved',
      });
    } catch (error) {
      return res.status(500).json({ error: 'Server error' });
    }
  })();
});

// Update password
app.put('/api/profile/password', authenticateToken, (req, res) => {
  const { current_password, new_password } = req.body;

  if (!current_password || !new_password) {
    return res.status(400).json({ error: 'Current and new passwords are required' });
  }

  (async () => {
    try {
      const result = await dbQuery('SELECT password FROM users WHERE id = $1', [req.user.userId]);
      const user = result.rows?.[0];
      if (!user) return res.status(404).json({ error: 'User not found' });

      const isValid = await bcrypt.compare(current_password, user.password);
      if (!isValid) {
        return res.status(401).json({ error: 'Current password is incorrect' });
      }

      const hashedPassword = await bcrypt.hash(new_password, 10);
      await dbQuery('UPDATE users SET password = $1 WHERE id = $2', [hashedPassword, req.user.userId]);
      return res.json({ message: 'Password updated successfully' });
    } catch (error) {
      return res.status(500).json({ error: 'Server error' });
    }
  })();
});

// ========== INTERNSHIP APPLICATIONS ROUTES ==========

// Get all applications
app.get('/api/applications', authenticateToken, (req, res) => {
  (async () => {
    try {
      const result = await dbQuery(
        `SELECT ia.*, 
          (SELECT r.event_datetime FROM reminders r WHERE r.application_id = ia.id ORDER BY r.id DESC LIMIT 1) AS interview_reminder_at,
          (SELECT r.id FROM reminders r WHERE r.application_id = ia.id ORDER BY r.id DESC LIMIT 1) AS reminder_id,
          (SELECT r.description FROM reminders r WHERE r.application_id = ia.id ORDER BY r.id DESC LIMIT 1) AS reminder_description
         FROM internship_applications ia
         WHERE ia.user_id = $1
         ORDER BY ia.created_at DESC`,
        [req.user.userId]
      );
      return res.json(result.rows || []);
    } catch (error) {
      return res.status(500).json({ error: 'Server error' });
    }
  })();
});

// Add new application
app.post('/api/applications', authenticateToken, (req, res) => {
  const { company_name, role, platform, application_date, deadline_date, status, notes } = req.body;

  if (!company_name || !role || !application_date) {
    return res.status(400).json({ error: 'Company name, role, and application date are required' });
  }

  (async () => {
    try {
      const params = [
        req.user.userId,
        company_name,
        role,
        platform || '',
        application_date,
        deadline_date || null,
        status || 'Applied',
        notes || '',
      ];
      const insertSql = USE_SQLITE
        ? `INSERT INTO internship_applications 
           (user_id, company_name, role, platform, application_date, deadline_date, status, notes) 
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`
        : `INSERT INTO internship_applications 
           (user_id, company_name, role, platform, application_date, deadline_date, status, notes) 
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`;
      const result = await dbQuery(insertSql, params);
      const newId = result.rows?.[0]?.id ?? result.lastID;
      return res.status(201).json({
        message: 'Application added successfully',
        id: newId,
      });
    } catch (error) {
      return res.status(500).json({ error: 'Failed to add application' });
    }
  })();
});

// Update application
app.put('/api/applications/:id', authenticateToken, (req, res) => {
  const { company_name, role, platform, application_date, deadline_date, status, notes } = req.body;
  const applicationId = req.params.id;

  (async () => {
    try {
      const existing = await dbQuery(
        'SELECT deadline_date FROM internship_applications WHERE id = $1 AND user_id = $2',
        [applicationId, req.user.userId]
      );
      if (!existing.rows?.[0]) return res.status(404).json({ error: 'Application not found' });

      const oldDeadline = existing.rows[0].deadline_date != null ? String(existing.rows[0].deadline_date) : '';
      const newDeadline = deadline_date != null ? String(deadline_date) : '';
      const deadlineChanged = oldDeadline !== newDeadline;

      const baseParams = [
        company_name,
        role,
        platform,
        application_date,
        deadline_date,
        status,
        notes,
        applicationId,
        req.user.userId,
      ];

      const result = deadlineChanged
        ? await dbQuery(
            `UPDATE internship_applications 
             SET company_name = $1, role = $2, platform = $3, application_date = $4, 
                 deadline_date = $5, status = $6, notes = $7, deadline_email_sent = $8
             WHERE id = $9 AND user_id = $10`,
            [
              ...baseParams.slice(0, 7),
              USE_SQLITE ? 0 : false,
              applicationId,
              req.user.userId,
            ]
          )
        : await dbQuery(
            `UPDATE internship_applications 
             SET company_name = $1, role = $2, platform = $3, application_date = $4, 
                 deadline_date = $5, status = $6, notes = $7
             WHERE id = $8 AND user_id = $9`,
            baseParams
          );

      const changed = result.rowCount ?? result.changes ?? 0;
      if (changed === 0) return res.status(404).json({ error: 'Application not found' });
      return res.json({ message: 'Application updated successfully' });
    } catch (error) {
      return res.status(500).json({ error: 'Failed to update application' });
    }
  })();
});

// Delete application
app.delete('/api/applications/:id', authenticateToken, (req, res) => {
  const applicationId = req.params.id;

  (async () => {
    try {
      const result = await dbQuery('DELETE FROM internship_applications WHERE id = $1 AND user_id = $2', [
        applicationId,
        req.user.userId,
      ]);
      if (result.rowCount === 0) return res.status(404).json({ error: 'Application not found' });
      return res.json({ message: 'Application deleted successfully' });
    } catch (error) {
      return res.status(500).json({ error: 'Failed to delete application' });
    }
  })();
});

// Get application statistics
app.get('/api/applications/stats', authenticateToken, (req, res) => {
  (async () => {
    try {
      const statsResult = await dbQuery(
        `SELECT status, COUNT(*)::int as count 
         FROM internship_applications 
         WHERE user_id = $1 
         GROUP BY status`,
        [req.user.userId]
      );

      const statusCounts = {
        Applied: 0,
        Shortlisted: 0,
        Interview: 0,
        Selected: 0,
        Rejected: 0,
      };

      (statsResult.rows || []).forEach((stat) => {
        statusCounts[stat.status] = stat.count;
      });

      const today = new Date().toISOString().split('T')[0];
      const nextWeek = new Date();
      nextWeek.setDate(nextWeek.getDate() + 7);
      const nextWeekStr = nextWeek.toISOString().split('T')[0];

      const upcomingResult = await dbQuery(
        `SELECT * FROM internship_applications
         WHERE user_id = $1 AND deadline_date IS NOT NULL
         AND deadline_date >= $2 AND deadline_date <= $3
         ORDER BY deadline_date ASC`,
        [req.user.userId, today, nextWeekStr]
      );

      return res.json({
        statusCounts,
        total: Object.values(statusCounts).reduce((a, b) => a + b, 0),
        upcomingDeadlines: upcomingResult.rows || [],
      });
    } catch (error) {
      return res.status(500).json({ error: 'Server error' });
    }
  })();
});

// ========== DIARY ROUTES ==========

// Get all diary entries
app.get('/api/diary', authenticateToken, (req, res) => {
  (async () => {
    try {
      const result = await dbQuery('SELECT * FROM diary_entries WHERE user_id = $1 ORDER BY date DESC', [
        req.user.userId,
      ]);
      return res.json(result.rows || []);
    } catch (error) {
      return res.status(500).json({ error: 'Server error' });
    }
  })();
});

// Add diary entry
app.post('/api/diary', authenticateToken, (req, res) => {
  const { date, work_done, skills_learned, remarks } = req.body;

  if (!date) {
    return res.status(400).json({ error: 'Date is required' });
  }

  (async () => {
    try {
      const result = await dbQuery(
        `INSERT INTO diary_entries (user_id, date, work_done, skills_learned, remarks) 
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [req.user.userId, date, work_done || '', skills_learned || '', remarks || '']
      );
      return res.status(201).json({
        message: 'Diary entry added successfully',
        id: result.rows?.[0]?.id,
      });
    } catch (error) {
      return res.status(500).json({ error: 'Failed to add diary entry' });
    }
  })();
});

// Update diary entry
app.put('/api/diary/:id', authenticateToken, (req, res) => {
  const { date, work_done, skills_learned, remarks } = req.body;
  const entryId = req.params.id;

  (async () => {
    try {
      const result = await dbQuery(
        `UPDATE diary_entries 
         SET date = $1, work_done = $2, skills_learned = $3, remarks = $4
         WHERE id = $5 AND user_id = $6`,
        [date, work_done, skills_learned, remarks, entryId, req.user.userId]
      );
      if (result.rowCount === 0) return res.status(404).json({ error: 'Diary entry not found' });
      return res.json({ message: 'Diary entry updated successfully' });
    } catch (error) {
      return res.status(500).json({ error: 'Failed to update diary entry' });
    }
  })();
});

// Delete diary entry
app.delete('/api/diary/:id', authenticateToken, (req, res) => {
  const entryId = req.params.id;

  (async () => {
    try {
      const result = await dbQuery('DELETE FROM diary_entries WHERE id = $1 AND user_id = $2', [
        entryId,
        req.user.userId,
      ]);
      if (result.rowCount === 0) return res.status(404).json({ error: 'Diary entry not found' });
      return res.json({ message: 'Diary entry deleted successfully' });
    } catch (error) {
      return res.status(500).json({ error: 'Failed to delete diary entry' });
    }
  })();
});

// ========== NOTIFICATIONS ROUTES ==========

// Unread filter: SQLite uses 0; Postgres uses boolean false (is_read = 0 does NOT match false)
const notificationsUnreadSql = USE_SQLITE
  ? '(is_read = 0 OR is_read IS NULL)'
  : '(is_read IS NOT TRUE)';

// Get notifications (unread only — for student bell / dashboard)
app.get('/api/notifications', authenticateToken, (req, res) => {
  (async () => {
    try {
      const result = await dbQuery(
        `SELECT * FROM notifications WHERE user_id = $1 AND ${notificationsUnreadSql} ORDER BY created_at DESC`,
        [req.user.userId]
      );
      return res.json(result.rows || []);
    } catch (error) {
      return res.status(500).json({ error: 'Server error' });
    }
  })();
});

// ========== ADMIN ROUTES ==========

// High-level overview for admin dashboard
app.get('/api/admin/overview', authenticateToken, requireAdmin, (req, res) => {
  (async () => {
    try {
      const usersResult = await dbQuery(
        'SELECT id, full_name, email, college, created_at, is_admin, is_suspicious, registration_status FROM users ORDER BY created_at DESC'
      );
      const appsResult = await dbQuery(
        `SELECT ia.*, u.full_name, u.email
         FROM internship_applications ia
         JOIN users u ON ia.user_id = u.id
         ORDER BY ia.created_at DESC`
      );
      const diaryResult = await dbQuery(
        `SELECT d.*, u.full_name, u.email
         FROM diary_entries d
         JOIN users u ON d.user_id = u.id
         ORDER BY d.date DESC`
      );

      return res.json({
        users: usersResult.rows || [],
        applications: appsResult.rows || [],
        diaryEntries: diaryResult.rows || [],
      });
    } catch (error) {
      return res.status(500).json({ error: 'Server error' });
    }
  })();
});

// List all users (lightweight)
app.get('/api/admin/users', authenticateToken, requireAdmin, (req, res) => {
  (async () => {
    try {
      const result = await dbQuery(
        'SELECT id, full_name, email, college, created_at, is_admin, registration_status FROM users ORDER BY created_at DESC'
      );
      return res.json(result.rows || []);
    } catch (error) {
      return res.status(500).json({ error: 'Server error' });
    }
  })();
});

// Approve pending user as student or admin (mutually exclusive)
app.put('/api/admin/users/:id/approve', authenticateToken, requireAdmin, (req, res) => {
  const targetId = parseInt(req.params.id, 10);
  const { role } = req.body;
  if (Number.isNaN(targetId)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }
  if (role !== 'student' && role !== 'admin') {
    return res.status(400).json({ error: 'role must be "student" or "admin"' });
  }
  if (req.user.userId === targetId) {
    return res.status(400).json({ error: 'You cannot change your own approval status' });
  }
  const is_admin = role === 'admin';
  (async () => {
    try {
      await dbQuery('UPDATE users SET registration_status = $1, is_admin = $2 WHERE id = $3', [
        'approved',
        is_admin,
        targetId,
      ]);
      return res.json({ message: 'User approved', registration_status: 'approved', is_admin });
    } catch (error) {
      return res.status(500).json({ error: 'Failed to approve user' });
    }
  })();
});

app.put('/api/admin/users/:id/reject', authenticateToken, requireAdmin, (req, res) => {
  const targetId = parseInt(req.params.id, 10);
  if (Number.isNaN(targetId)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }
  if (req.user.userId === targetId) {
    return res.status(400).json({ error: 'You cannot reject your own account' });
  }
  (async () => {
    try {
      await dbQuery('UPDATE users SET registration_status = $1, is_admin = $2 WHERE id = $3', [
        'rejected',
        false,
        targetId,
      ]);
      return res.json({ message: 'User rejected' });
    } catch (error) {
      return res.status(500).json({ error: 'Failed to reject user' });
    }
  })();
});

// Toggle / set admin flag for a user
app.put('/api/admin/users/:id/admin', authenticateToken, requireAdmin, (req, res) => {
  const { is_admin } = req.body;
  const targetId = req.params.id;

  (async () => {
    try {
      await dbQuery('UPDATE users SET is_admin = $1 WHERE id = $2', [!!is_admin, targetId]);
      return res.json({ message: 'User admin status updated' });
    } catch (error) {
      return res.status(500).json({ error: 'Failed to update user admin status' });
    }
  })();
});

// Flag/unflag suspicious users (admin only)
app.put('/api/admin/users/:id/suspicious', authenticateToken, requireAdmin, (req, res) => {
  const { is_suspicious } = req.body;
  const targetId = req.params.id;

  (async () => {
    try {
      await dbQuery('UPDATE users SET is_suspicious = $1 WHERE id = $2', [!!is_suspicious, targetId]);
      return res.json({ message: 'User suspicious status updated' });
    } catch (error) {
      return res.status(500).json({ error: 'Failed to update suspicious status' });
    }
  })();
});

// Delete a user (admin only)
app.delete('/api/admin/users/:id', authenticateToken, requireAdmin, (req, res) => {
  const targetId = parseInt(req.params.id, 10);

  if (Number.isNaN(targetId)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }

  if (req.user.userId === targetId) {
    return res.status(400).json({ error: 'Admins cannot delete themselves' });
  }

  (async () => {
    try {
      const result = await dbQuery('DELETE FROM users WHERE id = $1', [targetId]);
      if (result.rowCount === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      return res.json({ message: 'User deleted successfully' });
    } catch (error) {
      return res.status(500).json({ error: 'Failed to delete user' });
    }
  })();
});

// Mark notification as read
app.put('/api/notifications/:id/read', authenticateToken, (req, res) => {
  (async () => {
    try {
      const readVal = USE_SQLITE ? 1 : true;
      await dbQuery('UPDATE notifications SET is_read = $1 WHERE id = $2 AND user_id = $3', [
        readVal,
        req.params.id,
        req.user.userId,
      ]);
      return res.json({ message: 'Notification marked as read' });
    } catch (error) {
      return res.status(500).json({ error: 'Server error' });
    }
  })();
});

// Admin: all scheduled reminders + all delivered notifications (full audit)
app.get('/api/admin/alert-details', authenticateToken, requireAdmin, (req, res) => {
  (async () => {
    try {
      const remindersResult = await dbQuery(
        `SELECT r.id, r.user_id, r.title, r.description, r.event_datetime, r.status, r.is_sent, r.application_id, r.created_at,
                u.full_name AS user_name, u.email AS user_email,
                ia.company_name AS application_company, ia.role AS application_role
         FROM reminders r
         JOIN users u ON r.user_id = u.id
         LEFT JOIN internship_applications ia ON r.application_id = ia.id
         ORDER BY r.event_datetime DESC`
      );
      const notificationsResult = await dbQuery(
        `SELECT n.id, n.user_id, n.message, n.type, n.is_read, n.application_id, n.created_at,
                u.full_name AS user_name, u.email AS user_email,
                ia.company_name AS application_company, ia.role AS application_role
         FROM notifications n
         JOIN users u ON n.user_id = u.id
         LEFT JOIN internship_applications ia ON n.application_id = ia.id
         ORDER BY n.created_at DESC`
      );
      return res.json({
        reminders: remindersResult.rows || [],
        notifications: notificationsResult.rows || [],
      });
    } catch (error) {
      return res.status(500).json({ error: 'Server error' });
    }
  })();
});

// Reminder routes — message/description, deadline/event_datetime; status pending until email is sent
app.post('/api/reminders', authenticateToken, async (req, res) => {
  const {
    title,
    description,
    message,
    event_datetime,
    deadline,
    application_id,
  } = req.body;

  const bodyMessage = message != null && message !== '' ? message : description;
  const when = event_datetime != null && event_datetime !== '' ? event_datetime : deadline;

  if (!title || !when) {
    return res.status(400).json({ error: 'Title and deadline (date/time) are required' });
  }

  try {
    const userRow = await dbQuery('SELECT email FROM users WHERE id = $1', [req.user.userId]);
    const regEmail = userRow.rows?.[0]?.email;
    if (!regEmail) {
      return res.status(400).json({ error: 'No email on file for this account' });
    }

    const appId = application_id != null ? parseInt(application_id, 10) : null;
    if (appId != null && !Number.isNaN(appId)) {
      await dbQuery('DELETE FROM reminders WHERE application_id = $1 AND user_id = $2', [appId, req.user.userId]);
    }

    const params = [
      req.user.userId,
      title,
      bodyMessage != null ? String(bodyMessage) : '',
      when,
      regEmail,
      Number.isNaN(appId) ? null : appId,
    ];
    const insertSql = USE_SQLITE
      ? `INSERT INTO reminders (user_id, title, description, event_datetime, email, status, application_id)
         VALUES ($1, $2, $3, $4, $5, 'pending', $6)`
      : `INSERT INTO reminders (user_id, title, description, event_datetime, email, status, application_id)
         VALUES ($1, $2, $3, $4, $5, 'pending', $6)
         RETURNING id, user_id, title, description, event_datetime, email, status, is_sent, created_at, application_id`;
    const result = await dbQuery(insertSql, params);

    const row = result.rows?.[0];
    if (row) {
      return res.status(201).json({
        ...row,
        message: row.description,
        deadline: row.event_datetime,
      });
    }
    return res.status(201).json({
      id: result.lastID,
      user_id: req.user.userId,
      title,
      description: bodyMessage != null ? String(bodyMessage) : '',
      message: bodyMessage != null ? String(bodyMessage) : '',
      event_datetime: when,
      deadline: when,
      email: regEmail,
      status: 'pending',
      application_id: Number.isNaN(appId) ? null : appId,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to create reminder' });
  }
});

app.get('/api/reminders', authenticateToken, async (req, res) => {
  try {
    const result = await dbQuery(
      `SELECT id, user_id, title, description, event_datetime, email, status, is_sent, created_at, application_id
       FROM reminders WHERE user_id = $1 ORDER BY event_datetime ASC`,
      [req.user.userId]
    );
    const rows = (result.rows || []).map((r) => ({
      ...r,
      message: r.description,
      deadline: r.event_datetime,
    }));
    return res.json(rows);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load reminders' });
  }
});

app.put('/api/reminders/:id', authenticateToken, async (req, res) => {
  const reminderId = parseInt(req.params.id, 10);
  if (Number.isNaN(reminderId)) {
    return res.status(400).json({ error: 'Invalid reminder ID' });
  }

  const {
    title,
    description,
    message,
    event_datetime,
    deadline,
  } = req.body;

  const bodyMessage = message != null && message !== '' ? message : description;
  const when = event_datetime != null && event_datetime !== '' ? event_datetime : deadline;

  if (!title || !when) {
    return res.status(400).json({ error: 'Title and reminder date/time are required' });
  }

  try {
    const own = await dbQuery('SELECT id FROM reminders WHERE id = $1 AND user_id = $2', [
      reminderId,
      req.user.userId,
    ]);
    if (!own.rows?.[0]) {
      return res.status(404).json({ error: 'Reminder not found' });
    }

    const userRow = await dbQuery('SELECT email FROM users WHERE id = $1', [req.user.userId]);
    const regEmail = userRow.rows?.[0]?.email;

    const updateSql = USE_SQLITE
      ? `UPDATE reminders SET title = $1, description = $2, event_datetime = $3, email = COALESCE($4, email),
          status = 'pending', is_sent = 0
         WHERE id = $5 AND user_id = $6`
      : `UPDATE reminders SET title = $1, description = $2, event_datetime = $3, email = COALESCE($4, email),
          status = 'pending', is_sent = false
         WHERE id = $5 AND user_id = $6`;

    await dbQuery(updateSql, [
      title,
      bodyMessage != null ? String(bodyMessage) : '',
      when,
      regEmail || null,
      reminderId,
      req.user.userId,
    ]);

    const updated = await dbQuery(
      `SELECT id, user_id, title, description, event_datetime, email, status, is_sent, created_at, application_id
       FROM reminders WHERE id = $1`,
      [reminderId]
    );
    const row = updated.rows?.[0];
    if (!row) return res.status(500).json({ error: 'Failed to load updated reminder' });
    return res.json({
      ...row,
      message: row.description,
      deadline: row.event_datetime,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to update reminder' });
  }
});

app.delete('/api/reminders/:id', authenticateToken, async (req, res) => {
  const reminderId = parseInt(req.params.id, 10);
  if (Number.isNaN(reminderId)) {
    return res.status(400).json({ error: 'Invalid reminder ID' });
  }

  try {
    const result = await dbQuery('DELETE FROM reminders WHERE id = $1 AND user_id = $2', [reminderId, req.user.userId]);
    const deleted = result.rowCount ?? result.changes ?? 0;
    if (deleted === 0) {
      return res.status(404).json({ error: 'Reminder not found' });
    }
    return res.json({ message: 'Reminder deleted' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to delete reminder' });
  }
});

const unsentDeadlineSql = USE_SQLITE
  ? 'ia.deadline_email_sent = 0'
  : 'coalesce(ia.deadline_email_sent, false) = false';

const checkDeadlines = async () => {
  try {
    const todayStr = new Date().toISOString().split('T')[0];

    const result = await dbQuery(
      `SELECT ia.id, ia.user_id, ia.company_name, ia.role, ia.deadline_date
       FROM internship_applications ia
       WHERE ia.deadline_date IS NOT NULL
         AND ia.deadline_date = $1
         AND (${unsentDeadlineSql})
         AND ia.status NOT IN ('Selected', 'Rejected')`,
      [todayStr]
    );

    for (const row of result.rows || []) {
      const whenShort = new Date(
        String(row.deadline_date).includes('T')
          ? row.deadline_date
          : `${row.deadline_date}T12:00:00.000Z`
      ).toLocaleDateString(undefined, { dateStyle: 'medium' });

      const message = `${row.company_name} · ${row.role} — application deadline is today (${whenShort}). Open Applications to review.`;

      await dbQuery(
        'INSERT INTO notifications (user_id, message, type, application_id) VALUES ($1, $2, $3, $4)',
        [row.user_id, message, 'deadline', row.id]
      );

      await dbQuery(
        `UPDATE internship_applications SET deadline_email_sent = $1 WHERE id = $2`,
        [USE_SQLITE ? 1 : true, row.id]
      );
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('Failed to process deadline notifications:', e);
  }
};

const reminderPendingSql = USE_SQLITE
  ? `(r.status = 'pending' OR (r.status IS NULL AND (r.is_sent = 0 OR r.is_sent IS NULL)))`
  : `(r.status = 'pending' OR (r.status IS NULL AND (r.is_sent IS NOT TRUE OR r.is_sent IS NULL)))`;

const checkReminders = async () => {
  try {
    const nowIso = new Date().toISOString();

    const result = await dbQuery(
      `SELECT r.id, r.user_id, r.title, r.description, r.event_datetime, r.status, r.application_id
       FROM reminders r
       WHERE r.event_datetime <= $1
         AND (${reminderPendingSql})`,
      [nowIso]
    );

    for (const row of result.rows || []) {
      const whenShort = new Date(row.event_datetime).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      const preview = String(row.description || '').trim();
      const message = preview
        ? `Scheduled alert · ${row.title} — ${whenShort} — ${preview.slice(0, 80)}${preview.length > 80 ? '…' : ''}`
        : `Scheduled alert · ${row.title} — ${whenShort}`;

      await dbQuery(
        'INSERT INTO notifications (user_id, message, type, application_id) VALUES ($1, $2, $3, $4)',
        [row.user_id, message, 'reminder', row.application_id || null]
      );

      await dbQuery(
        `UPDATE reminders SET status = 'sent', is_sent = $1 WHERE id = $2`,
        [USE_SQLITE ? 1 : true, row.id]
      );
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('Failed to process reminders:', e);
  }
};

// Background jobs: scheduled alerts + deadline notifications (in-app only)
cron.schedule('* * * * *', () => {
  checkReminders();
  checkDeadlines();
});

(async () => {
  try {
    await setupDatabase();
    await ensureSchema();
    // eslint-disable-next-line no-console
    console.log('✅ Database schema ensured');
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('❌ Failed to initialize database:', e);
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log('⏰ Scheduled alerts & reminders: node-cron every minute (* * * * *)');
    checkReminders();
    checkDeadlines();
  });
})();
