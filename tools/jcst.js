const { Client } = require('pg');
(async()=>{
  const c=new Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
  await c.connect();
  const q=await c.query("select id,jc,st,min,sc_h,sc_a,ht_h,ht_a,day,time from matches where jc is not null order by day,time");
  q.rows.forEach(r=>console.log([r.jc,r.st,r.min,r.sc_h+':'+r.sc_a,r.day,r.time,r.id].join(' ')));
  await c.end();
})();
