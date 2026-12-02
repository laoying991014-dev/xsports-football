(async()=>{
 const h={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36','Accept':'*/*','Referer':'https://www.sofascore.com/'};
 for(const u of ['https://www.sofascore.com/api/v1/unique-tournament/17/seasons','https://transfermarkt-api.fly.dev/competitions/GB1/topscorers']){
  const r=await fetch(u,{headers:h}); const t=await r.text(); console.log(u,r.status,t.length,t.slice(0,200));
 }
})();
