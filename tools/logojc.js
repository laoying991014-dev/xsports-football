const { Client } = require('pg');
const feed = require('../src/feed');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const { rows } = await c.query("select value from settings where key='api_football_key'");
  const key = (rows[0] && rows[0].value && rows[0].value.key) || '';
  const r = await feed.fillLogoBySearch(c, { apiKey: key, limit: 6 });
  console.log(JSON.stringify(r));
  await c.end();
})();
