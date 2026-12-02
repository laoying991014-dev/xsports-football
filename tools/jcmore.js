(async()=>{
 const j=await (await fetch('https://slb.haoyun999.cn/api/Game/GetMoreSpInfo?matchId=3068903',{headers:{'User-Agent':'Mozilla/5.0'}})).json();
 console.log(JSON.stringify(j.data,null,1));
})();
