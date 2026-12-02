(async()=>{
 const r=await fetch('https://xx.spftll.cn/js/app.abbbb91e.js');
 const t=await r.text();
 const urls=[...new Set([...t.matchAll(/https?:\/\/[a-zA-Z0-9._\-]+(?::\d+)?/g)].map(m=>m[0]))];
 console.log(urls.join('\n'));
})();
