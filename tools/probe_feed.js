(async()=>{
 const urls=[
  'https://www.thesportsdb.com/api/v1/json/123/eventsnextleague.php?id=432',
  'https://www.thesportsdb.com/api/v1/json/123/eventspastleague.php?id=432',
  'https://www.thesportsdb.com/api/v1/json/123/eventsday.php?d=2026-12-02&s=Soccer',
 ];
 for(const u of urls){
  try{
   const r=await fetch(u);
   const j=await r.json();
   const ev=j.events||[];
   console.log('---',u,'status',r.status,'events',ev.length);
   console.log(ev.slice(0,3).map(e=>[e.dateEvent,e.strTime,e.strLeague,e.strHomeTeam,e.strAwayTeam,e.intHomeScore,e.intAwayScore,e.strStatus].join(' | ')).join('\n'));
  }catch(e){console.log('ERR',u,e.message)}
 }
})();
