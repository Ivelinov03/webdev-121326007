const db = require('./db');
const { AppError } = require('../services/errors');
async function resolveGoogle(sub,email,linkId) {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const {rows:[linked]} = await client.query('SELECT id,email,role FROM users WHERE google_id=$1',[sub]);
    let user;
    if(linkId) {
      const {rows:[local]} = await client.query('SELECT id,email,role,google_id FROM users WHERE id=$1 FOR UPDATE',[linkId]);
      if(!local || local.email.toLowerCase() !== email) throw new AppError(403,'Use the Google account matching your local email');
      if((linked && linked.id !== linkId) || (local.google_id && local.google_id !== sub)) throw new AppError(409,'This Google account is already linked');
      const {rows} = await client.query('UPDATE users SET google_id=$1 WHERE id=$2 RETURNING id,email,role',[sub,linkId]); user=rows[0];
    } else if(linked) user=linked;
    else {
      const {rowCount} = await client.query('SELECT id FROM users WHERE lower(email)=$1',[email]);
      if(rowCount) throw new AppError(409,'Sign in locally, then link your Google account from Account');
      const {rows} = await client.query("INSERT INTO users(email,google_id,role) VALUES($1,$2,'student') RETURNING id,email,role",[email,sub]); user=rows[0];
    }
    await client.query('COMMIT'); return user;
  } catch(e) { await client.query('ROLLBACK'); throw e; }
  finally { client.release(); }
}
module.exports={resolveGoogle};
