const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const uid='U721321411';
 await p.query('delete from bets where client=$1',[uid]);
 await p.query('delete from ledger where uid=$1',[uid]);
 await p.query('delete from users where uid=$1',[uid]);
 const u=await p.query('select uid,name,balance from users order by uid');
 console.log('users left',u.rows);
 const c=await p.query('select count(*) c from matches'); console.log('matches',c.rows[0].c);
 await p.end();
})();
