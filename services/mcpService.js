const crypto=require('node:crypto');
const {AppError,requireUser}=require('./errors');
const hash=token=>crypto.createHash('sha256').update(token).digest('hex');
function createMcpService(data,bookings) {
  return {
    async issue(user,sid) {requireUser(user,'student');const token=crypto.randomBytes(32).toString('hex');await data.save(hash(token),sid);return token;},
    async call(token,name,args={}) {
      if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)) throw new AppError(401,'Unauthorized');
      const user=await data.resolve(hash(token)); requireUser(user,'student');
      switch(name) {
        case 'list_free_slots':return bookings.slots(user,args.workstationId,args.date);
        case 'my_bookings':return bookings.mine(user);
        case 'book_slot':return bookings.book(user,args.workstationId,args.date,args.hour);
        case 'cancel_booking':return bookings.cancel(user,args.bookingId);
        default:throw new AppError(400,'Unknown tool');
      }
    }
  };
}
module.exports={createMcpService};
