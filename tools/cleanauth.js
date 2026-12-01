const { Client } = require('pg');
(async () => {
  const names = process.argv.slice(2);
  if (!names.length) { console.log('usage: node cleanauth.js username1 username2'); return; }
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  for (const n of names) {
    const { rows } = await c.query('select uid from users where lower(username) = lower($1)', [n]);
    if (!rows.length) { console.log(n, 'not found'); continue; }
    const uid = rows[0].uid;
    const d1 = await c.query('delete from bets where client = $1', [uid]);
    const d2 = await c.query('delete from ledger where uid = $1', [uid]);
    const d3 = await c.query('delete from users where uid = $1', [uid]);
    console.log('cleaned', n, uid, 'bets', d1.rowCount, 'ledger', d2.rowCount, 'user', d3.rowCount);
  }
  const s = await c.query("select count(*)::int as users from users");
  const b = await c.query("select count(*)::int as bets from bets");
  console.log('remaining users', s.rows[0].users, 'bets', b.rows[0].bets);
  await c.end();
})();
