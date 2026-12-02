const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{ const r=await p.query("delete from matches m using teams t where m.h=m.a"); console.log('deleted',r.rowCount); const c=await p.query('select count(*) c from matches'); console.log('matches',c.rows[0].c); await p.end(); })();
