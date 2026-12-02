const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
(async()=>{
 const urls=[
  'https://dataservice.haoyun666.cn/Game/GetMatchs',
  'https://dataservice.haoyun666.cn/Game/GetMatchs?gameCode=JCZQ',
  'https://dataservice.haoyun666.cn/Game/GetMatchs?matchType=JCZQ&pageIndex=1&pageSize=20',
  'https://dataservice.haoyun666.cn/Game/GetMatchsResult',
 ];
 for(const u of urls){
  try{ const r=await fetch(u,{headers:{'User-Agent':UA,'Referer':'https://xx.spftll.cn/','Origin':'https://xx.spftll.cn'}});
   const t=await r.text(); console.log('>>',u,r.status,t.length); console.log(t.slice(0,300).replace(/\n/g,' '));
  }catch(e){console.log('ERR',u,e.message);}
 }
})();
