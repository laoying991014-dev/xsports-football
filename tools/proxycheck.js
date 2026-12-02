(async()=>{
 const j=await (await fetch('https://xsports-football.onrender.com/api/bootstrap')).json();
 console.log('NFO',j.logos.NFO,'BAY',j.logos.BAY,'count',Object.keys(j.logos).length);
 const r=await fetch('https://xsports-football.onrender.com'+j.logos.BAY);
 console.log('proxy', r.status, r.headers.get('content-type'), (await r.arrayBuffer()).byteLength);
})();
