const {Pool}=require('pg');
const feed=require('../src/feed.js');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 try{
   const s=await feed.syncFixtures(p,{apiKey:'ef181e66ef2c1dbf09619457ba9b3c0c',sports:['EPL']});
   console.log(JSON.stringify(s,null,1).slice(0,2000));
 }catch(e){ console.log('ERR',e.stack); }
 await p.end();
})();
