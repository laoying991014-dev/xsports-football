const fs=require('fs');
let f=fs.readFileSync('src/feed.js','utf8');
f=f.replace(`const EXTRA_NORM = new Map();
Object.keys(EXTRA_CN).forEach((k) => EXTRA_NORM.set(norm(k), EXTRA_CN[k]));`,
`const TEAM_CN_MORE = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'team-cn.json'), 'utf8')); } catch (e) { return {}; }
})();
const EXTRA_NORM = new Map();
Object.keys(EXTRA_CN).forEach((k) => EXTRA_NORM.set(norm(k), EXTRA_CN[k]));
Object.keys(TEAM_CN_MORE).forEach((k) => { if (!EXTRA_NORM.has(norm(k))) EXTRA_NORM.set(norm(k), TEAM_CN_MORE[k]); });`);
fs.writeFileSync('src/feed.js',f);
let s=fs.readFileSync('src/server.js','utf8');
s=s.replace(`      const l = labels[k] || {};
      map.set(k, { k, cn: l.cn || k, en: l.en || k, c: lgColor(k) });`,
`      const l = labels[k] || {};
      const std = feed.lgLabel(k);
      const cn = std.cn !== std.en ? std.cn : (l.cn || k);
      map.set(k, { k, cn, en: l.en || std.en || k, c: lgColor(k) });`);
fs.writeFileSync('src/server.js',s);
console.log('patched');
