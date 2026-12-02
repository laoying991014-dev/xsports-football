const fs=require('fs');
let f=fs.readFileSync('src/feed.js','utf8');
f=f.replace(`  const normTeams = teams.map((t) => ({ id: t.id, n: norm(t.en || ''), cn: norm(t.cn || ''), ab: norm(t.ab || ''), full: norm(t.enFull || '') }));
  return function resolve(apiName) {`,
`  const normTeams = teams.map((t) => ({ id: t.id, n: norm(t.en || ''), cn: norm(t.cn || ''), ab: norm(t.ab || ''), full: norm(t.enFull || ''), lgs: Array.isArray(t.lgs) ? t.lgs : [] }));
  const lgPool = new Map();
  const poolOf = (lg) => {
    if (!lg) return normTeams;
    if (lgPool.has(lg)) return lgPool.get(lg);
    const arr = normTeams.filter((t) => t.lgs.includes(lg));
    lgPool.set(lg, arr);
    return arr;
  };
  return function resolve(apiName, lg) {`);
f=f.replace(`    if (alias.has(n)) return alias.get(n) || null;
    // 完全同名 / 包含关系 / 词重合度高
    let best = null, bestScore = 0;
    for (const t of normTeams) {`,
`    if (alias.has(n)) {
      const id = alias.get(n);
      const t = byId.get(id);
      if (!lg || !t || !Array.isArray(t.lgs) || !t.lgs.length || t.lgs.includes(lg)) return id || null;
    }
    // 完全同名 / 包含关系 / 词重合度高（只在同联赛球队里匹配，避免巴西国际被认成国际米兰）
    let best = null, bestScore = 0;
    for (const t of poolOf(lg)) {`);
f=f.replace(`      let hid = resolve(ev.home_team);
      let aid = resolve(ev.away_team);`,
`      let hid = resolve(ev.home_team, item.lg);
      let aid = resolve(ev.away_team, item.lg);`);
fs.writeFileSync('src/feed.js',f);
console.log('ok');
