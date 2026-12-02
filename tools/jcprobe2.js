(async()=>{
 const base='https://slb.haoyun999.cn/api';
 const urls=['/Game/GetMatchs','/Game/GetSinglePassMatchs','/Game/GetTraditionaMatchs','/Game/GetMatchsResult','/match/GetList'];
 for(const p of urls){
  try{const r=await fetch(base+p,{headers:{'User-Agent':'Mozilla/5.0','Referer':'https://xx.spftll.cn/'}});const t=await r.text();console.log('>>',p,r.status,t.length,t.slice(0,300).replace(/\n/g,' '));}catch(e){console.log('ERR',p,e.message);}
 }
})();
