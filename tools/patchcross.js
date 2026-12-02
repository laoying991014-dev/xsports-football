const fs=require('fs');
let f=fs.readFileSync('src/feed.js','utf8');
f=f.replace(`  const poolOf = (lg) => {
    if (!lg) return normTeams;`,
`  const CROSS_LG = ['UCL', 'WORLDCUP', 'ASIA'];
  const poolOf = (lg) => {
    if (!lg || CROSS_LG.includes(lg)) return normTeams;`);
fs.writeFileSync('src/feed.js',f);console.log('ok');
