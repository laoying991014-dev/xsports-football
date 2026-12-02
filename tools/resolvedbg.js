const {Pool}=require('pg');
const feed=require('../src/feed.js');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const {rows}=await p.query('select id,cn,en,ab from teams');
 const aliases=await feed.readAliases();
 const resolve=feed.makeResolver(rows,aliases);
 const r=await fetch('https://api.the-odds-api.com/v4/sports/soccer_epl/odds?apiKey=ef181e66ef2c1dbf09619457ba9b3c0c&regions=eu&markets=h2h&oddsFormat=decimal&dateFormat=iso');
 const body=await r.json();
 console.log('status',r.status,'remaining',r.headers.get('x-requests-remaining'),'events',Array.isArray(body)?body.length:body.message);
 if(Array.isArray(body)) body.slice(0,6).forEach(ev=>{
   const hid=resolve(ev.home_team), aid=resolve(ev.away_team);
   console.log(ev.home_team,'->',hid,'|',ev.away_team,'->',aid,'| inDB',rows.some(t=>t.id===hid),rows.some(t=>t.id===aid));
 });
 await p.end();
})();
