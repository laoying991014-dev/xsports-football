const { Client } = require('pg');
(async()=>{const c=new Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});await c.connect();
const r=await c.query("select id,ab,en,cn from teams where ab in ('MCI','ARS','BHA') or cn like '%曼%' limit 10"); console.log(r.rows); await c.end();})();
