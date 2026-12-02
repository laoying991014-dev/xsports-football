(async()=>{
 const key='46218030426ea4f7b6dda5b7e80f79f6';
 for (const d of ['2026-12-02','2026-11-30']){
   const r=await fetch(`https://v3.football.api-sports.io/fixtures?date=${d}`,{headers:{'x-apisports-key':key}});
   const j=await r.json();
   console.log(d,'status',r.status,'results',j.results,'errors',JSON.stringify(j.errors),'remaining',r.headers.get('x-ratelimit-requests-remaining'));
   const fx=(j.response||[]).filter(x=>['Premier League','La Liga','Serie A','Bundesliga','Ligue 1'].includes(x.league.name));
   console.log(' target fixtures',fx.length, fx.slice(0,2).map(x=>x.league.name+' '+x.teams.home.name+' '+x.goals.home+'-'+x.goals.away+' '+x.teams.away.name+' '+x.fixture.status.short+' '+x.fixture.date));
 }
})();
