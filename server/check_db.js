const sqlite3 = require('sqlite3').verbose();
const { Pool } = require('pg');

const pgPool = new Pool({
  connectionString: 'postgresql://postgres:Jaggu%407330606857@db.biliqsfvibtagdxmvjbu.supabase.co:5432/postgres',
  ssl: { rejectUnauthorized: false }
});

console.log("Checking Postgres...");
pgPool.query("SELECT email, is_admin FROM users", (err, res) => {
  if (err) console.error("PG Error:", err.message);
  else console.log("PG Users:", res.rows);
  pgPool.end();
});

console.log("Checking SQLite...");
const db = new sqlite3.Database('c:/Users/venun/OneDrive/Desktop/Project/server/database.sqlite');
db.all("SELECT email, is_admin FROM users", (err, rows) => {
  if (err) console.error("SQLite Error:", err.message);
  else console.log("SQLite Users:", rows);
});
