const { Client } = require('pg');
(async () => { const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } }); await c.connect();
 await c.query("alter table matches add column if not exists ht_h int");
 await c.query("alter table matches add column if not exists ht_a int");
 console.log('cols ok'); await c.end(); })();
