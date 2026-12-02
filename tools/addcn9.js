const fs=require('fs');
const p='data/team-cn.json';
const m=JSON.parse(fs.readFileSync(p,'utf8'));
Object.assign(m,{
 'Everton de Viña del Mar':'埃弗顿VM','Atletico Paranaense':'巴拉那竞技','Gent':'根特','Cercle Brugge KSV':'色格拉布鲁日',
 'Ñublense':'努布伦塞','Atletico Mineiro':'米内罗竞技','Austria Wien':'奥地利维也纳','Internacional':'巴西国际','Austria Lustenau':'奥地利卢斯特瑙'});
fs.writeFileSync(p, JSON.stringify(m,null,2)+'\n');
console.log('total',Object.keys(m).length);
