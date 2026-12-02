(async()=>{
  const B='https://xsports-football.onrender.com';
  const l=await fetch(B+'/api/admin/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'admin',password:'admin888'})});
  const ck=(l.headers.getSetCookie?l.headers.getSetCookie():[l.headers.get('set-cookie')]).map(s=>String(s).split(';')[0]).join('; ');
  const p=async(u)=>{const t=Date.now();const r=await fetch(B+u,{method:'POST',headers:{cookie:ck}});return [r.status,await r.text(),(Date.now()-t)+'ms'];};
  console.log('jc',await p('/api/admin/jc'));
  console.log('results',await p('/api/admin/jcresults'));
})();
