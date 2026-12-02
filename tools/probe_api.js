(async()=>{
 const paths=['/Game/GetMatchs','/slbapi/Game/GetSimpleMatchsAll','/Game/GetSinglePassMatchs','/Game/GetMatchsResult'];
 for(const p of paths){
  for(const m of ['GET','POST']){
   try{
    const r=await fetch('https://xx.spftll.cn'+p,{method:m,headers:{'Content-Type':'application/json','User-Agent':'Mozilla/5.0','Referer':'https://xx.spftll.cn/'},body:m==='POST'?'{}':undefined});
    const t=await r.text();
    console.log('==',m,p,r.status,'len',t.length, t.slice(0,300).replace(/\n/g,' '));
   }catch(e){console.log('ERR',m,p,e.message)}
  }
 }
})();
