/* 竞彩足球（中国体彩）每日赛事与赔率同步
   数据源：与前台 xx.spftll.cn 同一套数据服务
   - 赛事列表：GET https://slb.haoyun999.cn/api/Game/GetSinglePassMatchs
   - 单场全玩法：GET https://slb.haoyun999.cn/api/Game/GetMoreSpInfo?matchId=xxx
   - 赛果：GET https://slb.haoyun999.cn/api/match/GetList（footMatchState=-1 且有比分）
   赔率口径：spf（胜平负）、rfspf（让球胜平负）、比分、总进球、半全场
*/
const crypto = require('crypto');
const feed = require('./feed');

/* 竞彩源常用短译名 → 平台标准中文名（归一化英文也对不上时，按中文别名兜底复用已有队） */
const CN_ALIAS = {
  '曼联': '曼彻斯特联', '帕梅拉斯': '帕尔梅拉斯', '伍尔弗': '狼队',
  '珀斯': '珀斯光荣', '西悉尼': '西悉尼漫步者', '墨胜利': '墨尔本胜利',
  '町田泽维': '町田泽维亚', '神户胜利': '神户胜利船', '阿德莱德': '阿德莱德联',
  '阿尔克马': '阿尔克马尔', '名古屋鲸': '名古屋鲸八', '札幌冈萨': '札幌冈萨多',
  '博德闪耀': '博多格林特', '里斯本': '葡萄牙体育', '莱比锡红牛': 'RB莱比锡',
  '莱红牛': 'RB莱比锡', '云达不来梅': '云达不莱梅', 'PSV埃因霍温': '埃因霍温',
  '纽喷气机': '纽卡斯尔喷气机', '埃沃斯堡': '埃尔弗斯贝格', '巴黎圣曼': '巴黎圣日尔曼',
  '曼城': '曼彻斯特城', '马竞': '马德里竞技', '巴伦西亚': '瓦伦西亚',
  '葡国民': '葡萄牙国民', '赫塔费': '赫塔菲',
};

const BASE = 'https://slb.haoyun999.cn/api';
const HEAD = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
  Referer: 'https://xx.spftll.cn/',
};

/* 竞彩联赛名 → 平台联赛 key（其余直接用中文联赛名当 key） */
const LG_MAP = {
  英超: 'EPL', 西甲: 'LALIGA', 意甲: 'SERIEA', 德甲: 'BUNDES', 法甲: 'LIGUE1',
  欧冠: 'UCL', 亚冠精英: 'ASIA', 世界杯: 'WORLDCUP', 亚冠二级: 'ASIA',
};

const COLORS = [
  ['#6CABDD', '#122A4A'], ['#EF0107', '#4A0A06'], ['#DA291C', '#3A0C08'],
  ['#1B458F', '#0A1B3A'], ['#004D98', '#001A33'], ['#000000', '#1A1A1A'],
  ['#C8102E', '#3A0610'], ['#0057B8', '#001A36'],
];

function lgOf(name) {
  const k = String(name || '').trim();
  return LG_MAP[k] || k || '其他';
}

function sha(s) {
  return crypto.createHash('sha1').update(String(s)).digest('hex');
}

function abOf(en, cn) {
  const e = String(en || '').replace(/[^A-Za-z ]/g, ' ').trim();
  if (e) {
    const words = e.split(/\s+/).filter(Boolean);
    return (words[0].slice(0, 3) + (words[1] ? words[1][0] : '')).toUpperCase();
  }
  return String(cn || '').slice(0, 2);
}

/* 北京时间字符串（无时区）→ 平台本地 day / time（Asia/Yangon） */
function kickoffLocal(s) {
  const d = new Date(String(s).replace(' ', 'T') + '+08:00');
  if (isNaN(d.getTime())) return { day: '', time: '' };
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Yangon', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
  const p = {};
  fmt.formatToParts(d).forEach((x) => { p[x.type] = x.value; });
  return { day: p.year + '-' + p.month + '-' + p.day, time: p.hour + ':' + p.minute };
}

async function getJson(url) {
  const r = await fetch(url, { headers: HEAD });
  const t = await r.text();
  try { return JSON.parse(t); } catch (e) { return { code: -1, message: 'bad json: ' + t.slice(0, 120) }; }
}

async function fetchList() {
  const j = await getJson(BASE + '/Game/GetSinglePassMatchs');
  if (!j || j.code !== 0) return { ok: false, error: (j && j.message) || '竞彩列表获取失败', groups: [] };
  const groups = Array.isArray(j.data) ? j.data : [];
  const list = [];
  for (const g of groups) for (const m of (g.list || [])) list.push(m);
  return { ok: true, day: j.info, groups: groups.length, list };
}

