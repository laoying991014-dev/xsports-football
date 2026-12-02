(async()=>{
 const h={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36','Accept':'application/json'};
 for(const id of [47,87]){
  const r=await fetch('https://www.fotmob.com/api/leagues?id='+id,{headers:h});
  const t=await r.text();
  console.log('league',id,r.status,'bytes',t.length,t.slice(0,120));
  try{const j=JSON.parse(t); console.log('keys',Object.keys(j).slice(0,20).join(',')); console.log('table?',!!j.table, j.table&&j.table.length, j.table&&JSON.stringify(j.table[0]).slice(0,300));}catch(e){console.log('parse err')}
 }
})();
