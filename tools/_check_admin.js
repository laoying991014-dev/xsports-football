
var LEAGUES = [
  ['EPL','英超'],['LALIGA','西甲'],['SERIEA','意甲'],['BUNDES','德甲'],
  ['LIGUE1','法甲'],['UCL','欧冠'],['WC','世界杯'],['ASIA','亚洲赛事']
];
var DAYS = [['today','今天'],['tmr','明天'],['wed','周三']];
var KINDS = [['recharge','充值'],['withdraw','提现'],['adjust','调整'],['bet','投注扣减'],['payout','派奖'],['refund','退单返还']];

var state = {
  user: null, tab: 'matches',
  matches: [], bets: [], teams: [], stats: null,
  users: [], ledger: [], ledgerSummary: null,
  userQuery: '', ledgerKind: '', ledgerUid: ''
};

function esc(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function fmt(n){ return Number(n || 0).toLocaleString('en-US'); }
function dt(v){ return v ? String(v).slice(0, 16).replace('T', ' ') : ''; }
function kindLabel(k){ for(var i=0;i<KINDS.length;i++){ if(KINDS[i][0] === k) return KINDS[i][1]; } return k; }

function api(path, opt){
  opt = opt || {};
  opt.headers = Object.assign({'Content-Type':'application/json'}, opt.headers || {});
  opt.credentials = 'same-origin';
  return fetch(path, opt).then(function(r){
    if(r.status === 401){ logoutView(); throw new Error('unauthorized'); }
    return r.json().then(function(d){ if(!r.ok) throw new Error(d.error || '请求失败'); return d; });
  });
}

function loginView(msg){
  document.getElementById('app').innerHTML =
    '<div class="login"><h1>管理后台登录</h1><p>休闲体育 · 足球赛事平台 · 独立数据库</p>' +
    '<div class="field"><label>管理员账号</label><input id="u" autocomplete="username" placeholder="admin"></div>' +
    '<div class="field"><label>密码</label><input id="p" type="password" autocomplete="current-password" placeholder="••••••••"></div>' +
    '<div class="err" id="e">' + esc(msg || '') + '</div>' +
    '<button class="btn btn-p" style="width:100%;padding:11px;font-size:13.5px" id="go">登录后台</button>' +
    '<div class="foot">账号密码由服务端环境变量配置，登录后写入 HttpOnly 会话</div></div>';
  function submit(){
    var u = document.getElementById('u').value.trim();
    var p = document.getElementById('p').value;
    if(!u || !p){ document.getElementById('e').textContent = '请输入账号和密码'; return; }
    api('/api/admin/login', {method:'POST', body: JSON.stringify({username:u, password:p})})
      .then(function(){ state.user = u; load(); })
      .catch(function(){ document.getElementById('e').textContent = '账号或密码不正确'; });
  }
  document.getElementById('go').onclick = submit;
  document.getElementById('app').onkeydown = function(e){ if(e.key === 'Enter') submit(); };
}
function logoutView(){ state.user = null; loginView(); }

function header(){
  return '<div class="hd"><div class="logo">TY</div><div><b>休闲体育 · 管理后台</b>' +
    '<div class="sub">独立 Supabase 数据库 · 服务端会话鉴权</div></div><div class="sp"></div>' +
    '<span class="pill">admin：' + esc(state.user) + '</span>' +
    '<button class="btn btn-o btn-s" id="out">退出</button></div>';
}

function kpis(){
  var s = state.stats || {};
  return '<div class="grid">' + kpi('赛事总数', fmt(s.matches)) + kpi('进行中', fmt(s.live)) +
    kpi('投注单数', fmt(s.bets)) + kpi('累计虚拟投注', fmt(s.stake)) +
    kpi('用户数', fmt(s.users)) + kpi('用户余额合计', fmt(s.userBalance)) +
    kpi('充值总额', fmt(s.recharge)) + kpi('派奖总额', fmt(s.payout)) + '</div>';
}
function kpi(k, v){ return '<div class="kpi"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>'; }

function tabs(){
  var t = state.tab;
  function cls(k){ return 'btn btn-s' + (t === k ? ' btn-p' : ' btn-o'); }
  return '<div class="bar" style="margin-bottom:14px">' +
    '<button class="' + cls('matches') + '" data-tab="matches">赛事管理</button>' +
    '<button class="' + cls('bets') + '" data-tab="bets">投注记录</button>' +
    '<button class="' + cls('users') + '" data-tab="users">用户管理</button>' +
    '<button class="' + cls('ledger') + '" data-tab="ledger">账单管理</button>' +
    '<a class="btn btn-o btn-s" href="/" target="_blank">打开前台</a></div>';
}

function opt(v, label, cur){ return '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + label + '</option>'; }
function teamsOf(lg){
  var list = state.teams.filter(function(t){ return lg && (t.lgs || []).indexOf(lg) >= 0; });
  return list.length ? list : state.teams;
}
function teamOptions(lg, cur){
  return teamsOf(lg).map(function(t){ return opt(t.id, t.cn + '（' + t.ab + '）', cur); }).join('');
}
function lgName(k){
  var f = LEAGUES.filter(function(l){ return l[0] === k; })[0];
  return f ? f[1] : k;
}
var MKLABEL = {'1x2':'胜平负','ah':'亚洲让球','ou':'全场大小球','htft':'半全场','goals':'总进球数','score':'比分'};
function teamCn(id){
  var t = state.teams.filter(function(x){ return x.id === id; })[0];
  return t ? t.cn : (id || '');
}
function matchOf(id){ return state.matches.filter(function(x){ return x.id === id; })[0]; }
function pickLabel(mk, pk, m){
  var o = (m && m.o) || {};
  if(mk === '1x2') return pk === 'h' ? '主胜' : (pk === 'd' ? '平局' : '客胜');
  if(mk === 'ah') return pk === 'h'
    ? teamCn(m ? m.h : '') + ' ' + (o.ahl || '')
    : teamCn(m ? m.a : '') + ' +' + String(o.ahl || '').replace('-', '');
  if(mk === 'ou') return (pk === 'over' ? '大球 ' : '小球 ') + (o.oul || '');
  if(mk === 'htft') return ({hh:'胜胜',hd:'胜平',ha:'胜负',dh:'平胜',dd:'平平',da:'平负',ah:'负胜',ad:'负平',aa:'负负'})[pk] || pk;
  if(mk === 'goals') return pk === 'gx' ? '其它' : (String(pk).replace('g', '') + ' 球');
  return String(pk || '');
}

function matchesView(){
  var rows = state.matches.map(function(m){
    var o = m.o || {};
    return '<tr data-id="' + esc(m.id) + '">' +
      '<td class="muted">' + esc(m.id) + '</td>' +
      '<td><select data-f="lg" style="width:96px">' + LEAGUES.map(function(l){ return opt(l[0], l[1], m.lg); }).join('') + '</select></td>' +
      '<td style="white-space:normal;min-width:180px;max-width:230px"><div style="font-size:12.5px;line-height:1.7">' + esc(teamCn(m.h)) + '<div class="muted" style="font-size:11px;line-height:1.7">vs ' + esc(teamCn(m.a)) + '</div></div>' +
        '<div class="muted" style="font-size:10.5px;line-height:1.6;margin-top:2px">' + esc(m.h + ' vs ' + m.a) + '</div></td>' +
      '<td><select data-f="st" style="width:90px">' + opt('up','未开始',m.st) + opt('live','进行中',m.st) + opt('ft','已结束',m.st) + '</select></td>' +
      '<td><input data-f="sc" class="odds-input" style="width:62px" value="' + (m.sc ? m.sc[0] + ':' + m.sc[1] : '') + '" placeholder="0:0"></td>' +
      '<td><input data-f="min" class="odds-input" style="width:48px" value="' + (m.min || 0) + '"></td>' +
      '<td><input data-f="time" style="width:62px" value="' + esc(m.time) + '"></td>' +
      '<td><input data-f="oh" class="odds-input" value="' + esc(o.h == null ? '' : o.h) + '"></td>' +
      '<td><input data-f="od" class="odds-input" value="' + esc(o.d == null ? '' : o.d) + '"></td>' +
      '<td><input data-f="oa" class="odds-input" value="' + esc(o.a == null ? '' : o.a) + '"></td>' +
      '<td><button class="btn btn-p btn-s" data-save>保存</button> ' +
        '<button class="btn btn-o btn-s" data-odds>赔率</button> ' +
        '<button class="btn btn-d btn-s" data-del>删除</button></td></tr>';
  }).join('');
  return '<div class="bar" style="margin-bottom:10px">' +
      '<button class="btn btn-p" id="addMatch">＋ 新增比赛</button>' +
      '<button class="btn btn-o" id="parlayBtn">串关赔率</button>' +
      '<button class="btn btn-o" id="settleBtn">一键结算</button>' +
      '<button class="btn btn-o" id="syncBtn">同步真实赛事</button>' +
      '<button class="btn btn-o" id="jcBtn">竞彩同步</button>' +
      '<button class="btn btn-o" id="jcResBtn">竞彩赛果</button>' +
      '<button class="btn btn-o" id="resultsBtn">结算同步</button>' +
      '<span class="hint">主胜 / 平 / 客胜 赔率可直接在表格里改，改完点保存；比分按「主:客」填写，状态改为「已结束」并保存后，中奖注会自动派奖到账</span></div>' +
    '<div class="card"><div class="card-hd"><b>赛事列表</b><div class="sp"></div>' +
    '<span class="muted" style="font-size:11.5px">共 ' + state.matches.length + ' 场</span></div>' +
    '<div style="max-height:56vh;overflow:auto"><table><thead><tr><th>编号</th><th>联赛</th><th>对阵</th><th>状态</th><th>比分</th><th>分钟</th><th>开赛</th><th>主胜</th><th>平</th><th>客胜</th><th>操作</th></tr></thead>' +
    '<tbody>' + rows + '</tbody></table></div></div>';
}

function userCell(name, phone, uid){
  if(!name && !phone) return '<span class="muted">' + esc(uid || '访客') + '</span>';
  return '<b style="font-weight:600">' + esc(name || '—') + '</b>' +
    '<div class="muted" style="font-size:11px;line-height:1.5">' + esc(phone || '无手机号') + ' · ' + esc(uid || '') + '</div>';
}
function statusLabel(s){
  return ({pending:'待结算',won:'已中奖',lost:'未中奖',void:'已取消'})[s] || s;
}
function betsView(){
  if(!state.bets.length) return '<div class="card"><div class="card-hd"><b>投注记录</b></div><div style="padding:26px;color:var(--t3);font-size:12.5px">暂无投注记录</div></div>';
  var rows = state.bets.map(function(b){
    var n = (b.items || []).length;
    var head = (b.items || [])[0] || {};
    var m = matchOf(head.mid);
    var items = '<div>' + (m ? esc(teamCn(m.h) + ' vs ' + teamCn(m.a)) : '<span class="muted">赛事已下架 ' + esc(head.mid || '') + '</span>') + '</div>' +
      '<div class="muted" style="font-size:11px">' + esc(MKLABEL[head.mk] || head.mk || '') + ' · ' + esc(pickLabel(head.mk, head.pk, m)) + (n > 1 ? ' 等 ' + n + ' 注' : '') + '</div>';
    return '<tr><td style="font-family:Barlow;font-size:12px">' + esc(b.ticket) + '</td>' +
      '<td>' + userCell(b.name, b.phone, b.client) + '</td><td>' + items + '</td>' +
      '<td>' + fmt(b.stake) + '</td><td>' + fmt(b.ret) + '</td>' +
      '<td><span class="tag tag-' + esc(b.status) + '">' + esc(statusLabel(b.status)) + '</span></td>' +
      '<td class="muted">' + esc(dt(b.createdAt)) + '</td>' +
      '<td><select data-bet="' + b.id + '" style="width:86px">' +
        opt('pending','待结算',b.status) + opt('won','已中奖',b.status) + opt('lost','未中',b.status) + opt('void','已取消',b.status) +
      '</select> <button class="btn btn-o btn-s" data-bdet="' + b.id + '">详情</button></td></tr>';
  }).join('');
  return '<div class="card"><div class="card-hd"><b>投注记录</b><div class="sp"></div><span class="muted" style="font-size:11.5px">最新 ' + state.bets.length + ' 条</span></div>' +
    '<div style="max-height:56vh;overflow:auto"><table><thead><tr><th>投注编号</th><th>用户（手机 / 编号）</th><th>投注选项</th><th>金额</th><th>预计返还</th><th>状态</th><th>时间</th><th>改状态 / 详情</th></tr></thead>' +
    '<tbody>' + rows + '</tbody></table></div></div>';
}

function usersView(){
  var rows = state.users.map(function(u){
    return '<tr data-uid="' + esc(u.uid) + '">' +
      '<td class="muted">' + esc(u.uid) + '</td>' +
      '<td>' + esc(u.name || '—') + '</td>' +
      '<td>' + esc(u.phone || '—') + '</td>' +
      '<td style="font-weight:700">' + fmt(u.balance) + '</td>' +
      '<td>' + fmt(u.bets) + '</td><td>' + fmt(u.stake) + '</td><td>' + fmt(u.ret) + '</td>' +
      '<td><span class="tag tag-' + (u.status === 'banned' ? 'banned' : 'active') + '">' + (u.status === 'banned' ? '已封禁' : '正常') + '</span></td>' +
      '<td class="muted">' + esc(dt(u.lastBet || u.createdAt)) + '</td>' +
      '<td><button class="btn btn-p btn-s" data-amt>充值/扣减</button> ' +
        '<button class="btn btn-o btn-s" data-uledger>账单</button> ' +
        '<button class="btn btn-o btn-s" data-uedit>编辑</button> ' +
        '<button class="btn btn-d btn-s" data-udel>删除</button></td></tr>';
  }).join('');
  return '<div class="bar" style="margin-bottom:10px">' +
      '<button class="btn btn-p" id="addUser">＋ 新增用户</button>' +
      '<input class="search" id="userQ" placeholder="搜索用户编号 / 昵称 / 手机" value="' + esc(state.userQuery) + '">' +
      '<button class="btn btn-o btn-s" id="userSearch">搜索</button>' +
      '<span class="hint">玩家在前台用手机号自助注册；也可在此手工开户并设置初始积分</span></div>' +
    '<div class="card"><div class="card-hd"><b>用户列表</b><div class="sp"></div>' +
    '<span class="muted" style="font-size:11.5px">共 ' + state.users.length + ' 个账户</span></div>' +
    '<div style="max-height:56vh;overflow:auto"><table><thead><tr><th>用户编号</th><th>昵称</th><th>手机</th><th>积分余额</th><th>投注单数</th><th>投注额</th><th>预计派奖</th><th>状态</th><th>最近投注</th><th>操作</th></tr></thead>' +
    '<tbody>' + (rows || '<tr><td colspan="10" class="muted" style="padding:22px">暂无用户</td></tr>') + '</tbody></table></div></div>';
}

function ledgerView(){
  var s = state.ledgerSummary || {};
  var rows = state.ledger.map(function(r){
    var sign = r.amount >= 0 ? 'pos' : 'neg';
    return '<tr><td class="muted">' + esc(dt(r.createdAt)) + '</td>' +
      '<td>' + userCell(r.name, r.phone, r.uid) + '</td>' +
      '<td>' + esc(kindLabel(r.kind)) + '</td>' +
      '<td class="' + sign + '">' + (r.amount >= 0 ? '+' : '') + fmt(r.amount) + '</td>' +
      '<td>' + (r.balance === null ? '—' : fmt(r.balance)) + '</td>' +
      '<td class="muted">' + esc(r.ref || '—') + '</td>' +
      '<td class="muted">' + esc(r.remark || '') + '</td></tr>';
  }).join('');
  return '<div class="grid" style="margin-bottom:14px">' +
      kpi('充值入账', fmt(s.recharge)) + kpi('投注扣款', fmt(s.bet)) +
      kpi('派奖 / 退单', fmt(s.payout)) + kpi('提现', fmt(s.withdraw)) +
      kpi('手动调整', fmt(s.adjust)) + kpi('净流水', fmt(s.net)) + '</div>' +
    '<div class="bar" style="margin-bottom:10px">' +
      '<button class="btn btn-p" id="addLedger">＋ 记一笔</button>' +
      '<select id="ledgerKind" style="width:150px">' +
        opt('', '全部类型', state.ledgerKind) + KINDS.map(function(k){ return opt(k[0], k[1], state.ledgerKind); }).join('') + '</select>' +
      '<input class="search" id="ledgerUid" placeholder="按用户编号筛选" value="' + esc(state.ledgerUid) + '">' +
      '<button class="btn btn-o btn-s" id="ledgerSearch">筛选</button>' +
      '<span class="hint">每笔投注扣款、中奖派奖、退单返还、后台充值都会自动记入流水</span></div>' +
    '<div class="card"><div class="card-hd"><b>账单流水</b><div class="sp"></div>' +
    '<span class="muted" style="font-size:11.5px">共 ' + fmt(s.total) + ' 条，显示最新 ' + state.ledger.length + ' 条</span></div>' +
    '<div style="max-height:52vh;overflow:auto"><table><thead><tr><th>时间</th><th>用户（手机 / 编号）</th><th>类型</th><th>金额</th><th>记账后余额</th><th>关联单号</th><th>备注</th></tr></thead>' +
    '<tbody>' + (rows || '<tr><td colspan="7" class="muted" style="padding:22px">暂无流水</td></tr>') + '</tbody></table></div></div>';
}

function render(){
  var body;
  if(state.tab === 'matches') body = matchesView();
  else if(state.tab === 'bets') body = betsView();
  else if(state.tab === 'users') body = usersView();
  else body = ledgerView();
  document.getElementById('app').innerHTML = header() + kpis() + tabs() + body;
  document.getElementById('out').onclick = function(){ api('/api/admin/logout', {method:'POST'}).then(logoutView); };
  bind();
}

/* ---------- 新增比赛弹窗 ---------- */
function nextMatchId(){
  var max = 0;
  state.matches.forEach(function(m){
    var n = parseInt(String(m.id).replace(/[^0-9]/g, ''), 10);
    if(n > max) max = n;
  });
  var n = max + 1;
  return 'm' + (n < 10 ? '0' + n : n);
}
function openAddModal(){
  var id = nextMatchId();
  var html = '<div class="overlay" data-close><div class="modal" onclick="event.stopPropagation()">' +
    '<div class="modal-hd"><b>新增比赛</b><div class="sp"></div><button class="btn btn-o btn-s" data-closebtn>关闭</button></div>' +
    '<div class="modal-bd">' +
      '<div class="row2"><div class="field"><label>比赛编号</label><input id="nId" value="' + id + '"></div>' +
      '<div class="field"><label>联赛</label><select id="nLg">' + LEAGUES.map(function(l){ return opt(l[0], l[1], 'EPL'); }).join('') + '</select></div></div>' +
      '<div class="row2"><div class="field"><label>主队</label><select id="nH">' + teamOptions('EPL', 'MCI') + '</select></div>' +
      '<div class="field"><label>客队</label><select id="nA">' + teamOptions('EPL', 'ARS') + '</select></div></div>' +
      '<div class="hint" id="nTeamHint" style="margin:-2px 0 10px"></div>' +
      '<div class="row3"><div class="field"><label>比赛日</label><select id="nDay">' + DAYS.map(function(d){ return opt(d[0], d[1], 'today'); }).join('') + '</select></div>' +
      '<div class="field"><label>开赛时间</label><input id="nTime" value="20:00" placeholder="20:00"></div>' +
      '<div class="field"><label>主裁</label><input id="nRef" placeholder="M. Oliver"></div></div>' +
      '<div class="field"><label>场地</label><input id="nVenue" placeholder="伊蒂哈德球场"></div>' +
      '<div class="row3"><div class="field"><label>主胜</label><input id="nH1" value="2.05"></div>' +
      '<div class="field"><label>平局</label><input id="nD" value="3.40"></div>' +
      '<div class="field"><label>客胜</label><input id="nA1" value="3.30"></div></div>' +
      '<div class="row2"><div class="field"><label>让球盘口</label><input id="nAhLine" value="-0.25" placeholder="-0.25 / 0 / +0.5"></div>' +
      '<div class="field"><label>大小球盘口</label><input id="nOuLine" value="2.5/3" placeholder="2.5 / 2.5/3"></div></div>' +
      '<div class="err" id="nErr"></div>' +
    '</div>' +
    '<div class="modal-ft"><button class="btn btn-o" data-closebtn>取消</button>' +
    '<button class="btn btn-p" id="nSubmit">创建并上线</button></div></div></div>';
  document.getElementById('modal-root').innerHTML = html;
  bindOverlay();
  var nLg = document.getElementById('nLg');
  function syncTeams(){
    var lg = nLg.value;
    var ts = teamsOf(lg);
    var h = document.getElementById('nH'), a = document.getElementById('nA');
    var inLg = function(v){ return ts.some(function(t){ return t.id === v; }); };
    var baseH = inLg(h.value) ? h.value : (ts[0] && ts[0].id);
    var baseA = inLg(a.value) && a.value !== baseH ? a.value : ((ts[1] && ts[1].id) || baseH);
    h.innerHTML = ts.map(function(t){ return opt(t.id, t.cn + '（' + t.ab + '）', baseH); }).join('');
    a.innerHTML = ts.map(function(t){ return opt(t.id, t.cn + '（' + t.ab + '）', baseA); }).join('');
    document.getElementById('nTeamHint').textContent =
      lgName(lg) + ' 共 ' + ts.length + ' 支球队可选 · 先选联赛，再选该联赛球队';
  }
  nLg.onchange = syncTeams;
  syncTeams();
  document.getElementById('nSubmit').onclick = function(){
    var payload = {
      id: document.getElementById('nId').value.trim(),
      lg: document.getElementById('nLg').value,
      h: document.getElementById('nH').value,
      a: document.getElementById('nA').value,
      day: document.getElementById('nDay').value,
      time: document.getElementById('nTime').value.trim() || '20:00',
      venue: document.getElementById('nVenue').value.trim(),
      ref: document.getElementById('nRef').value.trim(),
      st: 'up',
      o: {
        h: Number(document.getElementById('nH1').value) || 2.0,
        d: Number(document.getElementById('nD').value) || 3.2,
        a: Number(document.getElementById('nA1').value) || 3.4,
        ahl: document.getElementById('nAhLine').value.trim() || '0',
        ah: [1.90, 2.00],
        oul: document.getElementById('nOuLine').value.trim() || '2.5',
        ou: [1.90, 1.96]
      }
    };
    if(!payload.id){ document.getElementById('nErr').textContent = '请填写比赛编号'; return; }
    if(payload.h === payload.a){ document.getElementById('nErr').textContent = '主队和客队不能相同'; return; }
    api('/api/admin/matches', {method:'POST', body: JSON.stringify(payload)})
      .then(function(){ closeModal(); loadMatches().then(function(){ loadStats(); }); })
      .catch(function(err){ document.getElementById('nErr').textContent = err.message; });
  };
}

/* ---------- 投注订单详情 ---------- */
function openBetDetail(b){
  var n = (b.items || []).length;
  function cell(k, v){ return '<div><div class="muted" style="font-size:11px;margin-bottom:2px">' + k + '</div><div style="font-weight:600">' + v + '</div></div>'; }
  var legs = (b.items || []).map(function(it, i){
    var m = matchOf(it.mid);
    return '<tr><td class="muted">' + (i + 1) + '</td>' +
      '<td>' + (m ? esc(teamCn(m.h) + ' vs ' + teamCn(m.a)) : '<span class="muted">赛事已下架 ' + esc(it.mid || '') + '</span>') + '</td>' +
      '<td>' + esc(MKLABEL[it.mk] || it.mk || '') + '</td>' +
      '<td>' + esc(pickLabel(it.mk, it.pk, m)) + '</td>' +
      '<td style="font-family:Barlow">' + esc(it.od) + '</td></tr>';
  }).join('');
  var html = '<div class="overlay" data-close><div class="modal" style="max-width:600px" onclick="event.stopPropagation()">' +
    '<div class="modal-hd"><b>投注订单详情</b><div class="sp"></div><button class="btn btn-o btn-s" data-closebtn>关闭</button></div>' +
    '<div class="modal-bd">' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px 16px;font-size:12.5px;margin-bottom:14px">' +
        cell('投注编号', esc(b.ticket)) +
        cell('订单状态', '<span class="tag tag-' + esc(b.status) + '">' + esc(statusLabel(b.status)) + '</span>') +
        cell('用户', esc((b.name || '—') + (b.phone ? ' · ' + b.phone : '') + (b.client ? '（' + b.client + '）' : ''))) +
        cell('下单时间', esc(dt(b.createdAt))) +
        cell('投注金额', fmt(b.stake)) +
        cell('预计返还', fmt(b.ret)) +
        cell('投注类型', n > 1 ? (n + ' 串 1（串关）') : '单关') +
        cell('注数', n + ' 注') +
      '</div>' +
      '<div style="max-height:38vh;overflow:auto"><table><thead><tr><th>#</th><th>比赛</th><th>玩法</th><th>选项</th><th>赔率</th></tr></thead><tbody>' +
        (legs || '<tr><td colspan="5" class="muted" style="padding:18px">无明细</td></tr>') + '</tbody></table></div>' +
    '</div>' +
    '<div class="modal-ft"><button class="btn btn-o" data-closebtn>关闭</button></div></div></div>';
  document.getElementById('modal-root').innerHTML = html;
  bindOverlay();
}

/* ---------- 串关赔率设置 ---------- */
function openParlayModal(){
  api('/api/admin/parlay').then(function(cfg){
    var enabled = !!(cfg && cfg.enabled);
    var bonus = (cfg && cfg.bonus) || {};
    function row(n){
      var v = bonus[String(n)];
      return '<div class="field"><label>' + n + ' 串 1 加成（%）</label>' +
        '<input class="odds-input" id="pb' + n + '" type="number" min="0" max="200" step="1" value="' + (v == null ? '' : v) + '" placeholder="例如 ' + (n * 5) + '"></div>';
    }
    var html = '<style>.sww{position:relative;width:44px;height:24px;border-radius:99px;background:rgba(255,255,255,.14);flex:0 0 auto;transition:background .18s}.sww input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;margin:0}.sww b{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:left .18s}.sww input:checked~b{left:23px}.sww:has(input:checked){background:#22c55e}</style>' +
      '<div class="overlay" data-close><div class="modal" style="max-width:560px" onclick="event.stopPropagation()">' +
      '<div class="modal-hd"><b>串关（串赛）赔率</b><div class="sp"></div><button class="btn btn-o btn-s" data-closebtn>关闭</button></div>' +
      '<div class="modal-bd">' +
        '<div class="hint" style="margin-bottom:12px;line-height:1.7">串关返还 = 投注金额 × 各场赔率相乘 ×（1 + 对应串数加成）。单关不受影响。填 0 或不填表示该档无加成；保存后前台立即按新规则显示预计返还，下注时由服务端按同一规则计算。</div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border:1px solid rgba(255,255,255,.08);border-radius:10px;margin-bottom:12px">' +
          '<div><div style="font-size:13px;font-weight:600">启用串关加成</div>' +
          '<div class="hint" style="margin-top:2px">关闭时串关只按赔率相乘计算，不加成</div></div>' +
          '<label class="sww"><input type="checkbox" id="pbOn"' + (enabled ? ' checked' : '') + '><b></b></label></div>' +
        '<div class="row2">' + row(2) + row(3) + '</div>' +
        '<div class="row2">' + row(4) + row(5) + '</div>' +
        '<div class="row2">' + row(6) + '</div>' +
        '<div id="pbPreview" class="hint" style="margin-top:6px;line-height:1.7"></div>' +
        '<div class="err" id="pbErr"></div>' +
      '</div>' +
      '<div class="modal-ft"><button class="btn btn-o" data-closebtn>取消</button>' +
      '<button class="btn btn-p" id="pbSave">保存</button></div></div></div>';
    document.getElementById('modal-root').innerHTML = html;
    bindOverlay();
    function preview(){
      var n = 3, odds = 2, stake = 100;
      var pct = Number(document.getElementById('pb' + n).value) || 0;
      var on = document.getElementById('pbOn').checked;
      var base = stake * Math.pow(odds, n);
      var paid = on ? base * (1 + pct / 100) : base;
      document.getElementById('pbPreview').textContent =
        '示例：' + n + ' 串 1，三场赔率均 2.00，投 ' + stake + ' 分 → 基础 ' + fmt(base) +
        (on && pct > 0 ? '，加成 ' + pct + '% → 返还 ' + fmt(Math.round(paid)) : '，加成未启用 → 返还 ' + fmt(Math.round(base)));
    }
    [2,3,4,5,6].forEach(function(n){ var el = document.getElementById('pb' + n); if(el) el.oninput = preview; });
    document.getElementById('pbOn').onchange = preview;
    preview();
    document.getElementById('pbSave').onclick = function(){
      var body = { enabled: document.getElementById('pbOn').checked, bonus: {} };
      [2,3,4,5,6,7,8].forEach(function(n){
        var el = document.getElementById('pb' + n);
        if(!el) return;
        var v = Number(el.value);
        body.bonus[String(n)] = Number.isFinite(v) && v > 0 ? Math.min(200, v) : 0;
      });
      api('/api/admin/parlay', {method:'PUT', body: JSON.stringify(body)})
        .then(function(){ closeModal(); toastNote('串关赔率已保存'); })
        .catch(function(err){ document.getElementById('pbErr').textContent = err.message; });
    };
  }).catch(function(err){ alert('读取串关设置失败：' + err.message); });
}
function toastNote(msg){
  var t = document.getElementById('parlayBtn');
  if(t){ t.textContent = msg; setTimeout(function(){ t.textContent = '串关赔率'; }, 1600); }
}
function openOddsModal(m){
  var o = m.o || {};
  var ah = o.ah || [1.9, 2.0];
  var ou = o.ou || [1.9, 1.96];
  var html = '<div class="overlay" data-close><div class="modal" style="max-width:480px" onclick="event.stopPropagation()">' +
    '<div class="modal-hd"><b>赔率设置 · ' + esc(m.id) + '</b><div class="sp"></div><button class="btn btn-o btn-s" data-closebtn>关闭</button></div>' +
    '<div class="modal-bd">' +
      '<div class="hint" style="margin-bottom:10px">' + esc(m.h) + ' vs ' + esc(m.a) + '</div>' +
      '<div class="row3"><div class="field"><label>主胜</label><input id="oH" value="' + esc(o.h) + '"></div>' +
      '<div class="field"><label>平局</label><input id="oD" value="' + esc(o.d) + '"></div>' +
      '<div class="field"><label>客胜</label><input id="oA" value="' + esc(o.a) + '"></div></div>' +
      '<div class="row3"><div class="field"><label>让球盘口</label><input id="oAhLine" value="' + esc(o.ahl || '0') + '"></div>' +
      '<div class="field"><label>让球主队水位</label><input id="oAh1" value="' + esc(ah[0]) + '"></div>' +
      '<div class="field"><label>让球客队水位</label><input id="oAh2" value="' + esc(ah[1]) + '"></div></div>' +
      '<div class="row3"><div class="field"><label>大小球盘口</label><input id="oOuLine" value="' + esc(o.oul || '2.5') + '"></div>' +
      '<div class="field"><label>大球水位</label><input id="oOu1" value="' + esc(ou[0]) + '"></div>' +
      '<div class="field"><label>小球水位</label><input id="oOu2" value="' + esc(ou[1]) + '"></div></div>' +
      '<div class="err" id="oErr"></div>' +
    '</div>' +
    '<div class="modal-ft"><button class="btn btn-o" data-closebtn>取消</button>' +
    '<button class="btn btn-p" id="oSave">保存赔率</button></div></div></div>';
  document.getElementById('modal-root').innerHTML = html;
  bindOverlay();
  document.getElementById('oSave').onclick = function(){
    var o2 = {
      h: Number(document.getElementById('oH').value) || o.h,
      d: Number(document.getElementById('oD').value) || o.d,
      a: Number(document.getElementById('oA').value) || o.a,
      ahl: document.getElementById('oAhLine').value.trim(),
      ah: [Number(document.getElementById('oAh1').value) || 1.9, Number(document.getElementById('oAh2').value) || 2.0],
      oul: document.getElementById('oOuLine').value.trim(),
      ou: [Number(document.getElementById('oOu1').value) || 1.9, Number(document.getElementById('oOu2').value) || 1.96]
    };
    api('/api/admin/matches/' + encodeURIComponent(m.id), {method:'PATCH', body: JSON.stringify({o: o2})})
      .then(function(){ closeModal(); loadMatches(); })
      .catch(function(err){ document.getElementById('oErr').textContent = err.message; });
  };
}

/* ---------- 用户管理弹窗 ---------- */
function openUserModal(u){
  u = u || null;
  var title = u ? '编辑用户' : '新增用户';
  var html = '<div class="overlay"><div class="modal" style="max-width:480px">' +
    '<div class="modal-hd"><b>' + title + '</b><div class="sp"></div><button class="btn btn-o btn-s" data-closebtn>关闭</button></div>' +
    '<div class="modal-bd">' +
      (u ? '<div class="hint" style="margin-bottom:10px">用户编号：' + esc(u.uid) + '</div>'
         : '<div class="field"><label>用户编号（留空自动生成）</label><input id="uUid" placeholder="U123456789"></div>') +
      '<div class="row2"><div class="field"><label>昵称</label><input id="uName" value="' + esc(u ? u.name : '') + '" placeholder="例如 王先生"></div>' +
      '<div class="field"><label>手机号</label><input id="uPhone" value="' + esc(u ? u.phone : '') + '" placeholder="选填"></div></div>' +
      (u ? '' : '<div class="field"><label>初始积分</label><input id="uBal" value="0" placeholder="0"></div>') +
      '<div class="field"><label>状态</label><select id="uStatus">' + opt('active','正常', u ? u.status : 'active') + opt('banned','已封禁', u ? u.status : 'active') + '</select></div>' +
      '<div class="field"><label>备注</label><input id="uNote" value="' + esc(u ? u.note : '') + '" placeholder="选填，便于内部标记"></div>' +
      '<div class="err" id="uErr"></div>' +
    '</div>' +
    '<div class="modal-ft"><button class="btn btn-o" data-closebtn>取消</button>' +
    '<button class="btn btn-p" id="uSave">保存</button></div></div></div>';
  document.getElementById('modal-root').innerHTML = html;
  bindOverlay();
  document.getElementById('uSave').onclick = function(){
    var name = document.getElementById('uName').value.trim();
    if(!name){ document.getElementById('uErr').textContent = '请填写昵称'; return; }
    var payload = {
      name: name,
      phone: document.getElementById('uPhone').value.trim(),
      status: document.getElementById('uStatus').value,
      note: document.getElementById('uNote').value.trim()
    };
    var p;
    if(u){
      p = api('/api/admin/users/' + encodeURIComponent(u.uid), {method:'PATCH', body: JSON.stringify(payload)});
    } else {
      payload.uid = document.getElementById('uUid').value.trim();
      payload.balance = Number(document.getElementById('uBal').value) || 0;
      p = api('/api/admin/users', {method:'POST', body: JSON.stringify(payload)});
    }
    p.then(function(){ closeModal(); loadUsers(); loadLedger(); loadStats(); })
     .catch(function(err){ document.getElementById('uErr').textContent = err.message; });
  };
}

function openAmountModal(u){
  var html = '<div class="overlay"><div class="modal" style="max-width:480px">' +
    '<div class="modal-hd"><b>充值 / 扣减 · ' + esc(u.uid) + '</b><div class="sp"></div><button class="btn btn-o btn-s" data-closebtn>关闭</button></div>' +
    '<div class="modal-bd">' +
      '<div class="hint" style="margin-bottom:10px">当前余额 ' + fmt(u.balance) + ' 积分 · ' + esc(u.name || '') + '</div>' +
      '<div class="row2"><div class="field"><label>类型</label><select id="aKind">' + opt('recharge','充值（+）', 'recharge') + opt('withdraw','提现（-）', 'recharge') + opt('adjust','调整（带正负号）', 'recharge') + '</select></div>' +
      '<div class="field"><label>积分金额</label><input id="aAmount" value="10000" placeholder="10000"></div></div>' +
      '<div class="field"><label>备注</label><input id="aRemark" placeholder="例如 线下充值 / 活动赠送 / 违规扣减"></div>' +
      '<div class="err" id="aErr"></div>' +
    '</div>' +
    '<div class="modal-ft"><button class="btn btn-o" data-closebtn>取消</button>' +
    '<button class="btn btn-p" id="aSave">确认记账</button></div></div></div>';
  document.getElementById('modal-root').innerHTML = html;
  bindOverlay();
  document.getElementById('aSave').onclick = function(){
    var amount = Number(document.getElementById('aAmount').value);
    if(!amount){ document.getElementById('aErr').textContent = '请填写金额'; return; }
    api('/api/admin/users/' + encodeURIComponent(u.uid) + '/balance', {
      method:'POST',
      body: JSON.stringify({
        kind: document.getElementById('aKind').value,
        amount: amount,
        remark: document.getElementById('aRemark').value.trim()
      })
    }).then(function(){ closeModal(); loadUsers(); loadLedger(); loadStats(); })
      .catch(function(err){ document.getElementById('aErr').textContent = err.message; });
  };
}

function openUserLedger(u){
  api('/api/admin/ledger/' + encodeURIComponent(u.uid)).then(function(rows){
    var body = rows.length ? rows.map(function(r){
      return '<tr><td class="muted">' + esc(dt(r.createdAt)) + '</td><td>' + esc(kindLabel(r.kind)) + '</td>' +
        '<td class="' + (r.amount >= 0 ? 'pos' : 'neg') + '">' + (r.amount >= 0 ? '+' : '') + fmt(r.amount) + '</td>' +
        '<td>' + (r.balance === null ? '—' : fmt(r.balance)) + '</td>' +
        '<td class="muted">' + esc(r.ref || '—') + '</td><td class="muted">' + esc(r.remark || '') + '</td></tr>';
    }).join('') : '<tr><td colspan="6" class="muted" style="padding:20px">暂无流水</td></tr>';
    document.getElementById('modal-root').innerHTML = '<div class="overlay"><div class="modal" style="max-width:640px">' +
      '<div class="modal-hd"><b>账单明细 · ' + esc(u.uid) + '</b><div class="sp"></div><button class="btn btn-o btn-s" data-closebtn>关闭</button></div>' +
      '<div class="modal-bd" style="padding:0"><div style="max-height:60vh;overflow:auto"><table><thead><tr><th>时间</th><th>类型</th><th>金额</th><th>记账后余额</th><th>关联单号</th><th>备注</th></tr></thead><tbody>' + body + '</tbody></table></div></div>' +
      '<div class="modal-ft"><button class="btn btn-o" data-closebtn>关闭</button></div></div></div>';
    bindOverlay();
  }).catch(function(err){ alert(err.message); });
}

function openLedgerModal(){
  var html = '<div class="overlay"><div class="modal" style="max-width:480px">' +
    '<div class="modal-hd"><b>记一笔账单</b><div class="sp"></div><button class="btn btn-o btn-s" data-closebtn>关闭</button></div>' +
    '<div class="modal-bd">' +
      '<div class="field"><label>用户编号</label><input id="lUid" placeholder="例如 U123456789"></div>' +
      '<div class="row2"><div class="field"><label>类型</label><select id="lKind">' + opt('recharge','充值（+）', 'recharge') + opt('withdraw','提现（-）', 'recharge') + opt('adjust','调整（带正负号）', 'recharge') + '</select></div>' +
      '<div class="field"><label>积分金额</label><input id="lAmount" value="10000"></div></div>' +
      '<div class="field"><label>备注</label><input id="lRemark" placeholder="例如 线下充值 / 活动赠送"></div>' +
      '<div class="hint">会同步修改该用户的积分余额，并生成一条账单流水</div>' +
      '<div class="err" id="lErr"></div>' +
    '</div>' +
    '<div class="modal-ft"><button class="btn btn-o" data-closebtn>取消</button>' +
    '<button class="btn btn-p" id="lSave">确认记账</button></div></div></div>';
  document.getElementById('modal-root').innerHTML = html;
  bindOverlay();
  document.getElementById('lSave').onclick = function(){
    var uid = document.getElementById('lUid').value.trim();
    var amount = Number(document.getElementById('lAmount').value);
    if(!uid){ document.getElementById('lErr').textContent = '请填写用户编号'; return; }
    if(!amount){ document.getElementById('lErr').textContent = '请填写金额'; return; }
    api('/api/admin/users/' + encodeURIComponent(uid) + '/balance', {
      method:'POST',
      body: JSON.stringify({
        kind: document.getElementById('lKind').value,
        amount: amount,
        remark: document.getElementById('lRemark').value.trim()
      })
    }).then(function(){ closeModal(); loadLedger(); loadUsers(); loadStats(); })
      .catch(function(err){ document.getElementById('lErr').textContent = err.message; });
  };
}

function bindOverlay(){
  Array.prototype.forEach.call(document.querySelectorAll('[data-closebtn]'), function(el){
    el.onclick = closeModal;
  });
  Array.prototype.forEach.call(document.querySelectorAll('.overlay'), function(el){
    el.onclick = function(e){ if(e.target === el) closeModal(); };
  });
}
function closeModal(){ document.getElementById('modal-root').innerHTML = ''; }

function bind(){
  Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function(b){
    b.onclick = function(){
      state.tab = b.getAttribute('data-tab');
      if(state.tab === 'bets') return loadBets();
      if(state.tab === 'users') return loadUsers();
      if(state.tab === 'ledger') return loadLedger();
      render();
    };
  });
  var addBtn = document.getElementById('addMatch');
  if(addBtn) addBtn.onclick = openAddModal;
  var parlayBtn = document.getElementById('parlayBtn');
  if(parlayBtn) parlayBtn.onclick = openParlayModal;
  var resultsBtn = document.getElementById('resultsBtn');
  if(resultsBtn) resultsBtn.onclick = function(){
    resultsBtn.textContent = '结算中…';
    api('/api/admin/results', {method:'POST', body: JSON.stringify({})})
      .then(function(s){
        resultsBtn.textContent = '结算同步';
        if(!s.ok){ alert('结算同步失败：' + (s.error || '未知错误')); return; }
        var lines = (s.updated || []).map(function(x){ return x.home + ' ' + x.score + ' ' + x.away; });
        var settle = s.settle || {};
        alert('比分回写 ' + (s.updated ? s.updated.length : 0) + ' 场' +
          (lines.length ? '\n' + lines.join('\n') : '') +
          '\n自动结算：中奖 ' + (settle.won || 0) + ' 张，未中 ' + (settle.lost || 0) + ' 张，派奖 ' + (settle.paid || 0) + ' 积分' +
          (s.note ? '\n' + s.note : ''));
        loadMatches().then(function(){ loadStats(); });
      })
      .catch(function(err){ resultsBtn.textContent = '结算同步'; alert(err.message); });
  };
  var syncBtn = document.getElementById('syncBtn');
  if(syncBtn) syncBtn.onclick = function(){
    syncBtn.textContent = '同步中…';
    api('/api/admin/sync', {method:'POST', body: JSON.stringify({})})
      .then(function(s){
        syncBtn.textContent = '同步真实赛事';
        if(!s.ok){ alert('同步失败：' + (s.error || '未知错误')); return; }
        var lines = (s.sports || []).map(function(x){ return x.lg + '：' + (x.error ? ('失败 ' + x.error) : (x.count + ' 场')); });
        alert('同步完成（' + new Date(s.time).toLocaleString() + '）\n' + lines.join('\n') +
          '\n额度剩余：' + (s.remaining == null ? '未知' : s.remaining) +
          (s.unmatched && s.unmatched.length ? '\n未识别队名（已自动建队）：' + s.unmatched.slice(0, 10).join('、') : ''));
        loadMatches().then(function(){ loadStats(); });
      })
      .catch(function(err){ syncBtn.textContent = '同步真实赛事'; alert(err.message); });
  };
  var jcBtn = document.getElementById('jcBtn');
  if(jcBtn) jcBtn.onclick = function(){
    jcBtn.textContent = '竞彩同步中…';
    api('/api/admin/jc', {method:'POST', body: JSON.stringify({})})
      .then(function(s){
        jcBtn.textContent = '竞彩同步';
        if(!s.ok){ alert('竞彩同步失败：' + (s.error || '未知错误')); return; }
        alert('竞彩同步完成：' + (s.day || '') + '\n在售 ' + s.events + ' 场，新增 ' + s.upserted + ' 场，合并已有 ' + s.merged + ' 场，全玩法 ' + s.oddsFull + ' 场' + ((s.errors && s.errors.length) ? ('\n异常：' + s.errors.slice(0,3).join('；')) : ''));
        loadMatches(); loadStats();
      })
      .catch(function(err){ jcBtn.textContent = '竞彩同步'; alert(err.message); });
  };
  var jcResBtn = document.getElementById('jcResBtn');
  if(jcResBtn) jcResBtn.onclick = function(){
    jcResBtn.textContent = '赛果同步中…';
    api('/api/admin/jcresults', {method:'POST', body: JSON.stringify({})})
      .then(function(s){
        jcResBtn.textContent = '竞彩赛果';
        if(!s.ok){ alert('竞彩赛果同步失败：' + (s.error || '未知错误')); return; }
        var st = s.settle || {};
        alert('竞彩赛果同步：检查 ' + s.checked + ' 场，已完赛 ' + s.finished + ' 场，回写比分 ' + s.updated + ' 场' +
          (st.checked != null ? ('\n结算：检查 ' + st.checked + ' 单，中奖 ' + st.won + ' 单，未中 ' + st.lost + ' 单' + (st.waiting ? '，待定 ' + st.waiting + ' 单' : '')) : ''));
        loadMatches(); loadBets(); loadStats();
      })
      .catch(function(err){ jcResBtn.textContent = '竞彩赛果'; alert(err.message); });
  };
  var settleBtn = document.getElementById('settleBtn');
  if(settleBtn) settleBtn.onclick = function(){
    if(!confirm('按已结束赛事的比分，把当前所有待结算注单结算一遍？中奖注会自动派奖到账。')) return;
    settleBtn.textContent = '结算中…';
    api('/api/admin/settle', {method:'POST', body: JSON.stringify({})})
      .then(function(s){
        settleBtn.textContent = '一键结算';
        alert('共检查 ' + s.checked + ' 单：中奖 ' + s.won + ' 单（派奖 ' + fmt(s.paid) + ' 分），未中 ' + s.lost + ' 单' +
          (s.waiting ? '，待定 ' + s.waiting + ' 单（比赛未结束或含无法自动判定的玩法）' : ''));
        loadBets(); loadLedger(); loadStats();
      })
      .catch(function(err){ settleBtn.textContent = '一键结算'; alert(err.message); });
  };

  Array.prototype.forEach.call(document.querySelectorAll('[data-save]'), function(btn){
    btn.onclick = function(){
      var tr = btn.closest('tr');
      var id = tr.getAttribute('data-id');
      var body = {};
      var odds = {};
      Array.prototype.forEach.call(tr.querySelectorAll('[data-f]'), function(el){
        var f = el.getAttribute('data-f');
        if(f === 'sc'){
          var v = el.value.trim();
          body.sc = v ? v.split(':').map(function(x){ return parseInt(x, 10) || 0; }) : null;
        } else if(f === 'min'){ body.min = parseInt(el.value, 10) || 0; }
        else if(f === 'oh'){ odds.h = Number(el.value) || 0; }
        else if(f === 'od'){ odds.d = Number(el.value) || 0; }
        else if(f === 'oa'){ odds.a = Number(el.value) || 0; }
        else { body[f] = el.value; }
      });
      var m = state.matches.filter(function(x){ return x.id === id; })[0] || {};
      body.o = Object.assign({}, (m.o || {}), odds);
      api('/api/admin/matches/' + encodeURIComponent(id), {method:'PATCH', body: JSON.stringify(body)})
        .then(function(r){
          btn.textContent = '已保存';
          setTimeout(function(){ btn.textContent = '保存'; }, 1200);
          loadStats();
          if(r && r.settle){
            var s = r.settle;
            if(s.checked){
              alert('结算完成：中奖 ' + s.won + ' 单（派奖 ' + fmt(s.paid) + ' 分），未中 ' + s.lost + ' 单' +
                (s.waiting ? '，还有 ' + s.waiting + ' 单等待其他比赛结束或需人工处理' : ''));
              loadBets(); loadLedger(); loadStats();
            }
          }
          loadMatches();
        })
        .catch(function(err){ alert(err.message); });
    };
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-odds]'), function(btn){
    btn.onclick = function(){
      var id = btn.closest('tr').getAttribute('data-id');
      var m = state.matches.filter(function(x){ return x.id === id; })[0];
      if(m) openOddsModal(m);
    };
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-del]'), function(btn){
    btn.onclick = function(){
      var id = btn.closest('tr').getAttribute('data-id');
      if(!confirm('确定删除赛事 ' + id + ' ？')) return;
      api('/api/admin/matches/' + encodeURIComponent(id), {method:'DELETE'})
        .then(function(){ loadMatches().then(function(){ loadStats(); }); });
    };
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-bet]'), function(sel){
    sel.onchange = function(){
      api('/api/admin/bets/' + sel.getAttribute('data-bet'), {method:'PATCH', body: JSON.stringify({status: sel.value})})
        .then(function(){ loadBets(); loadLedger(); loadStats(); });
    };
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-bdet]'), function(btn){
    btn.onclick = function(){
      var id = btn.getAttribute('data-bdet');
      var b = state.bets.filter(function(x){ return String(x.id) === String(id); })[0];
      if(b) openBetDetail(b);
    };
  });

  /* 用户管理操作 */
  var addUser = document.getElementById('addUser');
  if(addUser) addUser.onclick = function(){ openUserModal(null); };
  var userSearch = document.getElementById('userSearch');
  if(userSearch) userSearch.onclick = function(){
    state.userQuery = document.getElementById('userQ').value.trim();
    loadUsers();
  };
  var userQ = document.getElementById('userQ');
  if(userQ) userQ.onkeydown = function(e){ if(e.key === 'Enter'){ state.userQuery = userQ.value.trim(); loadUsers(); } };

  Array.prototype.forEach.call(document.querySelectorAll('[data-amt]'), function(btn){
    btn.onclick = function(){
      var uid = btn.closest('tr').getAttribute('data-uid');
      var u = state.users.filter(function(x){ return x.uid === uid; })[0];
      if(u) openAmountModal(u);
    };
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-uledger]'), function(btn){
    btn.onclick = function(){
      var uid = btn.closest('tr').getAttribute('data-uid');
      var u = state.users.filter(function(x){ return x.uid === uid; })[0];
      if(u) openUserLedger(u);
    };
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-uedit]'), function(btn){
    btn.onclick = function(){
      var uid = btn.closest('tr').getAttribute('data-uid');
      var u = state.users.filter(function(x){ return x.uid === uid; })[0];
      if(u) openUserModal(u);
    };
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-udel]'), function(btn){
    btn.onclick = function(){
      var uid = btn.closest('tr').getAttribute('data-uid');
      if(!confirm('确定删除用户 ' + uid + ' ？其账单流水会保留。')) return;
      api('/api/admin/users/' + encodeURIComponent(uid), {method:'DELETE'})
        .then(function(){ loadUsers(); loadStats(); });
    };
  });

  /* 账单管理操作 */
  var addLedger = document.getElementById('addLedger');
  if(addLedger) addLedger.onclick = openLedgerModal;
  var ledgerSearch = document.getElementById('ledgerSearch');
  if(ledgerSearch) ledgerSearch.onclick = function(){
    state.ledgerKind = document.getElementById('ledgerKind').value;
    state.ledgerUid = document.getElementById('ledgerUid').value.trim();
    loadLedger();
  };
  var ledgerKind = document.getElementById('ledgerKind');
  if(ledgerKind) ledgerKind.onchange = function(){ state.ledgerKind = ledgerKind.value; loadLedger(); };
}

