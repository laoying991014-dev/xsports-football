(async()=>{
  const base='https://xsports-football.onrender.com';
  for(let i=0;i<14;i++){
    await new Promise(s=>setTimeout(s,20000));
    try{
      const r=await fetch(base+'/api/bootstrap',{cache:'no-store'});
      const j=await r.json();
      const fx=(j.matches||[]).filter(m=>String(m.id).startsWith('fx'));
      console.log(new Date().toLocaleTimeString(),'matches',(j.matches||[]).length,'fx',fx.length, fx.slice(0,4).map(m=>m.lg+' '+m.h+'v'+m.a+' '+m.day+' '+m.time).join(' | '));
      if(fx.length) { console.log('SAMPLE',JSON.stringify(fx[0]).slice(0,600)); break; }
    }catch(e){ console.log('err',e.message); }
  }
})();
