const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, '..', 'logo-check');
fs.mkdirSync(DIR, { recursive: true });
const BADGES = {
  'TBE10E': 'https://r2.thesportsdb.com/images/media/team/badge/mk3gsg1780562732.png',
  'TDC5F9': 'https://r2.thesportsdb.com/images/media/team/badge/usxoux1784825763.png',
  'T8B8DA': 'https://r2.thesportsdb.com/images/media/team/badge/nc2cua1781541639.png',
  'T95FBB': 'https://r2.thesportsdb.com/images/media/team/badge/p2hof41579460164.png',
  'T700E4': 'https://r2.thesportsdb.com/images/media/team/badge/w7j21f1779342211.png',
  'YFM': 'https://r2.thesportsdb.com/images/media/team/badge/rgeshm1578240000.png',
  'UAE': 'https://r2.thesportsdb.com/images/media/team/badge/tua6w31713725676.png',
};
(async () => {
  for (const [id, url] of Object.entries(BADGES)) {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (r.ok) { fs.writeFileSync(path.join(DIR, id + '.png'), Buffer.from(await r.arrayBuffer())); console.log('saved', id); }
    else console.log('fail', id, r.status);
  }
})();
