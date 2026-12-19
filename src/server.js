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
const START_BALANCE = Number(process.env.START_BALANCE || 0);
const ODDS_API_KEY = process.env.ODDS_API_KEY || '';
const API_FOOTBALL_KEY = process.env.API_FOOTBALL_KEY || '';
const SYNC_TOKEN = process.env.SYNC_TOKEN || 'xsp-sync-2026';
const SYNC_INTERVAL_MS = Number(process.env.SYNC_INTERVAL_HOURS || 24) * 60 * 60 * 1000;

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

/* ---------------- 玩家账号与会话 ---------------- */
const PLAYER_COOKIE = 'xs_uid';
const PLAYER_TTL = 30 * 24 * 60 * 60 * 1000;

function hashPassword(pwd) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pwd), salt, 32).toString('hex');
  return 'scrypt$' + salt + '$' + hash;
}
function verifyPassword(pwd, stored) {
  try {
    const parts = String(stored || '').split('$');
    if (parts.length !== 3) return false;
    const hash = crypto.scryptSync(String(pwd), parts[1], 32).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(parts[2], 'hex'));
  } catch (e) {
    return false;
  }
}

function newSid() { return crypto.randomBytes(18).toString('hex'); }
function playerCookie(uid, sid) {
  const payload = Buffer.from(JSON.stringify({ uid, sid, exp: Date.now() + PLAYER_TTL })).toString('base64url');
  const token = payload + '.' + sign(payload);
  return `${PLAYER_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${PLAYER_TTL / 1000}`;
}
function readPlayer(req) {
  const raw = req.headers.cookie || '';
  const hit = raw.split(';').map((s) => s.trim()).find((s) => s.startsWith(PLAYER_COOKIE + '='));
  if (!hit) return null;
  const value = decodeURIComponent(hit.slice(PLAYER_COOKIE.length + 1));
  const dot = value.lastIndexOf('.');
  if (dot < 0) return null;
  const payload = value.slice(0, dot);
  if (sign(payload) !== value.slice(dot + 1)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Date.now()) return null;
    return { uid: data.uid, sid: data.sid || '' };
  } catch (e) {
    return null;
  }
}
async function loadPlayer(req) {
  const s = readPlayer(req);
  if (!s) return null;
  const { rows } = await pool.query('select uid, username, name, balance, status, sess from users where uid = $1', [s.uid]);
  if (!rows.length) return null;
  const u = rows[0];
  /* 单设备登录：会话编号必须与数据库当前编号一致，旧设备自动失效。
     升级前的旧 Cookie 没有会话编号：在账号尚未产生新登录前继续有效，一旦有新设备登录即失效。 */
  if (s.sid) {
    if (!u.sess || s.sid !== u.sess) return null;
  } else if (u.sess) {
    return null;
  }
  return { uid: u.uid, username: u.username || '', name: u.name || u.username || u.uid, balance: Number(u.balance), status: u.status };
}
function requirePlayer(req, res, next) {
  loadPlayer(req).then((u) => {
    if (!u) return res.status(401).json({ error: '请先登录后再操作' });
    if (u.status === 'banned') return res.status(403).json({ error: '账号已被封禁，请联系管理员' });
    req.player = u;
    next();
  }).catch(next);
}

/* ---------------- 用户与账务辅助 ---------------- */
async function writeLedger(uid, kind, amount, balance, ref, remark) {
  await pool.query(
    'insert into ledger(uid,kind,amount,balance,ref,remark) values($1,$2,$3,$4,$5,$6)',
    [uid || null, kind, Number(amount), balance === null ? null : Number(balance), ref || null, remark || null]
  );
}

async function getSetting(key) {
  const { rows } = await pool.query('select value from settings where key = $1', [key]);
  return rows.length ? rows[0].value : null;
}

async function setSetting(key, value) {
  await pool.query(
    'insert into settings(key,value) values($1,$2) on conflict (key) do update set value = excluded.value',
    [key, value]
  );
}

/* 联赛注册表：所有从数据源见过的联赛都登记下来，前端标签自动出现 */
const MAIN_SPORTS = ['EPL', 'LALIGA', 'SERIEA', 'BUNDES', 'LIGUE1'];
const LG_COLORS = ['#00C878', '#E01B32', '#0B5FA5', '#D20515', '#5B2D8E', '#B08A2E', '#0E7A5F', '#1B3F8B', '#C2185B', '#00695C'];

function lgColor(lg) {
  let h = 0;
  for (let i = 0; i < lg.length; i += 1) h = (h * 31 + lg.charCodeAt(i)) >>> 0;
  return LG_COLORS[h % LG_COLORS.length];
}

