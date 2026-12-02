(async()=>{
 for(const id of [484,207,1,2]){
  const u='http://files.haoyun666.cn/LuckyPoster/html/flogo/'+id+'.png';
  try{const r=await fetch(u);console.log(u,r.status,r.headers.get('content-type'),(await r.arrayBuffer()).byteLength);}catch(e){console.log(u,'ERR',e.message);}
 }
})();
