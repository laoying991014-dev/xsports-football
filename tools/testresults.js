const {Pool}=require('pg');
const feed=require('../src/feed.js');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
const pad=n=>(n<10?'0':'')+n;
(async()=>{
 const kick=new Date(Date.now()-120*60000);
 const loc=new Date(kick.getTime()+390*60000);
 const day=`${loc.getUTCFullYear()}-${pad(loc.getUTCMonth()+1)}-${pad(loc.getUTCDate())}`;
 const time=`${pad(loc.getUTCHours())}:${pad(loc.getUTCMinutes())}`;
 const teams=(await p.query("select id,en from teams where id in ('INT','NAP')")).rows;
 console.log('teams',teams);
 await p.query(`insert into matches(id,lg,h,a,st,min,day,time,venue,ref,odds) values('test-res-1','SERIEA','INT','NAP','live',60,$1,$2,'','',$3)
   on conflict (id) do update set st='live', sc_h=null, sc_a=null, day=excluded.day, time=excluded.time`,[day,time,{h:1.5,d:3.8,a:5}]);
 console.log('test match inserted',day,time);
 global.fetch=async()=>({ok:true,headers:{get:()=>'99'},json:async()=>({response:[{league:{id:135,name:'Serie A'},fixture:{date:kick.toISOString(),status:{short:'FT'}},teams:{home:{name:'Inter'},away:{name:'Napoli'}},goals:{home:2,away:1}}]})});
 const s=await feed.syncResults(p,{apiKey:'test'});
 console.log('syncResults',JSON.stringify(s));
 const m=(await p.query("select id,st,sc_h,sc_a from matches where id='test-res-1'")).rows;
 console.log('after',m);
 await p.query("delete from matches where id='test-res-1'");
 console.log('cleaned');
 await p.end();
})();
