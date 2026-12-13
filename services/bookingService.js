const { AppError, requireUser, positiveId, text } = require('./errors');

// Lexicographic comparison is safe for these fixed-width local calendar strings.
function sofiaNow(now) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Sofia', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23' }).formatToParts(now);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
}
function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new AppError(400, 'Invalid date');
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== date) throw new AppError(400, 'Invalid date');
  return date;
}
function future(date, hour, now) { return `${date}T${String(hour).padStart(2,'0')}:00:00` > sofiaNow(now); }
function createBookingService(data, clock = () => new Date()) {
  return {
    async workstations(user, labId) { requireUser(user); return data.workstations(positiveId(labId)); },
    async slots(user, workstationId, date) {
      requireUser(user, 'student'); workstationId = positiveId(workstationId); validDate(date);
      if (!await data.workstation(workstationId)) throw new AppError(404, 'Workstation not found');
      const taken = new Set((await data.bookedHours(workstationId, date)).map(x => x.hour));
      const now = clock();
      return Array.from({length:10}, (_,i) => i+8).filter(h => future(date,h,now) && !taken.has(h)).map(hour => ({date,hour,workstationId}));
    },
    async book(user, workstationId, date, hour) {
      requireUser(user, 'student'); workstationId = positiveId(workstationId); validDate(date);
      if (!Number.isInteger(hour) || hour < 8 || hour > 17) throw new AppError(400, 'Invalid hour');
      if (!future(date,hour,clock())) throw new AppError(409, 'Past slots cannot be booked');
      if (!await data.workstation(workstationId)) throw new AppError(404, 'Workstation not found');
      try { return await data.book(user.id, workstationId, date, hour); }
      catch (e) { if (e.code === '23505') throw new AppError(409, 'This slot is already booked'); throw e; }
    },
    async cancel(user, id) {
      requireUser(user, 'student'); id = positiveId(id);
      return data.withBooking(id, async (booking, remove) => {
        if (!booking) throw new AppError(404, 'Booking not found');
        if (booking.student_id !== user.id) throw new AppError(403, 'Forbidden');
        if (!future(booking.slot_date,booking.hour,clock())) throw new AppError(409, 'Only future bookings can be cancelled');
        await remove(); return {success:true};
      });
    },
    async mine(user) { requireUser(user,'student'); return data.bookings(user.id); },
    async all(user) { requireUser(user,'staff'); return data.bookings(); },
    async addLab(user, input = {}) {
      requireUser(user,'staff');
      try { return await data.addLab(text(input.name,'name',100),text(input.location,'location',200),text(input.equipment,'equipment',1000)); }
      catch(e) { if(e.code === '23505') throw new AppError(409,'A lab with this name already exists'); throw e; }
    },
    async addWorkstation(user, input = {}) {
      requireUser(user,'staff'); const labId = positiveId(input.labId); const name = text(input.name,'name',100);
      try { return await data.addWorkstation(labId,name); }
      catch(e) { if(e.code === '23503') throw new AppError(404,'Lab not found'); throw e; }
    }
  };
}
module.exports = { createBookingService, sofiaNow, validDate, future };
