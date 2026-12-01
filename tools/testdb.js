const { Client } = require('pg');

const pass = encodeURIComponent('Xsp2026!Fb#Nb9q');
const ref = 'vxknvyeqhpakvjjdbjwj';
const candidates = [
  `postgresql://postgres.${ref}:${pass}@aws-0-ap-northeast-1.pooler.supabase.com:5432/postgres`,
  `postgresql://postgres.${ref}:${pass}@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres`,
  `postgresql://postgres.${ref}:${pass}@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres`,
  `postgresql://postgres:${pass}@db.${ref}.supabase.co:5432/postgres`,
];

(async () => {
  for (const url of candidates) {
    const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 8000 });
    try {
      await c.connect();
      const r = await c.query('select current_database() db, version() v');
      console.log('OK', url.replace(pass, '***'));
      console.log(r.rows[0].db, r.rows[0].v.slice(0, 40));
      await c.end();
      break;
    } catch (e) {
      console.log('FAIL', url.replace(pass, '***'), '->', e.message.slice(0, 80));
    }
  }
})();
