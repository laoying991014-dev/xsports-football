/* 下载开源真实赛季赛果（openfootball）到本地 data/h2h，供历史交锋使用 */
const fs = require('fs');
const path = require('path');

const BASE = 'https://raw.githubusercontent.com/openfootball/football.json/master';
const SEASONS = ['2024-25', '2025-26'];
// 平台联赛 key -> openfootball 文件代码
const MAP = {
  EPL: 'en.1',
  英冠: 'en.2',
  LALIGA: 'es.1',
  SERIEA: 'it.1',
  BUNDES: 'de.1',
  德乙: 'de.2',
  LIGUE1: 'fr.1',
  法乙: 'fr.2',
  荷甲: 'nl.1',
  葡超: 'pt.1',
  BELGIUM_FIRST_DIV: 'be.1',
  AUSTRIA_BUNDESLIGA: 'at.1',
  意乙: 'it.2',
};

(async () => {
  const outDir = path.join(__dirname, '..', 'data', 'h2h');
  fs.mkdirSync(outDir, { recursive: true });
  for (const [lg, code] of Object.entries(MAP)) {
    const matches = [];
    for (const season of SEASONS) {
      const url = `${BASE}/${season}/${code}.json`;
      try {
        const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (!r.ok) { console.log(lg, season, 'skip', r.status); continue; }
        const j = await r.json();
        for (const m of (j.matches || [])) {
          if (!m.score || !m.score.ft) continue;
          matches.push({ season, date: m.date, team1: m.team1, team2: m.team2, ft: m.score.ft, ht: m.score.ht || null });
        }
      } catch (e) { console.log(lg, season, 'ERR', e.message); }
    }
    matches.sort((a, b) => (a.date < b.date ? 1 : -1));
    fs.writeFileSync(path.join(outDir, lg + '.json'), JSON.stringify({ lg, matches }));
    console.log(lg, code, 'matches:', matches.length);
  }
})();
