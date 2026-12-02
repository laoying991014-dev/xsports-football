(async()=>{
 const r=await fetch('https://slb.haoyun999.cn/api/Game/GetSimpleMatchsAll',{headers:{'User-Agent':'Mozilla/5.0','Referer':'https://xx.spftll.cn/'}});
 const j=await r.json();
 console.log('code',j.code,'info',j.info,'groups',j.data&&j.data.length);
 const g=j.data[0]; console.log('group keys',Object.keys(g));
 console.log('matches',g.list.length);
 const m=g.list[0];
 console.log(JSON.stringify(m,null,1).slice(0,3000));
})();
