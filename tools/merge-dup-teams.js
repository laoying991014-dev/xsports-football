// 合并重复球队到统一 ID，并去除同一对阵的重复比赛行
// 用法: node tools/merge-dup-teams.js dry | apply
const { Client } = require('pg');

// canonical -> 待合并的重复 ID 列表
const TEAM_MAP = {
  RBL:      ['JC4213', 'JF6750'],
  SVW:      ['JF31F7'],
  T8A422:   ['JCCCEF'],
  JDBD74:   ['T30466'],
  JE1766:   ['WOL'],
  JF0DF1:   ['TF26E4'],
  JCAEFF:   ['JC172A'],
  T6B523:   ['J6BC62'],
  JA881E:   ['J71974'],
  J40FB8:   ['VIS'],
  J3ED0F:   ['TB9C00'],
  J0A99F:   ['JBB69C'],
  JDAF97:   ['J23B50'],
  JBBEB4:   ['J66809'],
  T246A1:   ['JDA77C'],
  MUN:      ['JFD5AF'],
  T14366:   ['J2098D'],
  RCL:      ['TA3F00'],
  ATA:      ['TBE10E'],
  TE468B:   ['JD6EF5'],
};

// 保留(canonical 场次) -> 删除(stub 场次)
const MATCH_DEDUP = {
  jc3073141: 'fx760ebb8a', // 罗马 vs 葡萄牙体育
  jc3073168: 'fx8a37666e', // 曼联 vs RB莱比锡
  jc3110177: 'fxaaf85869', // 贝蒂斯 vs 科莫
  fx7779c86e: 'fx2734187d', // 多特 vs 国米
  jc3110181: 'fx2946c947', // 斯图加特 vs 里尔
  fxccd28cf6: 'fxa8fbcc6b', // 林茨 vs 费内巴切
  fx8e8a6ae9: 'fx902d071a', // 朗斯 vs 博多格林特
};

// 合并后 canonical 的标准中文名 / 英文名
const NAME_FIX = {
  RBL:      { cn: 'RB莱比锡', en: 'RB Leipzig' },
  SVW:      { cn: '云达不莱梅', en: 'Werder Bremen' },
  T8A422:   { cn: '埃因霍温', en: 'PSV Eindhoven' },
  JDBD74:   { cn: '帕尔梅拉斯', en: 'Palmeiras' },
  JE1766:   { cn: '狼队', en: 'Wolves' },
  JF0DF1:   { cn: '珀斯光荣', en: 'Perth Glory' },
  JCAEFF:   { cn: '西悉尼漫步者', en: 'Western Sydney' },
  T6B523:   { cn: '墨尔本胜利', en: 'Melbourne Victory' },
  JA881E:   { cn: '町田泽维亚', en: 'Machida Zelvia' },
  J40FB8:   { cn: '神户胜利船', en: 'Vissel Kobe' },
  J3ED0F:   { cn: '阿德莱德联', en: 'Adelaide United' },
  J0A99F:   { cn: '阿尔克马尔', en: 'AZ Alkmaar' },
  JDAF97:   { cn: '名古屋鲸八', en: 'Nagoya Grampus' },
  JBBEB4:   { cn: '札幌冈萨多', en: 'Consadole Sapporo' },
  T246A1:   { cn: '博多格林特', en: 'Bodø/Glimt' },
  MUN:      { cn: '曼彻斯特联', en: 'Manchester United' },
  T14366:   { cn: '葡萄牙体育', en: 'Sporting Lisbon' },
  RCL:      { cn: '朗斯', en: 'Lens' },
  ATA:      { cn: '亚特兰大', en: 'Atalanta' },
  TE468B:   { cn: '埃尔弗斯贝格', en: 'Elversberg' },
};

const mode = process.argv[2] || 'dry';
const apply = mode === 'apply';

(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  // 0. 校验映射存在
  for (const [can, dups] of Object.entries(TEAM_MAP)) {
    const one = await c.query('select id, cn, en from teams where id=$1', [can]);
    if (!one.rows[0]) { console.error(`!! canonical 不存在: ${can}`); process.exit(1); }
    for (const d of dups) {
      const two = await c.query('select id, cn, en from teams where id=$1', [d]);
      if (!two.rows[0]) { console.error(`!! dup 不存在: ${d}`); process.exit(1); }
      console.log(`[队] ${two.rows[0].cn}(${two.rows[0].id}) -> ${one.rows[0].cn}(${one.rows[0].id})`);
    }
  }

  // 1. 校验保留/删除场次存在，且删除行无 pending/won 注单
  const allBets = (await c.query('select ticket, status, items from bets')).rows;
  for (const [keep, del] of Object.entries(MATCH_DEDUP)) {
    const k = await c.query('select id,h,a,day,time,jc from matches where id=$1', [keep]);
    const d = await c.query('select id,h,a,day,time,jc from matches where id=$1', [del]);
    if (!k.rows[0] || !d.rows[0]) { console.error(`!! 场次缺失 keep=${keep} del=${del}`); process.exit(1); }
    const danger = allBets.filter(b => ['pending','won'].includes(b.status) && JSON.stringify(b.items||[]).includes(del));
    if (danger.length) { console.error(`!! 删除行 ${del} 有未结算注单:`, danger.map(x=>x.ticket)); process.exit(1); }
    console.log(`[场] 保留 ${keep}(${k.rows[0].jc||'-'})  删除 ${del}(${d.rows[0].jc||'-'})`);
  }

  if (!apply) { console.log('\n[dry] 未写库。确认无误后执行: node tools/merge-dup-teams.js apply'); await c.end(); return; }

  await c.query('begin');
  try {
    // 2. 球队合并
    for (const [can, dups] of Object.entries(TEAM_MAP)) {
      for (const d of dups) {
        const u1 = await c.query('update matches set h=$1 where h=$2', [can, d]);
        const u2 = await c.query('update matches set a=$1 where a=$2', [can, d]);
        const canT = await c.query('select logo, lgs from teams where id=$1', [can]);
        const dupT = await c.query('select logo, lgs from teams where id=$1', [d]);
        const lgs = [...new Set([...(canT.rows[0].lgs || []), ...(dupT.rows[0].lgs || [])])];
        const logo = canT.rows[0].logo || dupT.rows[0].logo;
        const fix = NAME_FIX[can] || {};
        await c.query('update teams set lgs=$1, logo=coalesce(logo,$2), cn=coalesce($3,cn), en=coalesce($4,en) where id=$5', [lgs, logo, fix.cn, fix.en, can]);
        await c.query('delete from teams where id=$1', [d]);
        console.log(`[合并队] ${d} -> ${can}  h=${u1.rowCount} a=${u2.rowCount}`);
      }
    }
    // 3. 删除重复对阵 stub
    for (const [keep, del] of Object.entries(MATCH_DEDUP)) {
      const r = await c.query('delete from matches where id=$1', [del]);
      console.log(`[删场] ${del} (保留 ${keep}) 删除 ${r.rowCount} 行`);
    }
    await c.query('commit');
    console.log('\n✅ 合并完成');
  } catch (e) {
    await c.query('rollback');
    throw e;
  }
  await c.end();
})().catch(e => { console.error(e); process.exit(1); });
