const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
(async()=>{
 try{
  const r=await fetch('https://xx.spftll.cn/',{headers:{'User-Agent':UA}});
  const t=await r.text();
  console.log('status',r.status,'len',t.length);
  console.log(t.slice(0,1200));
  const js=[...t.matchAll(/src="([^"]+\.js[^"]*)"/g)].map(m=>m[1]);
  console.log('JS',js);
 }catch(e){console.log('ERR',e.message);}
})();
