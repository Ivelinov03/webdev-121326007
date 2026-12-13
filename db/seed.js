const crypto = require('crypto');
const db = require('../data/db');
const seedData = require('../data/seedData');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64);
  return `${salt}:${derivedKey.toString('hex')}`;
}

function validateEnv() {
  const dbUrl = process.env.DATABASE_URL;
  const studentPassword = process.env.SEED_STUDENT_PASSWORD;
  const staffPassword = process.env.SEED_STAFF_PASSWORD;

  if (!dbUrl || typeof dbUrl !== 'string' || !dbUrl.trim()) {
    console.error('Error: DATABASE_URL is missing or whitespace-only.');
    process.exitCode = 1;
    return false;
  }
  if (!studentPassword || typeof studentPassword !== 'string' || !studentPassword.trim()) {
    console.error('Error: SEED_STUDENT_PASSWORD is missing or whitespace-only.');
    process.exitCode = 1;
    return false;
  }
  if (!staffPassword || typeof staffPassword !== 'string' || !staffPassword.trim()) {
    console.error('Error: SEED_STAFF_PASSWORD is missing or whitespace-only.');
    process.exitCode = 1;
    return false;
  }
  return true;
}

async function seed() {
  if (!validateEnv()) {
    return;
  }

  const studentPassword = process.env.SEED_STUDENT_PASSWORD;
  const staffPassword = process.env.SEED_STAFF_PASSWORD;

  let client;
  try {
    client = await db.pool.connect();
    await client.query('BEGIN');

    // Seed users via data layer
    const studentHash = hashPassword(studentPassword);
    const staffHash = hashPassword(staffPassword);

    await seedData.seedUser(client, 'student@example.test', studentHash, 'student');
    await seedData.seedUser(client, 'staff@example.test', staffHash, 'staff');

    // Seed 3 labs and workstations via data layer
    const labsData = [
      { name: 'AI & Robotics Lab', location: 'Building A, Room 101', equipment: 'Workstations, Robotic Arms, GPUs' },
      { name: 'Networks & Security Lab', location: 'Building B, Room 204', equipment: 'Cisco Routers, Firewalls, Secure Terminal PCs' },
      { name: 'Software Engineering Lab', location: 'Building C, Room 305', equipment: 'Dual-Monitor PCs, Linux Workstations, Whiteboards' }
    ];

    for (const lab of labsData) {
      const labId = await seedData.seedLab(client, lab.name, lab.location, lab.equipment);
      if (labId) {
        await seedData.seedWorkstationsForLab(client, labId, ['Workstation 1', 'Workstation 2', 'Workstation 3']);
      }
    }

    await client.query('COMMIT');
    console.log('Database seeded successfully.');
  } catch (err) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('Rollback failed:', rollbackErr);
      }
    }
    console.error('Seeding failed:', err.message);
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
  seed();
}

module.exports = seed;
