(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Accept':'application/json'};
 const paths=['topscorers.php','scorers.php','lookuptopscorers.php','lookup_all_players.php?l=4328&s=2026-2027','playerstats.php?l=4328&s=2026-2027'];
 for(const p of paths){
  const u='https://www.thesportsdb.com/api/v1/json/123/'+p+(p.includes('?')?'':'?l=4328&s=2026-2027');
  const r=await fetch(u,{headers:h}); const t=await r.text(); console.log(p,r.status,t.length,t.slice(0,80));
 }
})();
