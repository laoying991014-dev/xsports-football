(async()=>{
 const j=await (await fetch('https://slb.haoyun999.cn/api/match/GetList',{headers:{'User-Agent':'Mozilla/5.0'}})).json();
 console.log('code',j.code,'groups',j.data.length);
 const g=j.data[0]; console.log('group keys',Object.keys(g),'saleDate',g.saleDate,'n',g.matchList.length);
 const m=g.matchList[0]; console.log(JSON.stringify(m,null,1).slice(0,1200));
 const last=j.data[j.data.length-1]; console.log('last saleDate',last.saleDate,'n',last.matchList.length);
 console.log('sample score fields',Object.keys(m).filter(k=>/score|Score|goal|Goal|result|Result/i.test(k)));
})();
