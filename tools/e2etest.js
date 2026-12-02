const BASE='https://xsports-football.onrender.com';
const jar=new Map();
function cookieHeader(){return [...jar.entries()].map(([k,v])=>k+'='+v).join('; ');}
async function call(path, opts={}){
  const h=Object.assign({'content-type':'application/json'}, opts.headers||{});
  if(jar.size) h.cookie=cookieHeader();
  const r=await fetch(BASE+path, Object.assign({}, opts, {headers:h}));
  const sc=r.headers.getSetCookie?r.headers.getSetCookie():[];
  sc.forEach(c=>{const kv=c.split(';')[0];const i=kv.indexOf('=');jar.set(kv.slice(0,i),kv.slice(i+1));});
  const t=await r.text(); let j; try{j=JSON.parse(t)}catch(e){j=t}
  return {status:r.status, body:j};
}
(async()=>{
  const phone='09900000001';
  console.log('admin login', (await call('/api/admin/login',{method:'POST',body:JSON.stringify({username:'admin',password:'admin888'})})).status);
  jar.clear();
  const reg=await call('/api/auth/register',{method:'POST',body:JSON.stringify({username:phone,password:'Test12345',nickname:'同步测试号'})});
  console.log('register',reg.status, JSON.stringify(reg.body).slice(0,200));
  let uid=reg.body.uid;
  if(!uid){
    const login=await call('/api/auth/login',{method:'POST',body:JSON.stringify({username:phone,password:'Test12345'})});
    console.log('login',login.status); uid=(login.body.user||{}).uid;
  }
  console.log('uid',uid);
  // admin cookie saved separately
  const adminCall=async(path,opts)=>{};
  jar.clear();
  const a=await call('/api/admin/login',{method:'POST',body:JSON.stringify({username:'admin',password:'admin888'})});
  console.log('admin relogin',a.status);
  const adj=await call('/api/admin/users/'+uid+'/balance',{method:'POST',body:JSON.stringify({amount:100000,kind:'adjust',remark:'同步测试充值'})});
  console.log('adjust',adj.status,JSON.stringify(adj.body).slice(0,200));
  jar.clear();
  const l=await call('/api/auth/login',{method:'POST',body:JSON.stringify({username:phone,password:'Test12345'})});
  console.log('player login',l.status,JSON.stringify(l.body).slice(0,200));
  const boot=await call('/api/bootstrap');
  const m=boot.body.matches.find(x=>x.id==='fx0a90ea5b');
  console.log('match',m&&{id:m.id,day:m.day,odds:m.odds});
  const bet=await call('/api/bets',{method:'POST',body:JSON.stringify({ticket:'TYSYNC-0001',stake:5000,items:[{mid:'fx0a90ea5b',mk:'1x2',pk:'h',od:m.odds.h}]})});
  console.log('bet',bet.status,JSON.stringify(bet.body).slice(0,300));
  const mine=await call('/api/my/bets');
  console.log('my bets',mine.status,JSON.stringify(mine.body).slice(0,600));
})();
