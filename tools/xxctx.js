const UA='Mozilla/5.0';
(async()=>{
 const t=await (await fetch('https://xx.spftll.cn/js/app.abbbb91e.js',{headers:{'User-Agent':UA}})).text();
 for(const kw of ['dataservice.haoyun666.cn','GetMatchs','GetMatchsResult']){
   console.log('=== '+kw);
   let i=0; for(let k=0;k<3;k++){ const p=t.indexOf(kw,i); if(p<0) break; console.log('...'+t.slice(Math.max(0,p-260),p+260).replace(/\n/g,' ')); i=p+1; }
 }
})();
