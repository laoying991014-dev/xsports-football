const sleep = ms => new Promise(r => setTimeout(r, ms));
const QUERIES = [
  ['Atalanta', ['Atalanta', 'Atalanta BC', 'Atalanta Bergamasca']],
  ['Brondby', ['Brondby', 'Brøndby IF', 'Brondby IF']],
  ['RB Salzburg', ['Red Bull Salzburg', 'RB Salzburg', 'Salzburg']],
  ['Colo Colo', ['Colo-Colo', 'Colo Colo', 'Colo-Colo Santiago']],
  ['Nordsjaelland', ['FC Nordsjaelland', 'Nordsjaelland']],
  ['Austria Wien', ['Austria Wien', 'FK Austria Wien']],
  ['Yokohama FM', ['Yokohama F. Marinos', 'Yokohama Marinos']],
  ['UAE', ['United Arab Emirates', 'UAE']],
  ['Vietnam', ['Vietnam', 'Viet Nam']],
  ['Wales', ['Wales']],
  ['UdeC', ['Universidad de Concepcion', 'Deportes Concepcion']],
];
(async () => {
  for (const [label, qs] of QUERIES) {
    let found = null;
    for (const q of qs) {
      const u = 'https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=' + encodeURIComponent(q);
      try {
        const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (r.status === 429) { await sleep(4000); continue; }
        const j = await r.json();
        const teams = (j.teams || []).filter(t => t.strBadge && (t.strSport || 'Soccer') === 'Soccer' && !/women|youth|reserve|ii/i.test(t.strTeam||''));
        if (teams.length) { found = teams[0]; break; }
      } catch (e) { await sleep(2000); }
      await sleep(1500);
    }
    console.log(label, '->', found ? `${found.strTeam} | ${found.strBadge}` : '无');
  }
})();
