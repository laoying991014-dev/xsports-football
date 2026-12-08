const { Client } = require('pg');
const id = process.argv[2];
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r = await c.query('update teams set logo = null where id = $1', [id]);
  console.log('cleared', id, r.rowCount);
  await c.end();
})().catch(e => { console.error(e); process.exit(1); });
