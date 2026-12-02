(async()=>{
 const base='https://slb.haoyun999.cn/api';
 const urls=['/Game/GetMoreSpInfo?matchId=3068903','/Game/GetMoreSpInfo?matchGuid=62c8a4bc-1627-479a-bc54-b50800111846','/Game/GetMatchsResult?date=2026-12-01','/Game/GetMatchsResult?matchDate=2026-12-01'];
 for(const p of urls){
  try{const r=await fetch(base+p,{headers:{'User-Agent':'Mozilla/5.0'}});const t=await r.text();console.log('>>',p,r.status,t.length);console.log(t.slice(0,500).replace(/\n/g,' '));}catch(e){console.log('ERR',p,e.message);}
 }
})();
