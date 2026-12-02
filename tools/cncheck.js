(async()=>{const d=await (await fetch('https://xsports-football.onrender.com/api/bootstrap',{cache:'no-store'})).json();
const ids=new Set();d.matches.forEach(m=>{ids.add(m.h);ids.add(m.a)});
const bad=[...ids].filter(i=>{const t=d.teams[i];return !t||!/[\u4e00-\u9fa5]/.test(t.cn||'')});
console.log('used teams',ids.size,'non-cn',bad.length);
console.log(bad.slice(0,40).map(i=>i+'='+((d.teams[i]||{}).cn||'?')+'/'+((d.teams[i]||{}).en||'?')).join(' | '));})();
