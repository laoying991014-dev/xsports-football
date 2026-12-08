/* 用 TheSportsDB 免费接口为缺徽标球队补 strBadge 队徽
   用法: node tools/fill-logos-tsdb.js [dry|apply] [--all]
   dry（默认）只打印匹配结果；apply 写库。--all 连未参赛队一起补，默认只补参赛队。 */
const { Client } = require('pg');
const feed = require('../src/feed');

const KEY = '123';
const STOP = new Set(['fc', 'cf', 'afc', 'ac', 'ssc', 'as', 'sk', 'fk', 'cd', 'ud', 'ca', 'sc', 'club', 'calcio', 'de', 'sv', 'vfb', 'vfl', 'tsg', 'bsc', 'the', 'vv', 'kv', 'krc', 'kaa', 'rsc', 'kvc']);

/* TSDB 下不同队名/拼写时的补充搜索词 */
const EXTRA_Q = {
  'Bodø/Glimt': ['Bodo Glimt', 'Glimt'],
  'Viborg FF': ['Viborg'],
  'SonderjyskE': ['Sonderjyske'],
  'Leuven': ['Oud-Heverlee Leuven', 'OH Leuven'],
  'Royal Antwerp': ['Antwerp'],
  'RAAL La Louvière': ['La Louviere', 'RAAL La Louviere'],
  'SK Beveren': ['Beveren'],
  'Cercle Brugge KSV': ['Cercle Brugge'],
  'SV Zulte-Waregem': ['Zulte Waregem'],
  'KV Mechelen': ['Mechelen'],
  'KV Kortrijk': ['Kortrijk'],
  'Lommel SK': ['Lommel'],
  'Sint Truiden': ['Sint-Truiden'],
  'ŠK Slovan Bratislava': ['Slovan Bratislava'],
  'Sporting Lisbon': ['Sporting CP'],
  'Charleroi': ['Sporting Charleroi'],
  'Union Saint-Gilloise': ['Union SG'],
  'Korea': ['South Korea', 'Korea Republic'],
  'Atletico Paranaense': ['Athletico Paranaense', 'Athletico Paranaense'],
  'OB Odense BK': ['Odense Boldklub', 'Odense'],
  'WSG Tirol': ['WSG Swarovski Tirol', 'Tirol'],
  'Hartberg': ['TSV Hartberg'],
  'Universidad de Chile': ['Universidad de Chile'],
  'Randers FC': ['Randers'],
  'Bahia': ['EC Bahia'],
  'Deportes Concepción': ['Deportes Concepcion'],
  'Huachipato': ['Huachipato'],
  'Bragantino-SP': ['Red Bull Bragantino', 'Bragantino'],
  'Universidad Católica (CHI)': ['Universidad Catolica', 'Club Deportivo Universidad Catolica'],
  "O'Higgins": ['O Higgins'],
  'Silkeborg IF': ['Silkeborg'],
  'Rapid Wien': ['SK Rapid Wien', 'Rapid Vienna'],
  'FC Nordsjaelland': ['Nordsjaelland'],
  'RC Lens': ['Lens', 'Racing Club de Lens'],
  'Ried': ['SV Ried'],
  'FC Midtjylland': ['Midtjylland'],
  'Colo Colo': ['Colo-Colo'],
  'Universidad de Concepción': ['Universidad de Concepcion'],
  'Atalanta BC': ['Atalanta', 'Atalanta Bergamasca'],
  'Santos': ['Santos FC'],
  'Brondby IF': ['Brondby'],
  'Atletico Mineiro': ['Clube Atletico Mineiro'],
  'Union La Calera': ['Union La Calera'],
  'UAE': ['United Arab Emirates'],
  'Yokohama FM': ['Yokohama F. Marinos', 'Yokohama Marinos'],
};

