const fs=require('fs');
let s=fs.readFileSync('src/feed.js','utf8');
s=s.replace("const { rows } = await pool.query(\"select id, cn, en, logo from teams where logo is null or logo = '' order by id\");",
"const { rows } = await pool.query(\"select t.id, t.cn, t.en, t.logo, exists(select 1 from matches m where m.h = t.id or m.a = t.id) inuse from teams t where t.logo is null or t.logo = '' order by inuse desc, t.id\");");
s=s.replace("const q = String(t.en || t.cn || '').split(' ').slice(0, 3).join(' ').trim();",
"const q = String(t.en || t.cn || '').replace(/[^A-Za-z0-9 \\u4e00-\\u9fa5]/g, ' ').replace(/\\s+/g, ' ').trim().split(' ').slice(0, 2).join(' ');");
s=s.replace("if (sc >= 0.5 && sc > bs)","if (sc >= 0.45 && sc > bs)");
fs.writeFileSync('src/feed.js',s);
console.log('patched');
