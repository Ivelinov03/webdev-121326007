async function seedUser(client, email, passwordHash, role) {
  const { rows } = await client.query(`
    INSERT INTO users (email, password_hash, role)
    VALUES ($1, $2, $3)
    ON CONFLICT (email) DO UPDATE 
    SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role
    RETURNING id;
  `, [email, passwordHash, role]);
  return rows[0]?.id;
}

async function seedLab(client, name, location, equipment) {
  const { rows } = await client.query(`
    INSERT INTO labs (name, location, equipment)
    VALUES ($1, $2, $3)
    ON CONFLICT (name) DO UPDATE 
    SET location = EXCLUDED.location, equipment = EXCLUDED.equipment
    RETURNING id;
  `, [name, location, equipment]);

  let labId = rows[0]?.id;
  if (!labId) {
    const res = await client.query('SELECT id FROM labs WHERE name = $1', [name]);
    labId = res.rows[0]?.id;
  }
  return labId;
}

async function seedWorkstationsForLab(client, labId, workstations) {
  const wsCheck = await client.query('SELECT COUNT(*) FROM workstations WHERE lab_id = $1', [labId]);
  if (parseInt(wsCheck.rows[0].count, 10) === 0) {
    for (const wsName of workstations) {
      await client.query(`
        INSERT INTO workstations (lab_id, name)
        VALUES ($1, $2);
      `, [labId, wsName]);
    }
  }
}

module.exports = {
  seedUser,
  seedLab,
  seedWorkstationsForLab,
};
