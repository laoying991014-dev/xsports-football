const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const dry = process.argv[2] !== 'apply';

  const up = await c.query("select count(*) n from matches where hidden is true and st='up'");
  const ft = await c.query("select count(*) n from matches where hidden is true and st in ('ft','finished')");
  const ftRef = await c.query(`
    select count(*) n from matches m
    where m.hidden is true and m.st in ('ft','finished') and m.sc_h is null
      and exists (select 1 from bets b where b.items @> jsonb_build_array(jsonb_build_object('mid', m.id)))`);
  console.log(`隐藏未赛(将取消隐藏): ${up.rows[0].n}`);
  console.log(`隐藏已结束(无比分): ${ft.rows[0].n}, 其中被注单引用: ${ftRef.rows[0].n}`);

  if (dry) { console.log('dry-run，未改动。加 apply 参数执行。'); await c.end(); return; }

  const u = await c.query("update matches set hidden=false where hidden is true and st='up'");
  console.log('已取消隐藏未赛:', u.rowCount);

  const d = await c.query(`
    delete from matches m
      where m.hidden is true and m.st in ('ft','finished') and m.sc_h is null
        and not exists (select 1 from bets b where b.items @> jsonb_build_array(jsonb_build_object('mid', m.id)))
      returning m.id`);
  console.log('已删除陈旧无比分已结束场次:', d.rowCount);
  if (d.rowCount) await c.query('delete from follows where mid = any($1::text[])', [d.rows.map((r) => r.id)]);

  const after = await c.query('select count(*) total, count(*) filter (where hidden is not true) visible from matches');
  console.log('清理后:', after.rows[0]);
  await c.end();
})().catch(e => { console.error(e); process.exit(1); });
