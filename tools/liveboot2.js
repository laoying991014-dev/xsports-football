const B='https://xsports-football.onrender.com';
(async()=>{
  for(let i=0;i<6;i++){
    const r=await fetch(B+'/api/bootstrap');
    if(r.ok){const j=await r.json();
      console.log('matches',j.matches.length,'leagues',j.leagues.map(l=>l.cn).join('/'));
      const jc=j.matches.filter(m=>m.jc);
      console.log('jc',jc.length,'first',jc[0]&&[jc[0].jc,jc[0].day,jc[0].time,jc[0].lg].join(' '));
      console.log('hasOdds',jc.filter(m=>m.o&&m.o.h).length,'hasScore',jc.filter(m=>m.o&&m.o.sc).length);
      break;
    }
    await new Promise(s=>setTimeout(s,15000));
  }
})();
