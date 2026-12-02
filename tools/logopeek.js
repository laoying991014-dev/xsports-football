const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const r=await p.query("select id,cn,logo from teams order by id limit 8");
 console.log(r.rows);
 const m=await p.query("select id,cn,logo from teams where logo is null limit 20");
 console.log('missing',m.rows);
 await p.end();
})();
