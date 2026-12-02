(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Referer':'https://xx.spftll.cn/','Accept':'application/json'};
 const acts=['getscorerank','getscorer','getscorers','gettopscorer','gettopscorers','getplayerrank','getshootrank','getscorelist','getplayerscore','getleaguescore','getteamrank','getteamstat','getteamstats','getleisestat'];
 for(const a of acts){
  const u='https://dataservice.haoyun666.cn/api/matchextend/'+a+'?leagueId=36';
  const r=await fetch(u,{headers:h}); const t=await r.text();
  console.log(a,r.status,t.length,t.slice(0,60).replace(/\n/g,' '));
 }
})();
