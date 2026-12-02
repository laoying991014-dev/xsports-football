(async()=>{
 const r=await fetch('https://xsports-football.onrender.com/api/bootstrap');
 const j=await r.json();
 const logos=Object.keys(j.logos||{});
 console.log('matches',j.matches.length,'logos',logos.length);
 console.log('sample',logos.slice(0,5).map(k=>k+' '+j.logos[k]));
 console.log('NFO',j.logos.NFO,'BAY',j.logos.BAY,'SGE',j.logos.SGE);
 const t=Object.values(j.teams);
 console.log('teams',t.length);
})();