async function fetchMore(matchId) {
  const j = await getJson(BASE + '/Game/GetMoreSpInfo?matchId=' + encodeURIComponent(matchId));
  const d = j && j.data && j.data.footballMoreSpInfo;
  return d || null;
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/* 赛果短名 vs 库内全名：精确相等 / 互为子串 / 别名命中，任一即视为同队 */
function nameCompat(src, db) {
  if (!src || !db) return false;
  if (src === db) return true;
  const a = String(src).replace(/\s+/g, '');
  const b = String(db).replace(/\s+/g, '');
  if (!a || !b) return false;
  if (b.includes(a) || a.includes(b)) return true;
  return CN_ALIAS[src] === db || CN_ALIAS[db] === src;
}

/* 竞彩全玩法 → 平台 odds 结构
   {h,d,a, ahl, ah:[主,客], ahd:让平, sc:{s10..}, g:[0..7球], ht:{hh..} }
*/
function mapOdds(d) {
  if (!d) return {};
  const o = {};
  if (num(d.spf_win) && num(d.spf_draw) && num(d.spf_lost)) {
    o.h = num(d.spf_win); o.d = num(d.spf_draw); o.a = num(d.spf_lost);
  }
  if (num(d.rfspf_win)) {
    o.ahl = String(d.rfspf_goal == null ? '' : d.rfspf_goal);
    o.ah = [num(d.rfspf_win), num(d.rfspf_lost)].filter(Boolean);
    if (num(d.rfspf_draw)) o.ahd = num(d.rfspf_draw);
  }
  const sc = {};
  const pairs = [['sw10', 's10'], ['sw20', 's20'], ['sw21', 's21'], ['sw30', 's30'], ['sw31', 's31'],
    ['sw32', 's32'], ['sw40', 's40'], ['sw41', 's41'], ['sw42', 's42'], ['sw50', 's50'], ['sw51', 's51'], ['sw52', 's52'],
    ['sw5', 's5x'], ['sd00', 's00'], ['sd11', 's11'], ['sd22', 's22'], ['sd33', 's33'], ['sd4', 's4x'],
    ['sl01', 's01'], ['sl02', 's02'], ['sl03', 's03'], ['sl12', 's12'], ['sl13', 's13'], ['sl23', 's23'],
    ['sl04', 's04'], ['sl14', 's14'], ['sl24', 's24'], ['sl05', 's05'], ['sl15', 's15'], ['sl25', 's25'], ['sl5', 's5y']];
  for (const [a, b] of pairs) if (num(d[a])) sc[b] = num(d[a]);
  if (Object.keys(sc).length) o.sc = sc;
  const g = [];
  for (let i = 0; i <= 7; i++) g.push(num(d['t' + i]));
  if (g.filter(Boolean).length) o.g = g;
  const ht = {};
  const hts = [['ht33', 'hh'], ['ht31', 'hd'], ['ht30', 'ha'], ['ht13', 'dh'], ['ht11', 'dd'],
    ['ht10', 'da'], ['ht03', 'ah'], ['ht01', 'ad'], ['ht00', 'aa']];
  for (const [a, b] of hts) if (num(d[a])) ht[b] = num(d[a]);
  if (Object.keys(ht).length) o.ht = ht;
  return o;
}

async function ensureTeam(pool, name, en, lg, cache, resolve, ids, extId, enMap) {
  const cn = String(name || '').trim();
  if (!cn) return null;
  if (cache.has(cn)) return cache.get(cn);
  const logo = extId ? 'http://files.haoyun666.cn/LuckyPoster/html/flogo/' + extId + '.png' : null;
  const setLogo = async (id) => {
    if (!logo) return;
    await pool.query('update teams set logo = $2 where id = $1 and (logo is null or logo = \'\')', [id, logo]);
  };
  if (resolve && en) {
    const hit = resolve(en, lg);
    if (hit && (!ids || ids.has(hit))) { await setLogo(hit); cache.set(cn, hit); return hit; }
  }
  // 1) 精确中文 / 英文
  let { rows } = await pool.query('select id from teams where cn = $1 or en = $1 limit 1', [cn]);
  // 2) 归一化英文查重（去符号、大小写、词缀后一致即视为同一俱乐部）
  if (!rows.length && en && enMap) {
    const n = feed.norm(en);
    if (n && enMap.has(n)) { const id = enMap.get(n); rows = [{ id }]; }
  }
  // 3) 中文短译名别名兜底
  if (!rows.length && CN_ALIAS[cn]) {
    ({ rows } = await pool.query('select id from teams where cn = $1 limit 1', [CN_ALIAS[cn]]));
  }
  if (rows.length) { await setLogo(rows[0].id); cache.set(cn, rows[0].id); return rows[0].id; }
  const id = 'J' + sha(cn + '|' + (en || '')).slice(0, 5).toUpperCase();
  const col = COLORS[parseInt(sha(cn).slice(0, 4), 16) % COLORS.length];
  await pool.query(
    `insert into teams(id,cn,en,ab,c1,c2,lgs,logo) values($1,$2,$3,$4,$5,$6,$7,$8)
     on conflict (id) do update set cn = excluded.cn,
       lgs = (select array_agg(distinct x) from unnest(coalesce(teams.lgs, '{}') || excluded.lgs) x)`,
    [id, cn, en || cn, abOf(en, cn), col[0], col[1], [lg], logo]);
  cache.set(cn, id);
  return id;
}

/* 同步竞彩在售赛事与赔率 */
async function syncJc(pool, opts) {
  const out = { ok: true, source: 'jc', day: null, events: 0, upserted: 0, merged: 0, teamsNew: 0, oddsFull: 0, errors: [] };
  const lr = await fetchList();
  if (!lr.ok) { out.ok = false; out.error = lr.error; return out; }
  out.day = lr.day;
  out.events = lr.list.length;
  if (!lr.list.length) return out;
  const limit = (opts && opts.limit) || 80;
  const cache = new Map();
  const { rows: allTeams } = await pool.query('select id, cn, en, ab, lgs from teams');
  const aliases = await feed.readAliases();
  const resolve = feed.makeResolver(allTeams, aliases);
  const ids = new Set(allTeams.map((t) => t.id));
  const enMap = new Map();
  for (const t of allTeams) { const n = feed.norm(t.en || ''); if (n && !enMap.has(n)) enMap.set(n, t.id); }

  for (const m of lr.list.slice(0, limit)) {
    try {
      const lg = lgOf(m.leagueChs);
      const { day, time } = kickoffLocal(m.matchTime);
      if (!day || !time) { out.errors.push(m.lotteryId + ': bad time'); continue; }
      const h = await ensureTeam(pool, m.homeChs, m.homeEn, lg, cache, resolve, ids, m.homeId, enMap);
      const a = await ensureTeam(pool, m.awayChs, m.awayEn, lg, cache, resolve, ids, m.awayId, enMap);
      if (!h || !a) { out.errors.push(m.lotteryId + ': team'); continue; }
      if (h === a) { out.errors.push(m.lotteryId + ': same team'); continue; }

      const more = await fetchMore(m.matchId);
      const o = mapOdds(more);
      if (!o.h && !o.ah) { out.errors.push(m.lotteryId + ': no odds'); continue; }
      if (o.sc && o.g && o.ht) out.oddsFull += 1;

      const id = 'jc' + m.matchId;

      // 1) 同一竞彩编号已存在（换库/换源时 id 会变）：仅同一天才并到那一条，避免重复
      const sameJc = await pool.query('select id, day from matches where jc = $1 and id <> $2 limit 1', [m.lotteryId, id]);
      if (sameJc.rows.length) {
        const old = sameJc.rows[0];
        if (old.day === day) {
          // 同一天同编号：复用该行，保留已有比赛状态与赛果，只刷新赔率/对阵/元信息
          await pool.query(
            `update matches set odds = coalesce(odds,'{}'::jsonb) || $2::jsonb, jc_mid = $3,
               lg = $4, h = $5, a = $6, day = $7, time = $8, hidden = false where id = $1`,
            [old.id, JSON.stringify(o), String(m.matchId), lg, h, a, day, time]);
          out.merged += 1;
          continue;
        }
        // 跨天复用竞彩编号：旧行属于上一场比赛，不能并入新赛事，落到下面新建分支
      }

      // 2) 同一天同一时间同一对阵（来自赔率源）也并过去，并且必须取消隐藏
      const exists = await pool.query(
        `select id, jc from matches where id <> $1 and day = $2
           and abs(extract(epoch from (time::time - $3::time))) <= 2700
           and h = $4 and a = $5 limit 1`, [id, day, time, h, a]);
      if (exists.rows.length) {
        const row = exists.rows[0];
        await pool.query(
          `update matches set odds = coalesce(odds,'{}'::jsonb) || $2::jsonb, jc = $3, jc_mid = $4,
             lg = $5, h = $6, a = $7, day = $8, time = $9, hidden = false where id = $1`,
          [row.id, JSON.stringify(o), m.lotteryId, String(m.matchId), lg, h, a, day, time]);
        out.merged += 1;
        continue;
      }

      await pool.query(
        `insert into matches(id,lg,h,a,st,min,sc_h,sc_a,day,time,venue,ref,odds,jc,jc_mid,hidden)
         values($1,$2,$3,$4,'up',null,null,null,$5,$6,null,null,$7::jsonb,$8,$9,false)
         on conflict (id) do update set lg = excluded.lg, h = excluded.h, a = excluded.a, day = excluded.day,
           time = excluded.time, odds = coalesce(matches.odds,'{}'::jsonb) || excluded.odds, jc = excluded.jc,
           jc_mid = excluded.jc_mid, hidden = false,
           -- 同一 matchId 跨天复用时，清掉上一场残留的旧赛果与状态
           st = case when matches.day = excluded.day then matches.st else 'up' end,
           min = case when matches.day = excluded.day then matches.min else 0 end,
           sc_h = case when matches.day = excluded.day then matches.sc_h else null end,
           sc_a = case when matches.day = excluded.day then matches.sc_a else null end,
           ht_h = case when matches.day = excluded.day then matches.ht_h else null end,
           ht_a = case when matches.day = excluded.day then matches.ht_a else null end`,
        [id, lg, h, a, day, time, JSON.stringify(o), m.lotteryId, String(m.matchId)]);
      out.upserted += 1;
    } catch (e) {
      out.errors.push((m.lotteryId || '') + ': ' + e.message);
    }
  }
  out.time = new Date().toISOString();
  return out;
}

/* 同步竞彩赛果：/match/GetList 里 footMatchState=-1 且有比分 */
async function syncJcResults(pool) {
  const out = { ok: true, checked: 0, finished: 0, updated: 0, skippedFuture: 0, skippedMismatch: 0 };
  const j = await getJson(BASE + '/match/GetList');
  if (!j || j.code !== 0 || !Array.isArray(j.data)) { out.ok = false; out.error = (j && j.message) || '赛果获取失败'; return out; }
  const list = [];
  for (const g of j.data) for (const m of (g.matchList || [])) list.push(m);
  out.checked = list.length;
  const now = new Date();
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Yangon', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
  const np = {};
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yangon', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(now).forEach((x) => { np[x.type] = x.value; });
  const nowHM = np.hour + ':' + np.minute;

  for (const m of list) {
    if (m.footMatchState !== -1) continue;
    if (m.homeScore == null || m.awayScore == null) continue;
    out.finished += 1;
    const k = kickoffLocal(m.matchTime);
    // 守卫 1：开球日期还在未来（或同日尚未到点），绝不写成已结束
    if (!k.day || k.day > today) { out.skippedFuture += 1; continue; }
    if (k.day === today) {
      if (k.time > nowHM) { out.skippedFuture += 1; continue; }
    }

    const id = 'jc' + m.matchId;
    const { rows } = await pool.query(
      `select mt.id, mt.day, mt.h, mt.a, th.cn as hcn, ta.cn as acn
         from matches mt
         left join teams th on mt.h = th.id
         left join teams ta on mt.a = ta.id
       where mt.id = $1 or mt.jc_mid = $2 limit 1`,
      [id, String(m.matchId)]);
    if (!rows.length) continue;
    const r = rows[0];

    // 守卫 2：比赛日期必须与赛果一致，避免旧 matchId 被复用后把旧比分写到新场次
    if (r.day !== k.day) { out.skippedMismatch += 1; continue; }
    // 守卫 3：主客队必须对应（短名/全名/别名互通），防止跨库/跨天复用造成的错配
    const homeOk = nameCompat(m.home, r.hcn) || nameCompat(m.home1, r.hcn);
    const awayOk = nameCompat(m.away, r.acn) || nameCompat(m.away1, r.acn);
    if (!homeOk || !awayOk) { out.skippedMismatch += 1; continue; }

    const u = await pool.query(
      `update matches set st = 'ft', sc_h = $2, sc_a = $3, ht_h = $5, ht_a = $6, min = 90
       where id = $1 and (st <> 'ft' or sc_h is null or sc_a is null)`,
      [r.id, m.homeScore, m.awayScore, String(m.matchId),
        m.homeHalfScore == null ? null : m.homeHalfScore,
        m.awayHalfScore == null ? null : m.awayHalfScore]);
    out.updated += u.rowCount;
  }
  out.time = new Date().toISOString();
  return out;
}

async function hasLogo(pool, id) { const r = await pool.query('select logo from teams where id = $1', [id]); return !!(r.rows[0] && r.rows[0].logo); }

module.exports = { syncJc, syncJcResults, mapOdds, kickoffLocal, lgOf, fetchList, fetchMore };
