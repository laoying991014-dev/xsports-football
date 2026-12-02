const key='46218030426ea4f7b6dda5b7e80f79f6';
const H={'x-apisports-key':key};
(async()=>{
 const a=await fetch('https://v3.football.api-sports.io/teams?id=65',{headers:H}); const ja=await a.json();
 console.log('id65', ja.response.map(r=>r.team.name+' '+r.team.logo));
 const b=await fetch('https://v3.football.api-sports.io/teams?search=Germany',{headers:H}); const jb=await b.json();
 console.log('searchGermany', jb.results, jb.response.map(r=>r.team.name+'|'+r.team.national+'|'+r.team.logo).slice(0,8));
})();
