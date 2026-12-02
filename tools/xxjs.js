const UA='Mozilla/5.0';
(async()=>{
 const u='https://xx.spftll.cn/js/app.abbbb91e.js';
 const r=await fetch(u,{headers:{'User-Agent':UA}});
 const t=await r.text(); console.log('status',r.status,'len',t.length);
 const pats=[/https?:\/\/[a-z0-9\.\-]+/gi];
 const hosts=[...new Set((t.match(/https?:\/\/[a-zA-Z0-9\.\-]+/g)||[]))]; console.log('hosts',hosts.slice(0,40));
 const g=[...new Set((t.match(/\/Game\/[A-Za-z0-9_]+/g)||[]))]; console.log('Game',g.slice(0,40));
 const jc=[...new Set((t.match(/\/[A-Za-z0-9_]+\/[A-Za-z0-9_]*(?:Match|match|odds|Odds)[A-Za-z0-9_]*/g)||[]))]; console.log('paths',jc.slice(0,60));
})();
