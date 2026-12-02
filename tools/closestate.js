(async()=>{
  const j=await (await fetch('https://xsports-football.onrender.com/api/bootstrap')).json();
  const m=j.matches.find(x=>x.jc==='周三001');
  console.log(m.day,m.time,'closed=',m.closed,'closeAt=',m.closeAt);
})();