/* 已人工核对过的徽标地址（搜索受限时兜底） */
const MANUAL_BADGE = {
  'Shakhtar Donetsk': 'https://r2.thesportsdb.com/images/media/team/badge/sqrxsr1421791799.png',
  'Anderlecht': 'https://r2.thesportsdb.com/images/media/team/badge/auindn1771129464.png',
  'ŠK Slovan Bratislava': 'https://r2.thesportsdb.com/images/media/team/badge/uzkg701781199823.png',
  'RAAL La Louvière': 'https://r2.thesportsdb.com/images/media/team/badge/n64osu1787378903.png',
  'SonderjyskE': 'https://r2.thesportsdb.com/images/media/team/badge/7zat8w1792340222.png',
  'Charleroi': 'https://r2.thesportsdb.com/images/media/team/badge/cwf1zk1771129608.png',
  'SV Zulte-Waregem': 'https://r2.thesportsdb.com/images/media/team/badge/6mdsut1695740517.png',
  'Union Saint-Gilloise': 'https://r2.thesportsdb.com/images/media/team/badge/ljszp41654601742.png',
  'SK Beveren': 'https://r2.thesportsdb.com/images/media/team/badge/w40kf11657733729.png',
  'Royal Antwerp': 'https://r2.thesportsdb.com/images/media/team/badge/gawwcf1691182178.png',
  'Cercle Brugge KSV': 'https://r2.thesportsdb.com/images/media/team/badge/0v6uv41656017321.png',
  'KV Kortrijk': 'https://r2.thesportsdb.com/images/media/team/badge/ssvvtu1447618084.png',
  'Westerlo': 'https://r2.thesportsdb.com/images/media/team/badge/xrxtrq1447620014.png',
  'Sint Truiden': 'https://r2.thesportsdb.com/images/media/team/badge/qww8ap1534620441.png',
  'Leuven': 'https://upload.wikimedia.org/wikipedia/commons/2/24/OH_LEUVEN.png',
  'Atalanta BC': 'https://r2.thesportsdb.com/images/media/team/badge/mk3gsg1780562732.png',
  'Brondby IF': 'https://r2.thesportsdb.com/images/media/team/badge/usxoux1784825763.png',
  'RB Salzburg': 'https://r2.thesportsdb.com/images/media/team/badge/nc2cua1781541639.png',
  'FC Nordsjaelland': 'https://r2.thesportsdb.com/images/media/team/badge/p2hof41579460164.png',
  'Austria Wien': 'https://r2.thesportsdb.com/images/media/team/badge/w7j21f1779342211.png',
  'Yokohama FM': 'https://r2.thesportsdb.com/images/media/team/badge/rgeshm1578240000.png',
  'UAE': 'https://r2.thesportsdb.com/images/media/team/badge/tua6w31713725676.png',
};

function tokens(s) { return feed.norm(s).split(' ').filter((w) => w && !STOP.has(w)); }
function score(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.length || !B.length) return 0;
  const setB = new Set(B);
  let inter = 0; A.forEach((t) => { if (setB.has(t)) inter += 1; });
  return inter / Math.max(A.length, B.length);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function searchTeam(q) {
  const u = `https://www.thesportsdb.com/api/v1/json/${KEY}/searchteams.php?t=${encodeURIComponent(q)}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (r.status === 429) { await sleep(3000); continue; }
      if (!r.ok) { await sleep(1500); continue; }
      const j = await r.json();
      const BAD = /women|woman|fém?inin|youth|reserve|reserves|\bii\b|u-?21|u-?19|amateur|academy|ilhéus|ilheus/i;
      return (j.teams || []).filter((t) => t.strBadge && (t.strSport || 'Soccer') === 'Soccer' && !BAD.test(t.strTeam || ''));
    } catch (e) {
      await sleep(1500);
    }
  }
  return [];
}

async function badgeOk(url) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, redirect: 'follow' });
    return r.ok && (r.headers.get('content-type') || '').startsWith('image');
  } catch (e) { return false; }
}

(async () => {
  const apply = process.argv.includes('apply');
  const all = process.argv.includes('--all');
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const where = all
    ? "where logo is null or logo = ''"
    : "where (logo is null or logo = '') and exists (select 1 from matches m where m.h = t.id or m.a = t.id)";
  const { rows } = await c.query(`select t.id, t.cn, t.en, t.lgs from teams t ${where} order by t.id`);
  console.log(`待处理: ${rows.length} 队, 模式=${apply ? 'apply' : 'dry'}`);

  let updated = 0, failed = [];
  for (const t of rows) {
    if (MANUAL_BADGE[t.en]) {
      const ok = await badgeOk(MANUAL_BADGE[t.en]);
      if (ok) {
        console.log(`✓ ${t.cn} / ${t.en}  ->  人工映射徽标`);
        if (apply) await c.query('update teams set logo = $1 where id = $2', [MANUAL_BADGE[t.en], t.id]);
        updated += 1;
      } else { failed.push(t.cn + '/' + t.en); }
      continue;
    }
    const queries = [t.en].concat(EXTRA_Q[t.en] || []);
    let best = null, bs = 0;
    for (const q of [...new Set(queries.filter(Boolean))]) {
      const list = await searchTeam(q);
      for (const tt of list) {
        const sc = Math.max(score(t.en, tt.strTeam), score(t.cn, tt.strTeam));
        if (sc > bs) { bs = sc; best = tt; }
      }
      await sleep(1200);
    }
    if (best && bs >= 0.45) {
      const ok = await badgeOk(best.strBadge);
      if (ok) {
        console.log(`✓ ${t.cn} / ${t.en}  ->  ${best.strTeam} (${bs.toFixed(2)})`);
        if (apply) await c.query('update teams set logo = $1 where id = $2', [best.strBadge, t.id]);
        updated += 1;
      } else {
        console.log(`✗ ${t.cn} / ${t.en}  徽标图片不可用: ${best.strBadge}`);
        failed.push(t.cn + '/' + t.en);
      }
    } else {
      console.log(`✗ ${t.cn} / ${t.en}  未匹配 (best=${best ? best.strTeam + ' ' + bs.toFixed(2) : '无结果'})`);
      failed.push(t.cn + '/' + t.en);
    }
  }
  console.log(`\n完成: 补全 ${updated}, 未匹配 ${failed.length}`);
  if (failed.length) console.log('未匹配: ' + failed.join('、'));
  await c.end();
})().catch((e) => { console.error(e); process.exit(1); });
