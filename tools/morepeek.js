(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Referer':'https://xx.spftll.cn/'};
 const j=await fetch('https://slb.haoyun999.cn/api/Game/GetMoreSpInfo?matchId=3068903',{headers:h}).then(r=>r.json());
 const d=j.data||j;
 console.log(Object.keys(d).join(','));
 console.log(JSON.stringify(d).slice(0,800));
})();
