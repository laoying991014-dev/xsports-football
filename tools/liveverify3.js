(async()=>{
  const B='https://xsports-football.onrender.com';
  for(let i=0;i<8;i++){
    const r=await fetch(B+'/api/bootstrap');
    if(r.ok){ const j=await r.json();
      console.log('matches',j.matches.length,'leagues',j.leagues.map(l=>l.cn).join('/'));
      console.log(j.matches.map(m=>[m.jc,m.st,m.sc?m.sc.join(':'):'-',m.day,m.time].join(' ')).join('\n'));
      console.log('updatedAt',j.updatedAt);
      return;
    }
    await new Promise(s=>setTimeout(s,15000));
  }
})();
