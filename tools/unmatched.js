const { Client } = require('pg');
(async()=>{const c=new Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});await c.connect();
const r=await c.query("select value from settings where key='stats_cache'"); const d=r.rows[0].value;
for(const lg of d.leagues){ const un=lg.table.filter(x=>!/[\u4e00-\u9fa5]/.test(x.team)); console.log(lg.k, un.map(x=>x.ab+'='+x.team).join(' | ')); }
await c.end();})();
