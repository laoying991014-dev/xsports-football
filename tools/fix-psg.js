/* 修复 PSG：更正队徽/队名，把误挂到巴黎FC(TA2B77) 的赛事改回 PSG，清理残留重复行 */
const { Pool } = require('pg');

(async () => {
  const p = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const c = await p.connect();

  // 1) 更正 PSG 球队资料（徽标用竞彩源 flogo 271）
  await c.query(
    `update teams set cn='巴黎圣日耳曼', en='Paris Saint Germain', ab='PSG',
       logo='http://files.haoyun666.cn/LuckyPoster/html/flogo/271.png'
     where id='PSG'`);

  // 2) 三条竞彩赛事里的 TA2B77 改回 PSG
  await c.query(`update matches set a='PSG' where id='jc3073114' and a='TA2B77'`);
  await c.query(`update matches set a='PSG' where id='jc2995423' and a='TA2B77'`);
  await c.query(`update matches set h='PSG' where id='jc2995420' and h='TA2B77'`);

  // 3) 检查残留 TA2B77 引用
  const ref = await c.query(`select id, lg, h, a, jc, hidden from matches where h='TA2B77' or a='TA2B77'`);
  console.log('remaining TA2B77 matches:', ref.rows);
  for (const r of ref.rows) {
    const used = await c.query(`select 1 from bets b where b.items @> jsonb_build_array(jsonb_build_object('mid', $1::text))`, [r.id]);
    if (r.hidden && used.rows.length === 0) {
      await c.query(`delete from matches where id=$1`, [r.id]);
      console.log('deleted stale fx row', r.id, r.jc || '-');
    }
  }

  const left = await c.query(`select count(*)::int n from matches where h='TA2B77' or a='TA2B77'`);
  if (left.rows[0].n === 0) {
    await c.query(`delete from teams where id='TA2B77'`);
    console.log('deleted team TA2B77');
  } else {
    console.log('TA2B77 still referenced, kept');
  }

  const psg = await c.query(`select id, cn, en, ab, logo, lgs from teams where id='PSG'`);
  console.log('PSG team:', JSON.stringify(psg.rows[0]));
  const ms = await c.query(`select id, lg, h, a, jc, day, st from matches where h='PSG' or a='PSG' order by day, time`);
  for (const r of ms.rows) console.log(JSON.stringify(r));
  c.release();
  await p.end();
})();
