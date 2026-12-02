const fs=require('fs');
let s=fs.readFileSync('src/server.js','utf8');
s=s.replace("    const d = new Date();\n    if (d.getUTCHours() < 3) return; // 北京时间 09:30 后再抓当天的竞彩\n","");
fs.writeFileSync('src/server.js',s);console.log('ok');
