const { Client } = require('pg');
(async()=>{
 const c=new Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}}); await c.connect();
 const r=await c.query("select key, length(value::text) len, left(value::text,300) v from settings where key in ('leagues','stats_last','stats_cache')");
 console.log(r.rows);
 await c.end();
})();
