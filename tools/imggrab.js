(async()=>{
 for (const u of ['https://media.api-sports.io/football/teams/157.png','https://media.doubao.com/space/api/box/stream/download/all_by_mount_point/G4MrbZ6jUohEh5xbVCFce41SnXd']){
  try{ const r=await fetch(u,{method:'GET'}); console.log(u.slice(0,45), r.status, r.headers.get('content-type'), r.headers.get('content-length')); }
  catch(e){ console.log(u.slice(0,45),'ERR',e.message); }
 }
})();
