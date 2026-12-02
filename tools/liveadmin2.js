(async()=>{
  const B='https://xsports-football.onrender.com';
  const l=await fetch(B+'/api/admin/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'admin',password:'admin888'})});
  const ck=(l.headers.getSetCookie?l.headers.getSetCookie():[l.headers.get('set-cookie')]).map(s=>String(s).split(';')[0]).join('; ');
  console.log('login',l.status);
  const s=await fetch(B+'/api/admin/stats',{headers:{cookie:ck}}).then(r=>r.json());
  console.log('stats',JSON.stringify(s).slice(0,300));
})();
