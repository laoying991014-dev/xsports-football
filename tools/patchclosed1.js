const fs=require('fs');
let s=fs.readFileSync('public/index.html','utf8');
s=s.replace("(m.closed && m.st === 'up'", "(m.closed");
s=s.replace("if(m.closed && m.st === 'up'){", "if(m.closed){");
s=s.replace("if(m.st === 'live') return L('进行中','LIVE') + \" <span data-min-for=\\\"\" + m.id + \"\\\">\" + liveMin(m) + \"'</span>\";",
            "if(m.st === 'live') return L('进行中','LIVE') + \" <span data-min-for=\\\"\" + m.id + \"\\\">\" + liveMin(m) + \"'</span>\" + (m.closed ? ' · ' + L('已封彩','Closed') : '');");
fs.writeFileSync('public/index.html',s);
