/* 真实赛事 / 赔率同步（The Odds API v4，免费额度 500 次/月）
   说明：一次同步 = 联赛数 × 市场数 个额度（markets=h2h,spreads,totals 即 3 个/联赛）
   默认 5 大联赛 × 3 市场 = 15 额度/次，每天 1 次约 450/月，控制在免费额度内。
*/
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const API = 'https://api.the-odds-api.com/v4';

/* 我们的联赛 key ↔ The Odds API sport key */
const SPORTS = [
  { lg: 'EPL', sport: 'soccer_epl' },
  { lg: 'LALIGA', sport: 'soccer_spain_la_liga' },
  { lg: 'SERIEA', sport: 'soccer_italy_serie_a' },
  { lg: 'BUNDES', sport: 'soccer_germany_bundesliga' },
  { lg: 'LIGUE1', sport: 'soccer_france_ligue_one' },
  { lg: 'UCL', sport: 'soccer_uefa_champs_league' },
  { lg: 'WORLDCUP', sport: 'soccer_fifa_world_cup' },
];

/* 联赛中文名：出现的任何新联赛都会查这张表，查不到就用 API 给的英文名 */
const LG_CN = {
  EPL: ['英超', 'Premier League'], LALIGA: ['西甲', 'La Liga'], SERIEA: ['意甲', 'Serie A'],
  BUNDES: ['德甲', 'Bundesliga'], LIGUE1: ['法甲', 'Ligue 1'], UCL: ['欧冠', 'UEFA Champions League'],
  WORLDCUP: ['世界杯', 'FIFA World Cup'], ASIA: ['亚洲赛事', 'AFC'],
  EFL_CHAMPIONSHIP: ['英冠', 'EFL Championship'], EFL_LEAGUE_ONE: ['英甲', 'EFL League One'],
  EFL_LEAGUE_TWO: ['英乙', 'EFL League Two'], SPAIN_LA_LIGA_2: ['西乙', 'La Liga 2'],
  ITALY_SERIE_B: ['意乙', 'Serie B'], GERMANY_BUNDESLIGA_2: ['德乙', '2. Bundesliga'],
  FRANCE_LIGUE_2: ['法乙', 'Ligue 2'], NETHERLANDS_EREDIVISIE: ['荷甲', 'Eredivisie'],
  PORTUGAL_PRIMIERA_LIGA: ['葡超', 'Primeira Liga'], BELGIUM_FIRST_DIVISION_A: ['比甲', 'First Division A'],
  TURKEY_SUPER_LIG: ['土超', 'Super Lig'], SCOTLAND_PREMIERSHIP: ['苏超', 'Scottish Premiership'],
  GREECE_SUPER_LEAGUE: ['希超', 'Super League'], AUSTRIA_BUNDESLIGA: ['奥甲', 'Bundesliga'],
  SWITZERLAND_SUPER_LEAGUE: ['瑞士超', 'Super League'], DENMARK_SUPERLIGA: ['丹超', 'Superliga'],
  SWEDEN_ALLSVENSKAN: ['瑞典超', 'Allsvenskan'], NORWAY_ELITESERIEN: ['挪超', 'Eliteserien'],
  POLAND_EKSTRAKLASA: ['波兰甲', 'Ekstraklasa'], RUSSIA_PREMIER_LEAGUE: ['俄超', 'Premier League'],
  USA_MLS: ['美职联', 'MLS'], MEXICO_LIGA_MX: ['墨超', 'Liga MX'],
  BRAZIL_SERIE_A: ['巴甲', 'Serie A'], ARGENTINA_LIGA_PROFESIONAL: ['阿甲', 'Liga Profesional'],
  JAPAN_J_LEAGUE: ['日职联', 'J.League'], KOREA_K_LEAGUE_1: ['韩K联', 'K League 1'],
  SAUDI_ARABIA_PRO_LEAGUE: ['沙特联', 'Saudi Pro League'], UEFA_EUROPA_LEAGUE: ['欧联', 'Europa League'],
  UEFA_EUROPA_CONFERENCE_LEAGUE: ['欧协联', 'Conference League'], UEFA_NATIONS_LEAGUE: ['欧国联', 'Nations League'],
  AFC_CHAMPIONS_LEAGUE: ['亚冠', 'AFC Champions League'], UEFA_CHAMPS_LEAGUE_WOMEN: ['女足欧冠', "Women's Champions League"],
  UEFA_EURO_QUALIFIERS: ['欧洲杯预选', 'Euro Qualifiers'], FIFA_CLUB_WORLD_CUP: ['世俱杯', 'Club World Cup'],
  ARGENTINA_PRIMERA_DIVISION: ['阿甲', 'Primera Division'], AUSTRALIA_ALEAGUE: ['澳超', 'A-League'],
  BRAZIL_CAMPEONATO: ['巴甲', 'Brasileirao'], CHILE_CAMPEONATO: ['智甲', 'Primera Division'], BELGIUM_FIRST_DIV: ['比甲', 'First Division A'],
  ENGLAND_CHAMPIONSHIP: ['英冠', 'Championship'], ENGLAND_LEAGUE_ONE: ['英甲', 'League One'],
  ENGLAND_LEAGUE_TWO: ['英乙', 'League Two'], SPAIN_SEGUNDA_DIVISION: ['西乙', 'Segunda Division'],
  ITALY_SERIE_B: ['意乙', 'Serie B'], GERMANY_2_BUNDESLIGA: ['德乙', '2. Bundesliga'],
  FRANCE_LIGUE_2: ['法乙', 'Ligue 2'], NETHERLANDS_EREDIVISIE: ['荷甲', 'Eredivisie'],
  USA_USL_CHAMPIONSHIP: ['美冠联', 'USL Championship'], MEXICO_LIGA_DE_EXPANSION_MX: ['墨甲', 'Liga de Expansion MX'],
  JAPAN_J_LEAGUE: ['日职联', 'J1 League'], KOREA_K_LEAGUE_1: ['韩K联', 'K League 1'],
  SAUDI_ARABIA_PRO_LEAGUE: ['沙特联', 'Saudi Pro League'], UEFA_CONFERENCE_LEAGUE: ['欧协联', 'Conference League'],
  UEFA_EUROPA_LEAGUE: ['欧联', 'Europa League'], UEFA_CHAMPS_LEAGUE: ['欧冠', 'Champions League'],
  UEFA_NATIONS_LEAGUE: ['欧国联', 'Nations League'], AFC_CHAMPS_LEAGUE: ['亚冠', 'AFC Champions League'],
  CONCACAF_CHAMPIONS_LEAGUE: ['中北美冠', 'CONCACAF Champions League'],
};

