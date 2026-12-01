'use strict';

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const { Pool } = require('pg');

const PORT = process.env.PORT || 10000;
const DATABASE_URL = process.env.DATABASE_URL || '';
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin888';
const SESSION_SECRET = process.env.SESSION_SECRET || 'xsports-dev-secret';
const COOKIE_NAME = 'xs_admin';
const SESSION_TTL = 8 * 60 * 60 * 1000;

if (!DATABASE_URL) {
  console.error('[fatal] DATABASE_URL is missing');
  process.exit(1);
}

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: DATABASE_URL.includes('sslmode=disable') ? false : { rejectUnauthorized: false },
  max: 5,
});

const app = express();
app.use(express.json({ limit: '1mb' }));

/* ---------------- 会话签名 ---------------- */
function sign(payload) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
}
function makeSession(user) {
  const payload = Buffer.from(JSON.stringify({ u: user, exp: Date.now() + SESSION_TTL })).toString('base64url');
  return payload + '.' + sign(payload);
}
function readSession(req) {
  const raw = req.headers.cookie || '';
  const hit = raw.split(';').map((s) => s.trim()).find((s) => s.startsWith(COOKIE_NAME + '='));
  if (!hit) return null;
  const value = decodeURIComponent(hit.slice(COOKIE_NAME.length + 1));
  const dot = value.lastIndexOf('.');
  if (dot < 0) return null;
  const payload = value.slice(0, dot);
  if (sign(payload) !== value.slice(dot + 1)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch (e) {
    return null;
  }
}
function requireAdmin(req, res, next) {
  const s = readSession(req);
  if (!s) return res.status(401).json({ error: 'unauthorized' });
  req.admin = s.u;
  next();
}

/* ---------------- 建表与初始化 ---------------- */
async function ensureSchema() {
  const schema = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
  await pool.query(schema);

  const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'seed.json'), 'utf8'));

  await pool.query('insert into settings(key, value) values($1, $2) on conflict (key) do nothing', [
    'leagues',
    { leagues: seed.leagues, standings: seed.standings, scorers: seed.scorers },
  ]);

  const { rows } = await pool.query('select count(*)::int as n from teams');
  if (rows[0].n > 0) return;
  const client = await pool.connect();
  try {
    await client.query('begin');
    for (const [id, t] of Object.entries(seed.teams)) {
      await client.query(
        'insert into teams(id,cn,en,ab,c1,c2,logo) values($1,$2,$3,$4,$5,$6,$7) on conflict (id) do nothing',
        [id, t.cn, t.en, t.ab, t.c1, t.c2, (seed.logos || {})[id] || '']
      );
    }
    for (const m of seed.matches) {
      await client.query(
        `insert into matches(id,lg,h,a,st,min,sc_h,sc_a,day,time,venue,ref,odds)
         values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) on conflict (id) do nothing`,
        [m.id, m.lg, m.h, m.a, m.st, m.min || 0,
         m.sc ? m.sc[0] : null, m.sc ? m.sc[1] : null,
         m.day, m.time, m.venue, m.ref, m.o]
      );
    }
    for (const n of seed.news) {
      await client.query('insert into news(tag,cn,en,time,views) values($1,$2,$3,$4,$5)', [n.tag, n.cn, n.en, n.time, n.views]);
    }
    await client.query('commit');
    console.log('[seed] database initialised');
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
}

/* ---------------- 公开接口 ---------------- */
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('select 1');
    res.json({ ok: true, db: 'up', time: new Date().toISOString() });
  } catch (e) {
    res.status(503).json({ ok: false, db: 'down', error: e.message });
  }
});

