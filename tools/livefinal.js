(async()=>{
  const r=await fetch('https://xsports-football.onrender.com/api/bootstrap');
  const j=await r.json();
  console.log('matches',j.matches.length,'leagues',j.leagues.length, j.leagues.map(l=>l.cn).join('/'));
  console.log('states',[...new Set(j.matches.map(m=>m.st))],'jc',j.matches.filter(m=>m.jc).length);
})();
