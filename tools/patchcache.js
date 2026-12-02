const fs=require('fs');
let s=fs.readFileSync('public/index.html','utf8');
s=s.replace("fetch('/api/bootstrap').then(function(r){ return r.json(); })","fetch('/api/bootstrap', {cache:'no-store'}).then(function(r){ return r.json(); })");
fs.writeFileSync('public/index.html',s);
let srv=fs.readFileSync('src/server.js','utf8');
srv=srv.replace("app.get('/api/bootstrap', async (req, res, next) => {\n  maybeSyncDaily();","app.get('/api/bootstrap', async (req, res, next) => {\n  res.set('Cache-Control', 'no-store');\n  maybeSyncDaily();");
fs.writeFileSync('src/server.js',srv);
console.log('ok');
