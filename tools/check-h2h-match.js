const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const h2h = require('../src/h2h');

const DIR = path.join(__dirname, '..', 'data', 'h2h');
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json'));

(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  for (const f of files) {
    const lg = f.replace(/\.json$/, '');
    const data = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
    const ofbNames = new Set();
    data.matches.forEach((r) => { ofbNames.add(r.team1); ofbNames.add(r.team2); });
    const res = await client.query(
      'select distinct h as tid from matches where lg=$1 union select distinct a as tid from matches where lg=$1', [lg]
    );
    if (!res.rows.length) { console.log(`\n== ${lg} (库内无赛事)`); continue; }
    const tids = res.rows.map((r) => r.tid);
    const teams = await client.query('select id, cn, en from teams where id = any($1)', [tids]);
    console.log(`\n== ${lg}  库内球队 ${teams.rows.length} / OFB ${ofbNames.size}`);
    for (const t of teams.rows) {
      const names = [t.en, t.cn].filter(Boolean);
      let best = 0, bestName = '';
      for (const on of ofbNames) {
        const s = h2h.score(names, on);
        if (s > best) { best = s; bestName = on; }
      }
      const flag = best < 0.5 ? '  ✗' : best < 0.75 ? '  ~' : '  ✓';
      console.log(`${flag} [${t.en}] / ${t.cn}  best=${best.toFixed(2)} -> ${bestName}`);
    }
  }
  await client.end();
})().catch((e) => { console.error(e); process.exit(1); });
