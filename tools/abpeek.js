const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 console.log((await p.query("select id,cn,en,ab from teams where cn in ('沙尔克04','汉堡','帕德博恩','埃尔弗斯贝格','利兹联','科隆','桑德兰','赫尔城') order by cn")).rows);
 await p.end();
})();
