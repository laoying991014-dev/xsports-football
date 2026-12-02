(async()=>{
 const key='ef181e66ef2c1dbf09619457ba9b3c0c';
 const u=`https://api.the-odds-api.com/v4/sports/soccer_epl/scores?apiKey=${key}&daysFrom=3&dateFormat=iso`;
 const r=await fetch(u);
 console.log('status',r.status,'remaining',r.headers.get('x-requests-remaining'),'used',r.headers.get('x-requests-used'),'last',r.headers.get('x-requests-last'));
 const b=await r.json();
 console.log('count',Array.isArray(b)?b.length:b);
 if(Array.isArray(b)) console.log(JSON.stringify(b.slice(0,2),null,1).slice(0,900));
})();
