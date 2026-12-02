(async()=>{const d=await (await fetch('https://xsports-football.onrender.com/api/bootstrap',{cache:'no-store'})).json();
['T51226','TBBA06','T4C396','RSO','RMA','NFO','CHE','CRY','MCI','LIV'].forEach(i=>{const t=d.teams[i];console.log(i, t? t.cn+' / '+t.en : 'MISSING');});})();
