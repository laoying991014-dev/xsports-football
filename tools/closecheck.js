const { Client } = require('pg');
(async()=>{
  const B='https://xsports-football.onrender.com';
  let r=await fetch(B+'/api/bootstrap'); let j=await r.json();
  const m=j.matches[0];
  console.log('has closed field', 'closed' in m, m.jc, m.day, m.time, m.closed, m.closeAt);
  console.log('closedCount', j.matches.filter(x=>x.closed).length);
  const html=await fetch(B+'/').then(x=>x.text());
  console.log('html has 已封彩', html.includes('已封彩'));
  // 临时封盘验证：把首场开赛时间改到 5 分钟后
  const c=new Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
  await c.connect();
  const now=new Date(Date.now()+390*60000);
  const hh=String(now.getUTCHours()).padStart(2,'0'), mm=String(now.getUTCMinutes()+5).padStart(2,'0');
  const orig=(await c.query('select day,time from matches where id=$1',[m.id])).rows[0];
  await c.query("update matches set time=$2 where id=$1",[m.id,hh+':'+String((now.getUTCMinutes()+5)%60).padStart(2,'0')]);
  await new Promise(s=>setTimeout(s,3000));
  const j2=await (await fetch(B+'/api/bootstrap')).json();
  console.log('after shift closed', j2.matches.find(x=>x.id===m.id).closed, 'time', j2.matches.find(x=>x.id===m.id).time);
  await c.query('update matches set day=$2, time=$3 where id=$1',[m.id,orig.day,orig.time]);
  console.log('restored',orig);
  await c.end();
})();
