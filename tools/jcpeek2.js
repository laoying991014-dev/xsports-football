(async()=>{
 const base='https://slb.haoyun999.cn/api';
 for(const p of ['/Game/GetMatchs','/Game/GetSinglePassMatchs']){
  const j=await (await fetch(base+p,{headers:{'User-Agent':'Mozilla/5.0'}})).json();
  console.log('=== '+p);
  const it=Array.isArray(j.data)?j.data[0]:j.data.list[0];
  console.log(JSON.stringify(it,null,1).slice(0,2500));
 }
})();
