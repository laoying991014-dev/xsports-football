const base='http://127.0.0.1:8099';
(async()=>{
 const al=await fetch(base+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'admin888'})});
 const ack=(al.headers.get('set-cookie')||'').split(';')[0];
 const uid='U164499041';
 const rc=await fetch(base+'/api/admin/users/'+uid+'/balance',{method:'POST',headers:{'Content-Type':'application/json',cookie:ack},body:JSON.stringify({kind:'recharge',amount:5000})});
 console.log('recharge',rc.status);
 const reg=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'0988001300',password:'test1234'})});
 const ck=(reg.headers.get('set-cookie')||'').split(';')[0];
 for(const [mk,pk] of [['ou','over'],['ou','under'],['ah','h'],['ah','a']]){
  const r=await fetch(base+'/api/bets',{method:'POST',headers:{'Content-Type':'application/json',cookie:ck},body:JSON.stringify({ticket:'TYX'+mk+pk+Date.now().toString().slice(-6),items:[{mk,pk,mid:'m10',od:1.9}],stake:100})});
  console.log(mk,pk,r.status,JSON.stringify(await r.json()).slice(0,110));
 }
})();