function todayLocal() {
  const d = new Date(Date.now() + 390 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

/* 自动维护联赛：从 matches / teams 里出现的联赛全部转成前端标签 */
async function buildLeagues(matches, teams, labels) {
  const map = new Map();
  for (const key of ['EPL', 'LALIGA', 'SERIEA', 'BUNDES', 'LIGUE1', 'UCL', 'WORLDCUP', 'ASIA']) {
    const l = feed.lgLabel(key);
    map.set(key, { k: key, cn: l.cn, en: l.en, c: lgColor(key) });
  }
  if (labels && typeof labels === 'object') {
    for (const k of Object.keys(labels)) {
      const l = labels[k] || {};
      const std = feed.lgLabel(k);
      const cn = std.cn !== std.en ? std.cn : (l.cn || k);
      map.set(k, { k, cn, en: l.en || std.en || k, c: lgColor(k) });
    }
  }
  const seen = new Set();
  for (const m of matches) seen.add(m.lg);
  for (const k of seen) {
    if (!map.has(k)) {
      const l = feed.lgLabel(k);
      map.set(k, { k, cn: l.cn, en: l.en, c: lgColor(k) });
    }
  }
  const order = ['EPL', 'LALIGA', 'SERIEA', 'BUNDES', 'LIGUE1', 'UCL', 'WORLDCUP', 'ASIA'];
  // 只保留当前有赛事的联赛，避免空联赛标签堆在筛选栏
  const ids = Array.from(map.keys()).filter((k) => seen.has(k));
  const list = ids.filter((k) => order.includes(k)).sort((a, b) => order.indexOf(a) - order.indexOf(b))
    .concat(ids.filter((k) => !order.includes(k)).sort());
  return [{ k: 'all', cn: '全部', en: 'All', ab: 'ALL', c: '#00C878' }]
    .concat(list.map((k) => map.get(k)));
}

/* 联赛注册表（The Odds API /sports，免费）：7 天刷新一次，拿全所有足球联赛 */
async function sportsRegistry() {
  const cached = await getSetting('sports_registry');
  const ageOk = cached && cached.time && (Date.now() - new Date(cached.time).getTime() < 7 * 24 * 3600e3);
  if (ageOk && Array.isArray(cached.sports) && cached.sports.length) return cached;
  try {
    const r = await feed.fetchSports(ODDS_API_KEY);
    if (r.ok && r.sports.length) {
      const known = new Map(feed.SPORTS.map((s) => [s.sport, s.lg]));
      const fixed = [];
      const seen = new Set();
      for (const s of r.sports) {
        const lg = known.get(s.sport) || s.lg;
        if (seen.has(lg)) continue;
        seen.add(lg);
        fixed.push({ lg, sport: s.sport, title: s.title });
      }
      const out = { ok: true, sports: fixed, time: r.time };
      await setSetting('sports_registry', out);
      return out;
    }
  } catch (e) { /* 忽略，用旧缓存 */ }
  return cached && Array.isArray(cached.sports) ? cached : { sports: [] };
}

/* 每日额度账本：保证 500/月不被抽干 */
async function oddsBudget(need) {
  const day = todayLocal();
  const rec = (await getSetting('odds_day')) || {};
  const used = rec.d === day ? Number(rec.used || 0) : 0;
  const limit = Number(process.env.ODDS_DAILY_BUDGET || 17);
  return { day, used, limit, left: Math.max(0, limit - used), need };
}

async function chargeOdds(n) {
  const day = todayLocal();
  const rec = (await getSetting('odds_day')) || {};
  const used = (rec.d === day ? Number(rec.used || 0) : 0) + n;
  await setSetting('odds_day', { d: day, used });
}

async function ensureUser(uid, name) {
  const { rows } = await pool.query('select uid, balance from users where uid = $1', [uid]);
  if (rows.length) return { balance: Number(rows[0].balance), isNew: false };
  const ins = await pool.query(
    'insert into users(uid,name,balance,last_seen) values($1,$2,$3,now()) on conflict (uid) do nothing returning balance',
    [uid, name || ('访客 ' + uid), START_BALANCE]
  );
  if (!ins.rowCount) {
    const again = await pool.query('select balance from users where uid = $1', [uid]);
    return { balance: again.rows.length ? Number(again.rows[0].balance) : START_BALANCE, isNew: false };
  }
  await writeLedger(uid, 'recharge', START_BALANCE, START_BALANCE, null, '新用户初始赠送积分');
  return { balance: START_BALANCE, isNew: true };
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

  await pool.query('insert into settings(key, value) values($1, $2) on conflict (key) do nothing', [
    'parlay',
    { enabled: false, bonus: { 2: 5, 3: 10, 4: 15, 5: 20, 6: 25 } },
  ]);

  const { rows } = await pool.query('select count(*)::int as n from teams');
  if (rows[0].n > 0) {
    await ensureRosters();
    return;
  }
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
  await ensureRosters();
}

/* 全联赛球队库：每个联赛的球队全部入库，并记录所属联赛（一支球队可属多联赛，如英超+欧冠） */
const ROSTER_VERSION = 'v1';
async function ensureRosters() {
  await pool.query('alter table teams add column if not exists lgs text[]');
  const cur = await pool.query("select value from settings where key = 'teams_full'");
  if (cur.rows.length && cur.rows[0].value && cur.rows[0].value.v === ROSTER_VERSION) return;
  const list = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'teams-full.json'), 'utf8'));
  const client = await pool.connect();
  try {
    await client.query('begin');
    for (const t of list) {
      await client.query(
        `insert into teams(id,cn,en,ab,c1,c2,logo,lgs) values($1,$2,$3,$4,$5,$6,'',$7)
         on conflict (id) do update set cn=excluded.cn, en=excluded.en, ab=excluded.ab,
           c1=excluded.c1, c2=excluded.c2, lgs=excluded.lgs`,
        [t.id, t.cn, t.en, t.ab, t.c1, t.c2, t.lg]
      );
    }
    await client.query('commit');
    await pool.query(
      "insert into settings(key,value) values('teams_full',$1) on conflict (key) do update set value=excluded.value",
      [{ v: ROSTER_VERSION, count: list.length }]
    );
    console.log('[seed] rosters loaded:', list.length);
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

/* GitHub Actions 每 5 分钟调用：推进比赛状态 + 保活 + 按 10 分钟节流同步竞彩赛果并结算 */
/* 已结束赛事只保留最近 3 天：前台不再返回更早的已结束场次，
   同时定时清理更早、且没有被任何注单引用的比赛记录（有注单引用的保留，保证历史注单能显示队名） */
const FINISHED_KEEP_DAYS = 3;
function bjDayOffset(days) {
  return new Date(Date.now() + BJ_OFFSET_MS - days * 86400000).toISOString().slice(0, 10);
}
async function pruneOldMatches() {
  const cutoff = bjDayOffset(FINISHED_KEEP_DAYS - 1); // 今天是第 1 天，往前保留 2 天
  const del = await pool.query(
    `delete from matches m
      where m.st in ('ft', 'finished')
        and coalesce(m.day, '') < $1
        and not exists (
          select 1 from bets b where b.items @> jsonb_build_array(jsonb_build_object('mid', m.id))
        )
      returning m.id`,
    [cutoff]
  );
  if (del.rowCount) {
    await pool.query('delete from follows where mid = any($1::text[])', [del.rows.map((r) => r.id)]);
  }
  return { cutoff, removed: del.rowCount };
}

app.get('/api/cron/tick', async (req, res) => {
  try {
    await pool.query('select 1');
  } catch (e) {
    return res.status(503).json({ ok: false, db: 'down', error: e.message });
  }
  let phase = 0;
  try { phase = await autoAdvanceMatches(); } catch (e) { /* 忽略单次失败 */ }
  let pruned = null;
  try { pruned = await pruneOldMatches(); } catch (e) { pruned = { error: e.message }; }
  const triggered = await maybeSyncJcResults(10 * 60 * 1000);
  try { await maybeSyncResults(); } catch (e) { /* 忽略单次失败 */ }
  let daily = null;
  try { daily = await maybeDailySync(); } catch (e) { daily = { status: 'error', error: e.message }; }
  res.json({ ok: true, db: 'up', phase, pruned, sync: triggered ? 'triggered' : 'skipped', daily, time: new Date().toISOString() });
});

/* 免费实例会休眠，靠 GitHub Actions 每 5 分钟请求 /api/cron/tick；
   北京时间 16:00 后触发当天全量赛事 + 赔率同步（主联赛三个市场全拉） */
const BJ_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAILY_SYNC_HOUR = 16;
const DAILY_SYNC_END_HOUR = 18;
function beijingClock() {
  const d = new Date(Date.now() + BJ_OFFSET_MS);
  return { day: d.toISOString().slice(0, 10), hour: d.getUTCHours(), minute: d.getUTCMinutes() };
}
async function maybeDailySync() {
  const bj = beijingClock();
  if (bj.hour < DAILY_SYNC_HOUR || bj.hour >= DAILY_SYNC_END_HOUR) return { status: 'outside-window' };
  const rec = (await getSetting('daily_sync')) || {};
  if (rec.day === bj.day && rec.status === 'ok') return { status: 'done', day: bj.day };
  if (syncing || jcRunning) return { status: 'busy', day: bj.day };
  const lastAt = rec.day === bj.day && rec.at ? new Date(rec.at).getTime() : 0;
  if (rec.day === bj.day && rec.status === 'running' && Date.now() - lastAt < 15 * 60 * 1000) return { status: 'running', day: bj.day };
  if (rec.day === bj.day && rec.status === 'fail' && Date.now() - lastAt < 15 * 60 * 1000) return { status: 'retry-later', day: bj.day };
  await setSetting('daily_sync', { day: bj.day, status: 'running', at: new Date().toISOString(), attempt: Number(rec.day === bj.day ? rec.attempt || 0 : 0) + 1 });
  (async () => {
    let jc = null;
    let odds = null;
    try { jc = await runJc(true); } catch (e) { jc = { ok: false, error: e.message }; }
    try { odds = await runSync({ fullMarkets: true }); } catch (e) { odds = { ok: false, error: e.message }; }
    const ok = !!(odds && odds.ok);
    await setSetting('daily_sync', {
      day: bj.day, status: ok ? 'ok' : 'fail', at: new Date().toISOString(), attempt: Number(rec.day === bj.day ? rec.attempt || 0 : 0) + 1,
      jc: jc && { ok: jc.ok, upserted: jc.upserted, merged: jc.merged, error: jc.error },
      odds: odds && { ok: odds.ok, upserted: odds.upserted, creditUsed: odds.creditUsed, remaining: odds.remaining, error: odds.error },
    }).catch(() => {});
    console.log('[daily-sync]', ok ? 'ok' : 'fail', odds && (odds.error || (odds.upserted + ' 场')));
  })().catch(() => {});
  return { status: 'triggered', day: bj.day };
}


/* 队徽代理：api-sports 图源在部分网络不可直连，改由本站同源转发并缓存 */
const logoCache = new Map();
const LOGO_TTL = 3600 * 1000; // 内存缓存 1 小时，数据库修正徽标后可自动刷新
app.get('/api/logo/:tid', async (req, res) => {
  const tid = String(req.params.tid);
  try {
    const cached = logoCache.get(tid);
    if (cached && Date.now() - cached.ts < LOGO_TTL) {
      res.set('Content-Type', cached.type).set('Cache-Control', 'public, max-age=604800, immutable');
      return res.end(cached.buf);
    }
    const q = await pool.query('select logo from teams where id = $1', [tid]);
    const url = q.rows[0] && q.rows[0].logo;
    if (!url) return res.status(404).end();
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 10000);
    let r;
    try { r = await fetch(url, { signal: ctl.signal }); } finally { clearTimeout(t); }
    if (!r.ok) return res.status(404).end();
    const buf = Buffer.from(await r.arrayBuffer());
    const type = r.headers.get('content-type') || 'image/png';
    logoCache.set(tid, { buf, type, ts: Date.now() });
    res.set('Content-Type', type).set('Cache-Control', 'public, max-age=604800, immutable');
    res.end(buf);
  } catch (e) {
    res.status(404).end();
  }
});

app.get('/api/bootstrap', async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  maybeSyncJc();
  maybeSyncJcResults();
  maybeSyncLogos();
  maybeSyncResults();
  maybeSyncStats();
  try { await autoAdvanceMatches(); } catch (e) { /* 自动进程失败不影响页面 */ }
  try {
    const [teams, matches, news, leagues, parlay, statsRow, supportRow] = await Promise.all([
      pool.query('select * from teams order by id'),
      pool.query('select * from matches where hidden is not true and not (st in (\'ft\', \'finished\') and coalesce(day, \'\') < $1) order by day, time', [bjDayOffset(FINISHED_KEEP_DAYS - 1)]),
      pool.query('select * from news order by id'),
      pool.query('select value from settings where key = $1', ['leagues']),
      pool.query('select value from settings where key = $1', ['parlay']),
      pool.query("select value from settings where key = 'stats_cache'"),
      pool.query("select value from settings where key = 'support'"),
    ]);
    const teamMap = {};
    const logoMap = {};
    for (const t of teams.rows) {
      teamMap[t.id] = { cn: t.cn, en: t.en, ab: t.ab, c1: t.c1, c2: t.c2 };
      if (t.logo) {
        // 版本号取队徽 URL 的短哈希：以后单独换某支球队的徽标会自动换 URL，绕过浏览器 7 天不可变缓存
        const lv = crypto.createHash('md5').update(t.logo).digest('hex').slice(0, 6);
        logoMap[t.id] = '/api/logo/' + t.id + '?v=' + lv;
      }
    }
    const matchList = matches.rows.map((m) => ({
      id: m.id, lg: m.lg, h: m.h, a: m.a, st: m.st, min: m.min || 0,
      sc: m.sc_h === null || m.sc_a === null ? null : [m.sc_h, m.sc_a],
      day: m.day, time: m.time, venue: m.venue, ref: m.ref, o: m.odds, jc: m.jc,
      ko: kickoffTs(m),
      closed: (m.st === 'up' || m.st === 'live') && isClosed(m),
      closeAt: kickoffTs(m) === null ? null : new Date(kickoffTs(m) - CLOSE_BEFORE_MS).toISOString(),
    }));
    const labels = await getSetting('lg_labels');
    res.json({
      teams: teamMap,
      logos: logoMap,
      matches: matchList,
      news: news.rows.map((n) => ({ id: n.id, tag: n.tag, cn: n.cn, en: n.en, time: n.time, views: n.views })),
      standings: (leagues.rows[0] && leagues.rows[0].value && leagues.rows[0].value.standings) || {},
      scorers: (leagues.rows[0] && leagues.rows[0].value && leagues.rows[0].value.scorers) || [],
      leagues: await buildLeagues(matches.rows, teams.rows, labels),
      parlay: (parlay.rows[0] && parlay.rows[0].value) || { enabled: false, bonus: {} },
      support: supportInfo(supportRow.rows[0] && supportRow.rows[0].value),
      stats: (statsRow.rows[0] && statsRow.rows[0].value) || null,
      updatedAt: new Date().toISOString(),
    });
  } catch (e) {
    next(e);
  }
});

