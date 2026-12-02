(async()=>{
  const r=await fetch('https://xsports-football.onrender.com/api/health');
  console.log(r.status,[...r.headers].filter(([k])=>k.startsWith('x-')||k==='date'||k==='etag'));
  const s=await fetch('https://api.github.com/repos/laoying991014-dev/xsports-football/commits/main').then(x=>x.json());
  console.log('remote head',s.sha.slice(0,7),s.commit.message.split('\n')[0]);
})();
