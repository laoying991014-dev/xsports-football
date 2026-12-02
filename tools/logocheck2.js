const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const a=await p.query("select count(*) total, count(nullif(logo,'')) withlogo from teams");
 console.log(a.rows[0]);
 const u=await p.query("select distinct t.id,t.cn,t.en,t.logo from matches m join teams t on t.id in (m.h,m.a) where t.logo is null or t.logo=''");
 console.log('in-use missing',u.rows);
 const s=await p.query("select count(*) c from teams where logo is null or logo=''");
 console.log('all missing',s.rows[0].c);
 await p.end();
})();
