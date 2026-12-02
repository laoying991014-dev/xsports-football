const fs=require('fs');
let f=fs.readFileSync('src/feed.js','utf8');
f=f.replace("  ARGENTINA_PRIMERA_DIVISION: ['阿甲', 'Primera Division'], AUSTRALIA_ALEAGUE: ['澳超', 'A-League'],",
"  ARGENTINA_PRIMERA_DIVISION: ['阿甲', 'Primera Division'], AUSTRALIA_ALEAGUE: ['澳超', 'A-League'],\n  BRAZIL_CAMPEONATO: ['巴甲', 'Brasileirao'], CHILE_CAMPEONATO: ['智甲', 'Primera Division'], BELGIUM_FIRST_DIV: ['比甲', 'First Division A'],");
fs.writeFileSync('src/feed.js',f);console.log('ok');
