const fs=require('fs');
(async()=>{
 const u='https://xx.spftll.cn/js/app.abbbb91e.js';
 const t=await fetch(u,{headers:{'User-Agent':'Mozilla/5.0','Referer':'https://xx.spftll.cn/'}}).then(r=>r.text());
 console.log('bytes',t.length);
 fs.writeFileSync('tools/xxbundle.js',t);
 const m=[...t.matchAll(/["'`](\/[A-Za-z]+\/[A-Za-z0-9_]+)/g)].map(x=>x[1]);
 console.log([...new Set(m)].join('\n'));
})();