/* ---------------- 历史交锋（真实过往赛果） ---------------- */
app.get('/api/match/:id/h2h', async (req, res, next) => {
  try {
    const m = await pool.query('select * from matches where id = $1', [req.params.id]);
    if (!m.rows.length) return res.status(404).json({ error: '赛事不存在' });
    const mm = m.rows[0];
    const t = await pool.query('select * from teams where id = any($1)', [[mm.h, mm.a]]);
    const teams = {};
    for (const x of t.rows) teams[x.id] = x;
    res.json({ list: h2hFeed.getH2H(mm, teams) });
  } catch (e) { next(e); }
});

/* ---------------- 玩家账号接口 ---------------- */
function validUsername(v) { return /^[A-Za-z0-9_]{4,20}$/.test(String(v || '')); }

/* 前台账号统一为手机号：09 开头，共 9-11 位数字 */
function normPhone(v) { return String(v || '').replace(/[\s\-()]/g, ''); }
function validPhone(v) { return /^09\d{7,9}$/.test(normPhone(v)); }

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const { username, password, nickname } = req.body || {};
    if (!validPhone(username)) return res.status(400).json({ error: '手机号格式不正确，请输入 09 开头的号码' });
    if (String(password || '').length < 6) return res.status(400).json({ error: '密码至少 6 位' });
    const phone = normPhone(username);
    const exists = await pool.query('select 1 from users where lower(username) = lower($1)', [phone]);
    if (exists.rowCount) return res.status(400).json({ error: '该手机号已注册，请直接登录' });
    let uid;
    for (let i = 0; i < 5; i++) {
      const candidate = 'U' + String(Math.floor(Math.random() * 900000000) + 100000000);
      const hit = await pool.query('select 1 from users where uid = $1', [candidate]);
      if (!hit.rowCount) { uid = candidate; break; }
    }
    if (!uid) return res.status(500).json({ error: '用户编号分配失败，请重试' });
    const name = String(nickname || '').trim().slice(0, 40) || phone;
    const startBalance = START_BALANCE > 0 ? START_BALANCE : 0;
    const sid = newSid();
    await pool.query(
      `insert into users(uid,name,phone,username,pass_hash,balance,status,last_seen,sess)
       values($1,$2,$3,$4,$5,$6,'active',now(),$7)`,
      [uid, name, phone, phone, hashPassword(password), startBalance, sid]
    );
    if (startBalance > 0) {
      await writeLedger(uid, 'recharge', startBalance, startBalance, null, '新用户注册赠送积分');
    }
    res.setHeader('Set-Cookie', playerCookie(uid, sid));
    res.json({ ok: true, user: { uid, username: phone, name, balance: startBalance, status: 'active' } });
  } catch (e) { next(e); }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) return res.status(400).json({ error: '请输入手机号和密码' });
    const account = validPhone(username) ? normPhone(username) : String(username).trim();
    const { rows } = await pool.query(
      'select uid, username, name, balance, status, pass_hash from users where lower(username) = lower($1)',
      [account]
    );
    if (!rows.length || !verifyPassword(password, rows[0].pass_hash)) {
      return res.status(401).json({ error: '手机号或密码不正确' });
    }
    const u = rows[0];
    const sid = newSid();
    /* 每次登录写入新的会话编号，其他设备上的旧编号立即失效 */
    await pool.query('update users set last_seen = now(), sess = $2 where uid = $1', [u.uid, sid]);
    res.setHeader('Set-Cookie', playerCookie(u.uid, sid));
    res.json({ ok: true, user: { uid: u.uid, username: u.username, name: u.name, balance: Number(u.balance), status: u.status } });
  } catch (e) { next(e); }
});

