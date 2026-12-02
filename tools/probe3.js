(async()=>{
 const h={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36','Referer':'https://www.fotmob.com/','Accept':'*/*'};
 for(const u of ['https://www.fotmob.com/api/data/leagues?id=47&ccode3=MMN','https://www.fotmob.com/api/leagues?id=47&ccode3=MMN','https://www.thesportsdb.com/api/v1/json/3/lookuptable.php?l=4328&s=2025-2026']){
  const r=await fetch(u,{headers:h}); const t=await r.text(); console.log(u,r.status,t.length,t.slice(0,100));
 }
})();
