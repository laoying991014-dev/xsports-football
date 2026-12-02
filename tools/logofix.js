const { Pool } = require('pg');
const p = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  try {
    await p.query("update teams set logo = 'https://media.api-sports.io/football/teams/50.png' where id = 'MCI'");
    await p.query("update teams set logo = 'https://media.api-sports.io/football/teams/33.png' where id = 'MUN'");
    const r = await p.query("select id, cn, logo from teams where id in ('MCI','MUN')");
    console.log(JSON.stringify(r.rows));
  } catch (e) {
    console.log('ERR', e.message);
  } finally {
    await p.end();
  }
})();
