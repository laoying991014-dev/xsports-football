const b='https://xsports-football.onrender.com';
(async()=>{
 const phone='0911112299', pwd='test123456';
 let r=await fetch(b+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:phone,password:pwd,name:'测试收藏'})});
 console.log('register',r.status, (await r.text()).slice(0,120));
 const cookie=r.headers.get('set-cookie')||'';
 r=await fetch(b+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:phone,password:pwd})});
 console.log('login',r.status); const ck=(r.headers.get('set-cookie')||'').split(';')[0];
 r=await fetch(b+'/api/my/follows',{method:'POST',headers:{'Content-Type':'application/json',Cookie:ck},body:JSON.stringify({mid:'jc3068903',on:true})});
 console.log('follow',r.status,await r.text());
 r=await fetch(b+'/api/my/follows',{headers:{Cookie:ck}});
 console.log('list',r.status,await r.text());
 r=await fetch(b+'/api/my/follows',{method:'POST',headers:{'Content-Type':'application/json',Cookie:ck},body:JSON.stringify({mid:'jc3068903',on:false})});
 console.log('unfollow',r.status,await r.text());
})();
