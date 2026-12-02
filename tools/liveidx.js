(async()=>{
 const r=await fetch('https://xsports-football.onrender.com/index.html?x='+Date.now());
 const t=await r.text();
 const i=t.indexOf('TEAM_LOGO');
 console.log('len',t.length,'hasNoStoreFetch', t.includes("cache:'no-store'"));
 console.log(t.slice(i-200,i+900));
})();
