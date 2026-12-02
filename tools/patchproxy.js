const fs=require('fs');
let s=fs.readFileSync('src/server.js','utf8');
s=s.replace("      if (t.logo) logoMap[t.id] = t.logo + (t.logo.includes('?') ? '&' : '?') + 'v=1';",
"      if (t.logo) logoMap[t.id] = '/api/logo/' + t.id + '?v=1';");
const route = `
/* 队徽代理：api-sports 图源在部分网络不可直连，改由本站同源转发并缓存 */
const logoCache = new Map();
app.get('/api/logo/:tid', async (req, res) => {
  const tid = String(req.params.tid);
  try {
    if (logoCache.has(tid)) {
      const c = logoCache.get(tid);
      res.set('Content-Type', c.type).set('Cache-Control', 'public, max-age=604800, immutable');
      return res.end(c.buf);
    }
    const q = await pool.query('select logo from teams where id = $1', [tid]);
    const url = q.rows[0] && q.rows[0].logo;
    if (!url) return res.status(404).end();
    const r = await fetch(url);
    if (!r.ok) return res.status(404).end();
    const buf = Buffer.from(await r.arrayBuffer());
    const type = r.headers.get('content-type') || 'image/png';
    logoCache.set(tid, { buf, type });
    res.set('Content-Type', type).set('Cache-Control', 'public, max-age=604800, immutable');
    res.end(buf);
  } catch (e) {
    res.status(404).end();
  }
});

`;
s=s.replace("app.get('/api/bootstrap', async (req, res, next) => {", route + "app.get('/api/bootstrap', async (req, res, next) => {");
fs.writeFileSync('src/server.js',s);
console.log('patched', s.includes('/api/logo/'), s.includes('logoCache'));
