const d=require('../data/teams-full.json');
console.log('count',d.length);
d.slice(0,80).forEach(t=>console.log(t.id,'|',t.cn,'|',t.en,'|',(t.lg||[]).join(',')));
