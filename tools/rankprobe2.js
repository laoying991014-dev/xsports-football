(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Referer':'https://xx.spftll.cn/','Accept':'application/json'};
 for(const q of ['', '?leagueId=36','?leagueId=1','?matchId=']){
  const u='https://dataservice.haoyun666.cn/api/matchextend/getcuprank'+q;
  const r=await fetch(u,{headers:h}); const t=await r.text();
  console.log(q||'(none)',r.status,t.length,t.slice(0,400));
 }
})();
