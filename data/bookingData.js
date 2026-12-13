const db = require('./db');
const rows = async (sql, params = []) => (await db.query(sql,params)).rows;
module.exports = {
  workstations: labId => rows('SELECT id, lab_id, name FROM workstations WHERE lab_id=$1 ORDER BY id',[labId]),
  workstation: async id => (await rows('SELECT id FROM workstations WHERE id=$1',[id]))[0],
  bookedHours: (id,date) => rows('SELECT hour FROM bookings WHERE workstation_id=$1 AND slot_date=$2',[id,date]),
  book: async (user,id,date,hour) => (await rows('INSERT INTO bookings(student_id,workstation_id,slot_date,hour) VALUES($1,$2,$3,$4) RETURNING id, student_id, workstation_id, slot_date::text, hour',[user,id,date,hour]))[0],
  bookings: user => rows(`SELECT b.id,b.student_id,b.workstation_id,b.slot_date::text,b.hour,w.name AS workstation_name,l.name AS lab_name,u.email FROM bookings b JOIN workstations w ON w.id=b.workstation_id JOIN labs l ON l.id=w.lab_id JOIN users u ON u.id=b.student_id ${user === undefined ? '' : 'WHERE b.student_id=$1'} ORDER BY b.slot_date,b.hour,b.id`,user === undefined ? [] : [user]),
  addLab: async (name,location,equipment) => (await rows('INSERT INTO labs(name,location,equipment) VALUES($1,$2,$3) RETURNING *',[name,location,equipment]))[0],
  addWorkstation: async (labId,name) => (await rows('INSERT INTO workstations(lab_id,name) VALUES($1,$2) RETURNING id,lab_id,name',[labId,name]))[0],
  async withBooking(id, action) {
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      const {rows} = await client.query('SELECT id,student_id,slot_date::text,hour FROM bookings WHERE id=$1 FOR UPDATE',[id]);
      const result = await action(rows[0], () => client.query('DELETE FROM bookings WHERE id=$1',[id]));
      await client.query('COMMIT'); return result;
    } catch(e) { await client.query('ROLLBACK'); throw e; }
    finally { client.release(); }
  }
};

