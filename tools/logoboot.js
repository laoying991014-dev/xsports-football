(async () => {
  const r = await fetch('https://xsports-football.onrender.com/api/bootstrap?x=' + Date.now(), { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const j = await r.json();
  console.log('logo MUN', j.logos && j.logos.MUN, 'MCI', j.logos && j.logos.MCI);
  console.log('teams', JSON.stringify([j.teams && j.teams.MUN, j.teams && j.teams.MCI]));
})();
