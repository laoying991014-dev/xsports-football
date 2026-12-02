const fs=require('fs');
let s=fs.readFileSync('src/server.js','utf8');

s=s.replace("const feed = require('./feed');","const feed = require('./feed');\nconst jcFeed = require('./jc');");

const JC_FUNCS = `
/* ---------------- 竞彩足球（中国体彩）每日同步 ---------------- */
let jcRunning = false;
async function runJc(force) {
  if (jcRunning) return { ok: false, error: '竞彩同步正在进行中' };
  jcRunning = true;
  try {
    const summary = await jcFeed.syncJc(pool, { limit: 90 });
    await setSetting('jc_last', { time: new Date().toISOString(), day: summary.day, upserted: summary.upserted, merged: summary.merged, errors: (summary.errors || []).slice(0, 5) });
    return summary;
  } catch (e) {
    return { ok: false, error: e.message };
  } finally { jcRunning = false; }
}
async function maybeSyncJc() {
  if (jcRunning) return;
  try {
    const last = await getSetting('jc_last');
    const ms = last && last.time ? new Date(last.time).getTime() : 0;
    if (Date.now() - ms < 60 * 60 * 1000) return;
    const d = new Date();
    if (d.getUTCHours() < 3) return; // 北京时间 09:30 后再抓当天的竞彩
    runJc().catch(() => {});
  } catch (e) { /* 忽略 */ }
}

let jcResRunning = false;
async function runJcResults(force) {
  if (jcResRunning) return { ok: false, error: '竞彩赛果同步正在进行中' };
  jcResRunning = true;
  try {
    const summary = await jcFeed.syncJcResults(pool);
    const settle = await settlePendingBets();
    await setSetting('jc_results_last', { time: new Date().toISOString(), checked: summary.checked, finished: summary.finished, updated: summary.updated, settle });
    return Object.assign({}, summary, { settle });
  } catch (e) {
    return { ok: false, error: e.message };
  } finally { jcResRunning = false; }
}
async function maybeSyncJcResults() {
  if (jcResRunning) return;
  try {
    const last = await getSetting('jc_results_last');
    const ms = last && last.time ? new Date(last.time).getTime() : 0;
    if (Date.now() - ms < 20 * 60 * 1000) return;
    runJcResults().catch(() => {});
  } catch (e) { /* 忽略 */ }
}

`;
s=s.replace("/* ---------------- 静态资源 ---------------- */", JC_FUNCS + "/* ---------------- 静态资源 ---------------- */");

s=s.replace("  maybeSyncDaily();\n  maybeSyncResults();\n  maybeSyncLogos();","  maybeSyncJc();\n  maybeSyncJcResults();\n  maybeSyncLogos();");

s=s.replace("      day: m.day, time: m.time, venue: m.venue, ref: m.ref, o: m.odds,\n    }));\n    const labels","      day: m.day, time: m.time, venue: m.venue, ref: m.ref, o: m.odds, jc: m.jc,\n    }));\n    const labels");

s=s.replace(`app.post('/api/admin/results', requireAdmin, async (req, res, next) => {`,
`app.get('/api/admin/jc', requireAdmin, async (req, res, next) => {
  try {
    const r = await pool.query("select value from settings where key = 'jc_last'");
    res.json({ last: r.rows[0] ? r.rows[0].value : null });
  } catch (e) { next(e); }
});

app.post('/api/admin/jc', requireAdmin, async (req, res, next) => {
  try {
    const summary = await runJc(true);
    res.json(summary);
  } catch (e) { next(e); }
});

app.get('/api/admin/jcresults', requireAdmin, async (req, res, next) => {
  try {
    const r = await pool.query("select value from settings where key = 'jc_results_last'");
    res.json({ last: r.rows[0] ? r.rows[0].value : null });
  } catch (e) { next(e); }
});

app.post('/api/admin/jcresults', requireAdmin, async (req, res, next) => {
  try {
    const summary = await runJcResults(true);
    res.json(summary);
  } catch (e) { next(e); }
});

app.post('/api/admin/results', requireAdmin, async (req, res, next) => {`);

s=s.replace("    const hcap = normLine(o.ahl);\n    if (hcap === null) return 'unknown';\n    const margin = pk === 'h' ? diff + hcap : -diff - hcap;\n    if (margin > 0) return 'win';\n    if (margin < 0) return 'lose';\n    return 'push';",
"    const hcap = normLine(o.ahl);\n    if (hcap === null) return 'unknown';\n    const margin = pk === 'h' ? diff + hcap : (pk === 'd' ? diff + hcap : -diff - hcap);\n    if (pk === 'd') return margin === 0 ? 'win' : 'lose';\n    if (margin > 0) return 'win';\n    if (margin < 0) return 'lose';\n    return 'push';");

s=s.replace(`  if (mk === 'score') {`,
`  if (mk === 'htft') {
    const hh = Number(match.ht_h);
    const ha = Number(match.ht_a);
    if (!Number.isFinite(hh) || !Number.isFinite(ha)) return 'unknown';
    const pick = (hh - ha > 0 ? 'h' : (hh - ha === 0 ? 'd' : 'a')) + (diff > 0 ? 'h' : (diff === 0 ? 'd' : 'a'));
    return pick === pk ? 'win' : 'lose';
  }
  if (mk === 'score') {`);

s=s.replace("const { rows: ms } = await pool.query('select id, st, sc_h, sc_a, odds from matches where id = any($1::text[])', [Array.from(mids)]);",
"const { rows: ms } = await pool.query('select id, st, sc_h, sc_a, ht_h, ht_a, odds from matches where id = any($1::text[])', [Array.from(mids)]);");

fs.writeFileSync('src/server.js',s);
console.log('server patched');