function lgFromSport(sport) {
  return String(sport || '').replace(/^soccer_/, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
}

/* 联赛 key 对应的中文名/英文名 */
function lgLabel(lg, title) {
  if (LG_CN[lg]) return { cn: LG_CN[lg][0], en: LG_CN[lg][1] };
  const t = String(title || lg || '').trim();
  return { cn: t, en: t };
}

/* 字典之外的常见球队中文名（自动建队时用，避免出现英文队名） */
const EXTRA_CN = {
  'Leeds United': '利兹联', 'Sunderland': '桑德兰', 'Burnley': '伯恩利', 'Hull City': '赫尔城',
  'Coventry City': '考文垂', 'Norwich City': '诺维奇', 'Watford': '沃特福德', 'Middlesbrough': '米德尔斯堡',
  'West Bromwich Albion': '西布罗姆维奇', 'Sheffield United': '谢菲尔德联', 'Stoke City': '斯托克城',
  'Swansea City': '斯旺西', 'Cardiff City': '卡迪夫城', 'Preston North End': '普雷斯顿', 'Millwall': '米尔沃尔',
  'Bristol City': '布里斯托尔城', 'Queens Park Rangers': '女王公园巡游者', 'Blackburn Rovers': '布莱克本',
  'Derby County': '德比郡', 'Portsmouth': '朴茨茅斯', 'Oxford United': '牛津联', 'Luton Town': '卢顿',
  'Plymouth Argyle': '普利茅斯', 'Sheffield Wednesday': '谢周三',
  'Real Zaragoza': '萨拉戈萨', 'Sporting Gijon': '希洪竞技', 'Racing Santander': '桑坦德竞技',
  'Deportivo La Coruna': '拉科鲁尼亚', 'Malaga': '马拉加', 'Granada': '格拉纳达', 'Almeria': '阿尔梅里亚',
  'Cadiz': '加的斯', 'Huesca': '韦斯卡', 'Eibar': '埃瓦尔', 'Levante': '莱万特', 'Tenerife': '特内里费',
  'Sampdoria': '桑普多利亚', 'Spezia': '斯佩齐亚', 'Salernitana': '萨勒尼塔纳', 'Frosinone': '弗洛西诺内',
  'Cremonese': '克雷莫纳', 'Bari': '巴里', 'Palermo': '巴勒莫', 'Pisa': '比萨', 'Sassuolo': '萨索洛',
  'Schalke 04': '沙尔克04', 'Hamburger SV': '汉堡', 'Fortuna Dusseldorf': '杜塞尔多夫', 'Hannover 96': '汉诺威96',
  '1. FC Koln': '科隆', 'Hertha Berlin': '柏林赫塔', 'Karlsruher SC': '卡尔斯鲁厄', 'Nurnberg': '纽伦堡',
  'Paderborn': '帕德博恩', 'Darmstadt 98': '达姆施塔特',
  'SC Paderborn': '帕德博恩', 'FC Schalke 04': '沙尔克04', '1. FC Köln': '科隆', '1. FC Koln': '科隆',
  'Málaga': '马拉加', 'Elche CF': '埃尔切', 'Real Racing Club de Santander': '桑坦德竞技',
  'Deportivo La Coruña': '拉科鲁尼亚', 'Le Mans FC': '勒芒', 'Lorient': '洛里昂', 'Troyes': '特鲁瓦',
  'Elversberg': '埃尔弗斯贝格',
  'Aston Villa': '阿斯顿维拉', 'Ipswich Town': '伊普斯维奇', 'Southampton': '南安普顿', 'Leicester City': '莱斯特城',
  'Nottingham Forest': '诺丁汉森林', 'Wolverhampton Wanderers': '狼队', 'Brighton and Hove Albion': '布莱顿',
  'Newcastle United': '纽卡斯尔联', 'Tottenham Hotspur': '托特纳姆热刺', 'West Ham United': '西汉姆联',
  'Manchester United': '曼联', 'Manchester City': '曼彻斯特城', 'Crystal Palace': '水晶宫',
};

const TEAM_CN_MORE = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'team-cn.json'), 'utf8')); } catch (e) { return {}; }
})();
const EXTRA_NORM = new Map();
Object.keys(EXTRA_CN).forEach((k) => EXTRA_NORM.set(norm(k), EXTRA_CN[k]));
Object.keys(TEAM_CN_MORE).forEach((k) => { if (!EXTRA_NORM.has(norm(k))) EXTRA_NORM.set(norm(k), TEAM_CN_MORE[k]); });

const COLORS = [  ['#6CABDD', '#122A4A'], ['#EF0107', '#4A0A06'], ['#DA291C', '#3A0C08'],
  ['#00A650', '#053D1E'], ['#FDB913', '#3C2A05'], ['#8B1E3F', '#2A0A14'],
  ['#1B3C73', '#0A1526'], ['#E30613', '#3A0206'], ['#552583', '#170B25'],
];

