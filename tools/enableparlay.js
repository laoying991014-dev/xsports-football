const base='http://127.0.0.1:8099';
(async()=>{
 const al=await fetch(base+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'admin888'})});
 const ck=(al.headers.get('set-cookie')||'').split(';')[0];
 const r=await fetch(base+'/api/admin/parlay',{method:'PUT',headers:{'Content-Type':'application/json',cookie:ck},body:JSON.stringify({enabled:true,bonus:{2:10,3:15,4:20,5:25,6:30}})});
 console.log('enable:',r.status,JSON.stringify(await r.json()));
})();
