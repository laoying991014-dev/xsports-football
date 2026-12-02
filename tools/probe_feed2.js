(async()=>{
 for(const d of ['2026-12-02','2026-12-03','2026-12-05','2026-12-09']){
  const r=await fetch('https://www.thesportsdb.com/api/v1/json/123/eventsday.php?d='+d+'&s=Soccer');
  const j=await r.json();
  const ev=j.events||[];
  const lg={};
  ev.forEach(e=>{lg[e.strLeague]=(lg[e.strLeague]||0)+1});
  console.log('==',d,'events',ev.length);
  console.log(Object.keys(lg).slice(0,40).join(' | '));
  const hits=ev.filter(e=>/Premier League|La Liga|Serie A|Bundesliga|Ligue 1|Champions League|World Cup|Asia/i.test(e.strLeague||''));
  console.log('HITS', hits.length, hits.slice(0,6).map(e=>[e.dateEvent,e.strLeague,e.strHomeTeam,e.strAwayTeam,e.strStatus,e.intHomeScore,e.intAwayScore,e.idEvent].join(' | ')).join('\n'));
 }
})();
