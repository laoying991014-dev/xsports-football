const { Pool } = require('pg');
const p = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const q = "select uid, username, name from users where username='0977770001'";
  const r = await p.query(q);
  console.log(r.rows);
  if (r.rows.length) {
    const uid = r.rows[0].uid;
    await p.query('delete from ledger where uid = $1', [uid]);
    await p.query('delete from follows where uid = $1', [uid]);
    await p.query('delete from bets where client = $1', [uid]);
    await p.query('delete from users where uid = $1', [uid]);
    console.log('deleted', uid);
  }
  await p.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
