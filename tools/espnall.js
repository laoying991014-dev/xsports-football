(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Accept':'application/json'};
 for(const s of ['eng.1','esp.1','ita.1','ger.1','fra.1']){
  try{
   const a=await fetch(`https://site.web.api.espn.com/apis/v2/sports/soccer/${s}/standings`,{headers:h}).then(r=>r.json());
   const b=await fetch(`https://site.web.api.espn.com/apis/site/v2/sports/soccer/${s}/statistics`,{headers:h}).then(r=>r.json());
   const t=a.children&&a.children[0]&&a.children[0].standings.entries||[];
   const g=b.stats&&b.stats.find(c=>c.name==='goalsLeaders');
   console.log(s,'season',a.season&&a.season.displayName,'teams',t.length,'goals',g&&g.leaders.length,'top',g&&g.leaders[0]&&g.leaders[0].athlete.displayName,g&&g.leaders[0]&&g.leaders[0].value);
  }catch(e){console.log(s,'ERR',e.message)}
 }
})();
