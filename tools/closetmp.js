const { Client } = require('pg');
(async()=>{
  const c=new Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
  await c.connect();
  const now=new Date(Date.now()+390*60000-5*60000);
  const t=String(now.getUTCHours()).padStart(2,'0')+':'+String(now.getUTCMinutes()).padStart(2,'0');
  const orig=(await c.query("select day,time from matches where id='jc3068903'")).rows[0];
  await c.query("update matches set time=$1 where id='jc3068903'",[t]);
  console.log('set',t,'orig',orig.day,orig.time);
  await c.end();
})();
