const db = require('./db');

async function getAllLabs(client = db) {
  const { rows } = await client.query(
    'SELECT id, name, location, equipment, created_at FROM labs ORDER BY id ASC'
  );
  return rows;
}

async function deleteLab(labId, client = db) {
  await client.query('DELETE FROM labs WHERE id = $1', [labId]);
}

module.exports = {
  getAllLabs,
  deleteLab,
};
