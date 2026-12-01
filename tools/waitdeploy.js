const base='https://xsports-football.onrender.com';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 for(let i=0;i<30;i++){
  try{
   const b=await fetch(base+'/api/bootstrap?cb='+Date.now()).then(r=>r.json());
   if(b&&b.parlay){console.log('deployed at try',i,'parlay=',JSON.stringify(b.parlay));return}
   console.log('try',i,'no parlay yet');
  }catch(e){console.log('try',i,'err',e.message)}
  await sleep(12000);
 }
 console.log('timeout');
})();
