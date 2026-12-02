const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const r=await p.query("select m.id,m.day,m.time,t1.en h_en,t2.en a_en from matches m join teams t1 on t1.id=m.h join teams t2 on t2.id=m.a where m.h=m.a");
 console.log('self matches',r.rows);
 const r2=await p.query("select m.id,m.day,t1.en h,t2.en a from matches m join teams t1 on t1.id=m.h join teams t2 on t2.id=m.a where m.lg='LIGUE1' order by m.day limit 3");
 console.log(r2.rows);
 await p.end();
})();
