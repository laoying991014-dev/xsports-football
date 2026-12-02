const fs=require('fs');
let s=fs.readFileSync('src/jc.js','utf8');
s=s.replace(`    const r = await pool.query(
      \`update matches set st = 'ft', sc_h = $2, sc_a = $3, min = 90
       where (id = $1 or jc = $4) and st <> 'ft'\`,
      ['jc' + m.matchId, m.homeScore, m.awayScore, m.lotteryId]);`,
`    const r = await pool.query(
      \`update matches set st = 'ft', sc_h = $2, sc_a = $3, ht_h = $5, ht_a = $6, min = 90
       where (id = $1 or jc = $4) and st <> 'ft'\`,
      ['jc' + m.matchId, m.homeScore, m.awayScore, m.lotteryId,
        m.homeHalfScore == null ? null : m.homeHalfScore,
        m.awayHalfScore == null ? null : m.awayHalfScore]);`);
fs.writeFileSync('src/jc.js',s);console.log('ok');
