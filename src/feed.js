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

const COLORS = [
  ['#6CABDD', '#122A4A'], ['#EF0107', '#4A0A06'], ['#DA291C', '#3A0C08'],
  ['#00A650', '#053D1E'], ['#FDB913', '#3C2A05'], ['#8B1E3F', '#2A0A14'],
  ['#1B3C73', '#0A1526'], ['#E30613', '#3A0206'], ['#552583', '#170B25'],
];

function norm(s) {
  return String(s == null ? '' : s)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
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
  const normTeams = teams.map((t) => ({ id: t.id, n: norm(t.en || ''), cn: norm(t.cn || ''), ab: norm(t.ab || ''), full: norm(t.enFull || '') }));
  return function resolve(apiName) {
    const n = norm(apiName);
    if (!n) return null;
    if (alias.has(n)) return byId.get(alias.get(n)) || null;
    // 完全同名 / 包含关系 / 词重合度高
    let best = null, bestScore = 0;
    for (const t of normTeams) {
      if (!t.n) continue;
      let sc = 0;
      if (t.n === n) sc = 1;
      else if (t.full && t.full === n) sc = 0.98;
      else if (t.n && (n.includes(t.n) || t.n.includes(n))) sc = 0.85;
      else sc = Math.max(jaccard(t.n, n), jaccard(t.full, n)) * 0.9;
      if (t.ab && t.ab === n) sc = Math.max(sc, 0.9);
      if (sc > bestScore) { bestScore = sc; best = t; }
    }
    if (best && bestScore >= 0.6) return byId.get(best.id) || null;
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
  if (!h || !d || !a) return null;
  const o = { h: +h.toFixed(2), d: +d.toFixed(2), a: +a.toFixed(2) };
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
  return o;
}

/* 队名不在字典里时自动建档，保证真实赛事一场不落后台可见 */
async function ensureTeam(pool, apiName, lg, cache) {
  if (cache.has(apiName)) return cache.get(apiName);
  const id = 'T' + crypto.createHash('sha1').update(apiName).digest('hex').slice(0, 5).toUpperCase();
  const ab = (norm(apiName).split(' ').map((w) => w[0]).join('').slice(0, 3) || 'T').toUpperCase();
  const c = COLORS[Math.abs(crypto.createHash('md5').update(apiName).digest().readInt32LE(0)) % COLORS.length];
  await pool.query(
    `insert into teams(id,cn,en,ab,c1,c2,lgs) values($1,$2,$3,$4,$5,$6,$7)
     on conflict (id) do update set lgs = (select array_agg(distinct x) from unnest(teams.lgs || excluded.lgs) x)`,
    [id, apiName, apiName, ab, c[0], c[1], [lg]]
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
  const summary = { sports: [], upserted: 0, skipped: 0, creditUsed: 0, remaining: null, unmatched: [] };

  const list = (opts && opts.sports) && opts.sports.length
    ? SPORTS.filter((s) => opts.sports.includes(s.lg))
    : SPORTS.filter((s) => ['EPL', 'LALIGA', 'SERIEA', 'BUNDES', 'LIGUE1'].includes(s.lg));

  for (const item of list) {
    const url = `${API}/sports/${item.sport}/odds?apiKey=${encodeURIComponent(key)}&regions=eu&markets=h2h,spreads,totals&oddsFormat=decimal&dateFormat=iso`;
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
    summary.creditUsed += 3;
    if (!res.ok) {
      summary.sports.push({ lg: item.lg, error: (body && (body.message || body.error_code)) || ('HTTP ' + res.status) });
      continue;
    }
    if (!Array.isArray(body)) { summary.sports.push({ lg: item.lg, error: 'unexpected payload' }); continue; }
    let n = 0;
    const unmatched = [];
    for (const ev of body) {
      if (!ev || !ev.commence_time || !ev.home_team || !ev.away_team) continue;
      const odds = buildOdds(ev);
      if (!odds) { summary.skipped += 1; continue; }
      let hid = resolve(ev.home_team);
      let aid = resolve(ev.away_team);
      if (!hid) { unmatched.push(ev.home_team); if (opts.allowNewTeams !== false) hid = await ensureTeam(pool, ev.home_team, item.lg, cache); }
      if (!aid) { unmatched.push(ev.away_team); if (opts.allowNewTeams !== false) aid = await ensureTeam(pool, ev.away_team, item.lg, cache); }
      if (!hid || !aid) { summary.skipped += 1; continue; }
      const k = kickoffLocal(ev.commence_time);
      const id = 'fx' + crypto.createHash('sha1').update(`${item.lg}|${ev.commence_time}|${ev.home_team}|${ev.away_team}`).digest('hex').slice(0, 8);
      const st = statusOf(k.ms, nowMs);
      const r = await pool.query(
        `insert into matches(id,lg,h,a,st,min,sc_h,sc_a,day,time,venue,ref,odds)
         values($1,$2,$3,$4,$5,0,null,null,$6,$7,'','',$8)
         on conflict (id) do update set
           odds = excluded.odds,
           day = excluded.day,
           time = excluded.time,
           lg = excluded.lg,
           st = case when matches.st = 'ft' then matches.st else excluded.st end`,
        [id, item.lg, hid, aid, st, k.day, k.time, odds]
      );
      if (r.rowCount) summary.upserted += 1; else summary.skipped += 1;
      n += 1;
    }
    summary.sports.push({ lg: item.lg, count: n, unmatched: Array.from(new Set(unmatched)).slice(0, 8) });
    summary.unmatched.push(...unmatched);
  }
  summary.time = new Date().toISOString();
  return Object.assign({ ok: true }, summary);
}

module.exports = { syncFixtures, SPORTS, buildOdds, norm };
