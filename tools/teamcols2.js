const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const c=await p.query("select column_name,data_type from information_schema.columns where table_name='teams'");
 console.log(c.rows);
 const n=await p.query("select count(*) total, count(logo) withlogo from teams");
 console.log(n.rows[0]);
 await p.end();
})();
