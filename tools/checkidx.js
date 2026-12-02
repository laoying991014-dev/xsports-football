const fs=require('fs');
const s=fs.readFileSync('public/index.html','utf8');
const m=s.match(/<script>([\s\S]*)<\/script>/);
try{ new Function(m[1]); console.log('index script ok', m[1].length); }catch(e){ console.log('ERR', e.message); }
