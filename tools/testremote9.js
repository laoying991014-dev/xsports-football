const base = 'https://xsports-football.onrender.com';
(async () => {
  let html = '';
  for (let i = 0; i < 40; i++) {
    html = await fetch(base + '/?cb=' + Date.now(), { headers: { 'cache-control': 'no-cache' } }).then((r) => r.text());
    const profCard = /管理后台/.test(html);
    console.log('try', i, 'has admin card in profile html:', profCard);
    if (!profCard) break;
    await new Promise((s) => setTimeout(s, 8000));
  }
  console.log('profile admin card gone:', html.includes('管理后台') === false);
  const phone = '09' + String(Date.now()).slice(-8);
  const r = await fetch(base + '/api/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: phone, password: 'test123456', nickname: '我的页验证' }),
  });
  const ck = (r.headers.get('set-cookie') || '').split(';')[0];
  console.log('register:', r.status, 'cookie:', !!ck);
  console.log('CLEAN_USERNAME=' + phone);
})();
