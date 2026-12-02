const fs=require('fs');
let s=fs.readFileSync('src/jc.js','utf8');
const a=s.indexOf('async function ensureTeam(');
const b=s.indexOf('/* 同步竞彩在售赛事与赔率 */');
if(a<0||b<0) throw new Error('anchor');
const FN = `async function ensureTeam(pool, name, en, lg, cache, resolve, ids, extId) {
  const cn = String(name || '').trim();
  if (!cn) return null;
  if (cache.has(cn)) return cache.get(cn);
  const logo = extId ? 'http://files.haoyun666.cn/LuckyPoster/html/flogo/' + extId + '.png' : null;
  const setLogo = async (id) => {
    if (!logo) return;
    await pool.query('update teams set logo = $2 where id = $1 and (logo is null or logo = \\'\\')', [id, logo]);
  };
  if (resolve && en) {
    const hit = resolve(en, lg);
    if (hit && (!ids || ids.has(hit))) { await setLogo(hit); cache.set(cn, hit); return hit; }
  }
  const { rows } = await pool.query('select id from teams where cn = $1 or en = $1 limit 1', [cn]);
  if (rows.length) { await setLogo(rows[0].id); cache.set(cn, rows[0].id); return rows[0].id; }
  const id = 'J' + sha(cn + '|' + (en || '')).slice(0, 5).toUpperCase();
  const col = COLORS[parseInt(sha(cn).slice(0, 4), 16) % COLORS.length];
  await pool.query(
    \\\`insert into teams(id,cn,en,ab,c1,c2,lgs,logo) values(\\$1,\\$2,\\$3,\\$4,\\$5,\\$6,\\$7,\\$8)
     on conflict (id) do update set cn = excluded.cn,
       lgs = (select array_agg(distinct x) from unnest(coalesce(teams.lgs, '{}') || excluded.lgs) x)\\\`,
    [id, cn, en || cn, abOf(en, cn), col[0], col[1], [lg], logo]);
  cache.set(cn, id);
  return id;
}

`;
s=s.slice(0,a)+FN+s.slice(b);
fs.writeFileSync('src/jc.js',s);console.log('rewritten');
