const { Client } = require('pg');
const { fetchList } = require('../src/jc');
(async()=>{
  const c=new Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
  await c.connect();
  const lr=await fetchList();
  const ids=lr.list.map(m=>'jc'+m.matchId);
  const r=await c.query("update matches set st='up', min=null, sc_h=null, sc_a=null, ht_h=null, ht_a=null where id = any($1) or jc_mid = any($2)",[ids, lr.list.map(m=>String(m.matchId))]);
  console.log('reset',r.rowCount);
  const q=await c.query("select jc,jc_mid,st,sc_h,sc_a,day,time from matches where jc is not null order by day,time");
  q.rows.forEach(x=>console.log([x.jc,x.jc_mid,x.st,x.sc_h+':'+x.sc_a,x.day,x.time].join(' ')));
  await c.end();
})();
