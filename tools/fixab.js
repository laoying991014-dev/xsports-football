const {Pool}=require('pg');
const feed=require('../src/feed.js');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const r=await p.query("select id,en,ab from teams where id like 'T%' or id ~ '^[THS][A-Z0-9]{1,2}$'");
 for(const t of r.rows){
   const words=feed.norm(t.en).split(' ').filter(w=>w && !/^\d+$/.test(w));
   const ab=((words.sort((a,b)=>b.length-a.length)[0]||'T').slice(0,3)).toUpperCase();
   if(ab!==t.ab){ await p.query('update teams set ab=$1 where id=$2',[ab,t.id]); console.log(t.en,t.ab,'->',ab); }
 }
 await p.end();
})();
