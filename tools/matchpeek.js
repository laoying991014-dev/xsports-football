const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const t=await p.query('select count(*) c from matches'); console.log('matches',t.rows[0].c);
 const s=await p.query("select id,lg,h,a,st,day,time,odds from matches order by day,time limit 3");
 console.log(JSON.stringify(s.rows,null,1).slice(0,900));
 const n=await p.query("select id,cn,en,lgs from teams where id like 'T%' order by id limit 10");
 console.log('auto teams',n.rowCount, n.rows.map(r=>r.id+'/'+r.en+'/'+JSON.stringify(r.lgs)).join(', '));
 await p.end();
})();
