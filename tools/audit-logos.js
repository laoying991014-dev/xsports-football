const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const ids = ['VIE','WAL','TACFC8','TAC62A'];
  const { rows } = await c.query('select id, cn, en, logo from teams where id = any($1)', [ids]);
  const dir = path.join(__dirname, '..', 'logo-check');
  fs.mkdirSync(dir, { recursive: true });
  for (const t of rows) {
    console.log(t.id, t.cn, t.en, t.logo || '(空)');
    if (t.logo) {
      const r = await fetch(t.logo, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (r.ok) {
        const buf = Buffer.from(await r.arrayBuffer());
        fs.writeFileSync(path.join(dir, t.id + '.png'), buf);
        console.log('   saved', buf.length);
      } else console.log('   fetch', r.status);
    }
  }
  await c.end();
})().catch(e => { console.error(e); process.exit(1); });
