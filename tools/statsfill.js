const { Client } = require('pg');
const stats = require('../src/stats');
(async()=>{
 const c=new Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}}); await c.connect();
 const {rows}=await c.query("select ab,en,cn from teams where ab is not null and ab<>''");
 const cnMap={}; for(const r of rows){ cnMap[String(r.ab).toUpperCase()]=r.cn; if(r.en) cnMap['N:'+String(r.en).toLowerCase()]=r.cn; }
 console.log('cnMap',Object.keys(cnMap).length);
 const data=await stats.syncAll(cnMap);
 console.log('leagues',data.leagues.map(l=>l.k+':'+l.table.length+'队/'+l.scorers.length+'射手/'+l.season).join(' | '));
 console.log('EPL top3',data.leagues[0].table.slice(0,3).map(r=>r.rank+'.'+r.team+' '+r.pts+'分 '+r.gf+':'+r.ga).join(' / '));
 console.log('EPL scorer3',data.leagues[0].scorers.slice(0,3).map(s=>s.player+'('+s.team+') '+s.goals).join(' / '));
 await c.query("insert into settings(key,value) values('stats_cache',$1) on conflict(key) do update set value=excluded.value",[data]);
 await c.query("insert into settings(key,value) values('stats_last',$1) on conflict(key) do update set value=excluded.value",[{time:new Date().toISOString(),leagues:data.leagues.length,errors:data.errors}]);
 console.log('saved bytes',JSON.stringify(data).length,'errors',JSON.stringify(data.errors));
 await c.end();
})();



