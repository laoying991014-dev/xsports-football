const key='46218030426ea4f7b6dda5b7e80f79f6';
(async()=>{
 for(const q of ['league=39&season=2026','league=39&season=2025','league=39']){
  try{
   const r=await fetch('https://v3.football.api-sports.io/teams?'+q,{headers:{'x-apisports-key':key}});
   const j=await r.json();
   console.log(q,'| results=',j.results,'| errors=',JSON.stringify(j.errors),'| first=',j.response[0]?j.response[0].team.name:'none');
  }catch(e){console.log(q,'ERR',e.message)}
 }
})();