app.get('/api/bootstrap', async (req, res, next) => {
  try {
    const [teams, matches, news, leagues] = await Promise.all([
      pool.query('select * from teams order by id'),
      pool.query('select * from matches order by lg, time'),
      pool.query('select * from news order by id'),
      pool.query('select value from settings where key = $1', ['leagues']),
    ]);
    const teamMap = {};
    const logoMap = {};
    for (const t of teams.rows) {
      teamMap[t.id] = { cn: t.cn, en: t.en, ab: t.ab, c1: t.c1, c2: t.c2 };
      if (t.logo) logoMap[t.id] = t.logo + (t.logo.includes('?') ? '&' : '?') + 'v=1';
    }
    const matchList = matches.rows.map((m) => ({
      id: m.id, lg: m.lg, h: m.h, a: m.a, st: m.st, min: m.min || 0,
      sc: m.sc_h === null || m.sc_a === null ? null : [m.sc_h, m.sc_a],
      day: m.day, time: m.time, venue: m.venue, ref: m.ref, o: m.odds,
    }));
    res.json({
      teams: teamMap,
      logos: logoMap,
      matches: matchList,
      news: news.rows.map((n) => ({ id: n.id, tag: n.tag, cn: n.cn, en: n.en, time: n.time, views: n.views })),
      standings: (leagues.rows[0] && leagues.rows[0].value && leagues.rows[0].value.standings) || {},
      scorers: (leagues.rows[0] && leagues.rows[0].value && leagues.rows[0].value.scorers) || [],
      leagues: (leagues.rows[0] && leagues.rows[0].value && leagues.rows[0].value.leagues) || [],
      updatedAt: new Date().toISOString(),
    });
  } catch (e) {
    next(e);
  }
});

app.post('/api/bets', async (req, res, next) => {
  try {
    const { ticket, items, stake, ret, client } = req.body || {};
    if (!ticket || !Array.isArray(items) || !items.length) {
      return res.status(400).json({ error: 'invalid ticket' });
    }
    if (!(Number(stake) > 0)) return res.status(400).json({ error: 'invalid stake' });
    await pool.query(
      'insert into bets(ticket,client,items,stake,ret,status) values($1,$2,$3,$4,$5,$6) on conflict (ticket) do nothing',
      [String(ticket).slice(0, 40), String(client || '').slice(0, 64), JSON.stringify(items), Number(stake), Number(ret || 0), 'pending']
    );
    res.json({ ok: true, ticket });
  } catch (e) {
    next(e);
  }
});

