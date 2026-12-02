const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const {rows}=await p.query('select id,cn,en,ab from teams');
 console.log('teams',rows.length, rows.filter(t=>['MCI','ARS','LIV','MUN','CHE','TOT'].includes(t.id)).map(t=>t.id+'/'+t.en).join(', '));
 const r=await p.query("select conname, pg_get_constraintdef(oid) d from pg_constraint where conrelid='matches'::regclass");
 console.log(r.rows);
 await p.end();
})();
