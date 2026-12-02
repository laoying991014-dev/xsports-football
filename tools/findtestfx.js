const {Pool}=require('pg');
const feed=require('../src/feed.js');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const key='46218030426ea4f7b6dda5b7e80f79f6';
 const r=await fetch('https://v3.football.api-sports.io/fixtures?date=2026-12-02',{headers:{'x-apisports-key':key}});
 const j=await r.json();
 const ids={39:'EPL',140:'LALIGA',135:'SERIEA',78:'BUNDES',61:'LIGUE1'};
 const fin=j.response.filter(x=>ids[x.league.id]&&['FT','AET','PEN'].includes(x.fixture.status.short));
 console.log('finished target',fin.length);
 const teams=(await p.query('select id,cn,en,ab from teams')).rows;
 const resolve=feed.makeResolver(teams, await feed.readAliases());
 for(const x of fin.slice(0,5)) console.log(ids[x.league.id], x.teams.home.name,'->',resolve(x.teams.home.name),'|',x.teams.away.name,'->',resolve(x.teams.away.name),'|',x.goals.home+':'+x.goals.away,x.fixture.date);
 await p.end();
})();
