(async()=>{
 const h={'User-Agent':'Mozilla/5.0','Referer':'https://xx.spftll.cn/','Accept':'application/json'};
 const out=[];
 async function one(id){
  try{
   const r=await fetch('https://dataservice.haoyun666.cn/api/matchextend/getcuprank?leagueId='+id,{headers:h});
   if(r.status!==200) return;
   const j=await r.json();
   const d=j.data||[];
   if(d.length){ out.push({id,season:d[0].season,n:d.length,grp:d[0].groupCn,teams:d.slice(0,6).map(x=>x.teamNameChs)}); }
  }catch(e){}
 }
 for(let i=1;i<=120;i+=10){ await Promise.all(Array.from({length:10},(_,k)=>one(i+k))); }
 out.sort((a,b)=>a.id-b.id);
 out.forEach(o=>console.log(o.id,o.season,o.n,o.grp,o.teams.join('/')));
})();
