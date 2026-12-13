const readline = require('node:readline');
const lectures = require('./lectures.json');
const schema = (properties,required=Object.keys(properties)) => ({type:'object',properties,required,additionalProperties:false});
const integer={type:'integer'}, string={type:'string'};
const tools=[
  {name:'find_lecture',description:'Return a course lecture by number, 1 to 10.',inputSchema:schema({number:integer})},
  {name:'search_lectures',description:'Search lecture titles and topics by keyword.',inputSchema:schema({query:string})},
  {name:'list_free_slots',description:'List future free hourly slots for a workstation and Sofia date. Student session required.',inputSchema:schema({workstationId:integer,date:string})},
  {name:'my_bookings',description:'List only the authenticated student bookings.',inputSchema:schema({})},
  {name:'book_slot',description:'Book a future free workstation slot. Student session required.',inputSchema:schema({workstationId:integer,date:string,hour:integer})},
  {name:'cancel_booking',description:'Cancel an owned future booking.',inputSchema:schema({bookingId:integer})}
];
let service;
async function handle(message) {
  if (!message || typeof message!=='object' || !Object.hasOwn(message,'id')) return;
  const result = value => ({jsonrpc:'2.0',id:message.id,result:value});
  const error = (code,text) => ({jsonrpc:'2.0',id:message.id,error:{code,message:text}});
  if(message.method==='initialize') return result({protocolVersion:message.params?.protocolVersion || '2024-11-05',capabilities:{tools:{}},serverInfo:{name:'lab-booking',version:'1.0.0'}});
  if(message.method==='tools/list') return result({tools});
  if(message.method!=='tools/call') return error(-32601,'Unknown method');
  const name=message.params?.name, args=message.params?.arguments || {};
  if(!tools.some(t=>t.name===name)) return error(-32602,'Unknown tool');
  try {
    let text;
    if(name==='find_lecture') {
      const lecture=lectures.find(l=>l.number===args.number);
      if(!lecture) return result({content:[{type:'text',text:`There is no lecture ${args.number}. The course has lectures 1 to 10.`}],isError:true});
      text=`Lecture ${lecture.number}: ${lecture.title}. Topics: ${lecture.topics}`;
    } else if(name==='search_lectures') {
      if(typeof args.query!=='string') throw new Error('Invalid query');
      const matches=lectures.filter(l=>`${l.title} ${l.topics}`.toLowerCase().includes(args.query.toLowerCase()));
      text=matches.length ? matches.map(l=>`Lecture ${l.number}: ${l.title}. Topics: ${l.topics}`).join('\n') : `No lectures match "${args.query}".`;
    } else {
      if(!process.env.MCP_TOKEN || !process.env.DATABASE_URL) return result({content:[{type:'text',text:'Unauthorized'}],isError:true});
      service ||= require('../services/mcpService').createMcpService(require('../data/mcpData'),require('../services/bookingService').createBookingService(require('../data/bookingData')));
      text=JSON.stringify(await service.call(process.env.MCP_TOKEN,name,args));
    }
    return result({content:[{type:'text',text}],isError:false});
  } catch(e) {return result({content:[{type:'text',text:e.expose ? e.message : 'Tool request failed'}],isError:true});}
}
if(require.main===module) {
  const rl=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
  let pending=Promise.resolve();
  rl.on('line',line=>{pending=pending.then(async()=>{
    let message;
    try {message=JSON.parse(line);} catch {console.log(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}}));return;}
    const response=await handle(message);if(response) console.log(JSON.stringify(response));
  });});
  rl.on('close',()=>pending.finally(async()=>{if(service) await require('../data/db').pool.end();}));
}
module.exports={handle};
