const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const a=await p.query("select lg,count(*) c from matches group by lg order by c desc");
 console.log(a.rows);
 const s=await p.query("select key,value from settings where key in ('odds_day','extra_cursor','sports_registry','lg_labels')");
 for(const r of s.rows) console.log(r.key, JSON.stringify(r.value).slice(0,300));
 await p.end();
})();
