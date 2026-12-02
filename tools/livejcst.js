(async()=>{
  const j=await (await fetch('https://xsports-football.onrender.com/api/bootstrap')).json();
  const m=j.matches.filter(x=>x.jc);
  console.log(JSON.stringify(m[0]).slice(0,600));
  console.log('states',m.map(x=>x.jc+':'+x.st+':'+(x.sc?x.sc.join('-')+':'+(x.ht?x.ht.join('-'):''):'')).join(' '));
})();
