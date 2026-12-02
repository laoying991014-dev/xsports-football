/* 真实联赛数据：ESPN 公开数据接口（积分榜 + 射手榜），球队攻防由积分榜真实进失球推导 */
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36';
const BASE = 'https://site.web.api.espn.com';

const LG_LIST = [
  { k: 'EPL', slug: 'eng.1', cn: '英超', en: 'Premier League' },
  { k: 'LALIGA', slug: 'esp.1', cn: '西甲', en: 'La Liga' },
  { k: 'SERIEA', slug: 'ita.1', cn: '意甲', en: 'Serie A' },
  { k: 'BUNDES', slug: 'ger.1', cn: '德甲', en: 'Bundesliga' },
  { k: 'LIGUE1', slug: 'fra.1', cn: '法甲', en: 'Ligue 1' },
];

async function getJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json', Referer: 'https://www.espn.com/' },
      signal: ctrl.signal,
    });
    if (!r.ok) throw new Error('ESPN ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

const CN_ALIAS = {
  MNC: '曼彻斯特城', MAN: '曼彻斯特联', ROMA: '罗马', DOR: '多特蒙德', SCF: '弗赖堡',
  FCA: '奥格斯堡', VFB: '斯图加特', KOE: '科隆', TSG: '霍芬海姆', S04: '沙尔克04',
  FCU: '柏林联合', HSV: '汉堡', SCP: '帕德博恩', RAC: '桑坦德竞技', MNS: '勒芒',
};

function cnOf(cnMap, ab, name) {
  if (CN_ALIAS[String(ab || '').toUpperCase()]) return CN_ALIAS[String(ab || '').toUpperCase()];
  if (!cnMap) return '';
  const byName = cnMap['N:' + String(name || '').toLowerCase()];
  const byAb = cnMap[String(ab || '').toUpperCase()];
  return byName || byAb || '';
}

function num(stats, name) {
  const s = (stats || []).find((x) => x.name === name);
  return s ? Number(s.value) || 0 : 0;
}

function teamOf(t) {
  const logo = (t.logos && t.logos[0] && t.logos[0].href) || '';
  return { name: t.displayName || t.name, ab: t.abbreviation || '', logo: logo.replace(/^http:/, 'https:') };
}

async function fetchTable(lg, cnMap) {
  const j = await getJson(BASE + '/apis/v2/sports/soccer/' + lg.slug + '/standings');
  const entries = (j.children && j.children[0] && j.children[0].standings && j.children[0].standings.entries) || [];
  const rows = entries.map((e) => {
    const t = teamOf(e.team || {});
    return {
      rank: num(e.stats, 'rank'),
      team: cnOf(cnMap, t.ab, t.name) || t.name,
      nameEn: t.name,
      ab: t.ab,
      logo: t.logo,
      played: num(e.stats, 'gamesPlayed'),
      wins: num(e.stats, 'wins'),
      draws: num(e.stats, 'ties'),
      losses: num(e.stats, 'losses'),
      gf: num(e.stats, 'pointsFor'),
      ga: num(e.stats, 'pointsAgainst'),
      gd: num(e.stats, 'pointDifferential'),
      pts: num(e.stats, 'points'),
      note: (e.note && e.note.description) || '',
    };
  }).sort((a, b) => (a.rank || 99) - (b.rank || 99));
  return { season: (j.season && j.season.displayName) || '', rows };
}

async function fetchScorers(lg, cnMap) {
  const j = await getJson(BASE + '/apis/site/v2/sports/soccer/' + lg.slug + '/statistics');
  const cat = (j.stats || []).find((c) => c.name === 'goalsLeaders');
  const leaders = (cat && cat.leaders) || [];
  const rows = leaders.map((l, i) => {
    const a = l.athlete || {};
    const t = a.team || {};
    const m = /Matches:\s*(\d+)/.exec(l.displayValue || '');
    return {
      rank: i + 1,
      player: a.displayName || a.shortName || '',
      team: cnOf(cnMap, t.abbreviation, t.displayName || t.name) || t.displayName || t.name || '',
      ab: t.abbreviation || '',
      logo: ((t.logos && t.logos[0] && t.logos[0].href) || '').replace(/^http:/, 'https:'),
      goals: Number(l.value) || 0,
      matches: m ? Number(m[1]) : 0,
    };
  }).filter((r) => r.player && r.goals > 0);
  return rows;
}

async function syncAll(cnMap) {
  const leagues = [];
  const errors = [];
  for (const lg of LG_LIST) {
    try {
      const [table, scorers] = await Promise.all([fetchTable(lg, cnMap), fetchScorers(lg, cnMap)]);
      if (!table.rows.length) throw new Error('empty table');
      leagues.push({
        k: lg.k, cn: lg.cn, en: lg.en, season: table.season,
        table: table.rows, scorers,
      });
    } catch (e) {
      errors.push({ league: lg.k, error: e.message });
    }
  }
  if (!leagues.length) throw new Error('all leagues failed: ' + errors.map((e) => e.league + ':' + e.error).join('; '));
  return { updatedAt: new Date().toISOString(), leagues, errors };
}

module.exports = { syncAll, LG_LIST };
