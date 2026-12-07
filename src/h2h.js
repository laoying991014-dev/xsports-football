/* 历史交锋：读取本地开源赛季赛果（openfootball，两赛季），按队名匹配过往对阵 */
const fs = require('fs');
const path = require('path');
const cache = {};
const DATA_DIR = path.join(__dirname, '..', 'data', 'h2h');

const GENERIC = new Set([
  'fc', 'afc', 'ac', 'sc', 'cf', 'club', 'ssc', 'ss', 'as', 'sk', 'fk', 'cd', 'ud', 'ca',
  'bsc', 'vfb', 'vfl', 'tsg', 'bv', 'rbl', 'rb', 'af', 'kv', 'vv', 'cv', 'krc', 'kaa',
  'kvc', 'rsc', 'ofb', 'ove', 'oh', 'aveyron', 'rheindorf',
]);

/* 库里常见短名 → 展开成核心词，便于和开源全名对上 */
const SYN = {
  man: 'manchester', utd: 'united', spurs: 'tottenham',
  nott: 'nottingham', nottm: 'nottingham',
  inter: 'internazionale milano',
  dortmund: 'borussia dortmund', gladbach: 'borussia monchengladbach',
  leverkusen: 'bayer leverkusen', bayern: 'bayern munich',
  frankfurt: 'eintracht frankfurt', hoffenheim: 'tsg hoffenheim',
  freiburg: 'sc freiburg', augsburg: 'fc augsburg', koln: 'koln',
  bremen: 'werder bremen', leipzig: 'rb leipzig',
  psv: 'psv eindhoven', twente: 'twente', enschede: 'twente',
  lyon: 'lyonnais', rennes: 'rennais', brest: 'brestois',
  truiden: 'truidense',
};

function clean(s) {
  return String(s == null ? '' : s)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

function tok(s) {
  const out = [];
  for (const t of clean(s).split(' ').filter(Boolean)) {
    if (/^\d+$/.test(t)) continue;
    if (GENERIC.has(t)) continue;
    if (SYN[t]) { SYN[t].split(' ').forEach((x) => { if (!GENERIC.has(x) && !/^\d+$/.test(x)) out.push(x); }); continue; }
    out.push(t);
  }
  return out;
}

function score(aNames, bName) {
  const b = tok(bName);
  if (!b.length) return 0;
  let best = 0;
  for (const an of aNames) {
    const a = tok(an);
    if (!a.length) continue;
    const sa = new Set(a), sb = new Set(b);
    const inter = [...sa].filter((x) => sb.has(x)).length;
    let sc = inter / (a.length + b.length - inter);
    if (a.every((x) => sb.has(x))) sc = Math.max(sc, 0.9);
    if (b.every((x) => sa.has(x))) sc = Math.max(sc, 0.85);
    if (a.join(' ') === b.join(' ')) sc = 1;
    best = Math.max(best, sc);
  }
  return best;
}

function load(lg) {
  if (cache[lg]) return cache[lg];
  let matches = [];
  try {
    const f = path.join(DATA_DIR, lg + '.json');
    if (fs.existsSync(f)) matches = JSON.parse(fs.readFileSync(f, 'utf8')).matches || [];
  } catch (e) { matches = []; }
  cache[lg] = matches;
  return matches;
}

function teamNames(t) { return [t && t.en, t && t.cn].filter(Boolean); }

/* 返回过往交锋：{ date, season, home(我方队id), away(我方队id), sc:[主,客] }，按日期倒序 */
function getH2H(match, teams) {
  const home = teams[match.h], away = teams[match.a];
  if (!home || !away) return [];
  const rows = load(match.lg);
  const hNames = teamNames(home), aNames = teamNames(away);
  const out = [];
  for (const r of rows) {
    let orientation = 0;
    if (score(hNames, r.team1) >= 0.5 && score(aNames, r.team2) >= 0.5) orientation = 1;
    else if (score(hNames, r.team2) >= 0.5 && score(aNames, r.team1) >= 0.5) orientation = 2;
    else continue;
    out.push({
      date: r.date,
      season: r.season,
      home: orientation === 1 ? match.h : match.a,
      away: orientation === 1 ? match.a : match.h,
      sc: orientation === 1 ? r.ft : [r.ft[1], r.ft[0]],
    });
  }
  out.sort((x, y) => (x.date < y.date ? 1 : -1));
  return out.slice(0, 8);
}

module.exports = { getH2H, score };
