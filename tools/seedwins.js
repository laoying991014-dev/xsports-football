const base='http://127.0.0.1:8099';
const {Pool}=require('pg');
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const reg=await fetch(base+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'0988001400',password:'test1234',nickname:'王炸2'})});
 const j=await reg.json();
 const uid=j.user.uid;
 console.log('user',uid);
 const al=await fetch(base+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'admin888'})});
 const ack=(al.headers.get('set-cookie')||'').split(';')[0];
 await fetch(base+'/api/admin/users/'+uid+'/balance',{method:'POST',headers:{'Content-Type':'application/json',cookie:ack},body:JSON.stringify({kind:'recharge',amount:8000})});
 const rows=[
  {ticket:'TY20261201-9001',items:[{mk:'1x2',pk:'a',mid:'m18',od:3.4}],stake:1000,ret:3400},
  {ticket:'TY20261201-9002',items:[{mk:'1x2',pk:'h',mid:'m10',od:1.65},{mk:'1x2',pk:'a',mid:'m03',od:2.55}],stake:2000,ret:8415},
 ];
 for(const r of rows){
  await pool.query("insert into bets(ticket,client,items,stake,ret,status) values($1,$2,$3,$4,$5,'won')",[r.ticket,uid,JSON.stringify(r.items),r.stake,r.ret]);
  const u=await pool.query('update users set balance=balance+$2 where uid=$1 returning balance',[uid,r.ret]);
  await pool.query("insert into ledger(uid,kind,amount,balance,ref,remark) values($1,'payout',$2,$3,$4,'中奖派发')",[uid,r.ret,u.rows[0].balance,r.ticket]);
 }
 console.log('seeded');
 await pool.end();
})();
