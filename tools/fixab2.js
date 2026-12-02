const {Pool}=require('pg');
const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
(async()=>{
 const q=async(en,ab)=>{const r=await p.query('update teams set ab=$1 where en=$2',[ab,en]); console.log(en,'->',ab,r.rowCount);};
 for(const [en,ab] of [['Eintracht Frankfurt','SGE'],['Werder Bremen','SVW'],['St Pauli','STP'],['Le Havre','HAC'],['St Etienne','STE'],['Shanghai Port','SHP'],['Shanghai Shenhua','SHS'],['Shandong Taishan','SDT'],['Spain','SPN'],['Switzerland','SUI'],['Serbia','SRB']]) await q(en,ab);
 await q('Leeds United','LEE'); await q('Le Mans FC','LEM');
 const r=await p.query("select ab,count(*) c from teams group by ab having count(*)>1");
 console.log('dup ab',r.rows);
 await p.end();
})();
