const u='https://xsports-football.onrender.com/api/bootstrap';
(async()=>{const r=await fetch(u,{cache:'no-store'});const d=await r.json();
console.log('matches',d.matches.length,'leagues',(d.leagues||[]).map(l=>l.k+':'+l.cn).join(' | '));
const st={};d.matches.forEach(m=>st[m.st]=(st[m.st]||0)+1);console.log('st',st);
console.log('days',[...new Set(d.matches.map(m=>m.day))].sort().join(', '));
const noOdds=d.matches.filter(m=>!m.o||(!m.o.h&&!m.o.ahl&&!m.o.oul)).length;console.log('noOdds',noOdds);
console.log('first5',d.matches.slice(0,5).map(m=>m.day+' '+m.time+' '+m.lg+' '+m.h+'v'+m.a).join(' | '));})();
