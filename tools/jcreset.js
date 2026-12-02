const { Client } = require('pg');
const { fetchList, syncJc, syncJcResults } = require('../src/jc');
(async()=>{
  const c=new Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
  await c.connect();
  await c.query('alter table matches add column if not exists jc_mid text');
  const lr=await fetchList();
  const map=new Map(lr.list.map(m=>[m.lotteryId,String(m.matchId)]));
  for(const [lot,mid] of map){ await c.query('update matches set jc_mid=$2 where jc=$1',[lot,mid]); }
  const r1=await c.query("update matches set st='up', sc_h=null, sc_a=null, ht_h=null, ht_a=null, min=null where jc is not null and jc_mid is null and st='ft'");
  console.log('reset wrong ft', r1.rowCount);
  const s=await syncJc(c);
  console.log('sync', s.events, 'up',s.upserted,'merge',s.merged,'err',s.errors.slice(0,3));
  const r2=await syncJcResults(c);
  console.log('results', JSON.stringify(r2));
  const q=await c.query('select jc,jc_mid,st,sc_h,sc_a,day,time from matches where jc is not null order by day,time');
  q.rows.forEach(x=>console.log([x.jc,x.jc_mid,x.st,x.sc_h+':'+x.sc_a,x.day,x.time].join(' ')));
  await c.end();
})();
