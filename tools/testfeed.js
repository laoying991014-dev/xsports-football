const path=require('path');
const teams=require('../data/teams-full.json');
const aliases=require('../data/team-aliases.json');
const ids=new Set(teams.map(t=>t.id));
let bad=[];
Object.keys(aliases).forEach(lg=>Object.entries(aliases[lg]).forEach(([en,id])=>{ if(!ids.has(id)) bad.push(lg+' '+en+' -> '+id); }));
console.log('teams',teams.length,'alias entries',Object.values(aliases).reduce((a,o)=>a+Object.keys(o).length,0));
console.log('无效映射:',bad.length?bad.join('\n'):'无');
const feed=require('../src/feed.js');
const ev={home_team:'Manchester City',away_team:'Arsenal',bookmakers:[
 {markets:[{key:'h2h',outcomes:[{name:'Manchester City',price:1.8},{name:'Arsenal',price:4.2},{name:'Draw',price:3.6}]},
           {key:'spreads',outcomes:[{name:'Manchester City',price:1.95,point:-0.5},{name:'Arsenal',price:1.9,point:0.5}]},
           {key:'totals',outcomes:[{name:'Over',price:1.9,point:2.5},{name:'Under',price:1.95,point:2.5}]}]},
 {markets:[{key:'h2h',outcomes:[{name:'Manchester City',price:1.85},{name:'Arsenal',price:4.0},{name:'Draw',price:3.5}]}]}
]};
console.log('buildOdds:',JSON.stringify(feed.buildOdds(ev)));
console.log('norm:',feed.norm("Nott'm Forest"), '|', feed.norm('Borussia M\u00f6nchengladbach'));
