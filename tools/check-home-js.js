const fs = require('fs');
const html = fs.readFileSync(__dirname + '/../public/index.html', 'utf8');
const re = /<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g;
let m, i = 0, ok = true;
while ((m = re.exec(html))) {
  i++;
  const code = m[1];
  try { new Function(code); console.log('script#' + i + ' OK (' + code.length + ' chars)'); }
  catch (e) { ok = false; console.log('script#' + i + ' SYNTAX ERROR: ' + e.message); }
}
process.exit(ok ? 0 : 1);
