const BASE='https://xsports-football.onrender.com';
let cookie='';
async function call(path,opts={}){
  const h=Object.assign({'content-type':'application/json'},opts.headers||{});
  if(cookie) h.cookie=cookie;
  const r=await fetch(BASE+path,Object.assign({},opts,{headers:h}));
  const sc=r.headers.getSetCookie?r.headers.getSetCookie():[];
  if(sc.length) cookie=sc.map(c=>c.split(';')[0]).join('; ');
  const t=await r.text(); let j; try{j=JSON.parse(t)}catch(e){j=t}
  return {status:r.status,body:j};
}
(async()=>{
 console.log('admin', (await call('/api/admin/login',{method:'POST',body:JSON.stringify({username:'admin',password:'admin888'})})).status);
 console.log('results cfg', JSON.stringify((await call('/api/admin/results')).body).slice(0,400));
 console.log('run', JSON.stringify((await call('/api/admin/results',{method:'POST',body:'{}'})).body).slice(0,600));
})();
