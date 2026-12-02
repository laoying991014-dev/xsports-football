const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const d=new Date(Date.now()+390*60*1000).toISOString().slice(0,10);
 await p.query("insert into settings(key,value) values('odds_day',$1) on conflict (key) do update set value=excluded.value",[{d,used:0}]);
 console.log('ledger reset used=0');
 await p.end();
})();
