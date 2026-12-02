const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const a=await p.query("select count(*) total, count(nullif(logo,'')) withlogo from teams");
 console.log(a.rows[0]);
 const b=await p.query("select id,cn,en from teams where logo is null or logo='' order by id");
 console.log('still missing',b.rows.length,b.rows.map(r=>r.cn+'/'+r.en).join(' | '));
 const c=await p.query("select id,logo from teams where id in ('PSG','NFO','BMG','M05','BRE','MET','LEE','SHU')");
 console.log(c.rows);
 await p.end();
})();
