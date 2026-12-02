(async()=>{
 const key='46218030426ea4f7b6dda5b7e80f79f6';
 const h={'x-apisports-key':key};
 for(const s of [2026,2025,2024,2023]){
  const r=await fetch(`https://v3.football.api-sports.io/standings?league=39&season=${s}`,{headers:h});
  const t=await r.text();
  let j=null; try{j=JSON.parse(t)}catch(e){}
  console.log('season',s,'status',r.status,'err',j&&j.errors,'resp',j&&j.results, 'first', j&&j.response&&j.response[0]&&j.response[0].league&&j.response[0].league.name);
  if(j&&j.response&&j.response[0]) console.log(JSON.stringify(j.response[0].league.standings[0][0]).slice(0,300));
 }
})();
