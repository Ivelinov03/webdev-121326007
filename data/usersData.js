const db = require('./db');

async function findUserByEmail(email, client = db) {
  const { rows } = await client.query(
    'SELECT id, email, password_hash, role FROM users WHERE lower(email) = lower($1)',
    [email]
  );
  return rows[0] || null;
}

async function findUserById(id, client = db) {
  const { rows } = await client.query(
    'SELECT id, email, role FROM users WHERE id = $1',
    [id]
  );
  return rows[0] || null;
}

module.exports = {
  findUserByEmail,
  findUserById,
};
