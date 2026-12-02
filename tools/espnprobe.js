(async()=>{
 const h={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36','Accept':'application/json'};
 const us=['https://site.web.api.espn.com/apis/v2/sports/soccer/eng.1/standings?season=2026','https://site.web.api.espn.com/apis/site/v2/sports/soccer/eng.1/leaders','https://site.web.api.espn.com/apis/v2/sports/soccer/eng.1/standings'];
 for(const u of us){
  const r=await fetch(u,{headers:h}); const t=await r.text(); console.log(u,r.status,t.length,t.slice(0,150));
 }
})();
