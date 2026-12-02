(async()=>{
 const h={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36','Accept':'application/json'};
 const us=[
 'https://site.web.api.espn.com/apis/common/v3/sports/soccer/eng.1/statistics?season=2026',
 'https://site.web.api.espn.com/apis/site/v3/sports/soccer/eng.1/leaders',
 'https://site.web.api.espn.com/apis/common/v3/sports/soccer/eng.1/leaders',
 'https://site.web.api.espn.com/apis/site/v2/sports/soccer/eng.1/statistics?season=2026',
 'https://site.web.api.espn.com/apis/v2/sports/soccer/eng.1/statistics?season=2026'];
 for(const u of us){ try{const r=await fetch(u,{headers:h}); const t=await r.text(); console.log(u,r.status,t.length,t.slice(0,90));}catch(e){console.log('ERR',u,e.message)} }
})();
