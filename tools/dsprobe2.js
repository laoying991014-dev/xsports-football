const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
(async()=>{
 const base='https://dataservice.haoyun666.cn';
 const urls=[
  base+'/api/Game/GetMatchs',
  base+'/api/Game/GetSimpleMatchsAll',
  base+'/api/dataapi/Game/GetMatchs',
  base+'/dataapi/Game/GetMatchs',
 ];
 for(const u of urls){
  try{ const r=await fetch(u,{headers:{'User-Agent':UA,'Referer':'https://xx.spftll.cn/','Origin':'https://xx.spftll.cn'}});
   const t=await r.text(); console.log('>>',u,r.status,t.length); console.log(t.slice(0,400).replace(/\n/g,' '));
  }catch(e){console.log('ERR',u,e.message);}
 }
})();
