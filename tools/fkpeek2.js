const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 try{
  await p.query("insert into teams(id,cn,en,ab,c1,c2,lgs) values('TZZ01','测试队','Test FC','TZZ','#111111','#222222',ARRAY['EPL']) on conflict (id) do update set lgs = (select array_agg(distinct x) from unnest(teams.lgs || excluded.lgs) x)");
  const r=await p.query("select * from teams where id='TZZ01'");
  console.log('ok rows',r.rowCount,r.rows[0]);
  await p.query("delete from teams where id='TZZ01'");
 }catch(e){ console.log('ERR',e.message); }
 await p.end();
})();
