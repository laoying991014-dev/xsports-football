const B='https://xsports-football.onrender.com';
(async()=>{
  let r=await fetch(B+'/api/health'); console.log('health',r.status,await r.text());
  const login=await fetch(B+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({u:'admin',p:'admin888'})});
  const ck=login.headers.getSetCookie?login.headers.getSetCookie():[login.headers.get('set-cookie')];
  const cookie=(ck||[]).map(s=>String(s).split(';')[0]).join('; ');
  console.log('login',login.status,!!cookie);
  let t=Date.now();
  r=await fetch(B+'/api/admin/jc',{method:'POST',headers:{cookie}});
  console.log('jc',r.status,await r.text(),(Date.now()-t)+'ms');
  t=Date.now();
  r=await fetch(B+'/api/bootstrap');
  const j=await r.json();
  console.log('boot',r.status,(Date.now()-t)+'ms','matches',j.matches.length,'leagues',j.leagues.length);
  const jc=j.matches.filter(m=>m.jc);
  console.log('jc matches',jc.length);
  jc.slice(0,4).forEach(m=>console.log(m.jc,m.day,m.time,m.lg,m.hName||m.h,m.aName||m.a,'odds keys',Object.keys(m.o||{}).join(',')));
  const noOdds=jc.filter(m=>!(m.o&&(m.o.h||m.o.g||m.o.sc))).length; console.log('jc no odds',noOdds);
})();
