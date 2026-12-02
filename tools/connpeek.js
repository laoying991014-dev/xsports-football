const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{ console.log('row',(await p.query("select id,st,sc_h,sc_a from matches where id='tmp-conn-1'")).rows); const s=await p.query("select value from settings where key='results_last'"); console.log('results_last',JSON.stringify(s.rows[0]||null).slice(0,400)); await p.query("delete from matches where id='tmp-conn-1'"); console.log('cleaned'); await p.end(); })();
