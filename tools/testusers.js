const base = process.env.BASE || 'http://127.0.0.1:8099';

(async () => {
  const login = await fetch(base + '/api/admin/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin888' }),
  });
  const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
  const H = { 'Content-Type': 'application/json', cookie };
  const UID = 'UTEST001';

  // 1 前台下单（匿名访客首次投注自动开户）
  const bet = await fetch(base + '/api/bets', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ticket: 'BTEST001', client: UID,
      items: [{ mid: 'm01', mk: '1x2', pk: 'h', od: 2.1 }],
      stake: 500, ret: 1050,
    }),
  }).then((r) => r.json());
  console.log('bet', JSON.stringify(bet));

  const me = await fetch(base + '/api/me?uid=' + UID).then((r) => r.json());
  console.log('me', JSON.stringify(me));

  // 2 用户列表
  const users = await fetch(base + '/api/admin/users', { headers: H }).then((r) => r.json());
  console.log('users', JSON.stringify(users.map((u) => [u.uid, u.name, u.balance, u.bets, u.stake])));

  // 3 手工开户
  const created = await fetch(base + '/api/admin/users', {
    method: 'POST', headers: H,
    body: JSON.stringify({ uid: 'UTEST002', name: '测试二号', phone: '0951234567', balance: 20000, note: '自动化测试' }),
  }).then((r) => r.json());
  console.log('create user', JSON.stringify(created));

  // 4 充值 / 扣减
  const recharge = await fetch(base + '/api/admin/users/' + UID + '/balance', {
    method: 'POST', headers: H,
    body: JSON.stringify({ kind: 'recharge', amount: 50000, remark: '测试充值' }),
  }).then((r) => r.json());
  console.log('recharge', JSON.stringify(recharge));
  const withdraw = await fetch(base + '/api/admin/users/UTEST002/balance', {
    method: 'POST', headers: H,
    body: JSON.stringify({ kind: 'withdraw', amount: 5000, remark: '测试提现' }),
  }).then((r) => r.json());
  console.log('withdraw', JSON.stringify(withdraw));

  // 5 中奖派奖
  const bets = await fetch(base + '/api/admin/bets?limit=10', { headers: H }).then((r) => r.json());
  const target = bets.find((b) => b.ticket === 'BTEST001');
  const settle = await fetch(base + '/api/admin/bets/' + target.id, {
    method: 'PATCH', headers: H, body: JSON.stringify({ status: 'won' }),
  }).then((r) => r.json());
  console.log('settle won', JSON.stringify(settle));
  const me2 = await fetch(base + '/api/me?uid=' + UID).then((r) => r.json());
  console.log('me after payout', JSON.stringify(me2));

  // 6 冲正（改回未中）
  await fetch(base + '/api/admin/bets/' + target.id, { method: 'PATCH', headers: H, body: JSON.stringify({ status: 'lost' }) }).then((r) => r.json());
  const me3 = await fetch(base + '/api/me?uid=' + UID).then((r) => r.json());
  console.log('me after reverse', JSON.stringify(me3));

  // 7 账单
  const ledger = await fetch(base + '/api/admin/ledger', { headers: H }).then((r) => r.json());
  console.log('ledger summary', JSON.stringify(ledger.summary));
  console.log('ledger rows', JSON.stringify(ledger.items.slice(0, 6).map((r) => [r.uid, r.kind, r.amount, r.balance])));

  const ledgerUid = await fetch(base + '/api/admin/ledger/' + UID, { headers: H }).then((r) => r.json());
  console.log('user ledger', JSON.stringify(ledgerUid.map((r) => [r.kind, r.amount, r.balance])));

  // 8 统计 + 后台页面
  const stats = await fetch(base + '/api/admin/stats', { headers: H }).then((r) => r.json());
  console.log('stats', JSON.stringify(stats));
  const page = await fetch(base + '/admin').then((r) => r.text());
  console.log('admin page has tabs', page.includes('用户管理'), page.includes('账单管理'));
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
