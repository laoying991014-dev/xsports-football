/* 线上补齐高频查询索引（并发创建，不锁表） */
const { Pool } = require('pg');

const IDX = [
  ['bets_client_created_idx', 'create index concurrently if not exists bets_client_created_idx on bets (client, created_at desc)'],
  ['bets_status_created_idx', 'create index concurrently if not exists bets_status_created_idx on bets (status, created_at)'],
  ['ledger_uid_created_idx', 'create index concurrently if not exists ledger_uid_created_idx on ledger (uid, created_at desc)'],
  ['matches_day_idx', 'create index concurrently if not exists matches_day_idx on matches (day)'],
  ['matches_st_idx', 'create index concurrently if not exists matches_st_idx on matches (st)'],
];

(async () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const c = await pool.connect();

  // 手机号重复检查（用于唯一索引）
  const dup = await c.query(`select phone, count(*)::int n from users where phone is not null group by phone having count(*) > 1`);
  console.log('duplicate phones:', dup.rows.length);

  for (const [name, sql] of IDX) {
    try {
      await c.query(sql);
      console.log('ok  ', name);
    } catch (e) {
      console.log('fail', name, e.message);
    }
  }

  if (!dup.rows.length) {
    try {
      await c.query('create unique index concurrently if not exists users_phone_key on users (phone) where phone is not null');
      console.log('ok   users_phone_key');
    } catch (e) {
      console.log('fail users_phone_key', e.message);
    }
  }

  const after = await c.query(`select tablename, indexname from pg_indexes where schemaname='public' and tablename in ('bets','ledger','matches','users') order by tablename, indexname`);
  for (const r of after.rows) console.log('  ', r.tablename, r.indexname);
  c.release();
  await pool.end();
})();
