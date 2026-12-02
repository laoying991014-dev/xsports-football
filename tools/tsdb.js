(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Accept':'application/json'};
 for(const u of ['https://www.thesportsdb.com/api/v1/json/123/lookuptable.php?l=4328&s=2025-2026','https://www.thesportsdb.com/api/v1/json/123/lookuptable.php?l=4328&s=2026-2027']){
  const r=await fetch(u,{headers:h}); const t=await r.text(); console.log(u,r.status,t.length,t.slice(0,300));
 }
})();
