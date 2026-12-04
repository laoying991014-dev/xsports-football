/* 导出全部用户账户余额为 JSON，供生成桌面表格使用 */
const fs = require('fs');
const { Pool } = require('pg');

(async () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
  try {
    const { rows } = await pool.query(`
      select u.uid, u.name, u.phone, u.username, u.balance, u.status, u.created_at, u.last_seen,
             coalesce(b.n,0)::int as bets, coalesce(b.stake,0)::numeric as stake,
             coalesce(b.ret,0)::numeric as ret
      from users u
      left join (
        select client, count(*) as n, coalesce(sum(stake),0) as stake, coalesce(sum(ret),0) as ret
        from bets group by client
      ) b on b.client = u.uid
      order by u.balance desc, u.created_at asc
    `);
    const out = rows.map((r) => ({
      uid: r.uid,
      name: r.name || '',
      phone: r.phone || '',
      username: r.username || '',
      balance: Number(r.balance),
      status: r.status,
      createdAt: r.created_at,
      lastSeen: r.last_seen,
      bets: r.bets,
      stake: Number(r.stake),
      ret: Number(r.ret),
    }));
    const t = await pool.query('select now() as db_now');
    const payload = {
      generatedAt: new Date().toISOString(),
      dbNow: t.rows[0].db_now,
      count: out.length,
      users: out,
    };
    fs.writeFileSync(process.argv[2] || 'users.json', JSON.stringify(payload, null, 2), 'utf8');
    console.log('exported', out.length, 'users');
  } finally {
    await pool.end();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
