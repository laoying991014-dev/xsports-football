const base='https://xsports-football.onrender.com';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 for(let i=0;i<25;i++){
  try{
   const h=await fetch(base+'/api/health?cb='+Date.now()).then(r=>r.json());
   const b=await fetch(base+'/api/bootstrap?cb='+Date.now()).then(r=>r.json());
   const has=['settle'].length;
   const al=await fetch(base+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'admin888'})});
   const ck=(al.headers.get('set-cookie')||'').split(';')[0];
   const r=await fetch(base+'/api/admin/settle',{method:'POST',headers:{'Content-Type':'application/json',cookie:ck},body:'{}'});
   if(r.status===200){console.log('deployed at try',i,'settle=',JSON.stringify(await r.json()).slice(0,120));return}
   console.log('try',i,'settle status',r.status);
  }catch(e){console.log('try',i,'err',e.message)}
  await sleep(10000);
 }
})();
