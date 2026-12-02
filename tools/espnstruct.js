(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Accept':'application/json'};
 const j=await fetch('https://site.web.api.espn.com/apis/site/v2/sports/soccer/eng.1/statistics?season=2026',{headers:h}).then(r=>r.json());
 console.log('keys',Object.keys(j).join(','));
 const s=j.stats||j;
 console.log('stats keys',Object.keys(s).join(','));
 console.log(JSON.stringify(s).slice(0,500));
})();
