const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const { rows } = await c.query(`
    select lower(regexp_replace(coalesce(en,cn), '[^a-z0-9]', '', 'g')) as key,
           count(*)::int n, array_agg(id) ids, array_agg(cn) cns, array_agg(en) ens
    from teams
    group by 1 having count(*) > 1 order by n desc
  `);
  for (const r of rows) console.log(`${r.n} | ${r.ids.join(',')} | ${r.cns.join(' / ')} | ${r.ens.join(' / ')}`);
  await c.end();
})().catch(e => { console.error(e); process.exit(1); });
