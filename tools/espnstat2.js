(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Accept':'application/json'};
 const j=await fetch('https://site.web.api.espn.com/apis/v2/sports/soccer/eng.1/standings',{headers:h}).then(r=>r.json());
 const e=j.children[0].standings.entries[0];
 console.log(e.stats.map(s=>s.name+'='+s.value).join(' | '));
 console.log('note',JSON.stringify(e.note));
})();
