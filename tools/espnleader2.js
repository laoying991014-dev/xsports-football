(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Accept':'application/json'};
 const j=await fetch('https://site.web.api.espn.com/apis/site/v2/sports/soccer/eng.1/statistics?season=2026',{headers:h}).then(r=>r.json());
 const l=j.stats.find(c=>c.name==='goalsLeaders').leaders[0];
 console.log(Object.keys(l).join(','));
 console.log(JSON.stringify(l.team||null).slice(0,400));
 console.log(JSON.stringify(l.athlete.team||null).slice(0,400));
})();