function norm(s) {
  return String(s == null ? '' : s)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[æœ]/g, 'ae').replace(/ø/g, 'o').replace(/ł/g, 'l')
    .replace(/[đð]/g, 'd').replace(/þ/g, 'th').replace(/ß/g, 'ss')
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/\b(fc|cf|afc|ac|ssc|as|sk|fk|cd|ud|ca|sc|club|calcio|de|sv|vfb|vfl|tsg|bsc)\b/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function jaccard(a, b) {
  const A = new Set(a.split(' ').filter(Boolean));
  const B = new Set(b.split(' ').filter(Boolean));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  A.forEach((t) => { if (B.has(t)) inter += 1; });
  return inter / (A.size + B.size - inter);
}

/* 队名解析器：先用别名表，再按包含/相似度匹配，最后自动建队 */
function makeResolver(teams, aliases) {
  const byId = new Map(teams.map((t) => [t.id, t]));
  const alias = new Map(); // norm(apiName) -> teamId
  for (const lg of Object.keys(aliases)) {
    for (const name of Object.keys(aliases[lg])) {
      alias.set(norm(name), aliases[lg][name]);
    }
  }
  const normTeams = teams.map((t) => ({ id: t.id, n: norm(t.en || ''), cn: norm(t.cn || ''), ab: norm(t.ab || ''), full: norm(t.enFull || ''), lgs: Array.isArray(t.lgs) ? t.lgs : [] }));
  const lgPool = new Map();
  const CROSS_LG = ['UCL', 'WORLDCUP', 'ASIA'];
  const poolOf = (lg) => {
    if (!lg || CROSS_LG.includes(lg)) return normTeams;
    if (lgPool.has(lg)) return lgPool.get(lg);
    const arr = normTeams.filter((t) => t.lgs.includes(lg));
    lgPool.set(lg, arr);
    return arr;
  };
  return function resolve(apiName, lg) {
    const n = norm(apiName);
    if (!n) return null;
    if (alias.has(n)) {
      const id = alias.get(n);
      const t = byId.get(id);
      if (!lg || !t || !Array.isArray(t.lgs) || !t.lgs.length || t.lgs.includes(lg)) return id || null;
    }
    // 完全同名 / 包含关系 / 词重合度高（只在同联赛球队里匹配，避免巴西国际被认成国际米兰）
    let best = null, bestScore = 0;
    for (const t of poolOf(lg)) {
      if (!t.n) continue;
      let sc = 0;
      if (t.n === n) sc = 1;
      else if (t.full && t.full === n) sc = 0.98;
      else if (t.n && (n.includes(t.n) || t.n.includes(n))) sc = 0.85;
      else sc = Math.max(jaccard(t.n, n), jaccard(t.full, n)) * 0.9;
      if (t.ab && t.ab === n) sc = Math.max(sc, 0.9);
      if (sc > bestScore) { bestScore = sc; best = t; }
    }
    if (best && bestScore >= 0.6) return best.id || null;
    return null;
  };
}

function median(nums) {
  const a = nums.filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

function pickMostCommon(values) {
  const map = new Map();
  for (const v of values) map.set(String(v), (map.get(String(v)) || 0) + 1);
  let best = null, bestN = 0;
  for (const [v, n] of map) if (n > bestN) { best = v; bestN = n; }
  return best === null ? null : Number(best);
}

/* 把 bookmaker 列表折算成我们站的赔率结构 */
function buildOdds(event) {
  const books = event.bookmakers || [];
  const h2h = { home: [], draw: [], away: [] };
  const spreads = []; // {point, home, away}
  const totals = []; // {point, over, under}
  for (const b of books) {
    for (const m of b.markets || []) {
      if (m.key === 'h2h') {
        for (const o of m.outcomes || []) {
          const nm = o.name;
          if (nm === event.home_team) h2h.home.push(Number(o.price));
          else if (nm === event.away_team) h2h.away.push(Number(o.price));
          else if (/draw|tie/i.test(nm)) h2h.draw.push(Number(o.price));
        }
      } else if (m.key === 'spreads') {
        const row = { point: null, home: null, away: null };
        for (const o of m.outcomes || []) {
          const pt = Number(o.point);
          if (!Number.isFinite(pt)) continue;
          if (row.point === null) row.point = pt;
          if (o.name === event.home_team) row.home = Number(o.price);
          else if (o.name === event.away_team) row.away = Number(o.price);
        }
        if (Number.isFinite(row.point) && Number.isFinite(row.home) && Number.isFinite(row.away)) spreads.push(row);
      } else if (m.key === 'totals') {
        const row = { point: null, over: null, under: null };
        for (const o of m.outcomes || []) {
          const pt = Number(o.point);
          if (!Number.isFinite(pt)) continue;
          if (row.point === null) row.point = pt;
          if (/over/i.test(o.name)) row.over = Number(o.price);
          else if (/under/i.test(o.name)) row.under = Number(o.price);
        }
        if (Number.isFinite(row.point) && Number.isFinite(row.over) && Number.isFinite(row.under)) totals.push(row);
      }
    }
  }
  const h = median(h2h.home);
  const d = median(h2h.draw);
  const a = median(h2h.away);
  // 允许只回传部分市场（按天轮换拉取），由数据库做合并，不会覆盖已有赔率
  const o = {};
  if (h && d && a) { o.h = +h.toFixed(2); o.d = +d.toFixed(2); o.a = +a.toFixed(2); }
  if (spreads.length) {
    const point = pickMostCommon(spreads.map((s) => s.point));
    const rows = spreads.filter((s) => s.point === point);
    const ph = median(rows.map((s) => s.home));
    const pa = median(rows.map((s) => s.away));
    if (ph && pa) {
      o.ahl = String(point);
      o.ah = [+ph.toFixed(2), +pa.toFixed(2)];
    }
  }
  if (totals.length) {
    const point = pickMostCommon(totals.map((s) => s.point));
    const rows = totals.filter((s) => s.point === point);
    const po = median(rows.map((s) => s.over));
    const pu = median(rows.map((s) => s.under));
    if (po && pu) {
      o.oul = String(point);
      o.ou = [+po.toFixed(2), +pu.toFixed(2)];
    }
  }
  return Object.keys(o).length ? o : null;
}

/* 队名不在字典里时自动建档，保证真实赛事一场不落后台可见 */
async function ensureTeam(pool, apiName, lg, cache) {
  if (cache.has(apiName)) return cache.get(apiName);
  const id = 'T' + crypto.createHash('sha1').update(apiName).digest('hex').slice(0, 5).toUpperCase();
  const words = norm(apiName).split(' ').filter((w) => w && !/^\d+$/.test(w));
  const ab = ((words.sort((a, b) => b.length - a.length)[0] || 'T').slice(0, 3) || 'T').toUpperCase();
  const c = COLORS[Math.abs(crypto.createHash('md5').update(apiName).digest().readInt32LE(0)) % COLORS.length];
  const cn = EXTRA_CN[apiName] || EXTRA_NORM.get(norm(apiName)) || apiName;
  await pool.query(
    `insert into teams(id,cn,en,ab,c1,c2,lgs) values($1,$2,$3,$4,$5,$6,$7)
     on conflict (id) do update set lgs = (select array_agg(distinct x) from unnest(teams.lgs || excluded.lgs) x)`,
    [id, cn, apiName, ab, c[0], c[1], [lg]]
  );
  cache.set(apiName, id);
  return id;
}

function kickoffLocal(iso) {
  const d = new Date(iso);
  // 缅甸时间 UTC+6:30
  const off = 6.5 * 60 * 60 * 1000;
  const t = new Date(d.getTime() + off);
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  return {
    day: `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`,
    time: `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`,
    ms: d.getTime(),
  };
}

function statusOf(startMs, nowMs) {
  if (nowMs < startMs) return 'up';
  if (nowMs < startMs + 150 * 60 * 1000) return 'live';
  return 'live';
}

async function readAliases() {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'team-aliases.json'), 'utf8'));
  } catch (e) { return {}; }
}

