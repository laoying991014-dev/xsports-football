const fs = require('fs');
const path = require('path');

const srcPath = path.resolve(__dirname, '../../休闲体育.html');
const outPath = path.resolve(__dirname, '../public/index.html');
let src = fs.readFileSync(srcPath, 'utf8').replace(/\r\n/g, '\n');

const missing = [];
function replaceBlock(name, replacement) {
  const idx = src.indexOf('var ' + name + ' =');
  if (idx < 0) { missing.push(name); return; }
  let i = src.indexOf('=', idx) + 1;
  while (i < src.length && /\s/.test(src[i])) i++;
  const open = src[i];
  const close = open === '{' ? '}' : ']';
  let depth = 0, j = i, inStr = null, esc = false;
  for (; j < src.length; j++) {
    const ch = src[j];
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (ch === '\\') { esc = true; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'") { inStr = ch; continue; }
    if (ch === open) depth++;
    else if (ch === close) { depth--; if (depth === 0) { j++; break; } }
  }
  const lit = src.slice(i, j);
  if (!lit.trim().endsWith(close)) throw new Error('bad slice for ' + name);
  src = src.slice(0, i) + replacement + src.slice(j);
}

replaceBlock('TEAMS', '{}');
replaceBlock('TEAM_LOGO', '{}');
replaceBlock('MATCHES', '[]');
replaceBlock('NEWS', '[]');
replaceBlock('STANDINGS', '{}');
replaceBlock('SCORERS', '[]');

/* 后台入口改为服务端后台 /admin */
const linkBefore = 'data-act="go" data-to="admin"';
const linkCount = src.split(linkBefore).length - 1;
src = src.split(linkBefore).join('href="/admin" target="_blank"');

/* 投注写入服务端数据库 */
const betAnchor = "  _sending = true;\n  var ret = potentialReturn();\n  var id = orderNo();\n";
if (!src.includes(betAnchor)) throw new Error('bet anchor not found');
src = src.replace(betAnchor, betAnchor +
  "  try{\n" +
  "    fetch('/api/bets', {method:'POST', headers:{'Content-Type':'application/json'},\n" +
  "      body: JSON.stringify({ticket:id, items:state.slip, stake:state.stake, ret:ret})});\n" +
  "  }catch(e){}\n");

/* 数据加载层：启动拉取服务端数据 */
const loaderAnchor = '/* ---------------- 3. 生成工具 ---------------- */';
if (!src.includes(loaderAnchor)) throw new Error('loader anchor not found');
src = src.replace(loaderAnchor,
`/* 数据来源：服务端 API（独立数据库） */
var DATA_OK = false;
function applyBootstrap(d){
  if(d.teams) TEAMS = d.teams;
  if(d.logos) TEAM_LOGO = d.logos;
  if(d.matches) MATCHES = d.matches;
  if(d.news) NEWS = d.news;
  if(d.standings) STANDINGS = d.standings;
  if(d.scorers) SCORERS = d.scorers;
  DATA_OK = true;
}
function bootData(){
  var done = false;
  function start(){ if(done) return; done = true; bootRoute(); }
  fetch('/api/bootstrap').then(function(r){ return r.json(); })
    .then(function(d){ applyBootstrap(d); start(); })
    .catch(function(){ start(); });
  setTimeout(function(){ if(!done) start(); }, 2500);
}

` + loaderAnchor);

/* 启动流程改为先拉数据再渲染 */
src = src.replace("(function bootRoute(){\n  var raw = (location.hash || '#home').slice(1);",
  "function bootRoute(){\n  var raw = (location.hash || '#home').slice(1);");
if (!src.includes('  render();\n})();\n</script>')) throw new Error('boot tail not found');
src = src.replace('  render();\n})();\n</script>', '  render();\n}\nbootData();\n</script>');

/* 页脚声明补充真实数据说明 */
src = src.replace("球队徽标版权归各俱乐部所有，此处仅用于产品演示。",
  "球队徽标版权归各俱乐部所有，此处仅用于产品演示。数据存储于独立数据库，投注记录实时写入服务端。");

fs.writeFileSync(outPath, src);
console.log('written', outPath, (src.length / 1024).toFixed(0) + 'KB', 'links', linkCount, 'missing', missing.join(',') || 'none');
