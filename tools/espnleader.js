(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Accept':'application/json'};
 const j=await fetch('https://site.web.api.espn.com/apis/site/v2/sports/soccer/eng.1/statistics?season=2026',{headers:h}).then(r=>r.json());
 const cat=j.stats.find(c=>c.name==='goalsLeaders');
 console.log('cat keys',Object.keys(cat).join(','),'leaders',cat.leaders.length);
 console.log(JSON.stringify(cat.leaders[0],null,1).slice(0,1600));
})();
