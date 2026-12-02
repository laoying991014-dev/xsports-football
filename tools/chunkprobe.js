(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Referer':'https://xx.spftll.cn/'};
 for(const u of ['https://xx.spftll.cn/js/chunk-2a3c62e8.js','https://xx.spftll.cn/js/chunk-2a3c62e8.abbbb91e.js']){
  const r=await fetch(u,{headers:h}); const t=await r.text(); console.log(u,r.status,t.length,t.slice(0,60));
 }
})();
