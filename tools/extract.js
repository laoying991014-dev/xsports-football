const fs = require('fs');
const path = require('path');
const vm = require('vm');

const htmlPath = path.resolve(__dirname, '../../休闲体育.html');
const src = fs.readFileSync(htmlPath, 'utf8');

function grab(name) {
  const idx = src.indexOf('var ' + name + ' =');
  if (idx < 0) throw new Error('not found: ' + name);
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
  return vm.runInNewContext('(' + lit + ')');
}

const out = {
  teams: grab('TEAMS'),
  logos: grab('TEAM_LOGO'),
  leagues: grab('LEAGUES'),
  matches: grab('MATCHES'),
  news: grab('NEWS'),
  standings: grab('STANDINGS'),
  scorers: grab('SCORERS'),
};

fs.writeFileSync(path.resolve(__dirname, 'seed.json'), JSON.stringify(out, null, 2));
console.log('teams', Object.keys(out.teams).length, 'matches', out.matches.length, 'news', out.news.length, 'logos', Object.keys(out.logos).length);
