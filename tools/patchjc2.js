const fs=require('fs');
let s=fs.readFileSync('src/jc.js','utf8');
s=s.replace(`async function ensureTeam(pool, name, en, lg, cache, resolve) {`,
`async function ensureTeam(pool, name, en, lg, cache, resolve, ids) {`);
s=s.replace(`  if (resolve && en) {
    const hit = resolve(en, lg);
    if (hit) { cache.set(cn, hit); return hit; }
  }`,
`  if (resolve && en) {
    const hit = resolve(en, lg);
    if (hit && (!ids || ids.has(hit))) { cache.set(cn, hit); return hit; }
  }`);
s=s.replace(`  const resolve = feed.makeResolver(allTeams, aliases);`,
`  const resolve = feed.makeResolver(allTeams, aliases);
  const ids = new Set(allTeams.map((t) => t.id));`);
s=s.replace(`      const h = await ensureTeam(pool, m.homeChs, m.homeEn, lg, cache, resolve);
      const a = await ensureTeam(pool, m.awayChs, m.awayEn, lg, cache, resolve);`,
`      const h = await ensureTeam(pool, m.homeChs, m.homeEn, lg, cache, resolve, ids);
      const a = await ensureTeam(pool, m.awayChs, m.awayEn, lg, cache, resolve, ids);`);
fs.writeFileSync('src/jc.js',s);console.log('ok');
