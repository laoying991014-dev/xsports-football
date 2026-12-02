(async()=>{
  const r=await fetch('https://slb.haoyun999.cn/api/match/GetList',{headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',Referer:'https://xx.spftll.cn/'}});
  const j=await r.json();
  const arr=(j.data&&(j.data.list||j.data.rows))||j.data||[];
  console.log('count',Array.isArray(arr)?arr.length:'?');
  const list=Array.isArray(arr)?arr:[];
  list.slice(0,5).forEach(x=>console.log(JSON.stringify(x).slice(0,300)));
  const ids=['3068903','3110177','3110181','3094527'];
  list.filter(x=>ids.includes(String(x.matchId))).forEach(x=>console.log('HIT',x.matchId,x.footMatchState,x.homeScore,x.awayScore,x.matchTime,x.home,x.away));
})();
