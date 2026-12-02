const d=require('../data/teams-full.json');
['LIGUE1','UCL','WORLDCUP','ASIA'].forEach(lg=>{
  const arr=d.filter(t=>(t.lg||[])[0]===lg);
  console.log('==',lg,arr.length);
  arr.forEach(t=>console.log(t.id,'|',t.cn,'|',t.en));
});
