const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const url='https://media.api-sports.io/football/teams/65.png';
 const r=await fetch(url,{method:'GET'}); console.log('img',r.status,r.headers.get('content-type'));
 await p.query('update teams set logo=$1 where id=$2',[url,'NFO']);
 const u=await p.query("select distinct t.id,t.cn,t.logo from matches m join teams t on t.id in (m.h,m.a) where t.logo is null or t.logo=''");
 console.log('in-use missing',u.rows);
 const c=await p.query("select count(*) total, count(nullif(logo,'')) ok from teams"); console.log(c.rows[0]);
 const d=await p.query("select id, logo from teams where logo is null or logo=''"); console.log('rest',d.rows.map(x=>x.id).join(','));
 await p.end();
})();
