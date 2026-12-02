(async()=>{
  const j=await (await fetch('https://slb.haoyun999.cn/api/match/GetList',{headers:{'User-Agent':'Mozilla/5.0 Chrome/131.0','Referer':'https://xx.spftll.cn/'}})).json();
  const groups=j.data||[];
  console.log('groups',groups.length);
  groups.forEach(g=>{
    const ml=g.matchList||[];
    console.log(g.saleDate,g.saleWeek,ml.length, ml[0]?('sample state='+ml[0].footMatchState+' '+ml[0].home+' '+ml[0].homeScore+':'+ml[0].awayScore):'');
  });
  const all=groups.flatMap(g=>g.matchList||[]);
  console.log('total',all.length,'states',[...new Set(all.map(x=>x.footMatchState))]);
  ['3068903','3110177','3110181','3094527'].forEach(id=>{const x=all.find(y=>String(y.matchId)===id); console.log('ID',id,x?[x.footMatchState,x.home,x.away,x.homeScore,x.awayScore,x.matchTime].join(' | '):'not found');});
})();
