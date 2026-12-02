(async()=>{
  const base='https://xsports-football.onrender.com';
  for(let i=0;i<6;i++){
    try{
      const r=await fetch(base+'/admin',{cache:'no-store'});
      const t=await r.text();
      console.log('try',i,r.status,'syncBtn:'+t.includes('同步真实赛事'));
      if(t.includes('同步真实赛事')) break;
    }catch(e){console.log('try',i,'err',e.message);}
    await new Promise(s=>setTimeout(s,15000));
  }
  const h=await fetch(base+'/api/health').then(r=>r.text()).catch(e=>'err '+e.message);
  console.log('health',h.slice(0,200));
})();
