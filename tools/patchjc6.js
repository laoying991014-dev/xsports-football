const fs=require('fs');
let s=fs.readFileSync('src/jc.js','utf8');
s=s.replace("async function ensureTeam(pool, name, en, lg, cache, resolve, ids) {","async function ensureTeam(pool, name, en, lg, cache, resolve, ids, extId) {");
s=s.replace(`  const { rows } = await pool.query('select id from teams where cn = $1 or en = $1 limit 1', [cn]);`,
`  const logo = extId ? 'http://files.haoyun666.cn/LuckyPoster/html/flogo/' + extId + '.png' : null;
  const { rows } = await pool.query('select id, logo from teams where cn = $1 or en = $1 limit 1', [cn]);`);
s=s.replace(`    if (hit && (!ids || ids.has(hit))) { cache.set(cn, hit); return hit; }`,
`    if (hit && (!ids || ids.has(hit))) {
      if (logo && !(await hasLogo(pool, hit))) await pool.query('update teams set logo = $2 where id = $1', [hit, logo]);
      cache.set(cn, hit);
      return hit;
    }`);
s=s.replace(`  const id = 'J' + sha(cn + '|' + (en || '')).slice(0, 5).toUpperCase();`,
`  const id = 'J' + sha(cn + '|' + (en || '')).slice(0, 5).toUpperCase();
  if (rows.length && logo && !rows[0].logo) await pool.query('update teams set logo = $2 where id = $1', [rows[0].id, logo]);`);
s=s.replace(`  await pool.query(
    \`insert into teams(id,cn,en,ab,c1,c2,lgs) values($1,$2,$3,$4,$5,$6,$7)`,
`  await pool.query(
    \`insert into teams(id,cn,en,ab,c1,c2,lgs,logo) values($1,$2,$3,$4,$5,$6,$7,$8)`);
s=s.replace(`    [id, cn, en || cn, abOf(en, cn), col[0], col[1], [lg]]);`,
`    [id, cn, en || cn, abOf(en, cn), col[0], col[1], [lg], logo]);`);
s=s.replace(`      const h = await ensureTeam(pool, m.homeChs, m.homeEn, lg, cache, resolve, ids);
      const a = await ensureTeam(pool, m.awayChs, m.awayEn, lg, cache, resolve, ids);`,
`      const h = await ensureTeam(pool, m.homeChs, m.homeEn, lg, cache, resolve, ids, m.homeId);
      const a = await ensureTeam(pool, m.awayChs, m.awayEn, lg, cache, resolve, ids, m.awayId);`);
s=s.replace("module.exports = {",`async function hasLogo(pool, id) { const r = await pool.query('select logo from teams where id = $1', [id]); return !!(r.rows[0] && r.rows[0].logo); }

module.exports = {`);
fs.writeFileSync('src/jc.js',s);console.log('ok');
