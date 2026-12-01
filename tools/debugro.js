const {Pool}=require('pg');
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const {rows}=await pool.query('select id, odds from matches where id = any($1::text[])',[['m10']]);
 console.log(rows.length, JSON.stringify(rows[0]&&rows[0].odds));
 console.log('ou typeof', typeof rows[0].odds.ou, Array.isArray(rows[0].odds.ou));
 await pool.end();
})();