/* ---------------- 管理后台接口 ---------------- */
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body || {};
  if (String(username || '') !== ADMIN_USERNAME || String(password || '') !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'bad credentials' });
  }
  const token = makeSession(username);
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL / 1000}`);
  res.json({ ok: true, user: username });
});

app.post('/api/admin/logout', (req, res) => {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  res.json({ ok: true });
});

app.get('/api/admin/session', (req, res) => {
  const s = readSession(req);
  res.json({ loggedIn: !!s, user: s ? s.u : null });
});

app.get('/api/admin/stats', requireAdmin, async (req, res, next) => {
  try {
    const [m, b, t, n] = await Promise.all([
      pool.query('select count(*)::int as n, count(*) filter (where st = $1)::int as live from matches', ['live']),
      pool.query('select count(*)::int as n, coalesce(sum(stake),0)::numeric as stake from bets'),
      pool.query('select count(*)::int as n from teams'),
      pool.query('select count(*)::int as n from news'),
    ]);
    res.json({
      matches: m.rows[0].n, live: m.rows[0].live,
      bets: b.rows[0].n, stake: Number(b.rows[0].stake),
      teams: t.rows[0].n, news: n.rows[0].n,
    });
  } catch (e) { next(e); }
});

app.get('/api/admin/matches', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await pool.query('select * from matches order by lg, time');
    res.json(rows.map((m) => ({
      id: m.id, lg: m.lg, h: m.h, a: m.a, st: m.st, min: m.min || 0,
      sc: m.sc_h === null ? null : [m.sc_h, m.sc_a],
      day: m.day, time: m.time, venue: m.venue, ref: m.ref, o: m.odds,
    })));
  } catch (e) { next(e); }
});

app.patch('/api/admin/matches/:id', requireAdmin, async (req, res, next) => {
  try {
    const b = req.body || {};
    const fields = [];
    const values = [];
    const put = (name, value) => { values.push(value); fields.push(`${name} = $${values.length}`); };
    if (b.st !== undefined) put('st', String(b.st));
    if (b.min !== undefined) put('min', Number(b.min) || 0);
    if (b.sc !== undefined) {
      if (b.sc === null) { put('sc_h', null); put('sc_a', null); }
      else { put('sc_h', Number(b.sc[0]) || 0); put('sc_a', Number(b.sc[1]) || 0); }
    }
    if (b.time !== undefined) put('time', String(b.time));
    if (b.venue !== undefined) put('venue', String(b.venue));
    if (b.lg !== undefined) put('lg', String(b.lg));
    if (b.day !== undefined) put('day', String(b.day));
    if (b.h !== undefined) put('h', String(b.h));
    if (b.a !== undefined) put('a', String(b.a));
    if (b.ref !== undefined) put('ref', String(b.ref));
    if (b.o !== undefined) put('odds', JSON.stringify(b.o));
    if (!fields.length) return res.status(400).json({ error: 'nothing to update' });
    values.push(req.params.id);
    const { rowCount } = await pool.query(`update matches set ${fields.join(', ')} where id = $${values.length}`, values);
    res.json({ ok: rowCount > 0 });
  } catch (e) { next(e); }
});

app.get('/api/admin/teams', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await pool.query('select id, cn, en, ab from teams order by cn');
    res.json(rows);
  } catch (e) { next(e); }
});

app.post('/api/admin/matches', requireAdmin, async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.h || !b.a) return res.status(400).json({ error: '请选择主队和客队' });
    if (String(b.h) === String(b.a)) return res.status(400).json({ error: '主队和客队不能相同' });
    const id = b.id || 'm' + Date.now().toString(36);
    const o = Object.assign({ h: 2.0, d: 3.2, a: 3.4, ahl: '0', ah: [1.9, 2.0], oul: '2.5', ou: [1.9, 1.96] }, b.o || {});
    await pool.query(
      `insert into matches(id,lg,h,a,st,min,sc_h,sc_a,day,time,venue,ref,odds)
       values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [id, b.lg || 'EPL', b.h, b.a, b.st || 'up', b.min || 0,
       b.sc ? b.sc[0] : null, b.sc ? b.sc[1] : null,
       b.day || 'today', b.time || '20:00', b.venue || '', b.ref || '', o]
    );
    res.json({ ok: true, id });
  } catch (e) { next(e); }
});

app.delete('/api/admin/matches/:id', requireAdmin, async (req, res, next) => {
  try {
    const { rowCount } = await pool.query('delete from matches where id = $1', [req.params.id]);
    res.json({ ok: rowCount > 0 });
  } catch (e) { next(e); }
});

app.get('/api/admin/bets', requireAdmin, async (req, res, next) => {
  try {
    const limit = Math.min(200, Number(req.query.limit) || 30);
    const { rows } = await pool.query('select * from bets order by id desc limit $1', [limit]);
    res.json(rows.map((b) => ({
      id: b.id, ticket: b.ticket, items: b.items, stake: Number(b.stake), ret: Number(b.ret),
      status: b.status, createdAt: b.created_at,
    })));
  } catch (e) { next(e); }
});

app.patch('/api/admin/bets/:id', requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!['pending', 'won', 'lost', 'void'].includes(status)) return res.status(400).json({ error: 'bad status' });
    const { rowCount } = await pool.query('update bets set status = $1 where id = $2', [status, req.params.id]);
    res.json({ ok: rowCount > 0 });
  } catch (e) { next(e); }
});

/* ---------------- 静态资源 ---------------- */
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'admin.html')));
app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: '1h', extensions: ['html'] }));

app.use((err, req, res, next) => {
  console.error('[error]', err);
  res.status(500).json({ error: 'server error' });
});

ensureSchema()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => console.log('[server] listening on ' + PORT));
  })
  .catch((e) => {
    console.error('[fatal] schema init failed', e);
    process.exit(1);
  });
