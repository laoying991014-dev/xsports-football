const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 await p.query("insert into settings(key,value) values('api_football_key',$1) on conflict (key) do update set value=excluded.value",[{key:'46218030426ea4f7b6dda5b7e80f79f6'}]);
 console.log((await p.query("select key from settings where key='api_football_key'")).rows);
 await p.end();
})();
