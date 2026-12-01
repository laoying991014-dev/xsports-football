const {Pool}=require('pg');
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const u=await pool.query("select uid,name,phone,balance from users order by uid");
 console.log('users',JSON.stringify(u.rows));
 const b=await pool.query("select ticket,client,status,stake,ret from bets order by id");
 console.log(b.rows.map(r=>[r.ticket,r.client,r.status,r.stake,r.ret].join(' ')).join('\n'));
 await pool.end();
})();
