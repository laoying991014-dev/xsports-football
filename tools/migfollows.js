const { Client } = require('pg');
(async()=>{
  const c=new Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
  await c.connect();
  await c.query('create table if not exists follows(uid text not null, mid text not null, created_at timestamptz default now(), primary key(uid,mid))');
  const r=await c.query("select count(*) n from follows");
  console.log('follows table ok rows',r.rows[0].n);
  await c.end();
})();
