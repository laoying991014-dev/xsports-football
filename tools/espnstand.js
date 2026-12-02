(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Accept':'application/json'};
 const j=await fetch('https://site.web.api.espn.com/apis/v2/sports/soccer/eng.1/standings',{headers:h}).then(r=>r.json());
 console.log('top',Object.keys(j).join(','));
 console.log('season',JSON.stringify(j.season||null).slice(0,200));
 const ch=(j.children||[])[0];
 console.log('child keys',Object.keys(ch).join(','));
 const st=ch.standings;
 console.log('standings keys',Object.keys(st).join(','));
 const e=st.entries[0];
 console.log('entry keys',Object.keys(e).join(','));
 console.log(JSON.stringify({team:e.team,stats:e.stats},null,0).slice(0,900));
})();
