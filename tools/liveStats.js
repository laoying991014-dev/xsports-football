(async()=>{
 const d=await fetch('https://xsports-football.onrender.com/api/bootstrap').then(r=>r.json());
 console.log('matches',d.matches&&d.matches.length,'stats?',!!d.stats,'leagues',d.stats&&d.stats.leagues.map(l=>l.k+':'+l.table.length+'/'+l.scorers.length).join(' | '));
 const e=d.stats&&d.stats.leagues[0];
 console.log('top',e&&e.table.slice(0,3).map(r=>r.rank+'.'+r.team+' '+r.pts).join(' / '));
 console.log('scorers',e&&e.scorers.slice(0,3).map(s=>s.player+' '+s.goals).join(' / '));
})();
