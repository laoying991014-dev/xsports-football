(async()=>{
 const base='https://slb.haoyun999.cn/api';
 const h={'User-Agent':'Mozilla/5.0','Referer':'https://xx.spftll.cn/'};
 for(const q of ['', '?leagueId=36','?leagueId=36&season=2026','?leId=36','?league=36']){
   try{
     const r=await fetch(base+'/dataapi/matchextend/getcuprank'+q,{headers:h});
     const t=await r.text();
     console.log(q||'(none)', r.status, t.slice(0,300));
   }catch(e){ console.log(q,'ERR',e.message); }
 }
})();
