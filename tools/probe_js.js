(async()=>{
 const base='https://xx.spftll.cn';
 for(const f of ['/js/app.abbbb91e.js']){
  const r=await fetch(base+f,{headers:{'User-Agent':'Mozilla/5.0'}});
  const t=await r.text();
  console.log(f,r.status,t.length);
  const hits=[...t.matchAll(/["`'](\/[a-zA-Z0-9_\-]+(?:\/[a-zA-Z0-9_\-]+){1,4})["`']/g)].map(m=>m[1]);
  const uniq=[...new Set(hits)];
  console.log(uniq.slice(0,120).join(' '));
  const apis=[...t.matchAll(/baseURL\s*[:=]\s*["`']([^"`']+)/g)].map(m=>m[1]);
  console.log('baseURL',apis);
 }
})();
