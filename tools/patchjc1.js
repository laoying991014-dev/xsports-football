const fs=require('fs');
let s=fs.readFileSync('src/jc.js','utf8');
s=s.replace("const crypto = require('crypto');","const crypto = require('crypto');\nconst feed = require('./feed');");
s=s.replace(`async function ensureTeam(pool, name, en, lg, cache) {
  const cn = String(name || '').trim();
  if (!cn) return null;
  if (cache.has(cn)) return cache.get(cn);
  const { rows } = await pool.query('select id from teams where cn = $1 or en = $1 limit 1', [cn]);
  if (rows.length) { cache.set(cn, rows[0].id); return rows[0].id; }`,
`async function ensureTeam(pool, name, en, lg, cache, resolve) {
  const cn = String(name || '').trim();
  if (!cn) return null;
  if (cache.has(cn)) return cache.get(cn);
  if (resolve && en) {
    const hit = resolve(en, lg);
    if (hit) { cache.set(cn, hit); return hit; }
  }
  const { rows } = await pool.query('select id from teams where cn = $1 or en = $1 limit 1', [cn]);
  if (rows.length) { cache.set(cn, rows[0].id); return rows[0].id; }`);
s=s.replace(`  const cache = new Map();

  for (const m of lr.list.slice(0, limit)) {`,
`  const cache = new Map();
  const { rows: allTeams } = await pool.query('select id, cn, en, ab, lgs from teams');
  const aliases = await feed.readAliases();
  const resolve = feed.makeResolver(allTeams, aliases);

  for (const m of lr.list.slice(0, limit)) {`);
s=s.replace(`      const h = await ensureTeam(pool, m.homeChs, m.homeEn, lg, cache);
      const a = await ensureTeam(pool, m.awayChs, m.awayEn, lg, cache);`,
`      const h = await ensureTeam(pool, m.homeChs, m.homeEn, lg, cache, resolve);
      const a = await ensureTeam(pool, m.awayChs, m.awayEn, lg, cache, resolve);`);
fs.writeFileSync('src/jc.js',s);console.log('patched');
