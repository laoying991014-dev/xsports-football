const {Pool}=require('pg');
const pad=n=>(n<10?'0':'')+n;
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const loc=new Date(Date.now()-120*60000+390*60000);
 const day=`${loc.getUTCFullYear()}-${pad(loc.getUTCMonth()+1)}-${pad(loc.getUTCDate())}`;
 const time=`${pad(loc.getUTCHours())}:${pad(loc.getUTCMinutes())}`;
 await p.query("insert into matches(id,lg,h,a,st,min,day,time,venue,ref,odds) values('tmp-conn-1','SERIEA','INT','NAP','live',60,$1,$2,'','',$3) on conflict (id) do update set st='live',sc_h=null,sc_a=null,day=excluded.day,time=excluded.time",[day,time,{h:1.5,d:3.8,a:5}]);
 console.log('inserted',day,time);
 await p.end();
})();
