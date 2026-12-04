/* 每日数据库备份：把核心表导出为 gzip JSON，保留最近 30 份 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { Pool } = require('pg');

const OUT_DIR = process.env.BACKUP_DIR || 'C:\\Users\\Administrator\\Doubao\\backups\\xsports';
const KEEP = Number(process.env.BACKUP_KEEP || 30);
const TABLES = ['users', 'matches', 'bets', 'ledger', 'settings', 'teams', 'news', 'follows'];

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
  try {
    const dump = { createdAt: new Date().toISOString(), tables: {} };
    for (const t of TABLES) {
      try {
        const { rows } = await pool.query(`select * from ${t}`);
        dump.tables[t] = rows;
      } catch (e) {
        dump.tables[t] = { error: e.message };
      }
    }
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
    const file = path.join(OUT_DIR, `xsports-${stamp}.json.gz`);
    fs.writeFileSync(file, zlib.gzipSync(Buffer.from(JSON.stringify(dump), 'utf8')));
    const counts = Object.entries(dump.tables)
      .map(([k, v]) => `${k}:${Array.isArray(v) ? v.length : 'ERR'}`)
      .join(' ');

    // 清理旧备份
    const files = fs.readdirSync(OUT_DIR).filter((f) => /^xsports-.*\.json\.gz$/.test(f)).sort();
    while (files.length > KEEP) {
      const old = files.shift();
      fs.unlinkSync(path.join(OUT_DIR, old));
    }
    fs.writeFileSync(path.join(OUT_DIR, 'last-backup.txt'), `${dump.createdAt}\n${file}\n${counts}\n`, 'utf8');
    console.log('backup ok', file, counts);
  } finally {
    await pool.end();
  }
})().catch((e) => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, 'last-error.txt'), `${new Date().toISOString()}\n${e.stack}\n`, 'utf8');
  console.error('backup failed:', e.message);
  process.exit(1);
});
