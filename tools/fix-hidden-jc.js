/* 一次性修复：把被误隐藏的竞彩赛事放出来，并清理重复的竞彩编号 */
const { Pool } = require('pg');

(async () => {
  const p = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const c = await p.connect();

  const un = await c.query("update matches set hidden = false where jc is not null and hidden is true");
  console.log('unhidden jc matches:', un.rowCount);

  const dups = await c.query(`select jc from matches where jc is not null group by jc having count(*) > 1`);
  for (const { jc } of dups.rows) {
    const rows = (await c.query(
      `select m.id, m.sc_h, m.sc_a, m.st, m.hidden,
              exists(select 1 from bets b where b.items @> jsonb_build_array(jsonb_build_object('mid', m.id))) as used
         from matches m where m.jc = $1 order by (m.sc_h is not null) desc, m.id`, [jc])).rows;
    const keeper = rows.find((r) => r.used) || rows[0];
    const drop = rows.filter((r) => r.id !== keeper.id && !r.used);
    for (const d of drop) await c.query('delete from matches where id = $1', [d.id]);
    console.log('dup', jc, 'keep', keeper.id, 'deleted', drop.map((d) => d.id).join(',') || '-');
  }

  const vis = await c.query("select day, count(*)::int n from matches where jc is not null and hidden is not true and st <> 'ft' group by day order by day");
  console.log('visible jc not finished by day:', vis.rows);
  c.release();
  await p.end();
})();
