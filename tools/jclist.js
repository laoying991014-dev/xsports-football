const https = require('https');
https.get('https://slb.haoyun999.cn/api/match/GetList', { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' } }, (res) => {
  let b = '';
  res.on('data', (d) => (b += d));
  res.on('end', () => {
    try {
      const j = JSON.parse(b);
      const list = [];
      for (const g of j.data || []) for (const m of g.matchList || []) list.push(m);
      console.log('code', j.code, 'count', list.length);
      console.log(JSON.stringify(list.filter((m) => m.footMatchState !== -1 || (m.homeScore != null && m.homeScore !== 0)).slice(0, 5), null, 1).slice(0, 1500));
      console.log('sample', JSON.stringify(list[0], null, 1).slice(0, 800));
    } catch (e) { console.log('ERR', e.message, b.slice(0, 200)); }
  });
}).on('error', (e) => console.log('NET', e.message));
