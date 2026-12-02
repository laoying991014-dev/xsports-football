const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 console.log((await p.query("select id,cn,en,ab from teams where ab='FRA'")).rows);
 await p.query("update teams set ab='SGE' where ab='FRA' and en ilike '%Eintracht%'");
 console.log('dup',(await p.query("select ab,count(*) c from teams group by ab having count(*)>1")).rows);
 await p.end();
})();
