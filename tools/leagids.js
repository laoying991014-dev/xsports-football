(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Referer':'https://xx.spftll.cn/'};
 const r=await fetch('https://slb.haoyun999.cn/api/Game/GetSinglePassMatchs',{headers:h});
 const j=await r.json();
 const arr=(j.data&&(j.data.matchList||j.data.list||j.data))||[];
 console.log('type',Array.isArray(arr),arr.length);
 console.log(Object.keys(arr[0]||{}).join(','));
 console.log(JSON.stringify(arr.slice(0,3),null,0).slice(0,1200));
})();
