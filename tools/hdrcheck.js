(async()=>{
 const r=await fetch('https://xsports-football.onrender.com/api/bootstrap',{headers:{'cache-control':'no-cache'}});
 console.log(r.status, r.headers.get('cache-control'), r.headers.get('etag'), r.headers.get('age'));
})();
