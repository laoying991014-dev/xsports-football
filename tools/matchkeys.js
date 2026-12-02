(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Referer':'https://xx.spftll.cn/'};
 const j=await fetch('https://slb.haoyun999.cn/api/Game/GetSinglePassMatchs',{headers:h}).then(r=>r.json());
 const m=j.data[0].list[0];
 console.log(Object.keys(m).join('\n'));
 console.log(JSON.stringify({league:m.leagueChs,leagueId:m.leagueId,leagueID:m.leagueID,homeId:m.homeId,awayId:m.awayId,homeRank:m.homeRank,awayRank:m.awayRank}));
})();
