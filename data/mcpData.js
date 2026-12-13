const db=require('./db');
async function save(hash,sid) {
  await db.query("INSERT INTO mcp_tokens(token_hash,session_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '1 hour')",[hash,sid]);
}
async function resolve(hash) {
  const {rows} = await db.query("SELECT u.id,u.email,u.role FROM mcp_tokens t JOIN session s ON s.sid=t.session_id JOIN users u ON u.id=(s.sess->'user'->>'id')::integer WHERE t.token_hash=$1 AND t.expires_at>NOW() AND s.expire>NOW()",[hash]);
  return rows[0];
}
module.exports={save,resolve};
