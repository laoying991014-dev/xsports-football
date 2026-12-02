const {Pool}=require('pg');
const feed=require('../src/feed.js');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 try{
  const s=await feed.syncFixtures(p,{apiKey:'ef181e66ef2c1dbf09619457ba9b3c0c'});
  console.log(JSON.stringify(s,null,1).slice(0,3000));
  const c=await p.query('select count(*) c from matches'); console.log('total matches',c.rows[0].c);
  const en=await p.query("select id,en from teams where cn = en order by id");
  console.log('英文队名待补',en.rowCount,en.rows.map(r=>r.id+'/'+r.en).join(', '));
 }catch(e){console.log('ERR',e.stack);}
 await p.end();
})();
