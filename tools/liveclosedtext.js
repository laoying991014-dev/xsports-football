(async()=>{const h=await (await fetch('https://xsports-football.onrender.com/')).text();console.log('本场已封彩',h.includes('本场已封彩'));})();
