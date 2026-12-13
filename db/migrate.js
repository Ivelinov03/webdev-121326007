const fs = require('fs');
const path = require('path');
const db = require('../data/db');

function validateEnv() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl || typeof dbUrl !== 'string' || !dbUrl.trim()) {
    console.error('Error: DATABASE_URL is missing or whitespace-only.');
    process.exitCode = 1;
    return false;
  }
  return true;
}

async function runMigrations() {
  if (!validateEnv()) {
    return;
  }

  let client;
  try {
    client = await db.pool.connect();
    await client.query('BEGIN');

    // Ensure migrations table exists first
    await client.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        name TEXT UNIQUE NOT NULL,
        applied_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Get applied migrations
    const { rows: appliedRows } = await client.query('SELECT name FROM migrations');
    const applied = new Set(appliedRows.map((r) => r.name));

    const migrationsDir = path.join(__dirname, 'migrations');
    if (!fs.existsSync(migrationsDir)) {
      console.log('No migrations directory found.');
      await client.query('COMMIT');
      return;
    }

    const files = fs.readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`Migration already applied: ${file}`);
        continue;
      }

      console.log(`Applying migration: ${file}`);
      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, 'utf8');

      await client.query(sql);
      await client.query('INSERT INTO migrations (name) VALUES ($1)', [file]);
      console.log(`Successfully applied: ${file}`);
    }

    await client.query('COMMIT');
    console.log('All migrations completed successfully.');
  } catch (err) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('Rollback failed:', rollbackErr);
      }
    }
    console.error('Migration failed:', err.message);
    process.exitCode = 1;
  } finally {
    if (client) {
      client.release();
    }
    if (require.main === module) {
      await db.pool.end();
    }
  }
}

if (require.main === module) {
  runMigrations();
}

module.exports = runMigrations;