app.post('/api/auth/logout', async (req, res, next) => {
  try {
    const s = readPlayer(req);
    if (s && s.sid) await pool.query('update users set sess = null where uid = $1 and sess = $2', [s.uid, s.sid]);
    res.setHeader('Set-Cookie', `${PLAYER_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

app.get('/api/auth/me', async (req, res, next) => {
  try {
    const u = await loadPlayer(req);
    if (!u) {
      const s = readPlayer(req);
      /* 浏览器仍带着有效签名 Cookie，但会话编号已被新设备顶掉 */
      return res.json({ loggedIn: false, kicked: !!(s && s.sid) });
    }
    res.json({ loggedIn: true, user: u });
  } catch (e) { next(e); }
});

app.post('/api/auth/password', (req, res, next) => {
  requirePlayer(req, res, () => {
    (async () => {
      const { oldPassword, newPassword } = req.body || {};
      const { rows } = await pool.query('select pass_hash from users where uid = $1', [req.player.uid]);
      if (!rows.length || !verifyPassword(oldPassword || '', rows[0].pass_hash)) {
        return res.status(401).json({ error: '原密码不正确' });
      }
      if (String(newPassword || '').length < 6) return res.status(400).json({ error: '新密码至少 6 位' });
      await pool.query('update users set pass_hash = $2 where uid = $1', [req.player.uid, hashPassword(newPassword)]);
      res.json({ ok: true });
    })().catch(next);
  });
});

/* ---------------- 投注（必须登录） ---------------- */
function parlayBonus(p, legs) {
  if (!p || !p.enabled || legs <= 1) return 0;
  const b = p.bonus || {};
  const v = Number(b[String(legs)] || 0);
  return Number.isFinite(v) && v > 0 ? v / 100 : 0;
}
function computeReturn(stake, items, p) {
  let mult = 1;
  for (const it of items) {
    const od = Number(it && it.od);
    if (!(od > 0)) return null;
    mult *= od;
  }
  const total = stake * mult * (1 + parlayBonus(p, items.length));
  return Math.round(total * 100) / 100;
}

/* 开赛前 10 分钟封盘：day/time 为缅甸当地时间（UTC+6:30） */
const CLOSE_BEFORE_MS = 10 * 60 * 1000;
function kickoffTs(row) {
  if (!row || !row.day || !row.time) return null;
  const t = Date.parse(String(row.day).slice(0, 10) + 'T' + String(row.time).slice(0, 5) + ':00+06:30');
  return Number.isFinite(t) ? t : null;
}
function isClosed(row) {
  const ko = kickoffTs(row);
  return ko !== null && Date.now() >= ko - CLOSE_BEFORE_MS;
}

/* 自动比赛进程：开赛=进行中，45'=中场，60'=下半场，95'=结束 */
const HALF_MS = 45 * 60 * 1000;
const SECOND_HALF_MS = 60 * 60 * 1000;
const MATCH_END_MS = 95 * 60 * 1000;
function autoPhase(row, now) {
  const ko = kickoffTs(row);
  if (ko === null) return null;
  const el = now - ko;
  if (el < 0) return { st: 'up', min: 0 };
  if (el < HALF_MS) return { st: 'live', min: Math.max(1, Math.floor(el / 60000)) };
  if (el < SECOND_HALF_MS) return { st: 'live', min: 45 };
  if (el < MATCH_END_MS) return { st: 'live', min: Math.min(90, 46 + Math.floor((el - SECOND_HALF_MS) / 60000)) };
  return { st: 'ft', min: 90 };
}
async function autoAdvanceMatches() {
  const { rows } = await pool.query('select id, st, min, day, time from matches');
  let changed = 0;
  const now = Date.now();
  for (const row of rows) {
    if (row.st === 'ft' || row.st === 'finished') continue; // 已结束不回头
    const target = autoPhase(row, now);
    if (!target) continue;
    if (row.st === target.st && Number(row.min || 0) === target.min) continue;
    await pool.query('update matches set st = $1, min = $2 where id = $3', [target.st, target.min, row.id]);
    changed += 1;
  }
  return changed;
}

/* 服务端核对赔率：胜平负 / 让球 / 大小球 以数据库赔率为准，赛事不存在则拒单 */
async function resolveOdds(items) {
  const ids = Array.from(new Set(items.map((i) => (i && i.mid) || '').filter(Boolean)));
  const { rows } = await pool.query('select id, odds, st, day, time from matches where id = any($1::text[])', [ids]);
  const map = new Map(rows.map((r) => [r.id, r]));
  const out = [];
  for (const it of items) {
    if (!it || !it.mid) return null;
    const row = map.get(String(it.mid));
    if (!row) return null;
    if (row.st === 'ft' || row.st === 'finished') return 'ended'; // 已结束赛事不再接受投注
    if (isClosed(row)) return 'closed'; // 开赛前 10 分钟停止下注
    const o = row.odds || {};
    let od = Number(it.od);
    if (it.mk === '1x2') od = Number(o[it.pk]);
    else if (it.mk === 'ah' && Array.isArray(o.ah)) od = Number(o.ah[it.pk === 'h' ? 0 : 1]);
    else if (it.mk === 'ou' && Array.isArray(o.ou)) od = Number(o.ou[it.pk === 'over' ? 0 : 1]);
    if (!Number.isFinite(od) || od < 1 || od > 200) return null;
    out.push({ mk: String(it.mk || ''), pk: String(it.pk || ''), mid: String(it.mid), od });
  }
  return out;
}

/* 盘口数值解析：支持 "2.5"、"2/2.5"、"3" 等写法，区间取均值 */
function normLine(s) {
  const t = String(s == null ? '' : s).trim();
  if (!t) return null;
  const parts = t.split('/').map((x) => parseFloat(x)).filter((x) => Number.isFinite(x));
  if (!parts.length) return null;
  return parts.reduce((a, b) => a + b, 0) / parts.length;
}

/* 单注结算：win / lose / push（走盘退款该注）/ unknown（无法判定，留给人工） */
function legResult(it, match) {
  if (!match) return 'unknown';
  if (match.sc_h === null || match.sc_a === null || match.sc_h === '' || match.sc_a === '') return 'unknown';
  const sh = Number(match.sc_h);
  const sa = Number(match.sc_a);
  if (!Number.isFinite(sh) || !Number.isFinite(sa)) return 'unknown';
  const mk = String((it && it.mk) || '');
  const pk = String((it && it.pk) || '');
  const o = match.odds || {};
  const diff = sh - sa;
  const total = sh + sa;
  if (mk === '1x2') {
    if (pk === 'h') return diff > 0 ? 'win' : 'lose';
    if (pk === 'd') return diff === 0 ? 'win' : 'lose';
    if (pk === 'a') return diff < 0 ? 'win' : 'lose';
    return 'unknown';
  }
  if (!Number.isFinite(sh) || !Number.isFinite(sa)) return 'unknown';
  if (mk === 'ah') {
    const hcap = normLine(o.ahl);
    if (hcap === null) return 'unknown';
    const margin = pk === 'h' ? diff + hcap : (pk === 'd' ? diff + hcap : -diff - hcap);
    if (pk === 'd') return margin === 0 ? 'win' : 'lose';
    if (margin > 0) return 'win';
    if (margin < 0) return 'lose';
    return 'push';
  }
  if (mk === 'ou') {
    const line = normLine(o.oul);
    if (line === null) return 'unknown';
    if (total > line) return pk === 'over' ? 'win' : 'lose';
    if (total < line) return pk === 'under' ? 'win' : 'lose';
    return 'push';
  }
  if (mk === 'goals') {
    if (pk === 'gx' || pk === 'g7') return total >= 7 ? 'win' : 'lose';
    const n = Number(String(pk).replace('g', ''));
    if (!Number.isFinite(n)) return 'unknown';
    return total === n ? 'win' : 'lose';
  }
  if (mk === 'htft') {
    const hh = Number(match.ht_h);
    const ha = Number(match.ht_a);
    if (!Number.isFinite(hh) || !Number.isFinite(ha)) return 'unknown';
    const pick = (hh - ha > 0 ? 'h' : (hh - ha === 0 ? 'd' : 'a')) + (diff > 0 ? 'h' : (diff === 0 ? 'd' : 'a'));
    return pick === pk ? 'win' : 'lose';
  }
  if (mk === 'score') {
    const d = String(pk).replace('s', '');
    const h = Number(d[0]);
    const a = Number(d[1]);
    if (!Number.isFinite(h) || !Number.isFinite(a)) return 'unknown';
    return h === sh && a === sa ? 'win' : 'lose';
  }
  return 'unknown';
}

/* 改状态 + 自动派奖 / 退单（可逆，重复调用不会重复记账） */
async function applyBetStatus(bet, status) {
  await pool.query('update bets set status = $1 where id = $2', [status, bet.id]);
  const uid = bet.client || '';
  let balance = null;
  if (!uid) return balance;
  await ensureUser(uid);
  const sumOf = async (kind) => {
    const r = await pool.query('select coalesce(sum(amount),0)::numeric as s from ledger where ref = $1 and kind = $2', [bet.ticket, kind]);
    return Number(r.rows[0].s);
  };
  const adjust = async (delta) => {
    const upd = await pool.query('update users set balance = balance + $2 where uid = $1 returning balance', [uid, delta]);
    return Number(upd.rows[0].balance);
  };
  const paid = await sumOf('payout');
  const refunded = await sumOf('refund');
  const ret = Number(bet.ret);
  const stake = Number(bet.stake);
  if (status === 'won' && ret > 0 && paid <= 0) {
    balance = await adjust(ret);
    await writeLedger(uid, 'payout', ret, balance, bet.ticket, '中奖派发');
  } else if (status !== 'won' && paid > 0) {
    balance = await adjust(-paid);
    await writeLedger(uid, 'payout', -paid, balance, bet.ticket, '派奖冲正');
  }
  if (status === 'void' && refunded <= 0 && stake > 0) {
    balance = await adjust(stake);
    await writeLedger(uid, 'refund', stake, balance, bet.ticket, '取消退单返还本金');
  } else if (status !== 'void' && refunded > 0) {
    balance = await adjust(-refunded);
    await writeLedger(uid, 'refund', -refunded, balance, bet.ticket, '退单冲正');
  }
  return balance;
}

/* 自动结算：把所有待结算单按已结束赛事的比分判定，中奖自动派奖 */
async function settlePendingBets() {
  const { rows: bets } = await pool.query("select * from bets where status = 'pending' order by id");
  const summary = { checked: bets.length, won: 0, lost: 0, waiting: 0, paid: 0, tickets: [] };
  if (!bets.length) return summary;
  const mids = new Set();
  for (const b of bets) for (const it of b.items || []) if (it && it.mid) mids.add(String(it.mid));
  const { rows: ms } = await pool.query('select id, st, sc_h, sc_a, ht_h, ht_a, odds from matches where id = any($1::text[])', [Array.from(mids)]);
  const mmap = new Map(ms.map((m) => [m.id, m]));
  const cfg = await getSetting('parlay');
  for (const b of bets) {
    const items = b.items || [];
    if (!items.length) continue;
    const results = items.map((it) => {
      const m = mmap.get(String(it.mid));
      if (!m || (m.st !== 'ft' && m.st !== 'finished')) return 'unknown';
      return legResult(it, m);
    });
    if (results.some((r) => r === 'unknown')) { summary.waiting += 1; continue; }
    if (results.some((r) => r === 'lose')) {
      await applyBetStatus(b, 'lost');
      summary.lost += 1;
      summary.tickets.push({ ticket: b.ticket, status: 'lost' });
      continue;
    }
    const push = results.filter((r) => r === 'push').length;
    if (!push) {
      const bal = await applyBetStatus(b, 'won');
      summary.won += 1;
      summary.paid += Number(b.ret);
      summary.tickets.push({ ticket: b.ticket, status: 'won', ret: Number(b.ret) });
    } else {
      let stake = Number(b.stake) || 0;
      const legs = items.map((it, i) => ({ od: results[i] === 'win' ? (Number(it.od) || 0) : 1 }));
      const ret = computeReturn(stake, legs, cfg);
      const patched = Object.assign({}, b, { ret: ret === null ? 0 : ret });
      await pool.query('update bets set ret = $1 where id = $2', [patched.ret, b.id]);
      const bal = await applyBetStatus(patched, 'won');
      summary.won += 1;
      summary.paid += patched.ret;
      summary.tickets.push({ ticket: b.ticket, status: 'won', ret: patched.ret });
    }
  }
  summary.paid = Math.round(summary.paid * 100) / 100;
  return summary;
}
app.post('/api/bets', requirePlayer, async (req, res, next) => {
  try {
    const { ticket, items, stake } = req.body || {};
    if (!ticket || !Array.isArray(items) || !items.length) {
      return res.status(400).json({ error: '投注单格式不正确' });
    }
    if (items.length > 8) return res.status(400).json({ error: '串关最多选择 8 场赛事' });
    const amount = Math.round(Number(stake) * 100) / 100;
    if (!(amount > 0)) return res.status(400).json({ error: '投注金额不正确' });
    if (amount > 100000) return res.status(400).json({ error: '单注最高投注 100,000 积分' });
    const uid = req.player.uid;
    if (amount > req.player.balance) return res.status(400).json({ error: '积分不足，请联系平台管理员充值' });
    const cfg = await getSetting('parlay');
    const resolved = await resolveOdds(items);
    if (resolved === 'ended') return res.status(400).json({ error: '该赛事已结束，无法投注' });
    if (resolved === 'closed') return res.status(400).json({ error: '本场比赛已封彩（开赛前10分钟停止下注）' });
    if (!resolved) return res.status(400).json({ error: '赛事或赔率已变化，请刷新页面后重试' });
    const minStake = resolved.length === 1 ? 10000 : 1000;
    if (amount < minStake) {
      return res.status(400).json({ error: resolved.length === 1 ? '单关最低投注 10,000 积分' : '串关最低投注 1,000 积分' });
    }
    const retNum = computeReturn(amount, resolved, cfg);
    if (retNum === null) return res.status(400).json({ error: '赔率数据异常，请刷新页面后重试' });

    // 事务内先原子扣款（余额不足即失败），再落注单，避免并发下超扣或白下单
    const client = await pool.connect();
    let after = null;
    let duplicated = false;
    try {
      await client.query('begin');
      const upd = await client.query(
        'update users set balance = balance - $2, last_seen = now() where uid = $1 and balance >= $2 returning balance',
        [uid, amount]
      );
      if (!upd.rowCount) {
        await client.query('rollback');
        return res.status(400).json({ error: '积分不足，请联系平台管理员充值' });
      }
      const ins = await client.query(
        `insert into bets(ticket,client,items,stake,ret,status) values($1,$2,$3,$4,$5,'pending')
         on conflict (ticket) do nothing returning id`,
        [String(ticket).slice(0, 40), uid, JSON.stringify(resolved), amount, retNum]
      );
      if (!ins.rowCount) {
        await client.query('rollback');
        duplicated = true;
      } else {
        after = Number(upd.rows[0].balance);
        await client.query(
          'insert into ledger(uid,kind,amount,balance,ref,remark) values($1,$2,$3,$4,$5,$6)',
          [uid, 'bet', -amount, after, String(ticket).slice(0, 40), '投注扣款']
        );
        await client.query('commit');
      }
    } catch (e) {
      try { await client.query('rollback'); } catch (_) {}
      throw e;
    } finally {
      client.release();
    }
    if (duplicated) {
      const cur = await pool.query('select balance from users where uid = $1', [uid]);
      return res.json({ ok: true, ticket, balance: cur.rows.length ? Number(cur.rows[0].balance) : req.player.balance, duplicated: true });
    }
    res.json({ ok: true, ticket, balance: after, ret: retNum });
  } catch (e) { next(e); }
});

app.get('/api/my/bets', requirePlayer, async (req, res, next) => {
  try {
    const { rows } = await pool.query('select ticket, items, stake, ret, status, created_at from bets where client = $1 order by id desc limit 60', [req.player.uid]);
    res.json(rows.map((b) => ({
      ticket: b.ticket, items: b.items, stake: Number(b.stake), ret: Number(b.ret),
      status: b.status, createdAt: b.created_at,
    })));
  } catch (e) { next(e); }
});

app.get('/api/my/follows', requirePlayer, async (req, res, next) => {
  try {
    const { rows } = await pool.query('select mid from follows where uid = $1 order by created_at desc', [req.player.uid]);
    res.json(rows.map((r) => r.mid));
  } catch (e) { next(e); }
});

app.post('/api/my/follows', requirePlayer, async (req, res, next) => {
  try {
    const body = req.body || {};
    const mid = String(body.mid || '');
    const on = !!body.on;
    if (!mid) return res.status(400).json({ error: '缺少比赛编号' });
    if (on) {
      await pool.query(
        `insert into follows(uid, mid) select $1, $2 where exists(select 1 from matches where id = $2)
         on conflict (uid, mid) do nothing`, [req.player.uid, mid]);
    } else {
      await pool.query('delete from follows where uid = $1 and mid = $2', [req.player.uid, mid]);
    }
    const { rows } = await pool.query('select mid from follows where uid = $1 order by created_at desc', [req.player.uid]);
    res.json({ ok: true, follows: rows.map((r) => r.mid) });
  } catch (e) { next(e); }
});

app.get('/api/my/ledger', requirePlayer, async (req, res, next) => {
  try {
    const { rows } = await pool.query('select id, kind, amount, balance, ref, remark, created_at from ledger where uid = $1 order by id desc limit 80', [req.player.uid]);
    res.json(rows.map((r) => ({
      id: r.id, kind: r.kind, amount: Number(r.amount),
      balance: r.balance === null ? null : Number(r.balance),
      ref: r.ref || '', remark: r.remark || '', createdAt: r.created_at,
    })));
  } catch (e) { next(e); }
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
    const [m, b, t, n, u, l, hp] = await Promise.all([
      pool.query('select count(*) filter (where hidden is not true)::int as n, count(*) filter (where st = $1 and hidden is not true)::int as live from matches', ['live']),
      pool.query('select count(*)::int as n, coalesce(sum(stake),0)::numeric as stake from bets'),
      pool.query('select count(*)::int as n from teams'),
      pool.query('select count(*)::int as n from news'),
      pool.query('select count(*)::int as n, coalesce(sum(balance),0)::numeric as balance from users'),
      pool.query(`select
          coalesce(sum(amount) filter (where kind = 'recharge'),0)::numeric as recharge,
          coalesce(sum(-amount) filter (where kind = 'bet'),0)::numeric as bet,
          coalesce(sum(amount) filter (where kind in ('payout','refund')),0)::numeric as payout,
          coalesce(sum(amount),0)::numeric as net
        from ledger`),
      /* 庄家盈利总额 = 已结算注单的投注额 − 已派奖（正=庄家盈利，负=庄家亏损） */
      pool.query(`select
          coalesce(sum(stake) filter (where status in ('won','lost')),0)::numeric as settled_stake,
          coalesce(sum(ret) filter (where status = 'won'),0)::numeric as paid
        from bets`),
    ]);
    const houseProfit = Number(hp.rows[0].settled_stake) - Number(hp.rows[0].paid);
    res.json({
      matches: m.rows[0].n, live: m.rows[0].live,
      bets: b.rows[0].n, stake: Number(b.rows[0].stake),
      teams: t.rows[0].n, news: n.rows[0].n,
      users: u.rows[0].n, userBalance: Number(u.rows[0].balance),
      recharge: Number(l.rows[0].recharge), betAmount: Number(l.rows[0].bet),
      payout: Number(l.rows[0].payout), net: Number(l.rows[0].net),
      houseProfit: Math.round(houseProfit * 100) / 100,
    });
  } catch (e) { next(e); }
});

app.get('/api/admin/matches', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await pool.query('select * from matches where hidden is not true order by lg, time');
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
    let settle = null;
    if (rowCount > 0) {
      const { rows } = await pool.query('select st, sc_h, sc_a from matches where id = $1', [req.params.id]);
      if (rows.length && (rows[0].st === 'ft' || rows[0].st === 'finished') && rows[0].sc_h !== null) {
        settle = await settlePendingBets();
      }
    }
    res.json({ ok: rowCount > 0, settle });
  } catch (e) { next(e); }
});

app.get('/api/admin/teams', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'select id, cn, en, ab, c1, c2, coalesce(lgs, array[]::text[]) as lgs from teams order by cn'
    );
    res.json(rows);
  } catch (e) { next(e); }
});

/* 串关（串赛）赔率加成设置 */
app.get('/api/admin/parlay', requireAdmin, async (req, res, next) => {
  try {
    const v = await getSetting('parlay');
    res.json(v || { enabled: false, bonus: {} });
  } catch (e) { next(e); }
});

app.put('/api/admin/parlay', requireAdmin, async (req, res, next) => {
  try {
    const b = req.body || {};
    const enabled = !!b.enabled;
    const bonus = {};
    const src = b.bonus || {};
    for (const k of ['2', '3', '4', '5', '6', '7', '8']) {
      const v = Number(src[k]);
      if (Number.isFinite(v) && v >= 0 && v <= 200) bonus[k] = v;
    }
    const value = { enabled, bonus };
    await pool.query(
      "insert into settings(key,value) values('parlay',$1) on conflict (key) do update set value = excluded.value",
      [value]
    );
    res.json({ ok: true, enabled, bonus });
  } catch (e) { next(e); }
});

/* 客服 Telegram 设置 */
function supportInfo(v) {
  const raw = String((v && v.telegram) || '').trim().slice(0, 128);
  if (!raw) return { telegram: '', url: '' };
  let url = '';
  if (/^https?:\/\/(t\.me|telegram\.me)\//i.test(raw)) url = raw;
  else if (/^(t\.me|telegram\.me)\//i.test(raw)) url = 'https://' + raw;
  else {
    const x = raw.replace(/^@/, '').replace(/\s+/g, '');
    if (/^\+?\d{5,}$/.test(x)) url = 'https://t.me/+' + x.replace(/^\+/, '');
    else if (x) url = 'https://t.me/' + encodeURIComponent(x);
  }
  return { telegram: raw, url };
}
app.get('/api/admin/support', requireAdmin, async (req, res, next) => {
  try {
    res.json(supportInfo(await getSetting('support')));
  } catch (e) { next(e); }
});
app.put('/api/admin/support', requireAdmin, async (req, res, next) => {
  try {
    const info = supportInfo({ telegram: (req.body || {}).telegram });
    await setSetting('support', info);
    res.json(Object.assign({ ok: true }, info));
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

app.post('/api/admin/settle', requireAdmin, async (req, res, next) => {
  try {
    const summary = await settlePendingBets();
    res.json(Object.assign({ ok: true }, summary));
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
    const { rows } = await pool.query(
      `select b.*, coalesce(u.name,'') as uname, coalesce(u.phone,'') as uphone
       from bets b left join users u on u.uid = b.client
       order by b.id desc limit $1`,
      [limit]
    );
    res.json(rows.map((b) => ({
      id: b.id, ticket: b.ticket, client: b.client, items: b.items, stake: Number(b.stake), ret: Number(b.ret),
      status: b.status, createdAt: b.created_at, name: b.uname || '', phone: b.uphone || '',
    })));
  } catch (e) { next(e); }
});

/* 各场资金分布与庄家盈亏：主/平/客投注额、当前赔率、已结算实际盈亏或胜平负三种结果的理论盈亏 */
app.get('/api/admin/bet-summary', requireAdmin, async (req, res, next) => {
  try {
    /* scope=today：只统计北京时间当天开赛的场次，返回 {day, totals, matches} */
    const isToday = String(req.query.scope || '') === 'today';
    let day = null;
    if (isToday) {
      const d = await pool.query(`select to_char(now() at time zone 'Asia/Shanghai','YYYY-MM-DD') as d`);
      day = d.rows[0].d;
    }
    const { rows: bets } = await pool.query(
      isToday
        ? `select ticket, client, items, stake, ret, status from bets
           where created_at > now() - interval '5 days' order by id desc limit 8000`
        : `select ticket, client, items, stake, ret, status from bets
           where created_at > now() - interval '30 days' order by id desc limit 5000`
    );
    const mids = new Set();
    for (const b of bets) for (const it of b.items || []) if (it && it.mid) mids.add(String(it.mid));
    if (!mids.size) return res.json(isToday ? { day, totals: { stake: 0, settledStake: 0, paid: 0, profit: 0, pendingStake: 0, tickets: 0, settledBets: 0, matches: 0 }, matches: [] } : []);
    const { rows: ms } = await pool.query(
      isToday
        ? `select id, lg, h, a, day, time, st, sc_h, sc_a, odds from matches where id = any($1::text[]) and day = $2`
        : `select id, lg, h, a, day, time, st, sc_h, sc_a, odds from matches where id = any($1::text[])`,
      isToday ? [Array.from(mids), day] : [Array.from(mids)]
    );
    const map = new Map(ms.map((m) => [String(m.id), m]));
    const agg = new Map();
    const get = (id) => {
      if (!agg.has(id)) agg.set(id, { total: 0, h: 0, d: 0, a: 0, other: 0, settledStake: 0, settledPay: 0, settled: 0, tickets: new Set() });
      return agg.get(id);
    };
    for (const b of bets) {
      const items = b.items || [];
      if (!items.length) continue;
      const share = Number(b.stake) / items.length;
      const isSettled = b.status === 'won' || b.status === 'lost';
      for (const it of items) {
        const id = String(it.mid || '');
        if (!id || !map.has(id)) continue;
        const e = get(id);
        e.tickets.add(String(b.ticket));
        e.total += share;
        if (it.mk === '1x2' && ['h', 'd', 'a'].includes(it.pk)) e[it.pk] += share;
        else e.other += share;
        if (isSettled) {
          e.settledStake += share;
          e.settledPay += b.status === 'won' ? Number(b.ret) / items.length : 0;
          e.settled++;
        }
      }
    }
    const round = (n) => Math.round(n * 100) / 100;
    const out = [];
    for (const [id, e] of agg) {
      const m = map.get(id);
      if (!m) continue;
      const o = m.odds || {};
      const odds = { h: Number(o.h) || 0, d: Number(o.d) || 0, a: Number(o.a) || 0 };
      const pot = e.h + e.d + e.a;
      const sc = {};
      for (const k of ['h', 'd', 'a']) sc[k] = odds[k] > 0 ? round(pot - e[k] * odds[k]) : null;
      out.push({
        mid: id, lg: m.lg, h: m.h, a: m.a, day: m.day, time: m.time,
        st: m.st, scH: m.sc_h, scA: m.sc_a, odds,
        homeStake: round(e.h), drawStake: round(e.d), awayStake: round(e.a), otherStake: round(e.other),
        totalStake: round(e.total), ticketCount: e.tickets.size,
        actualProfit: e.settled ? round(e.settledStake - e.settledPay) : null,
        settledBets: e.settled,
        scenario: sc,
      });
    }
    out.sort((x, y) => String(x.day || '').localeCompare(String(y.day || '')) || String(x.time || '').localeCompare(String(y.time || '')));
    if (!isToday) return res.json(out);

    /* 今日合计：已结算盈亏 = 已结算投注 − 已派奖（正=庄家盈利，负=庄家亏损） */
    const totals = { stake: 0, settledStake: 0, paid: 0, profit: 0, pendingStake: 0, tickets: 0, settledBets: 0, matches: out.length };
    const seenTickets = new Set();
    for (const b of bets) {
      const items = b.items || [];
      if (!items.length || seenTickets.has(String(b.ticket))) continue;
      const hitCount = items.filter((it) => it && map.has(String(it.mid))).length;
      if (!hitCount) continue;
      seenTickets.add(String(b.ticket));
      const share = Number(b.stake) / items.length;
      totals.stake += share * hitCount;
      if (b.status === 'won' || b.status === 'lost') {
        totals.settledStake += share * hitCount;
        totals.settledBets += 1;
        totals.paid += b.status === 'won' ? Number(b.ret) / items.length * hitCount : 0;
      } else {
        totals.pendingStake += share * hitCount;
      }
    }
    totals.tickets = seenTickets.size;
    totals.profit = Math.round((totals.settledStake - totals.paid) * 100) / 100;
    for (const k of ['stake', 'settledStake', 'paid', 'pendingStake']) totals[k] = Math.round(totals[k] * 100) / 100;
    res.json({ day, totals, matches: out });
  } catch (e) { next(e); }
});

app.patch('/api/admin/bets/:id', requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!['pending', 'won', 'lost', 'void'].includes(status)) return res.status(400).json({ error: 'bad status' });
    const { rows } = await pool.query('select * from bets where id = $1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: '投注单不存在' });
    const bet = rows[0];
    const balance = await applyBetStatus(bet, status);
    res.json({ ok: true, balance });
  } catch (e) { next(e); }
});

/* ---------------- 用户管理 ---------------- */
app.get('/api/admin/users', requireAdmin, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const { rows } = await pool.query(
      `select u.uid, u.name, u.phone, u.balance, u.status, u.note, u.created_at, u.last_seen,
              coalesce(b.n,0)::int as bets, coalesce(b.stake,0)::numeric as stake,
              coalesce(b.ret,0)::numeric as ret, b.last_bet
       from users u
       left join (
         select client, count(*) as n, coalesce(sum(stake),0) as stake,
                coalesce(sum(ret),0) as ret, max(created_at) as last_bet
         from bets group by client
       ) b on b.client = u.uid
       where ($1 = '' or u.uid ilike '%'||$1||'%' or coalesce(u.name,'') ilike '%'||$1||'%' or coalesce(u.phone,'') ilike '%'||$1||'%')
       order by u.created_at desc limit 200`,
      [q]
    );
    res.json(rows.map((u) => ({
      uid: u.uid, name: u.name || '', phone: u.phone || '',
      balance: Number(u.balance), status: u.status, note: u.note || '',
      bets: u.bets, stake: Number(u.stake), ret: Number(u.ret),
      lastBet: u.last_bet, createdAt: u.created_at, lastSeen: u.last_seen,
    })));
  } catch (e) { next(e); }
});

app.post('/api/admin/users', requireAdmin, async (req, res, next) => {
  try {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    if (!name) return res.status(400).json({ error: '请填写用户昵称' });
    const uid = String(b.uid || '').trim().slice(0, 32) || 'U' + Date.now().toString(36).toUpperCase();
    const init = Number(b.balance) || 0;
    const { rows } = await pool.query('select uid from users where uid = $1', [uid]);
    if (rows.length) return res.status(400).json({ error: '该用户编号已存在' });
    await pool.query(
      'insert into users(uid,name,phone,balance,status,note) values($1,$2,$3,$4,$5,$6)',
      [uid, name, String(b.phone || '').slice(0, 20), init, b.status === 'banned' ? 'banned' : 'active', String(b.note || '').slice(0, 200)]
    );
    if (init > 0) await writeLedger(uid, 'recharge', init, init, null, '后台开户初始积分');
    res.json({ ok: true, uid });
  } catch (e) { next(e); }
});

app.patch('/api/admin/users/:uid', requireAdmin, async (req, res, next) => {
  try {
    const b = req.body || {};
    const fields = [];
    const values = [];
    const put = (k, v) => { values.push(v); fields.push(`${k} = $${values.length}`); };
    if (b.name !== undefined) put('name', String(b.name).slice(0, 40));
    if (b.phone !== undefined) put('phone', String(b.phone).slice(0, 20));
    if (b.status !== undefined) put('status', b.status === 'banned' ? 'banned' : 'active');
    if (b.note !== undefined) put('note', String(b.note).slice(0, 200));
    if (!fields.length) return res.status(400).json({ error: '没有需要更新的字段' });
    values.push(req.params.uid);
    const { rowCount } = await pool.query(`update users set ${fields.join(', ')} where uid = $${values.length}`, values);
    res.json({ ok: rowCount > 0 });
  } catch (e) { next(e); }
});

app.post('/api/admin/users/:uid/balance', requireAdmin, async (req, res, next) => {
  try {
    const b = req.body || {};
    const kind = ['recharge', 'withdraw', 'adjust'].includes(b.kind) ? b.kind : 'adjust';
    let amount = Number(b.amount) || 0;
    if (!amount) return res.status(400).json({ error: '请填写积分金额' });
    if (kind === 'recharge') amount = Math.abs(amount);
    if (kind === 'withdraw') amount = -Math.abs(amount);
    const { rows } = await pool.query('select uid from users where uid = $1', [req.params.uid]);
    if (!rows.length) return res.status(404).json({ error: '用户不存在' });
    const upd = await pool.query('update users set balance = balance + $2 where uid = $1 returning balance', [req.params.uid, amount]);
    const balance = Number(upd.rows[0].balance);
    await writeLedger(req.params.uid, kind, amount, balance, null, String(b.remark || '').slice(0, 200) || '后台手动调整');
    res.json({ ok: true, balance });
  } catch (e) { next(e); }
});

app.post('/api/admin/users/:uid/password', requireAdmin, async (req, res, next) => {
  try {
    const pwd = String((req.body || {}).password || '');
    if (pwd.length < 6) return res.status(400).json({ error: '新密码至少 6 位' });
    if (pwd.length > 64) return res.status(400).json({ error: '新密码不能超过 64 位' });
    const { rows } = await pool.query('select uid, username, phone from users where uid = $1', [req.params.uid]);
    if (!rows.length) return res.status(404).json({ error: '用户不存在' });
    const u = rows[0];
    /* 改密后清空会话编号，该用户其他设备上的登录立即失效，需用新密码重新登录 */
    await pool.query('update users set pass_hash = $2, sess = null where uid = $1', [req.params.uid, hashPassword(pwd)]);
    /* 后台手工开户的账号可能没有登录名：有手机号时用手机号作为登录账号，改完密码即可直接登录 */
    let username = String(u.username || '').trim();
    if (!username && String(u.phone || '').trim()) {
      const phone = String(u.phone).trim();
      try {
        const dup = await pool.query('select 1 from users where lower(username) = lower($1) and uid <> $2', [phone, req.params.uid]);
        if (!dup.rowCount) {
          await pool.query('update users set username = $2 where uid = $1', [req.params.uid, phone]);
          username = phone;
        }
      } catch (e) { /* 登录名写入失败不影响改密结果 */ }
    }
    res.json({ ok: true, uid: req.params.uid, username });
  } catch (e) { next(e); }
});

app.delete('/api/admin/users/:uid', requireAdmin, async (req, res, next) => {
  try {
    const { rowCount } = await pool.query('delete from users where uid = $1', [req.params.uid]);
    res.json({ ok: rowCount > 0 });
  } catch (e) { next(e); }
});

/* ---------------- 账单 / 流水 ---------------- */
app.get('/api/admin/ledger', requireAdmin, async (req, res, next) => {
  try {
    const limit = Math.min(200, Number(req.query.limit) || 60);
    const uid = String(req.query.uid || '').trim();
    const kind = String(req.query.kind || '').trim();
    const [items, sum] = await Promise.all([
      pool.query(
        `select l.id, l.uid, l.kind, l.amount, l.balance, l.ref, l.remark, l.created_at,
                coalesce(u.name,'') as name, coalesce(u.phone,'') as phone
         from ledger l left join users u on u.uid = l.uid
         where ($1 = '' or l.uid = $1) and ($2 = '' or l.kind = $2)
         order by l.id desc limit $3`,
        [uid, kind, limit]
      ),
      pool.query(
        `select
           coalesce(sum(amount) filter (where kind = 'recharge'),0)::numeric as recharge,
           coalesce(sum(-amount) filter (where kind = 'bet'),0)::numeric as bet,
           coalesce(sum(amount) filter (where kind in ('payout','refund')),0)::numeric as payout,
           coalesce(sum(-amount) filter (where kind = 'withdraw'),0)::numeric as withdraw,
           coalesce(sum(amount) filter (where kind = 'adjust'),0)::numeric as adjust,
           coalesce(sum(amount),0)::numeric as net,
           count(*)::int as total
         from ledger`
      ),
    ]);
    const s = sum.rows[0];
    res.json({
      items: items.rows.map((r) => ({
        id: r.id, uid: r.uid || '', name: r.name || '', phone: r.phone || '', kind: r.kind, amount: Number(r.amount),
        balance: r.balance === null ? null : Number(r.balance),
        ref: r.ref || '', remark: r.remark || '', createdAt: r.created_at,
      })),
      summary: {
        recharge: Number(s.recharge), bet: Number(s.bet), payout: Number(s.payout),
        withdraw: Number(s.withdraw), adjust: Number(s.adjust), net: Number(s.net), total: s.total,
      },
    });
  } catch (e) { next(e); }
});

app.get('/api/admin/ledger/:uid', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'select id, uid, kind, amount, balance, ref, remark, created_at from ledger where uid = $1 order by id desc limit 100',
      [req.params.uid]
    );
    res.json(rows.map((r) => ({
      id: r.id, uid: r.uid, kind: r.kind, amount: Number(r.amount),
      balance: r.balance === null ? null : Number(r.balance), ref: r.ref || '',
      remark: r.remark || '', createdAt: r.created_at,
    })));
  } catch (e) { next(e); }
});

/* ---------------- 真实赛事同步（The Odds API） ---------------- */
const feed = require('./feed');
const jcFeed = require('./jc');
const statsFeed = require('./stats');
const h2hFeed = require('./h2h');
let lastSync = null;
let syncing = false;

async function runSync(opts) {
  if (syncing) return { ok: false, error: '同步进行中，请稍后再试' };
  syncing = true;
  try {
    const reg = await sportsRegistry();
    const allSports = (reg && reg.sports) || [];
    const byLg = new Map(allSports.map((s) => [s.lg, s]));
    const fullMarkets = !!(opts && opts.fullMarkets);
    // 日常同步按天轮换市场；北京 16:00 的每日全量同步把主联赛三个市场一次拉齐
    const MARKETS = ['h2h', 'spreads', 'totals'];
    const cycle = Number(((await getSetting('odds_cycle')) || {}).n || 0);
    const dayMarket = MARKETS[cycle % MARKETS.length];
    if (!fullMarkets) await setSetting('odds_cycle', { n: cycle + 1, last: dayMarket });
    const main = feed.SPORTS.filter((s) => MAIN_SPORTS.includes(s.lg))
      .map((s) => Object.assign({}, s, { markets: fullMarkets ? 'h2h,spreads,totals' : dayMarket }));
    // 额外联赛：只拉胜负（1 额度/个），先排欧冠、亚冠、世界杯，其余按游标轮转
    const priority = ['UCL', 'ASIA', 'WORLDCUP'];
    let extras = allSports.filter((s) => !MAIN_SPORTS.includes(s.lg));
    extras.sort((a, b) => {
      const ia = priority.indexOf(a.lg);
      const ib = priority.indexOf(b.lg);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    const budget = await oddsBudget(MAIN_SPORTS.length);
    const lastRemain = Number(((await getSetting('sync_last')) || {}).remaining || 999);
    let extraBudget = Math.max(0, budget.left - MAIN_SPORTS.length);
    if (lastRemain < 25) extraBudget = 0; // 额度快用完时只保主联赛，避免整次同步失败
    extraBudget = Math.min(extraBudget, fullMarkets ? 1 : 4); // 全量三市场 15 额度 + 1 个额外联赛，控制在每日 16 额度
    if (opts && Number(opts.extras) >= 0) extraBudget = Math.min(extraBudget, Number(opts.extras));
    const cur = Number(((await getSetting('extra_cursor')) || {}).n || 0);
    let plan = main.slice();
    if (extraBudget > 0 && extras.length) {
      const start = cur % extras.length;
      const picked = [];
      for (let i = 0; i < extras.length && picked.length < extraBudget; i += 1) {
        const s = extras[(start + i) % extras.length];
        if (!s || !s.sport) continue;
        if (plan.some((p) => p.lg === s.lg)) continue;
        picked.push(Object.assign({}, s, { markets: 'h2h' }));
      }
      plan = plan.concat(picked);
      await setSetting('extra_cursor', { n: (start + picked.length) % Math.max(1, extras.length) });
    }
    if (opts && Array.isArray(opts.sports) && opts.sports.length) {
      // 后台手动指定联赛时，只同步指定这些（主联赛带当天市场，其余带胜负）
      const want = opts.sports;
      plan = allSports.filter((s) => want.includes(s.lg)).map((s) => Object.assign({}, s, {
        markets: MAIN_SPORTS.includes(s.lg) ? (fullMarkets ? 'h2h,spreads,totals' : dayMarket) : 'h2h',
      }));
      for (const s of feed.SPORTS) {
        if (want.includes(s.lg) && !plan.some((p) => p.lg === s.lg)) {
          plan.push(Object.assign({}, s, { markets: MAIN_SPORTS.includes(s.lg) ? (fullMarkets ? 'h2h,spreads,totals' : dayMarket) : 'h2h' }));
        }
      }
    }
    const summary = await feed.syncFixtures(pool, Object.assign({ apiKey: ODDS_API_KEY }, opts || {}, { plan }));
    lastSync = summary;
    if (summary && summary.ok) {
      await chargeOdds(summary.creditUsed || 15);
      // 凡是本次出现的联赛，全部登记名字，前端标签自动多出来
      const labels = (await getSetting('lg_labels')) || {};
      for (const s of (summary.sports || [])) {
        if (!s || !s.lg) continue;
        const info = feed.lgLabel(s.lg, s.title);
        labels[s.lg] = info;
        if (byLg.has(s.lg) && byLg.get(s.lg).title) labels[s.lg].en = byLg.get(s.lg).title;
      }
      await setSetting('lg_labels', labels);
      await setSetting('sync_last', summary);
      const miss = await pool.query("select count(*) c from teams t where (t.logo is null or t.logo='') and exists(select 1 from matches m where m.h=t.id or m.a=t.id)");
      if (Number(miss.rows[0].c) > 0) {
        apiFootballKey().then((key) => key && feed.fillLogoBySearch(pool, { apiKey: key, limit: 5 })).catch(() => {});
      }
    }
    return summary;
  } finally {
    syncing = false;
  }
}

/* 自动比分回写 + 自动派奖：比赛结束约 95 分钟后，抓真实比分写库，再跑结算 */
let resultsRunning = false;

/* 比分服务 Key：优先环境变量，其次数据库 settings（这样不用改 Render 后台也能启用） */
async function apiFootballKey() {
  if (API_FOOTBALL_KEY) return API_FOOTBALL_KEY;
  const v = await getSetting('api_football_key');
  return (v && v.key) ? String(v.key) : '';
}

async function runResultsSync(force) {
  if (resultsRunning) return { ok: false, error: '结算同步进行中' };
  const key = await apiFootballKey();
  resultsRunning = true;
  try {
    // 主用 ESPN 免 Key 比分板；api-football 作为补充（Key 可用时再跑）
    const espn = await feed.syncResultsEspn(pool, {});
    let summary = espn;
    if (key) {
      try {
        const af = await feed.syncResults(pool, { apiKey: key });
        if (af.updated && af.updated.length) {
          summary = Object.assign({}, espn, {
            updated: (espn.updated || []).concat(af.updated),
            requests: (espn.requests || 0) + (af.requests || 0),
          });
        }
      } catch (e) { /* 补充源失败不影响 ESPN 结果 */ }
    }
    if (summary && summary.ok) {
      let settle = null;
      if (summary.updated && summary.updated.length) {
        settle = await settlePendingBets();
        summary.settle = settle;
      }
      summary.checkedAt = new Date().toISOString();
      await pool.query(
        "insert into settings(key,value) values('results_last',$1) on conflict (key) do update set value = excluded.value",
        [summary]
      );
      console.log('[results]', summary.updated ? summary.updated.length : 0, '场回写', settle ? JSON.stringify(settle).slice(0, 200) : '');
    } else if (summary && summary.ok === false && force) {
      console.error('[results]', summary.error);
    }
    return summary;
  } catch (e) {
    console.error('[results]', e.message);
    return { ok: false, error: e.message };
  } finally { resultsRunning = false; }
}

/* 有人访问时触发：45 分钟内不重复查（api-football 免费 100 次/天，一次最多 2 次请求） */
async function maybeSyncResults() {
  if (resultsRunning) return;
  try {
    const last = await getSetting('results_last');
    const ms = last && last.checkedAt ? new Date(last.checkedAt).getTime() : 0;
    if (Date.now() - ms < 10 * 60 * 1000) return;
    runResultsSync().catch(() => {});
  } catch (e) { /* 忽略 */ }
}

/* 队徽回填：每 7 天自动跑一次，保证每天同步进来的新球队也有徽章 */
let logosRunning = false;

async function runLogoBackfill(force) {
  if (logosRunning) return { ok: false, error: '队徽同步进行中' };
  const key = await apiFootballKey();
  if (!key) return { ok: false, error: '未配置比分服务 Key' };
  logosRunning = true;
  try {
    const summary = await feed.syncTeamLogos(pool, { apiKey: key });
    if (summary && summary.ok) {
      // 剩下的零星球队（升班马/国字号）用搜索接口慢慢补齐，每次最多 12 次请求，避免打爆免费额度
      const fill = await feed.fillLogoBySearch(pool, { apiKey: key, limit: 12 });
      summary.search = fill;
      await pool.query(
        "insert into settings(key,value) values('logos_last',$1) on conflict (key) do update set value = excluded.value",
        [summary]
      );
      const left = await pool.query("select count(*) c from teams where logo is null or logo = ''");
      summary.noLogo = Number(left.rows[0].c);
      console.log('[logos]', summary.updated, '支回填，仍缺', summary.noLogo);
    }
    return summary;
  } catch (e) {
    return { ok: false, error: e.message };
  } finally { logosRunning = false; }
}

async function maybeSyncLogos() {
  if (logosRunning) return;
  if (!(await apiFootballKey())) return;
  try {
    const last = await getSetting('logos_last');
    const ms = last && last.time ? new Date(last.time).getTime() : 0;
    if (Date.now() - ms < 7 * 24 * 60 * 60 * 1000) return;
    runLogoBackfill().catch(() => {});
  } catch (e) { /* 忽略 */ }
}

/* 外部定时器用（免费方案：cron-job.org 每天打一次） */
app.get('/api/cron/sync', async (req, res, next) => {
  try {
    if (String(req.query.token || '') !== SYNC_TOKEN) return res.status(403).json({ error: 'token invalid' });
    const summary = await runSync();
    res.json(summary);
  } catch (e) { next(e); }
});

app.get('/api/admin/sync', requireAdmin, async (req, res, next) => {
  try {
    const r = await pool.query("select value from settings where key = 'sync_last'");
    res.json({ configured: !!ODDS_API_KEY, last: r.rows[0] ? r.rows[0].value : null });
  } catch (e) { next(e); }
});

app.get('/api/admin/results', requireAdmin, async (req, res, next) => {
  try {
    const r = await pool.query("select value from settings where key = 'results_last'");
    res.json({ configured: !!(await apiFootballKey()), last: r.rows[0] ? r.rows[0].value : null });
  } catch (e) { next(e); }
});

app.get('/api/admin/jc', requireAdmin, async (req, res, next) => {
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

app.get('/api/admin/stats', requireAdmin, async (req, res, next) => {
  try {
    const r = await pool.query("select value from settings where key = 'stats_last'");
    res.json({ last: r.rows[0] ? r.rows[0].value : null });
  } catch (e) { next(e); }
});

app.post('/api/admin/stats', requireAdmin, async (req, res, next) => {
  try {
    const summary = await runStats();
    res.json(summary);
  } catch (e) { next(e); }
});

app.post('/api/admin/results', requireAdmin, async (req, res, next) => {
  try {
    const summary = await runResultsSync(true);
    res.json(summary);
  } catch (e) { next(e); }
});

app.post('/api/admin/logos', requireAdmin, async (req, res, next) => {
  try {
    const summary = await runLogoBackfill(true);
    res.json(summary);
  } catch (e) { next(e); }
});

app.post('/api/admin/sync', requireAdmin, async (req, res, next) => {
  try {
    if (!ODDS_API_KEY) return res.status(400).json({ error: '未配置 ODDS_API_KEY，请先在部署平台添加该环境变量' });
    const summary = await runSync((req.body || {}));
    res.json(summary);
  } catch (e) { next(e); }
});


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
async function maybeSyncJcResults(gapMs) {
  if (jcResRunning) return false;
  try {
    const last = await getSetting('jc_results_last');
    const ms = last && last.time ? new Date(last.time).getTime() : 0;
    if (Date.now() - ms < (gapMs || 20 * 60 * 1000)) return false;
    runJcResults().catch(() => {});
    return true;
  } catch (e) { return false; }
}

let statsRunning = false;
async function runStats() {
  if (statsRunning) return { ok: false, error: '数据榜同步正在进行中' };
  statsRunning = true;
  try {
    const { rows } = await pool.query("select ab, en, cn from teams where ab is not null and ab <> ''");
    const cnMap = {};
    for (const r of rows) {
      cnMap[String(r.ab).toUpperCase()] = r.cn;
      if (r.en) cnMap['N:' + String(r.en).trim().toLowerCase()] = r.cn;
    }
    const data = await statsFeed.syncAll(cnMap);
    await setSetting('stats_cache', data);
    await setSetting('stats_last', { time: new Date().toISOString(), leagues: data.leagues.length, errors: (data.errors || []).slice(0, 5) });
    return { ok: true, leagues: data.leagues.length, errors: data.errors || [] };
  } catch (e) {
    return { ok: false, error: e.message };
  } finally { statsRunning = false; }
}
async function maybeSyncStats() {
  if (statsRunning) return;
  try {
    const last = await getSetting('stats_last');
    const ms = last && last.time ? new Date(last.time).getTime() : 0;
    if (Date.now() - ms < 6 * 60 * 60 * 1000) return;
    runStats().catch(() => {});
  } catch (e) { /* 忽略 */ }
}

/* ---------------- 静态资源 ---------------- */
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'admin.html')));
app.use(express.static(path.join(__dirname, '..', 'public'), {
  maxAge: '1h',
  extensions: ['html'],
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  },
}));

app.use((err, req, res, next) => {
  console.error('[error]', err);
  res.status(500).json({ error: 'server error' });
});

ensureSchema()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => console.log('[server] listening on ' + PORT));
    if (ODDS_API_KEY) {
      // 启动后先同步一次，之后按 SYNC_INTERVAL_HOURS（默认 24 小时）自动同步
      setTimeout(() => { runSync().then((s) => console.log('[sync]', s && (s.ok ? 'ok' : s.error))).catch((e) => console.error('[sync]', e.message)); }, 5000);
      setInterval(() => { runSync().catch((e) => console.error('[sync]', e.message)); }, Math.max(60 * 60 * 1000, SYNC_INTERVAL_MS));
    } else {
      console.log('[sync] ODDS_API_KEY 未配置，真实赛事同步未启用');
    }
  })
  .catch((e) => {
    console.error('[fatal] schema init failed', e);
    process.exit(1);
  });
