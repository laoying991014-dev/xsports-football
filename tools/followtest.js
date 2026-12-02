(async()=>{
  const b='https://xsports-football.onrender.com';
  const h=await fetch(b+'/api/health').then(r=>r.json()).catch(e=>({err:e.message}));
  console.log('health',JSON.stringify(h));
  const boot=await fetch(b+'/api/bootstrap').then(r=>r.json()).catch(e=>({err:e.message}));
  console.log('boot matches',boot.matches&&boot.matches.length,'first',boot.matches&&boot.matches[0]&&boot.matches[0].id);
  const f=await fetch(b+'/api/my/follows').then(async r=>[r.status,await r.text()]);
  console.log('follows anon',f[0],f[1].slice(0,80));
})();
