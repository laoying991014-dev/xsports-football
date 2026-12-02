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
 console.log('bootstrap before', (async()=>{const b=await (await fetch(BASE+'/api/bootstrap')).json(); return {matches:b.matches.length, leagues:b.leagues.map(x=>x.k+':'+x.cn).join(',')};})());
 const b=await (await fetch(BASE+'/api/bootstrap')).json();
 console.log('matches',b.matches.length,'first3',b.matches.slice(0,3).map(m=>m.day+' '+m.time+' '+m.lg));
 console.log('leagues',b.leagues.map(x=>x.k+'/'+x.cn).join(', '));
 await call('/api/admin/login',{method:'POST',body:JSON.stringify({username:'admin',password:'admin888'})});
 const s=await call('/api/admin/sync',{method:'POST',body:'{}'});
 console.log('sync status',s.status,'creditUsed',s.body.creditUsed,'upserted',s.body.upserted,'remaining',s.body.remaining);
 console.log('sports',JSON.stringify(s.body.sports));
 console.log('dropped',JSON.stringify(s.body.dropped));
})();