async function syncFixtures(pool, opts) {
  const key = opts && opts.apiKey;
  if (!key) return { ok: false, error: '未配置 ODDS_API_KEY' };
  const aliases = await readAliases();
  const { rows: teams } = await pool.query('select id, cn, en, ab from teams');
  const resolve = makeResolver(teams, aliases);
  const cache = new Map();
  const nowMs = Date.now();
  const summary = { sports: [], upserted: 0, skipped: 0, dropped: [], creditUsed: 0, remaining: null, unmatched: [] };

  /* 同步计划：每项 {lg, sport, markets, title?}
     - markets 缺省 = h2h,spreads,totals（3 额度）
     - 额外联赛只拉 h2h（1 额度），保证一场都不落进列表 */
  let plan = [];
  if (opts && Array.isArray(opts.plan) && opts.plan.length) {
    plan = opts.plan;
  } else if (opts && opts.sports && opts.sports.length) {
    plan = SPORTS.filter((s) => opts.sports.includes(s.lg)).map((s) => Object.assign({}, s, { markets: 'h2h,spreads,totals' }));
  } else {
    plan = SPORTS.filter((s) => ['EPL', 'LALIGA', 'SERIEA', 'BUNDES', 'LIGUE1'].includes(s.lg))
      .map((s) => Object.assign({}, s, { markets: 'h2h,spreads,totals' }));
  }

  for (const item of plan) {
    const markets = item.markets || 'h2h,spreads,totals';
    const credits = markets.split(',').length;
    const url = `${API}/sports/${item.sport}/odds?apiKey=${encodeURIComponent(key)}&regions=eu&markets=${markets}&oddsFormat=decimal&dateFormat=iso`;
    let res, body, txt;
    try {
      res = await fetch(url);
      txt = await res.text();
      body = JSON.parse(txt);
    } catch (e) {
      summary.sports.push({ lg: item.lg, error: 'fetch failed: ' + e.message });
      continue;
    }
    const remaining = res.headers.get('x-requests-remaining');
    if (remaining) summary.remaining = Number(remaining);
    summary.creditUsed += credits;
    if (!res.ok) {
      summary.sports.push({ lg: item.lg, title: item.title, error: (body && (body.message || body.error_code)) || ('HTTP ' + res.status) });
      continue;
    }
    if (!Array.isArray(body)) { summary.sports.push({ lg: item.lg, error: 'unexpected payload' }); continue; }
    let n = 0;
    const unmatched = [];
    for (const ev of body) {
      if (!ev || !ev.commence_time || !ev.home_team || !ev.away_team) { summary.dropped.push('缺字段:' + (ev && ev.id)); continue; }
      const odds = buildOdds(ev) || null; // 没有赔率也照样入库，前端显示「暂无赔率」
      let hid = resolve(ev.home_team, item.lg);
      let aid = resolve(ev.away_team, item.lg);
      if (!hid) { unmatched.push(ev.home_team); if (opts.allowNewTeams !== false) hid = await ensureTeam(pool, ev.home_team, item.lg, cache); }
      if (!aid) { unmatched.push(ev.away_team); if (opts.allowNewTeams !== false) aid = await ensureTeam(pool, ev.away_team, item.lg, cache); }
      if (!hid || !aid) { summary.skipped += 1; summary.dropped.push(ev.home_team + ' vs ' + ev.away_team); continue; }
      if (hid === aid) {
        // 两支不同球队被匹配成同一支（例如 Paris Saint Germain vs Paris FC）：给客队单独建队，绝不丢比赛
        if (norm(ev.home_team) === norm(ev.away_team)) {
          summary.skipped += 1;
          summary.dropped.push('重复同队:' + ev.home_team);
          continue;
        }
        const awayId = await ensureTeam(pool, ev.away_team, item.lg, cache);
        if (!awayId || awayId === hid) {
          summary.skipped += 1;
          summary.dropped.push('同队:' + ev.home_team + ' vs ' + ev.away_team);
          continue;
        }
        aid = awayId;
      }
      const k = kickoffLocal(ev.commence_time);
      const id = 'fx' + crypto.createHash('sha1').update(`${item.lg}|${ev.commence_time}|${ev.home_team}|${ev.away_team}`).digest('hex').slice(0, 8);
      const st = statusOf(k.ms, nowMs);
      const r = await pool.query(
        `insert into matches(id,lg,h,a,st,min,sc_h,sc_a,day,time,venue,ref,odds)
         values($1,$2,$3,$4,$5,0,null,null,$6,$7,'','',$8)
         on conflict (id) do update set
           odds = case when matches.odds is null then excluded.odds else matches.odds || excluded.odds end,
           day = excluded.day,
           time = excluded.time,
           lg = excluded.lg,
           st = case when matches.st = 'ft' then matches.st else excluded.st end`,
        [id, item.lg, hid, aid, st, k.day, k.time, odds || {}]
      );
      if (r.rowCount) summary.upserted += 1; else summary.skipped += 1;
      n += 1;
    }
    summary.sports.push({ lg: item.lg, title: item.title, count: n, unmatched: Array.from(new Set(unmatched)).slice(0, 8) });
    summary.unmatched.push(...unmatched);
  }
  summary.dropped = (summary.dropped || []).slice(0, 20);
  summary.time = new Date().toISOString();
  return Object.assign({ ok: true }, summary);
}

