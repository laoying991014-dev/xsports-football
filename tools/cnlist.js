(async()=>{const d=await (await fetch('https://xsports-football.onrender.com/api/bootstrap',{cache:'no-store'})).json();
const ids=new Set();d.matches.forEach(m=>{ids.add(m.h);ids.add(m.a)});
const bad=[...ids].filter(i=>{const t=d.teams[i];return !t||!/[\u4e00-\u9fa5]/.test(t.cn||'')}).map(i=>({id:i,cn:(d.teams[i]||{}).cn,en:(d.teams[i]||{}).en,lg:(d.teams[i]||{}).lgs}));
const fs=require('fs');fs.writeFileSync('tools/badteams.json',JSON.stringify(bad,null,1));
console.log('count',bad.length);bad.forEach(b=>console.log(b.id+'\t'+(b.en||'')+'\t'+(b.lg||[]).join('/')));})();
