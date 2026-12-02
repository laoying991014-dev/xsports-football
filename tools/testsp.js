const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
(async()=>{
  const tests=[
   'https://webapi.sporttery.cn/gateway/jc/football/getMatchListV1.qry?matchPage=1&matchBeginDate=2026-12-02&matchEndDate=2026-12-02&isFix=0&pcOrWap=1',
   'https://webapi.sporttery.cn/gateway/jc/football/getMatchCalculatorV1.qry?poolCode=hhad,had&channel=c',
  ];
  for(const u of tests){
    try{
      const r=await fetch(u,{headers:{'User-Agent':UA,'Referer':'https://www.sporttery.cn/','Accept':'application/json'}});
      const t=await r.text();
      console.log('URL',u,'status',r.status,'len',t.length);
      console.log(t.slice(0,400).replace(/\n/g,' '));
      console.log('---');
    }catch(e){console.log('ERR',u,e.message);}
  }
})();
