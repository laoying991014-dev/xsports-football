(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Accept':'application/json'};
 const r=await fetch('https://transfermarkt-api.fly.dev/openapi.json',{headers:h});
 const t=await r.text(); console.log(r.status,t.length);
 const j=JSON.parse(t);
 console.log(Object.keys(j.paths).filter(p=>/scorer|goal|competition|season/i.test(p)).join('\n'));
})();
