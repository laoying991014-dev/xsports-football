const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 for (const q of ['select count(*) c from matches','select count(*) c from teams','select count(*) c from users','select id,lg,h,a,st,day,time from matches order by id limit 5','select key,value from settings where key=\'sync_last\'']){
   try{ console.log(q, JSON.stringify((await p.query(q)).rows).slice(0,300)); }catch(e){ console.log(q,'ERR',e.message); }
 }
 await p.end();
})();
