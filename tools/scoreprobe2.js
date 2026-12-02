(async()=>{
 const key='ef181e66ef2c1dbf09619457ba9b3c0c';
 const r=await fetch(`https://api.the-odds-api.com/v4/sports/soccer_epl/scores?apiKey=${key}&dateFormat=iso`);
 console.log('status',r.status,'remaining',r.headers.get('x-requests-remaining'),'last',r.headers.get('x-requests-last'));
 const b=await r.json();
 console.log('count',Array.isArray(b)?b.length:b,'completed',Array.isArray(b)?b.filter(x=>x.completed).length:0);
 if(Array.isArray(b)) console.log('dates', [...new Set(b.map(x=>x.commence_time.slice(0,10)))].join(','));
})();