/* 拉取 The Odds API 的运动目录（免费，不计额度）：拿到所有足球联赛 sport key 与官方名称 */
async function fetchSports(apiKey) {
  const r = await fetch(`${API}/sports?apiKey=${encodeURIComponent(apiKey)}`);
  if (!r.ok) return { ok: false, error: 'HTTP ' + r.status };
  const list = await r.json();
  if (!Array.isArray(list)) return { ok: false, error: 'unexpected payload' };
  const soccer = list
    .filter((s) => s && s.group === 'Soccer' && s.active !== false)
    .map((s) => ({ lg: lgFromSport(s.key), sport: s.key, title: s.title || s.description || s.key }));
  return { ok: true, sports: soccer, time: new Date().toISOString() };
}

/* ---------------- 自动比分回写（api-football 免费额度 100 次/天） ---------------- */
const LEAGUE_IDS = { 39: 'EPL', 140: 'LALIGA', 135: 'SERIEA', 78: 'BUNDES', 61: 'LIGUE1', 2: 'UCL', 1: 'WORLDCUP' };
const FINISHED = new Set(['FT', 'AET', 'PEN']);
const STOP = new Set(['fc', 'cf', 'afc', 'ac', 'ssc', 'as', 'sk', 'fk', 'cd', 'ud', 'ca', 'sc', 'club', 'calcio', 'de', 'sv', 'vfb', 'vfl', 'tsg', 'bsc', 'the']);

function tokens(s) {
  return norm(s).split(' ').filter((w) => w && !STOP.has(w));
}

function nameScore(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.length || !B.length) return 0;
  let inter = 0;
  const setB = new Set(B);
  A.forEach((t) => { if (setB.has(t)) inter += 1; });
  return inter / Math.max(A.length, B.length);
}

function kickoffMs(day, time) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day || ''));
  const t = /^(\d{2}):(\d{2})$/.exec(String(time || ''));
  if (!m || !t) return null;
  // day/time 是缅甸时间 UTC+6:30
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +t[1], +t[2]) - 390 * 60 * 1000;
}

