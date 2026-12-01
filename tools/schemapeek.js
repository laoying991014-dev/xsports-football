const {Pool}=require('pg');
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 for(const t of ['matches','bets']){
  const {rows}=await pool.query("select column_name,data_type from information_schema.columns where table_name=$1 order by ordinal_position",[t]);
  console.log(t, rows.map(r=>r.column_name+':'+r.data_type).join(', '));
 }
 const m=await pool.query('select * from matches order by id limit 2');
 console.log(JSON.stringify(m.rows,null,1).slice(0,900));
 const b=await pool.query('select * from bets limit 2');
 console.log(JSON.stringify(b.rows,null,1).slice(0,700));
 await pool.end();
})();
