const {Pool}=require('pg');
const feed=require('../src/feed.js');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const extra=require('../src/feed.js');
 const all=await p.query("select id,en from teams where cn = en");
 console.log('before',all.rowCount,all.rows.map(r=>r.en).join(', '));
 for(const r of all.rows){
   const cn=(feed.EXTRA_CN||{})[r.en];
   if(cn){ await p.query('update teams set cn=$1 where id=$2',[cn,r.id]); }
 }
 const after=await p.query("select id,en,cn from teams where cn = en");
 console.log('after',after.rowCount,after.rows.map(r=>r.en).join(', '));
 await p.end();
})();
