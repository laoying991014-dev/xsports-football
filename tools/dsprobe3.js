const dns=require('dns');
(async()=>{
 for(const h of ['webapi.sporttery.cn','dataservice.haoyun666.cn','slb.haoyun999.cn','xx.spftll.cn']){
  try{ const a=await dns.promises.lookup(h); console.log(h,a.address);}catch(e){console.log(h,'DNS ERR',e.code);}
 }
 const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
 for(const u of ['https://webapi.sporttery.cn/gateway/jc/football/getMatchListV1.qry?matchPage=1&matchBeginDate=2026-12-02&matchEndDate=2026-12-02&isFix=0&pcOrWap=1','https://slb.haoyun999.cn/api/Game/GetSimpleMatchsAll']){
  try{const r=await fetch(u,{headers:{'User-Agent':UA,'Referer':'https://www.sporttery.cn/'}});const t=await r.text();console.log('>>',u,r.status,t.length,t.slice(0,250).replace(/\n/g,' '));}catch(e){console.log('ERR',u,e.cause&&e.cause.code,e.message);}
 }
})();
