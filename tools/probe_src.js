(async()=>{
 const r=await fetch('https://xx.spftll.cn/',{headers:{'User-Agent':'Mozilla/5.0'}});
 const t=await r.text();
 const scripts=[...t.matchAll(/src="([^"]+)"/g)].map(m=>m[1]);
 console.log('scripts',scripts);
})();
