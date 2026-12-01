const {Pool}=require('pg');
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const m=await pool.query("select id,lg,h,a,st,sc_h,sc_a,odds from matches where st='ft' and sc_h is not null order by id");
 console.log(m.rows.map(r=>[r.id,r.lg,r.h,r.a,r.st,r.sc_h,r.sc_a,JSON.stringify(r.odds)].join(' ')).join('\n'));
 await pool.end();
})();
