(async()=>{
  const j=await (await fetch('https://xsports-football.onrender.com/api/bootstrap')).json();
  const rows=j.matches.map(m=>({jc:m.jc,day:m.day,time:m.time,closed:m.closed,closeAt:m.closeAt}));
  rows.forEach(r=>{
    const d=new Date(r.closeAt);
    const local=new Date(d.getTime()+390*60000).toISOString().slice(5,16).replace('T',' ');
    console.log(r.jc,r.day,r.time,'封盘',local,'closed='+r.closed);
  });
  console.log('unique closeAt',new Set(rows.map(r=>r.closeAt)).size,'of',rows.length);
})();