function loadStats(){ return api('/api/admin/stats').then(function(s){ state.stats = s; render(); }); }
function loadMatches(){ return api('/api/admin/matches').then(function(d){ state.matches = d; }); }
function loadTeams(){ return api('/api/admin/teams').then(function(d){ state.teams = d; }); }
function loadBets(){ return api('/api/admin/bets?limit=50').then(function(d){ state.bets = d; }).then(render); }
function loadUsers(){
  var q = state.userQuery ? '?q=' + encodeURIComponent(state.userQuery) : '';
  return api('/api/admin/users' + q).then(function(d){ state.users = d; render(); });
}
function loadLedger(){
  var qs = [];
  if(state.ledgerKind) qs.push('kind=' + encodeURIComponent(state.ledgerKind));
  if(state.ledgerUid) qs.push('uid=' + encodeURIComponent(state.ledgerUid));
  var q = qs.length ? '?' + qs.join('&') : '';
  return api('/api/admin/ledger' + q).then(function(d){ state.ledger = d.items; state.ledgerSummary = d.summary; render(); });
}
function load(){
  return Promise.all([loadTeams(), loadMatches()])
    .then(function(){ return loadStats(); })
    .then(function(){
      if(state.tab === 'bets') return loadBets();
      if(state.tab === 'users') return loadUsers();
      if(state.tab === 'ledger') return loadLedger();
    })
    .catch(function(err){ if(err.message !== 'unauthorized') console.error(err); });
}

api('/api/admin/session').then(function(s){
  if(s.loggedIn){ state.user = s.user; load(); } else { loginView(); }
}).catch(function(){ loginView(); });