function localDay(ms) {
  const d = new Date(ms + 390 * 60 * 1000);
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

async function syncResults(pool, opts) {
  const key = (opts && opts.apiKey) || process.env.API_FOOTBALL_KEY || '';
  if (!key) return { ok: false, error: '未配置 API_FOOTBALL_KEY' };
  const nowMs = (opts && opts.now) || Date.now();
  const { rows: all } = await pool.query("select id, lg, h, a, day, time, st from matches where st <> 'ft' or sc_h is null or sc_a is null");
  const cand = [];
  for (const m of all) {
    const ms = kickoffMs(m.day, m.time);
    if (ms == null) continue;
    // 只关心“应该已经踢完”的：开球后 95 分钟到 8 小时之间
    if (nowMs < ms + 95 * 60 * 1000) continue;
    if (nowMs > ms + 8 * 60 * 60 * 1000) continue;
    cand.push({ id: m.id, lg: m.lg, h: m.h, a: m.a, ms, home: m.h, away: m.a });
  }
  if (!cand.length) return { ok: true, updated: [], requests: 0, note: '当前没有待结算的赛事' };

  const dates = Array.from(new Set(cand.map((c) => localDay(c.ms)))).slice(0, 2);
  const { rows: teams } = await pool.query('select id, cn, en from teams');
  const tmap = new Map(teams.map((t) => [t.id, t]));

  let requests = 0, remaining = null;
  const updated = [];
  for (const date of dates) {
    let body, res;
    try {
      res = await fetch(`https://v3.football.api-sports.io/fixtures?date=${date}`, { headers: { 'x-apisports-key': key } });
      body = await res.json();
      requests += 1;
    } catch (e) {
      continue;
    }
    const left = res.headers.get('x-ratelimit-requests-remaining');
    if (left) remaining = Number(left);
    if (!res.ok || !Array.isArray(body.response)) continue;

    for (const fx of body.response) {
      const lg = LEAGUE_IDS[fx.league && fx.league.id];
      if (!lg) continue;
      const short = fx.fixture && fx.fixture.status && fx.fixture.status.short;
      if (!FINISHED.has(short)) continue;
      // 竞猜只结算 90 分钟常规时间 + 伤停补时：优先取 fulltime（不含加时/点球），
      // 加时赛与点球大战的数据不进入结算。
      const ftScore = fx.score && fx.score.fulltime;
      const gh = ftScore && ftScore.home != null ? ftScore.home : (fx.goals && fx.goals.home);
      const ga = ftScore && ftScore.away != null ? ftScore.away : (fx.goals && fx.goals.away);
      if (gh == null || ga == null) continue;
      const ms = Date.parse(fx.fixture.date);
      let best = null, bestScore = 0;
      for (const c of cand) {
        if (c.lg !== lg) continue;
        if (Math.abs(c.ms - ms) > 20 * 60 * 1000) continue;
        const nHome = tmap.get(c.h), nAway = tmap.get(c.a);
        const sc = nameScore(fx.teams.home.name, nHome && nHome.en) + nameScore(fx.teams.away.name, nAway && nAway.en);
        if (sc > bestScore) { bestScore = sc; best = c; }
      }
      // 名字对不上时，若同联赛同时段只有唯一一场，也认
      if (!best || bestScore < 0.8) {
        const near = cand.filter((c) => c.lg === lg && Math.abs(c.ms - ms) <= 20 * 60 * 1000);
        if (near.length === 1) best = near[0];
      }
      if (!best) continue;
      await pool.query(
        "update matches set st='ft', sc_h=$1, sc_a=$2, min=90 where id=$3 and (st <> 'ft' or sc_h is null or sc_a is null)",
        [Number(gh), Number(ga), best.id]
      );
      updated.push({ id: best.id, lg, home: fx.teams.home.name, away: fx.teams.away.name, score: `${gh}:${ga}` });
    }
  }
  return { ok: true, updated, requests, remaining, time: new Date().toISOString() };
}

/* ---------------- ESPN 免 Key 比分回写（主用） ---------------- */
const ESPN_SLUG = {
  EPL: 'eng.1', LALIGA: 'esp.1', SERIEA: 'ita.1', BUNDES: 'ger.1', LIGUE1: 'fra.1',
  UCL: 'uefa.champions', WORLDCUP: 'fifa.world',
  BELGIUM_FIRST_DIV: 'bel.1', BELGIUM_FIRST_DIV_A: 'bel.1',
  DENMARK_SUPERLIGA: 'den.1', NETHERLANDS_EREDIVISIE: 'ned.1',
  PORTUGAL_PRIMIERA_LIGA: 'por.1', SPAIN_LA_LIGA_2: 'esp.2', ITALY_SERIE_B: 'ita.2',
  GERMANY_BUNDESLIGA_2: 'ger.2', FRANCE_LIGUE_2: 'fra.2', EFL_CHAMPIONSHIP: 'eng.2',
  EFL_LEAGUE_ONE: 'eng.3', EFL_LEAGUE_TWO: 'eng.4',
  UEFA_EUROPA_LEAGUE: 'uefa.europa', UEFA_EUROPA_CONFERENCE_LEAGUE: 'uefa.europa.conf',
  UEFA_CONFERENCE_LEAGUE: 'uefa.europa.conf', UEFA_CHAMPS_LEAGUE: 'uefa.champions',
  UEFA_NATIONS_LEAGUE: 'uefa.nations',
  USA_MLS: 'usa.1', USA_USL_CHAMPIONSHIP: 'usa.2', MEXICO_LIGA_MX: 'mex.1',
  BRAZIL_SERIE_A: 'bra.1', BRAZIL_CAMPEONATO: 'bra.1', ARGENTINA_LIGA_PROFESIONAL: 'arg.1',
  ARGENTINA_PRIMERA_DIVISION: 'arg.1', JAPAN_J_LEAGUE: 'jpn.1', KOREA_K_LEAGUE_1: 'kor.1',
  SAUDI_ARABIA_PRO_LEAGUE: 'sa.1', SCOTLAND_PREMIERSHIP: 'sco.1', GREECE_SUPER_LEAGUE: 'gre.1',
  SWITZERLAND_SUPER_LEAGUE: 'sui.1', SWEDEN_ALLSVENSKAN: 'swe.1', NORWAY_ELITESERIEN: 'nor.1',
  POLAND_EKSTRAKLASA: 'pol.1', RUSSIA_PREMIER_LEAGUE: 'rus.1', AUSTRALIA_ALEAGUE: 'aus.1',
  TURKEY_SUPER_LIG: 'tur.1',
  ENGLAND_CHAMPIONSHIP: 'eng.2', SPAIN_SEGUNDA_DIVISION: 'esp.2', GERMANY_2_BUNDESLIGA: 'ger.2',
  '欧罗巴': 'uefa.europa', '欧联': 'uefa.europa', '欧协联': 'uefa.europa.conf', '英冠': 'eng.2',
  '法乙': 'fra.2', '西乙': 'esp.2', '意乙': 'ita.2', '德乙': 'ger.2', '荷甲': 'ned.1',
  '葡超': 'por.1', '比甲': 'bel.1', '丹超': 'den.1', '澳超': 'aus.1',
  '日职': 'jpn.1', '美职': 'usa.1', '挪超': 'nor.1', '荷乙': 'ned.2', '法国甲级联赛': 'fra.1',
  '欧洲协会联赛': 'uefa.europa.conf', '英联赛杯': 'eng.league_cup', '意大利杯': 'ita.coppa_italia',
  '荷兰杯': 'ned.cup', '德国杯': 'ger.dfb_pokal', '法国杯': 'fra.coupe_de_france',
  '国王杯': 'esp.copa_del_rey', '杯赛': 'fifa.intercontinental_cup',
};
/* 未映射联赛（多为杯赛）的兜底候选比分板 */
const CUP_FALLBACK_SLUGS = ['fifa.intercontinental_cup', 'eng.league_cup', 'ita.coppa_italia',
  'ned.cup', 'ger.dfb_pokal', 'fra.coupe_de_france', 'esp.copa_del_rey', 'eng.fa_cup', 'uefa.europa.conf'];
const ESPN_URL = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const ESPN_HEADERS = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36', 'Accept': 'application/json' };

function espnDate(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
}

/* ESPN 队名 vs 库内球队：词面重合 + 互相包含兜底，同时比对英文名和中文名 */
function teamMatchScore(evName, team) {
  if (!team || !evName) return 0;
  const names = [team.en, team.cn].filter(Boolean);
  let best = 0;
  for (const b of names) {
    const A = tokens(evName), B = tokens(b);
    let sc = 0;
    if (A.length && B.length) {
      const setB = new Set(B);
      let inter = 0;
      A.forEach((t) => { if (setB.has(t)) inter += 1; });
      sc = inter / Math.max(A.length, B.length);
    }
    const sa = norm(evName), sb = norm(b);
    if (sa && sb && (sa.includes(sb) || sb.includes(sa))) sc = Math.max(sc, 0.8);
    best = Math.max(best, sc);
  }
  return best;
}

/* 拉 ESPN 比分板，把已结束且有比分的赛事真实比分写回库；近 6 天内缺比分的都会补 */
async function syncResultsEspn(pool, opts) {
  const nowMs = (opts && opts.now) || Date.now();
  const maxAge = 6 * 24 * 60 * 60 * 1000;
  const { rows: all } = await pool.query(
    "select id, lg, h, a, day, time, st, sc_h, sc_a from matches where hidden is not true and ((st <> 'ft' and st <> 'finished') or sc_h is null or sc_a is null)"
  );
  const cand = [];
  for (const m of all) {
    const ms = kickoffMs(m.day, m.time);
    if (ms == null) continue;
    if (ms - nowMs > 10 * 60 * 1000) continue; // 还没开球的未来场次，不写赛果
    if (nowMs - ms > maxAge) continue; // 只补近 6 天
    cand.push({ id: m.id, lg: m.lg, h: m.h, a: m.a, ms, st: m.st, sh: m.sc_h, sa: m.sc_a });
  }
  if (!cand.length) return { ok: true, updated: [], requests: 0, note: '当前没有待结算的赛事' };

  const { rows: teams } = await pool.query('select id, cn, en from teams');
  const tmap = new Map(teams.map((t) => [t.id, t]));

  const bySlug = new Map();
  const unmapped = [];
  for (const c of cand) {
    const slug = ESPN_SLUG[c.lg] || '';
    if (!slug) { unmapped.push(c); continue; }
    if (!bySlug.has(slug)) bySlug.set(slug, { cands: [], dates: new Set() });
    const g = bySlug.get(slug);
    g.cands.push(c);
    g.dates.add(espnDate(c.ms));
    g.dates.add(espnDate(c.ms - 3 * 3600 * 1000));
  }

  // 联赛没有映射时（多为杯赛），额外拉一遍常见杯赛比分板，交给跨联赛兜底匹配
  if (unmapped.length) {
    for (const slug of CUP_FALLBACK_SLUGS) {
      if (!bySlug.has(slug)) bySlug.set(slug, { cands: [], dates: new Set() });
      const g = bySlug.get(slug);
      for (const c of unmapped) { g.dates.add(espnDate(c.ms)); g.dates.add(espnDate(c.ms - 3 * 3600 * 1000)); }
    }
  }

  const updated = [];
  let requests = 0;
  const globalEvents = [];
  for (const [slug, g] of bySlug) {
    const events = [];
    for (const date of g.dates) {
      try {
        const r = await fetch(`${ESPN_URL}/${slug}/scoreboard?dates=${date}`, { headers: ESPN_HEADERS });
        requests += 1;
        if (!r.ok) continue;
        const j = await r.json();
        for (const e of (j.events || [])) {
          const comp = e.competitions && e.competitions[0];
          const comps = (comp && comp.competitors) || [];
          const hm = comps.find((x) => x.homeAway === 'home');
          const am = comps.find((x) => x.homeAway === 'away');
          if (!hm || !am) continue;
          const ev = {
            home: hm.team && hm.team.displayName,
            away: am.team && am.team.displayName,
            hs: Number(hm.score), as: Number(am.score),
            finished: !!(e.status && e.status.type && e.status.type.state === 'post'),
            ms: Date.parse(e.date),
          };
          events.push(ev);
          globalEvents.push(ev);
        }
      } catch (e) { continue; }
    }
    for (const c of g.cands) {
      const th = tmap.get(c.h), ta = tmap.get(c.a);
      // 主客可能在库内是反的（不同来源开赛顺序不同），两个方向都要试
      let flipped = false;
      const scoreEv = (ev) => {
        if (Math.abs(c.ms - ev.ms) > 2 * 3600 * 1000) return -1;
        const straight = teamMatchScore(ev.home, th) + teamMatchScore(ev.away, ta);
        const swapped = teamMatchScore(ev.away, th) + teamMatchScore(ev.home, ta);
        if (swapped > straight) return -swapped; // 负值表示主客需对调
        return straight;
      };
      let best = null, bestScore = 0;
      for (const ev of events) {
        const raw = scoreEv(ev), s = Math.abs(raw);
        if (s > bestScore) { bestScore = s; best = ev; flipped = raw < 0; }
      }
      // 本联赛没对上：跨联赛全局按时间 + 队名再回退一次
      if (!best || bestScore < 1.0) {
        let gBest = null, gScore = 0, gFlip = false;
        for (const ev of globalEvents) {
          const raw = scoreEv(ev), s = Math.abs(raw);
          if (s > gScore) { gScore = s; gBest = ev; gFlip = raw < 0; }
        }
        if (gScore >= 1.0) { best = gBest; bestScore = gScore; flipped = gFlip; } else best = null;
      }
      if (!best || bestScore < 1.0) {
        const near = events.filter((ev) => Math.abs(c.ms - ev.ms) <= 2 * 3600 * 1000);
        if (near.length === 1) { best = near[0]; flipped = false; }
      }
      if (!best || !best.finished) continue;
      if (!Number.isFinite(best.hs) || !Number.isFinite(best.as)) continue;
      const sh = flipped ? Number(best.as) : Number(best.hs);
      const sa = flipped ? Number(best.hs) : Number(best.as);
      const wr = await pool.query(
        "update matches set st='ft', sc_h=$1, sc_a=$2, min=90 where id=$3 and (st<>'ft' or sc_h is null or sc_a is null)",
        [sh, sa, c.id]
      );
      if (wr.rowCount) updated.push({ id: c.id, lg: c.lg, home: best.home, away: best.away, score: `${sh}:${sa}` });
    }
  }
  return { ok: true, updated, requests, time: new Date().toISOString() };
}

/* ---------------- 队徽回填（api-football 官方队徽 CDN，按联赛整队拉取） ---------------- */
const LOGO_LEAGUES = [
  { id: 39, lg: 'EPL' }, { id: 140, lg: 'LALIGA' }, { id: 135, lg: 'SERIEA' },
  { id: 78, lg: 'BUNDES' }, { id: 61, lg: 'LIGUE1' }, { id: 2, lg: 'UCL' }, { id: 17, lg: 'ASIA' },
  // 次级联赛：补上本赛季升班马（英冠/西乙/意乙/德乙/法乙）的队徽
  { id: 40, lg: 'EPL' }, { id: 141, lg: 'LALIGA' }, { id: 136, lg: 'SERIEA' },
  { id: 79, lg: 'BUNDES' }, { id: 62, lg: 'LIGUE1' },
];

async function syncTeamLogos(pool, opts) {
  const key = (opts && opts.apiKey) || process.env.API_FOOTBALL_KEY || '';
  if (!key) return { ok: false, error: '未配置比分服务 Key' };
  const season = (opts && opts.season) || 2024; // 免费额度只开放 2022-2024 赛季，队徽与赛季无关
  const { rows: teams } = await pool.query('select id, cn, en, ab, lgs, logo from teams');
  const byLg = new Map();
  for (const t of teams) for (const l of (t.lgs || [])) {
    if (!byLg.has(l)) byLg.set(l, []);
    byLg.get(l).push(t);
  }
  const summary = { ok: true, leagues: [], updated: 0, requests: 0, missing: [] };
  for (const item of LOGO_LEAGUES) {
    if (opts && opts.leagues && !opts.leagues.includes(item.lg)) continue;
    let body, res;
    try {
      res = await fetch(`https://v3.football.api-sports.io/teams?league=${item.id}&season=${season}`, {
        headers: { 'x-apisports-key': key },
      });
      body = await res.json();
      summary.requests += 1;
    } catch (e) {
      summary.leagues.push({ lg: item.lg, error: e.message });
      continue;
    }
    if (!res.ok || !Array.isArray(body.response)) {
      summary.leagues.push({ lg: item.lg, error: (body && body.errors && Object.keys(body.errors).length) ? JSON.stringify(body.errors) : ('HTTP ' + res.status) });
      continue;
    }
    const pool2 = byLg.get(item.lg) || [];
    let n = 0;
    for (const row of body.response) {
      const t = row.team || {};
      if (!t.logo) continue;
      // 先在本联赛内找，找不到再全库找
      let best = null, bestScore = 0;
      for (const x of pool2) {
        const sc = nameScore(t.name, x.en);
        if (sc > bestScore) { bestScore = sc; best = x; }
      }
      if (!best || bestScore < 0.34) {
        best = null; bestScore = 0;
        for (const x of teams) {
          const sc = nameScore(t.name, x.en);
          if (sc > bestScore) { bestScore = sc; best = x; }
        }
      }
      if (!best || bestScore < 0.34) { summary.missing.push(t.name); continue; }
      if (best.logo === t.logo) continue;
      await pool.query('update teams set logo = $1 where id = $2', [t.logo, best.id]);
      best.logo = t.logo;
      n += 1;
    }
    summary.leagues.push({ lg: item.lg, apiTeams: body.response.length, matched: n });
    summary.updated += n;
    await sleep(7000); // 免费版每分钟 10 次
  }
  summary.missing = Array.from(new Set(summary.missing)).slice(0, 40);
  summary.time = new Date().toISOString();
  return summary;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* 兜底：对仍然没有队徽的球队逐个走 /teams?search=，免费版每分钟限 10 次，故严格串行 + 限流 */
async function fillLogoBySearch(pool, opts) {
  const key = (opts && opts.apiKey) || process.env.API_FOOTBALL_KEY || '';
  if (!key) return { ok: false, error: '未配置比分服务 Key' };
  const { rows } = await pool.query("select t.id, t.cn, t.en, t.logo, exists(select 1 from matches m where m.h = t.id or m.a = t.id) inuse from teams t where t.logo is null or t.logo = '' order by inuse desc, t.id");
  const limit = (opts && opts.limit) || 40;
  const out = { ok: true, updated: 0, requests: 0, left: rows.length, failed: [] };
  for (const t of rows.slice(0, limit)) {
    const q = String(t.en || t.cn || '').replace(/[^A-Za-z0-9 \u4e00-\u9fa5]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 2).join(' ');
    if (!q) continue;
    try {
      const r = await fetch('https://v3.football.api-sports.io/teams?search=' + encodeURIComponent(q), {
        headers: { 'x-apisports-key': key },
      });
      const j = await r.json();
      out.requests += 1;
      const list = Array.isArray(j.response) ? j.response : [];
      let best = null, bs = 0;
      for (const row of list) {
        const tt = row.team || {};
        if (!tt.logo) continue;
        const sc = nameScore(tt.name, t.en || t.cn);
        if (sc >= 0.45 && sc > bs) { bs = sc; best = tt; }
      }
      if (best) {
        await pool.query('update teams set logo = $1 where id = $2', [best.logo, t.id]);
        out.updated += 1;
      } else {
        out.failed.push(t.en || t.cn);
      }
    } catch (e) { out.failed.push(t.en + ':' + e.message); }
    await sleep(7000);
  }
  out.left = Math.max(0, rows.length - limit);
  out.time = new Date().toISOString();
  return out;
}

module.exports = { fetchSports, lgLabel, lgFromSport, LG_CN, syncFixtures, syncResults, syncResultsEspn, syncTeamLogos, fillLogoBySearch, SPORTS, buildOdds, norm, makeResolver, readAliases, EXTRA_CN, teamMatchScore };



