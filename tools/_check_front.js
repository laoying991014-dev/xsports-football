
/* =========================================================
   休闲体育 · 足球赛事平台（真实版）
   账号、余额、投注、账单全部存在独立 Supabase 数据库
   ========================================================= */

/* ---------------- 1. 状态与工具 ---------------- */
var state = {
  lang: 'cn',
  league: 'all',
  route: { name: 'home', id: null },
  tab: 'match',
  filter: 'all',
  slip: [],
  stake: 10000,
  balance: 0,
  bets: [],
  ledger: [],
  follows: [],
  user: { loggedIn: false, uid: '', username: '', name: '', level: '' },
  tick: 0,
  admin: 'overview',
  statsTab: 'table',
  statsLg: 'EPL',
  authTab: 'login',
  authMode: 'phone',
  h2h: { id: null, loading: false, loaded: false, list: [] }
};
var LSKEY = 'xsports_state_v2';

function saveState(){
  try{
    localStorage.setItem(LSKEY, JSON.stringify({
      lang: state.lang, slip: state.slip, stake: state.stake, follows: state.follows
    }));
  }catch(e){}
}
function loadState(){
  try{
    var raw = localStorage.getItem(LSKEY);
    if(!raw) return;
    var o = JSON.parse(raw);
    if(o.lang) state.lang = o.lang;
    if(Array.isArray(o.slip)) state.slip = o.slip;
    if(typeof o.stake === 'number') state.stake = o.stake >= 1000 ? o.stake : 10000;
    if(Array.isArray(o.follows)) state.follows = o.follows.filter(function(x){ return typeof x === 'string'; });
    fixStake();
  }catch(e){}
}

/* 服务端账号同步：登录态、余额、投注记录、账单 */
function fmtStamp(v){
  if(!v) return '';
  var d = new Date(v);
  function p(n){ return n < 10 ? '0' + n : '' + n; }
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
var kickedOnce = false;
function kickedOut(){
  if(kickedOnce) return;
  kickedOnce = true;
  toast(L('账号已在其他设备登录，当前设备已被强制下线','Signed in on another device — this device has been signed out'));
  go('login');
}
function syncAccount(){
  fetch('/api/auth/me', {credentials:'same-origin'}).then(function(r){ return r.json(); })
    .then(function(d){
      if(d && d.loggedIn){
        state.user = {
          loggedIn: true, uid: d.user.uid, username: d.user.username,
          name: d.user.name || d.user.username, level: d.user.status === 'banned' ? L('已封禁','Banned') : L('正式会员','Member')
        };
        state.balance = d.user.balance;
        loadMyBets();
        loadMyLedger();
        loadFollows();
      } else {
        state.user = { loggedIn:false, uid:'', username:'', name:'', level:'' };
        state.balance = 0;
        state.bets = [];
        state.ledger = [];
        if(d && d.kicked) kickedOut();
      }
      render();
    })
    .catch(function(){});
}
function loadMyBets(){
  if(!state.user.loggedIn) return;
  fetch('/api/my/bets', {credentials:'same-origin'}).then(function(r){ return r.ok ? r.json() : []; })
    .then(function(rows){
      state.bets = (rows || []).map(function(b){
        return {
          id: b.ticket, uid: state.user.uid, items: b.items || [], stake: b.stake, ret: b.ret,
          time: fmtStamp(b.createdAt), status: b.status, result: b.status === 'won' ? '+' + b.ret : (b.status === 'lost' ? '0' : '—')
        };
      }).filter(function(b){
        return b.items && b.items.length;
      });
      render();
    }).catch(function(){});
}
function loadMyLedger(){
  if(!state.user.loggedIn) return;
  fetch('/api/my/ledger', {credentials:'same-origin'}).then(function(r){ return r.ok ? r.json() : []; })
    .then(function(rows){ state.ledger = rows || []; render(); })
    .catch(function(){});
}
function reloadAccount(){
  if(state.user && state.user.loggedIn){ loadMyBets(); loadMyLedger(); loadFollows(); }
}
/* 关注/收藏：本地即时生效，登录后与账号收藏合并同步 */
function isFollowed(mid){ return state.follows.indexOf(mid) > -1; }
function loadFollows(){
  if(!state.user.loggedIn) return;
  fetch('/api/my/follows', {credentials:'same-origin'}).then(function(r){ return r.ok ? r.json() : null; })
    .then(function(ids){
      if(!Array.isArray(ids)) return;
      state.follows = ids;
      saveState(); render();
    }).catch(function(){});
}
function toggleFollow(mid){
  if(!matchById(mid)) return;
  var on = !isFollowed(mid);
  state.follows = on ? [mid].concat(state.follows) : state.follows.filter(function(x){ return x !== mid; });
  saveState(); render();
  toast(on ? L('已收藏本场比赛','Match saved to following') : L('已取消收藏','Removed from following'));
  if(state.user.loggedIn){
    fetch('/api/my/follows', {
      method:'POST', credentials:'same-origin',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({mid: mid, on: on})
    }).then(function(r){ return r.ok ? r.json() : null; })
      .then(function(d){ if(d && Array.isArray(d.follows)){ state.follows = d.follows; saveState(); render(); } })
      .catch(function(){ toast(L('收藏已保存在本机，稍后会自动同步','Saved locally, will sync later')); });
  }
}
/* 结算后会改状态：登录状态下每 15 秒静默刷新一次注单与余额；同时检测是否被其他设备顶下线 */
setInterval(function(){
  if(!state.user || !state.user.loggedIn) return;
  if(location.hash.indexOf('login') > -1) return;
  fetch('/api/auth/me', {credentials:'same-origin'}).then(function(r){ return r.ok ? r.json() : null; })
    .then(function(d){
      if(d && d.kicked){
        state.user = {loggedIn:false, uid:'', username:'', name:'', level:''};
        state.balance = 0; state.bets = []; state.ledger = [];
        render(); kickedOut(); return;
      }
      if(d && d.loggedIn && d.user.balance !== state.balance){ state.balance = d.user.balance; }
      reloadAccount();
    }).catch(function(){});
}, 15000);

/* 本站用户编号：自动生成并保存在本机，后台“用户管理”按此编号归档 */
var CLIENT_ID = (function(){
  try{
    var k = 'xsports_client_id', v = localStorage.getItem(k);
    if(!v){ v = 'U' + String(Math.floor(Math.random()*900000000) + 100000000); localStorage.setItem(k, v); }
    return v;
  }catch(e){ return 'U' + String(Date.now()).slice(-9); }
})();

function L(cn, en){ return state.lang === 'en' ? en : cn; }
function n2(v){ return typeof v === 'number' ? v.toFixed(2) : v; }
function money(v){ return Math.round(v).toLocaleString('en-US'); }
/* 头部余额缩写：百万以上按万/亿压缩，避免长数字在窄屏换行；完整金额见 title 提示 */
function moneyHead(v){
  var n = Math.round(Number(v) || 0);
  if(n >= 100000000) return (n/100000000).toFixed(2).replace(/0+$/,'').replace(/\.$/,'') + '亿';
  if(n >= 1000000) return Math.round(n/10000) + '万';
  return money(n);
}

/* ---------------- 2. 数据 ---------------- */
var TEAMS = {};

/* 球队徽标映射：TEAMS 键 -> 真实队徽图片（自动识别，缺失时回退为缩写徽章） */
var TEAM_LOGO = {};

var LEAGUES = [
  {k:'all',cn:'全部',en:'All',ab:'ALL',c:'#00C878'},
  {k:'EPL',cn:'英超',en:'Premier League',ab:'PL',c:'#3D195B'},
  {k:'LALIGA',cn:'西甲',en:'La Liga',ab:'LL',c:'#E01B32'},
  {k:'SERIEA',cn:'意甲',en:'Serie A',ab:'SA',c:'#0B5FA5'},
  {k:'BUNDES',cn:'德甲',en:'Bundesliga',ab:'BL',c:'#D20515'},
  {k:'LIGUE1',cn:'法甲',en:'Ligue 1',ab:'L1',c:'#0A2C4E'},
  {k:'UCL',cn:'欧冠',en:'UCL',ab:'UCL',c:'#1B3F8B'},
  {k:'WC',cn:'世界杯',en:'World Cup',ab:'WC',c:'#B08A2E'},
  {k:'ASIA',cn:'亚洲赛事',en:'Asia',ab:'AFC',c:'#0E7A5F'}
];

function lgName(k){
  for(var i=0;i<LEAGUES.length;i++){ if(LEAGUES[i].k === k) return state.lang === 'en' ? LEAGUES[i].en : LEAGUES[i].cn; }
  return k;
}
function lgMeta(k){ for(var i=0;i<LEAGUES.length;i++){ if(LEAGUES[i].k === k) return LEAGUES[i]; } return LEAGUES[0]; }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function tname(id){ var t = TEAMS[id]; return t ? t[state.lang === 'en' ? 'en' : 'cn'] : (id || '—'); }

var DAY_TODAY = 'today';
var MATCHES = [];

var NEWS = [];

var STANDINGS = {};

var SCORERS = [];

/* 真实数据榜（ESPN 数据源，服务端缓存） */
var STATS = { leagues: [], updatedAt: '' };

/* 数据来源：服务端 API（独立数据库） */
var DATA_OK = false;
function applyBootstrap(d){
  if(d.teams) TEAMS = d.teams;
  if(d.logos) TEAM_LOGO = d.logos;
  if(d.matches) MATCHES = d.matches;
  if(d.news) NEWS = d.news;
  if(d.standings) STANDINGS = d.standings;
  if(d.scorers) SCORERS = d.scorers;
  if(d.stats && d.stats.leagues && d.stats.leagues.length){
    STATS = d.stats;
    if(!STATS.leagues.some(function(x){ return x.k === state.statsLg; })) state.statsLg = STATS.leagues[0].k;
  }
  if(d.parlay) PARLAY = d.parlay;
  SUPPORT = (d.support && d.support.url) ? d.support : { telegram: '', url: '' };
  /* 联赛标签以后台注册表为准：新联赛自动出现，不用改代码 */
  if(d.leagues && d.leagues.length) LEAGUES = d.leagues;
  sortByKickoff();
  DATA_OK = true;
}
function bootData(){
  var done = false;
  function start(){ if(done) return; done = true; bootRoute(); }
  fetch('/api/bootstrap', {cache:'no-store'}).then(function(r){ return r.json(); })
    .then(function(d){ applyBootstrap(d); reloadAccount(); done = true; bootRoute(); })
    .catch(function(){ start(); });
  setTimeout(function(){ if(!done) start(); }, 2500);
}

/* 今日焦点自动刷新：每 5 分钟拉一次最新赛程/赔率，只替换焦点卡片，不打断当前页面 */
var focusRefreshing = false;
var focusRefreshedAt = 0;
function refreshFocus(force){
  if(focusRefreshing) return;
  if(!force && Date.now() - focusRefreshedAt < 60 * 1000) return;
  var el = document.getElementById('focusHero');
  if(!el) return;
  focusRefreshing = true;
  focusRefreshedAt = Date.now();
  fetch('/api/bootstrap', {cache:'no-store'}).then(function(r){ return r.json(); })
    .then(function(d){
      applyBootstrap(d);
      var cur = document.getElementById('focusHero');
      if(cur) cur.innerHTML = focusHtml(focusMatch());
    })
    .catch(function(){})
    .then(function(){ focusRefreshing = false; });
}
setInterval(function(){ refreshFocus(false); }, 5 * 60 * 1000);
document.addEventListener('visibilitychange', function(){
  if(document.visibilityState === 'visible') refreshFocus(false);
});

/* ---------------- 3. 生成工具 ---------------- */
function crest(id, size, noWrap){
  var tm = TEAMS[id] || TEAMS.MCI;
  var s = size || 40;
  var fs = Math.max(9, Math.round(s * 0.34));
  var logo = TEAM_LOGO[id];
  var cls = 'crest-w' + (logo ? ' has-logo' : '');
  var img = logo ? '<img src="' + logo + '" alt="' + tm.ab + '" draggable="false" onerror="this.parentNode.classList.remove(\'has-logo\');this.remove()">' : '';
  return '<span class="' + cls + '" style="--c1:' + tm.c1 + ';--c2:' + tm.c2 + ';width:' + s + 'px;height:' + s + 'px">' +
    img + '<b class="crest-ab" style="font-size:' + fs + 'px">' + tm.ab + '</b></span>';
}

function hash(str){ var h = 2166136261; for(var i=0;i<str.length;i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); }
function pseudo(seed, i){ return (hash(seed + '|' + i) % 1000) / 1000; }
function pickOdds(seed, i, base){ return +(base * (0.88 + pseudo(seed, i) * 0.34)).toFixed(2); }

function matchById(id){ for(var i=0;i<MATCHES.length;i++){ if(MATCHES[i].id === id) return MATCHES[i]; } return null; }
function liveMin(m){
  if(m && m.ko){
    var el = Date.now() - Number(m.ko);
    if(el < 0) return 0;
    if(el < 45*60000) return Math.max(1, Math.floor(el/60000));
    if(el < 60*60000) return 45;
    if(el < 95*60000) return Math.min(90, 46 + Math.floor((el - 60*60000)/60000));
    return 90;
  }
  return Math.min(90, (m && m.min || 0));
}
function liveText(m){
  if(liveMin(m) === 45) return L('中场休息','Half-time');
  return L('进行中','LIVE') + " <span data-min-for=\"" + m.id + "\">" + liveMin(m) + "'</span>";
}
function stateLabelBody(m){
  if(m.st === 'live') return liveText(m);
  if(m.st === 'up') return m.closed ? L('已封彩','Closed') : L('未开始','Upcoming');
  return L('已结束','Full time');
}
function stateLabel(m){ return '<span data-state-for="'+m.id+'">'+stateLabelBody(m)+'</span>'; }
function stateClass(m){ return m.st === 'live' ? 'live' : (m.st === 'up' ? (m.closed ? 'closed' : 'up') : 'ft'); }
function isEnded(m){ return m.st === 'ft' || m.st === 'finished'; }
function dayLabel(d){
  if(d === 'today') return L('今天','Today');
  if(d === 'tmr') return L('明天','Tomorrow');
  if(d === 'wed') return L('周三','Wed');
  var iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
  if(iso){
    var target = new Date(+iso[1], +iso[2] - 1, +iso[3]);
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var diff = Math.round((target - today) / 86400000);
    if(diff === 0) return L('今天','Today');
    if(diff === 1) return L('明天','Tomorrow');
    if(diff === -1) return L('昨天','Yesterday');
    var wdCn = ['周日','周一','周二','周三','周四','周五','周六'];
    var wdEn = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    var label = L(wdCn[target.getDay()], wdEn[target.getDay()]);
    return (target.getMonth() + 1) + L('月','/') + target.getDate() + L('日','') + ' ' + label;
  }
  return L('待定','TBD');
}

/* 卡片上显示比赛当天日期：12月04日 */
function mdLabel(d){
  var iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
  if(!iso) return '';
  var mm = String(+iso[2]);
  var dd = iso[3];
  return L(mm + '月' + dd + '日', mm + '/' + dd);
}

function fmtTime(m){
  if(m.st === 'up') return dayLabel(m.day) + ' ' + m.time;
  return m.time;
}

/* 详情扩展数据（示例生成） */
var NAME_POOL = ['埃德森','沃克','迪亚斯','斯通斯','阿克','罗德里','德布劳内','B席','福登','格拉利什','哈兰德',
  '拉亚','廷伯','萨利巴','加布里埃尔','富安健洋','赖斯','厄德高','哈弗茨','萨卡','马丁内利','热苏斯',
  '阿利松','范戴克','科纳特','罗伯逊','阿诺德','麦卡利斯特','索博斯洛伊','琼斯','萨拉赫','迪亚斯','努涅斯',
  '桑切斯','库库雷利亚','巴迪亚西勒','科尔维尔','奇尔韦尔','凯塞多','恩佐','帕尔默','斯特林','穆德里克','杰克逊'];

function playersFor(teamId, seed){
  var names = [];
  var start = hash(teamId + seed) % (NAME_POOL.length - 18);
  for(var i=0;i<11;i++){ names.push({no: (i===0?1:(i+1)), name: NAME_POOL[(start+i) % NAME_POOL.length], pos: ['GK','RB','CB','CB','LB','DM','CM','AM','RW','ST','LW'][i]}); }
  var subs = [];
  for(var j=0;j<5;j++){ subs.push({no: 12+j, name: NAME_POOL[(start+11+j)%NAME_POOL.length], pos:['DF','MF','MF','FW','FW'][j]}); }
  return {xi:names, sub:subs, formation: ['4-3-3','4-2-3-1','3-4-3'][hash(teamId)%3]};
}

function eventsFor(m){
  var seed = m.id, evts = [];
  var minMax = m.st === 'live' ? liveMin(m) : 90;
  evts.push({m:0, type:'start', cn:'比赛开始', en:'Kick-off', team:null});
  if(minMax > 45) evts.push({m:45, type:'half', cn:'半场结束', en:'Half-time', team:null, score:'1 - 0'});
  var goalTimes = m.sc ? [12, 38, 56, 71, 84] : [12];
  var total = m.sc ? (m.sc[0] + m.sc[1]) : 0;
  for(var i=0;i<total;i++){
    var t = goalTimes[i] || (20 + i * 15);
    if(t > minMax) continue;
    var side = i % 2 === 0 ? 'h' : 'a';
    evts.push({m:t, type:'goal', cn:'进球', en:'Goal', team: side === 'h' ? m.h : m.a,
      scorer: NAME_POOL[(hash(m.id)+i*3)%NAME_POOL.length], score:'—'});
  }
  var yc = Math.floor(pseudo(seed,1)*3)+1;
  for(var y=0;y<yc;y++){
    var ty = 18 + y * 21;
    if(ty > minMax) continue;
    evts.push({m:ty, type:'yellow', cn:'黄牌', en:'Yellow card', team: (y%2===0? m.h : m.a), scorer: NAME_POOL[(hash(m.id)+y*7)%NAME_POOL.length]});
  }
  if(pseudo(seed,2) > 0.72 && minMax > 60){
    evts.push({m:63, type:'red', cn:'红牌', en:'Red card', team: m.a, scorer: NAME_POOL[(hash(m.id)+11)%NAME_POOL.length]});
  }
  if(minMax > 58){
    evts.push({m:58, type:'sub', cn:'换人', en:'Substitution', team: m.h, scorer: L('战术调整','Tactical change')});
  }
  if(m.st === 'ft') evts.push({m:90, type:'end', cn:'全场结束', en:'Full time', team:null});
  evts.sort(function(a,b){ return a.m - b.m; });
  return evts;
}

function statsFor(m){
  var seed = m.id, hg = m.sc ? m.sc[0] : 0, ag = m.sc ? m.sc[1] : 0;
  var poss = Math.round(44 + pseudo(seed,3) * 14);
  var rows = [
    {cn:'控球率',en:'Possession',h:poss,a:100-poss,unit:'%'},
    {cn:'射门次数',en:'Shots',h: Math.round(8+pseudo(seed,4)*9+hg*2), a: Math.round(7+pseudo(seed,5)*8+ag*2)},
    {cn:'射正次数',en:'Shots on target',h: Math.round(3+pseudo(seed,6)*5+hg), a: Math.round(2+pseudo(seed,7)*4+ag)},
    {cn:'角球',en:'Corners',h: Math.round(2+pseudo(seed,8)*7), a: Math.round(1+pseudo(seed,9)*6)},
    {cn:'犯规',en:'Fouls',h: Math.round(6+pseudo(seed,10)*8), a: Math.round(8+pseudo(seed,11)*8)},
    {cn:'越位',en:'Offsides',h: Math.round(pseudo(seed,12)*5), a: Math.round(pseudo(seed,13)*5)},
    {cn:'黄牌',en:'Yellow cards',h: Math.round(pseudo(seed,14)*3), a: Math.round(pseudo(seed,15)*3)},
    {cn:'红牌',en:'Red cards',h: 0, a: (pseudo(seed,2)>0.72?1:0)}
  ];
  return rows;
}

function loadH2H(mid){
  if(state.h2h.id === mid && (state.h2h.loaded || state.h2h.loading)) return;
  state.h2h = { id: mid, loading: true, loaded: false, list: [] };
  fetch('/api/match/' + mid + '/h2h').then(function(r){ return r.json(); }).then(function(j){
    state.h2h = { id: mid, loading: false, loaded: true, list: j.list || [] };
    if(state.route.name === 'detail') render();
  }).catch(function(){
    state.h2h = { id: mid, loading: false, loaded: true, list: [] };
    if(state.route.name === 'detail') render();
  });
}

function formFor(teamId){
  var seed = teamId, out = [];
  var base = ['W','W','D','L','W','D','W','W','L','D','W','W'];
  for(var i=0;i<5;i++){ out.push(base[(hash(seed) + i * 2) % base.length]); }
  return out;
}

/* ---------------- 4. 玩法（赔率） ---------------- */
/* ---------------- 4. 玩法（赔率） ---------------- */
/* 赔率全部来自数据库：竞彩为真实盘口（胜平负 / 让球胜平负 / 比分 / 总进球 / 半全场），
   其它来源保留原有结构；没有的玩法直接不显示，不再用随机赔率兜底。 */
function marketsFor(m){
  var o = m.o || {};
  function od(v, fb){ return v != null ? v : fb; }
  var ahPicks = [
    {k:'h', cn:tname(m.h)+' '+String(o.ahl||''), en:tname(m.h)+' '+String(o.ahl||''), od:(o.ah && o.ah[0]) != null ? o.ah[0] : null},
    {k:'d', cn:L('让球平','Handicap draw'), en:L('让球平','Handicap draw'), od:o.ahd != null ? o.ahd : null},
    {k:'a', cn:tname(m.a)+' +'+String(o.ahl||'').replace('-',''), en:tname(m.a)+' +'+String(o.ahl||'').replace('-',''), od:(o.ah && o.ah[1]) != null ? o.ah[1] : null}
  ];
  if(o.ahd == null) ahPicks.splice(1,1);
  var gArr = o.g || null;
  var scMap = o.sc || null;
  var htMap = o.ht || null;
  var base = {
    '1x2': { cn:'胜平负', en:'1X2', layout:'c3', picks:[
      {k:'h', cn:'主胜', en:'Home', od:o.h},
      {k:'d', cn:'平局', en:'Draw', od:o.d},
      {k:'a', cn:'客胜', en:'Away', od:o.a}
    ]},
    'ah': { cn:'让球胜平负', en:'Handicap', layout:(o.ahd != null ? 'c3' : 'c2'), line:o.ahl, picks:ahPicks },
    'ou': { cn:'全场大小球', en:'Over / Under', layout:'c2', line:o.oul, picks:[
      {k:'over', cn:'大球 '+String(o.oul||''), en:'Over '+String(o.oul||''), od:(o.ou && o.ou[0]) != null ? o.ou[0] : null},
      {k:'under', cn:'小球 '+String(o.oul||''), en:'Under '+String(o.oul||''), od:(o.ou && o.ou[1]) != null ? o.ou[1] : null}
    ]},
    'htft': { cn:'半全场', en:'HT / FT', layout:'c3', picks:[
      {k:'hh', cn:'胜胜', en:'H / H', od:od(htMap && htMap.hh, null)},
      {k:'hd', cn:'胜平', en:'H / D', od:od(htMap && htMap.hd, null)},
      {k:'ha', cn:'胜负', en:'H / A', od:od(htMap && htMap.ha, null)},
      {k:'dh', cn:'平胜', en:'D / H', od:od(htMap && htMap.dh, null)},
      {k:'dd', cn:'平平', en:'D / D', od:od(htMap && htMap.dd, null)},
      {k:'da', cn:'平负', en:'D / A', od:od(htMap && htMap.da, null)},
      {k:'ah', cn:'负胜', en:'A / H', od:od(htMap && htMap.ah, null)},
      {k:'ad', cn:'负平', en:'A / D', od:od(htMap && htMap.ad, null)},
      {k:'aa', cn:'负负', en:'A / A', od:od(htMap && htMap.aa, null)}
    ]},
    'goals': { cn:'总进球数', en:'Total Goals', layout:'c3', picks:[
      {k:'g0', cn:'0 球', en:'0', od:od(gArr && gArr[0], null)},
      {k:'g1', cn:'1 球', en:'1', od:od(gArr && gArr[1], null)},
      {k:'g2', cn:'2 球', en:'2', od:od(gArr && gArr[2], null)},
      {k:'g3', cn:'3 球', en:'3', od:od(gArr && gArr[3], null)},
      {k:'g4', cn:'4 球', en:'4', od:od(gArr && gArr[4], null)},
      {k:'g5', cn:'5 球', en:'5', od:od(gArr && gArr[5], null)},
      {k:'g6', cn:'6 球', en:'6', od:od(gArr && gArr[6], null)},
      {k:'g7', cn:'7+ 球', en:'7+', od:od(gArr && gArr[7], null)}
    ]},
    'score': { cn:'比分', en:'Correct Score', layout:'c3', picks:[
      {k:'s00', cn:'0 : 0', en:'0 : 0', od:od(scMap && scMap.s00, null)},
      {k:'s10', cn:'1 : 0', en:'1 : 0', od:od(scMap && scMap.s10, null)},
      {k:'s20', cn:'2 : 0', en:'2 : 0', od:od(scMap && scMap.s20, null)},
      {k:'s21', cn:'2 : 1', en:'2 : 1', od:od(scMap && scMap.s21, null)},
      {k:'s31', cn:'3 : 1', en:'3 : 1', od:od(scMap && scMap.s31, null)},
      {k:'s11', cn:'1 : 1', en:'1 : 1', od:od(scMap && scMap.s11, null)},
      {k:'s22', cn:'2 : 2', en:'2 : 2', od:od(scMap && scMap.s22, null)},
      {k:'s01', cn:'0 : 1', en:'0 : 1', od:od(scMap && scMap.s01, null)},
      {k:'s02', cn:'0 : 2', en:'0 : 2', od:od(scMap && scMap.s02, null)}
    ]}
  };
  return base;
}

/* ---------------- 5. 页面骨架 ---------------- */
function logoMark(size){
  var h = size || 42;
  return '<span class="mark" style="width:'+h+'px;height:'+h+'px">'+
    '<img src="/logo.png?v=2" alt="休闲体育" draggable="false"></span>';
}

function navItems(){
  return [
    {k:'home', cn:'首页', en:'Home', route:'home', ic:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/>'},
    {k:'matches', cn:'比赛', en:'Matches', route:'matches', ic:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5l3.6 2.6-1.4 4.3h-4.4L8.4 10.1z"/>'},
    {k:'stats', cn:'数据', en:'Stats', route:'stats', ic:'<path d="M4 20V9M10 20V4M16 20V12M22 20V7"/>'},
    {k:'bet', cn:'投注', en:'Bets', route:'bet', ic:'<rect x="3.5" y="6" width="17" height="12" rx="2.4"/><path d="M3.5 10.5h17M7 15.5h3"/>'},
    {k:'me', cn:'我的', en:'Me', route:'me', ic:'<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.8-3.6 3.6-5.4 7.2-5.4s6.4 1.8 7.2 5.4"/>'}
  ];
}

function renderHeader(){
  var r = state.route.name;
  var onHome = r === 'home';
  return '<header class="header"><div class="wrap"><div class="hd">'+
    '<a class="logo" href="#home" data-act="go" data-to="home">'+logoMark(42)+
      '<span><b>'+L('休闲体育','XIUXIAN SPORTS')+'</b><span class="tl">'+L('XIUXIAN SPORTS','FOOTBALL DATA')+'</span></span></a>'+
    '<nav class="hnav">'+
      '<a href="#home" data-act="go" data-to="home" class="'+(r==='home'?'on':'')+'">'+L('首页','Home')+'</a>'+
      '<a href="#matches" data-act="go" data-to="matches" class="'+(r==='matches'?'on':'')+'">'+L('足球赛事','Matches')+'</a>'+
      '<a href="#live" data-act="go" data-to="live" class="'+(r==='live'?'on':'')+'">'+L('实时比分','Live')+'</a>'+
      '<a href="#stats" data-act="go" data-to="stats" class="'+(r==='stats'?'on':'')+'">'+L('数据分析','Analysis')+'</a>'+
    '</nav>'+
    '<div class="hact">'+
      '<button class="lang" data-act="lang">'+(state.lang === 'cn' ? 'EN' : '中文')+'</button>'+
      (state.user.loggedIn
        ? '<span class="bal-pill" title="'+money(state.balance)+' '+L('积分','pts')+'"><b class="bal-num">'+moneyHead(state.balance)+'</b><span class="bal-lb">'+L('积分','pts')+'</span></span>'+
          '<button class="btn btn-o" data-act="go" data-to="me">'+ (state.user.name || state.user.username) +'</button>'+
          '<button class="icon-btn" data-act="logout" aria-label="logout">'+
            '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#9AA9BC" stroke-width="1.7" stroke-linecap="round"><path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4"/><path d="M15 8.5 19 12l-4 3.5M19 12H9"/></svg></button>'
        : '<button class="btn btn-o" data-act="go" data-to="login">'+L('登录','Sign in')+'</button>'+
          '<button class="btn btn-p" data-act="go" data-to="register">'+L('注册','Sign up')+'</button>'+
          '<button class="btn btn-p m-login" data-act="go" data-to="login">'+L('登录','In')+'</button>')+
      '<button class="icon-btn" data-act="go" data-to="'+(state.user.loggedIn ? 'me' : 'login')+'" aria-label="me">'+
        '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#9AA9BC" stroke-width="1.7" stroke-linecap="round">'+
        '<circle cx="12" cy="8" r="3.4"/><path d="M5 20c.8-3.4 3.5-5 7-5s6.2 1.6 7 5"/></svg></button>'+
    '</div></div></div></header>';
}

function renderBottomNav(){
  var r = state.route.name;
  var items = navItems();
  var html = '<nav class="bnav"><div class="in">';
  items.forEach(function(it){
    var on = (r === it.k) || (it.k === 'matches' && (r === 'detail'));
    html += '<a href="#'+it.route+'" data-act="go" data-to="'+it.route+'" class="'+(on?'on':'')+'">'+
      '<span class="ctrl"></span>'+
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="'+(on?'#00C878':'#5F6E85')+'" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+
      it.ic+'</svg>'+
      '<span>'+L(it.cn, it.en)+'</span>'+
      (it.k === 'bet' && state.slip.length ? '<span style="position:absolute;top:6px;right:calc(50% - 18px);min-width:15px;height:15px;border-radius:8px;background:#FF4D5E;color:#fff;font-size:9.5px;display:grid;place-items:center;padding:0 3px">'+state.slip.length+'</span>' : '')+
      '</a>';
  });
  html += '</div></nav>';
  return html;
}

function slipTypeLabel(n){
  if(n <= 1) return L('单关','Single');
  return n + L('串1','-fold');
}
function ticketType(){
  var n = state.slip.length;
  if(n === 0) return '—';
  return slipTypeLabel(n);
}
function ticketTypeOf(b){ var n = b.items.length; return n <= 1 ? L('单关','Single') : n + L('串1','-fold'); }
/* 串关赔率加成：后台可设每档串关注数的加成百分比（单关无加成） */
var PARLAY = { enabled: false, bonus: {} };
/* 客服 Telegram：后台设置后，前台「我的」页可一键跳转 */
var SUPPORT = { telegram: '', url: '' };
function parlayPct(n){
  if(!PARLAY || !PARLAY.enabled || n <= 1) return 0;
  var v = Number((PARLAY.bonus || {})[String(n)] || 0);
  return v > 0 ? v : 0;
}
var MAX_SLIP = 8;
var MAX_STAKE = 100000;
function minStake(){ return state.slip.length > 1 ? 1000 : 10000; }
function stakePresets(){ return state.slip.length > 1 ? [1000,5000,10000,50000,100000] : [10000,50000,100000]; }
function fixStake(){
  if(state.stake < minStake()) state.stake = minStake();
  if(state.stake > MAX_STAKE) state.stake = MAX_STAKE;
}
function minStakeTip(){
  var base = state.slip.length > 1
    ? L('串关最低投注 1,000 积分','Parlay minimum 1,000 pts')
    : L('单关最低投注 10,000 积分','Single bet minimum 10,000 pts');
  return base + L(' · 单注最高 100,000 积分',' · Max 100,000 pts per bet');
}
function potentialReturn(){
  if(!state.slip.length) return 0;
  var mult = 1;
  state.slip.forEach(function(s){ mult *= s.od; });
  return state.stake * mult * (1 + parlayPct(state.slip.length) / 100);
}
function parlayHint(n){
  var pct = parlayPct(n || state.slip.length);
  if(pct <= 0) return '';
  return L('串关加成 +' + pct + '%', 'Parlay bonus +' + pct + '%');
}

function renderSlipBar(){
  if(!state.slip.length) return '';
  return '<div class="slipbar"><div class="in">'+
    '<div class="tx"><b>'+L('已选','Selected')+' '+state.slip.length+' '+L('场','match(es)')+' · '+ticketType()+'</b>'+
    '<small>'+L('预计返还','Est. return')+' <em>'+money(potentialReturn())+'</em> '+L('积分','pts')+'</small></div>'+
    '<button class="btn btn-p" style="margin-left:auto" data-act="go" data-to="bet">'+L('去投注','Bet now')+'</button>'+
    '</div></div>';
}

/* ---------------- 6. 组件：比赛卡片 ---------------- */
function matchCard(m, opts){
  opts = opts || {};
  var sc = m.sc || null;
  var o = m.o || {};
  var hasOdds = o.h != null && o.d != null && o.a != null;
  var scHtml = '';
  if(m.st === 'up'){
    scHtml = '<div class="sc"><span class="vs">'+L('VS','VS')+'</span></div>';
  }else if(!sc){
    scHtml = '<div class="sc"><span class="vs" style="font-size:12px">'+L(isEnded(m) ? '比分待同步' : '比分待更新', 'Score pending')+'</span></div>';
  }else{
    scHtml = '<div class="sc '+(m.st==='live'?'live':'')+'"><b>'+sc[0]+'</b><span class="c">:</span><b>'+sc[1]+'</b></div>';
  }
  return '<div class="mcard" data-act="detail" data-id="'+m.id+'">'+
    '<div class="mc-top">'+
      '<span class="mc-lg"><i></i>'+lgName(m.lg)+(m.day? ' <b style="font-weight:600;color:#9FB0C8;letter-spacing:.02em">'+mdLabel(m.day)+'</b>':'')+'</span>'+
      '<span>'+fmtTime(m)+'</span>'+
      '<span class="st"><span class="state '+stateClass(m)+'">'+(m.st==='live'?'<i style="display:inline-block;width:5px;height:5px;border-radius:50%;background:#FF4D5E;vertical-align:1px;margin-right:4px"></i>':'')+stateLabel(m)+'</span></span>'+
    '</div>'+
    '<div class="mc-body">'+
      '<div class="team">'+crest(m.h,36)+'<span class="nm">'+tname(m.h)+'</span></div>'+
      scHtml+
      '<div class="team away"><span class="nm">'+tname(m.a)+'</span>'+crest(m.a,36)+'</div>'+
    '</div>'+
    (isEnded(m)
      ? '<div class="mc-odds"><span class="ln" style="grid-column:1/-1;text-align:center;opacity:.85;font-weight:600">'+L('比赛已结束','Match finished')+'</span></div>'
      : (m.closed
        ? '<div class="mc-odds"><span class="ln" style="grid-column:1/-1;text-align:center;opacity:.85;font-weight:600">'+L('本场已封彩 · 开赛前10分钟停止下注','This match is closed · betting stops 10 min before kick-off')+'</span></div>'
        : (hasOdds
          ? '<div class="mc-odds">'+
              oddsBtn(m,'h',L('主胜','Home'),o.h)+
              oddsBtn(m,'d',L('平局','Draw'),o.d)+
              oddsBtn(m,'a',L('客胜','Away'),o.a)+
            '</div>'
          : '<div class="mc-odds"><span class="ln" style="opacity:.7">'+L('该场暂无赔率，暂不可投注','No odds available yet')+'</span></div>'))) +
    '<div class="mc-foot">'+
      '<span class="ln">'+L('让球','AH')+' <b>'+(o.ahl != null ? o.ahl : '—')+'</b></span>'+
      '<span class="ln">'+L('大小','O/U')+' <b>'+(o.oul != null ? o.oul : '—')+'</b></span>'+
      (opts.hideGo ? '' : '<span class="go" data-act="detail" data-id="'+m.id+'">'+L('查看详情','Details')+' ›</span>')+
    '</div>'+
  '</div>';
}

/* 比赛一律按开赛时间先后排（先按日期，再按时间） */
function sortByKickoff(){
  MATCHES.sort(function(a, b){
    var ka = String(a.day || '') + ' ' + String(a.time || '');
    var kb = String(b.day || '') + ' ' + String(b.time || '');
    if(ka === kb) return String(a.lg || '').localeCompare(String(b.lg || ''));
    return ka < kb ? -1 : 1;
  });
}

/* 是否在未来 24 小时内开赛 */
function within24h(m){
  if(!m.ko) return false;
  var now = Date.now();
  return Number(m.ko) >= now && Number(m.ko) <= now + 24 * 3600 * 1000;
}

function oddsBtn(m, k, label, od){
  var on = state.slip.some(function(s){ return s.mid === m.id && s.mk === '1x2' && s.pk === k; });
  return '<button class="od '+(on?'on':'')+'" data-act="pick" data-id="'+m.id+'" data-mk="1x2" data-pk="'+k+'">'+
    '<em>'+label+'</em><b>'+n2(od)+'</b></button>';
}

/* 今日焦点：优先进行中，其次最近一场有赔率的未开始比赛，最后才回退到最近结束的比赛 */
function focusMatch(){
  var live = MATCHES.filter(function(m){ return m.st === 'live'; });
  var up = MATCHES.filter(function(m){ return m.st === 'up'; });
  var ready = up.filter(function(m){ return m.o && m.o.h != null && m.o.d != null && m.o.a != null; })[0];
  var ended = MATCHES.filter(function(m){ return isEnded(m); });
  return live[0] || ready || up[0] || ended[ended.length - 1] || MATCHES[0];
}
function focusHtml(focus){
  if(!focus) return '';
  return '<section class="hero"><div class="stripes"></div><div class="ringc"></div>'+
    '<div class="hero-l"><div class="hero-top"><span class="pill pill-green">◆ '+L('今日焦点','MATCH OF THE DAY')+'</span>'+
    '<span>'+lgName(focus.lg)+'</span><span>·</span><span>'+fmtTime(focus)+'</span>'+
    (focus.st === 'live' ? '<span class="pill-live"><i></i>'+liveText(focus)+'</span>' : (focus.st === 'ft' || focus.st === 'finished' ? '<span class="pill">'+L('已结束','Full time')+'</span>' : (focus.closed ? '<span class="pill" style="color:#FFC14D">'+L('已封彩','Closed')+'</span>' : '<span class="pill">'+L('未开始','Upcoming')+'</span>')))+
    '</div>'+
    '<div class="hsb">'+
      '<div class="hsb-team">'+crest(focus.h,56)+'<span class="nm">'+tname(focus.h)+'</span><span class="rl">'+L('主队','Home')+'</span></div>'+
      '<div class="hsb-mid"><div class="hsb-sc"><span class="num">'+(focus.sc?focus.sc[0]:'-')+'</span><span class="c">:</span><span class="num">'+(focus.sc?focus.sc[1]:'-')+'</span></div>'+
        '<span class="hsb-note">'+(focus.st==='live'? L('比分实时更新中','Live score updating') : (focus.st==='ft'||focus.st==='finished' ? L('比赛已结束','Match finished') : L('等待开赛','Waiting for kick-off')))+'</span></div>'+
      '<div class="hsb-team">'+crest(focus.a,56)+'<span class="nm">'+tname(focus.a)+'</span><span class="rl">'+L('客队','Away')+'</span></div>'+
    '</div></div>'+
    '<div class="hero-r"><div class="hero-odds">'+
      (isEnded(focus) ? '<div class="ho-end">'+L('比赛已结束','Match finished')+'</div>'
        : heroOdds(focus,'h',L('主胜','Home'))+heroOdds(focus,'d',L('平局','Draw'))+heroOdds(focus,'a',L('客胜','Away')))+
    '</div>'+
    '<div class="hero-foot"><div class="meta">'+
      (focus.venue ? '<span>📍 '+esc(focus.venue)+'</span>' : '')+
      (focus.ref ? '<span>'+L('主裁','Ref')+' '+esc(focus.ref)+'</span>' : '')+
      (focus.jc ? '<span>'+esc(focus.jc)+'</span>' : '')+
    '</div>'+
      '<button class="btn btn-p" data-act="detail" data-id="'+focus.id+'">'+L('进入赛事中心','Match centre')+' ›</button></div></div>'+
    '</section>';
}

/* ---------------- 7. 视图：首页 ---------------- */
function renderHome(){
  var live = MATCHES.filter(function(m){ return m.st === 'live'; });
  var up = MATCHES.filter(function(m){ return m.st === 'up'; });
  var up24 = up.filter(within24h);
  var later = up.filter(function(m){ return !within24h(m); });
  var filtered = state.league === 'all' ? MATCHES : MATCHES.filter(function(m){ return m.lg === state.league; });

  var html = '<main><div class="wrap">';

  /* hero 焦点 */
  html += '<div id="focusHero">'+focusHtml(focusMatch())+'</div>';

  /* 赛事分类 */
  html += '<div class="sec"><div class="chips">';
  LEAGUES.forEach(function(l){
    html += '<button class="chip '+(state.league===l.k?'on':'')+'" data-act="league" data-k="'+l.k+'">'+
      (l.k==='all' ? '◎ ' : '')+L(l.cn,l.en)+'</button>';
  });
  html += '</div></div>';

  /* 进行中 */
  html += '<section class="sec"><div class="sec-h"><span class="bar"></span><h2>'+L('正在进行的比赛','Live now')+'</h2>'+
    '<span class="cnt">'+live.length+'</span>'+
    '<a class="more" data-act="go" data-to="live">'+L('全部','See all')+' ›</a></div>'+
    '<div class="list">'+ live.slice(0,6).map(function(m){ return matchCard(m); }).join('') +'</div></section>';

  /* 24 小时内赛程：优先完整列出 */
  html += '<section class="sec"><div class="sec-h"><span class="bar"></span><h2>'+L('24 小时内赛程','Next 24 hours')+'</h2>'+
    '<span class="cnt">'+up24.length+'</span>'+
    '<a class="more" data-act="go" data-to="matches">'+L('全部','See all')+' ›</a></div>'+
    '<div class="list">'+ up24.map(function(m){ return matchCard(m); }).join('') +'</div></section>';

  /* 稍后赛程（24 小时之外） */
  if(later.length){
    html += '<section class="sec"><div class="sec-h"><span class="bar"></span><h2>'+L('稍后赛程','Later fixtures')+'</h2>'+
      '<span class="cnt">'+later.length+'</span></div>'+
      '<div class="list">'+ later.slice(0,6).map(function(m){ return matchCard(m); }).join('') +'</div></section>';
  }

  /* 热门联赛 */
  html += '<section class="sec"><div class="sec-h"><span class="bar"></span><h2>'+L('热门足球联赛','Top leagues')+'</h2>'+
    '<a class="more" data-act="go" data-to="matches">'+L('全部','See all')+' ›</a></div><div class="lgrid">';
  LEAGUES.slice(1).forEach(function(l){
    var cnt = MATCHES.filter(function(m){ return m.lg === l.k; }).length;
    html += '<div class="lcard" data-act="league" data-k="'+l.k+'" data-nav="1">'+
      '<span class="ic" style="background:linear-gradient(140deg,'+l.c+',rgba(0,0,0,.55))">'+(l.ab || String(l.cn || l.k).slice(0,2))+'</span>'+
      '<div class="tx"><b>'+L(l.cn,l.en)+'</b><small>'+cnt+' '+L('场赛事','matches')+'</small></div></div>';
  });
  html += '</div></section>';

  /* 数据分析 */
  html += '<section class="sec"><div class="sec-h"><span class="bar"></span><h2>'+L('赛事数据分析','Match analytics')+'</h2>'+
    '<a class="more" data-act="go" data-to="stats">'+L('数据中心','Data centre')+' ›</a></div><div class="igrid">'+
    icard(L('场均进球','Goals per match'),'2.86',L('五大联赛近 10 轮','Top 5 leagues, last 10 rounds'))+
    icard(L('大球占比','Over 2.5 share'),'58%',L('2.5 球以上场次','Matches above 2.5'))+
    icard(L('主胜占比','Home win rate'),'46%',L('本赛季样本','Season sample'))+
    icard(L('场均角球','Corners per match'),'10.4',L('联赛平均值','League average'))+
    '</div></section>';

  /* 资讯 */
  html += '<section class="sec"><div class="sec-h"><span class="bar"></span><h2>'+L('最新足球资讯','Latest news')+'</h2>'+
    '<a class="more" data-act="notice">'+L('更多','More')+' ›</a></div><div class="news">';
  NEWS.slice(0,4).forEach(function(nw){
    html += '<article class="nitem" data-act="notice"><div class="thumb"><span>'+nw.tag.toUpperCase()+'</span></div>'+
      '<div class="info"><b>'+L(nw.cn,nw.en)+'</b><small>'+nw.tag+' · '+nw.time+' · '+L('阅读','views')+' '+nw.views+'</small></div></article>';
  });
  html += '</div></section>';

  /* 关注比赛 */
  var favs = state.follows.map(function(id){ return matchById(id); }).filter(Boolean);
  html += '<section class="sec"><div class="sec-h"><span class="bar"></span><h2>'+L('我的关注','Following')+'</h2>'+
    '<span class="cnt">'+favs.length+'</span></div>';
  if(!favs.length){
    html += '<div class="notice">'+L('还没有收藏的比赛。打开任意一场比赛，点右上角星标即可收藏，登录后会同步到账号。',
      'No saved matches yet. Tap the star at the top right of any match to save it; sign in to sync it to your account.')+'</div>';
  } else {
    html += '<div class="chips">';
    favs.slice(0,6).forEach(function(m){
      html += '<button class="chip" data-act="detail" data-id="'+m.id+'">'+crest(m.h,18)+' '+tname(m.h)+' '+L('对','vs')+' '+tname(m.a)+
        ' · '+m.time+'</button>';
    });
    html += '</div>';
  }
  html += '</section>';

  /* 页脚说明 */
  html += '<footer style="margin-top:26px;padding:14px 0 6px;border-top:1px solid var(--line);font-size:11px;color:var(--t3);line-height:1.8">'+
    L('赛事资讯、比分与分析数据由平台后台维护，实时同步自独立数据库；投注仅使用虚拟积分，不涉及真实货币交易与任何支付通道。',
      'Fixtures, scores and analytics are maintained in the platform backend database. Bets use virtual points only, with no real money or payment channel involved.')+
    L('球队徽标版权归各俱乐部所有，仅用于赛事展示。','Club crests are trademarks of their respective clubs, used for match display only.')+
    '</footer>';

  html += '</div></main>';
  return html;
}

function heroOdds(m, k, label){
  var on = state.slip.some(function(s){ return s.mid === m.id && s.mk === '1x2' && s.pk === k; });
  var od = m.o[k];
  return '<button class="ho '+(on?'on':'')+'" data-act="pick" data-id="'+m.id+'" data-mk="1x2" data-pk="'+k+'">'+
    '<em style="font-style:normal">'+label+'</em><b>'+n2(od)+'</b></button>';
}
function icard(title, v, sub){
  return '<div class="icard"><div class="t">'+title+'</div><div class="v">'+v+'</div><div class="t" style="margin-top:2px">'+sub+'</div></div>';
}

/* ---------------- 8. 视图：比赛列表 ---------------- */
function renderMatches(){
  var base = state.league === 'all' ? MATCHES : MATCHES.filter(function(m){ return m.lg === state.league; });
  var list = base.filter(function(m){
    if(state.filter === 'all') return m.st === 'live' || m.st === 'up';
    if(state.filter === 'live') return m.st === 'live';
    if(state.filter === 'up') return m.st === 'up';
    return m.st === 'ft' || m.st === 'finished';
  });
  if(state.filter === 'ft') list.sort(function(a,b){ return (b.ko || 0) - (a.ko || 0); });
  var html = '<main><div class="wrap">'+
    '<div style="display:flex;align-items:center;gap:10px;margin:4px 0 12px">'+
      '<h1 style="margin:0;font-size:19px;font-weight:800">'+L('足球赛事','Football matches')+'</h1>'+
      '<span class="tag g">'+list.length+' '+L('场','matches')+'</span>'+
    '</div>'+
    '<div class="subtabs" style="margin-bottom:12px">'+
      ['all','live','up','ft'].map(function(f){
        var label = f==='all'?L('全部','All'):(f==='live'?L('进行中','Live'):(f==='up'?L('未开始','Upcoming'):L('已结束','Finished')));
        return '<button class="'+(state.filter===f?'on':'')+'" data-act="filter" data-f="'+f+'">'+label+'</button>';
      }).join('')+
    '</div>'+
    '<div class="chips" style="margin-bottom:14px">';
  LEAGUES.forEach(function(l){
    html += '<button class="chip '+(state.league===l.k?'on':'')+'" data-act="league" data-k="'+l.k+'">'+(l.k==='all'?'◎ ':'')+L(l.cn,l.en)+'</button>';
  });
  html += '</div>';
  if(list.length){
    html += '<div class="list">'+list.map(function(m){ return matchCard(m); }).join('')+'</div>';
  }else{
    html += emptyBlock(L('该筛选条件暂无赛事','No matches for this filter'));
  }
  html += '<div class="notice">'+L('每天北京时间 16:00 自动同步赛事与赔率；已结束比赛自动归档到「已结束」。','Fixtures and odds refresh daily at 16:00 Beijing time; finished matches move to “Finished”.')+'</div>';
  html += '</div></main>';
  return html;
}

function emptyBlock(txt, sub){
  return '<div class="empty"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#5F6E85" stroke-width="1.5">'+
    '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M8 13h3M8 16.5h6"/></svg>'+
    '<b>'+txt+'</b><span style="font-size:12px">'+(sub || L('换个条件试试','Try another filter'))+'</span></div>';
}

/* ---------------- 9. 视图：实时比分 ---------------- */
function renderLive(){
  var live = MATCHES.filter(function(m){ return m.st === 'live'; });
  var ft = MATCHES.filter(function(m){ return m.st === 'ft'; }).slice(0,4);
  var html = '<main><div class="wrap">'+
    '<div class="card" style="display:flex;align-items:center;gap:10px;padding:12px">'+
      '<span class="pill-live"><i></i>'+L('实时','LIVE')+'</span>'+
      '<div style="min-width:0"><b style="font-size:13.5px">'+L('比分实时推送','Live score feed')+'</b>'+
      '<div style="font-size:10.5px;color:var(--t3)">'+L('WebSocket 通道 · 每 30 秒刷新比赛时间','WebSocket channel · minute refresh every 30s')+'</div></div>'+
      '<span class="tag g" style="margin-left:auto">'+live.length+' '+L('场进行中','live')+'</span></div>'+
    '<section class="sec"><div class="sec-h"><span class="bar"></span><h2>'+L('进行中','In play')+'</h2><span class="cnt">'+live.length+'</span></div>'+
    '<div class="list">'+live.map(function(m){ return matchCard(m); }).join('')+'</div></section>'+
    '<section class="sec"><div class="sec-h"><span class="bar"></span><h2>'+L('今日已结束','Finished today')+'</h2></div>'+
    '<div class="list">'+ft.map(function(m){ return matchCard(m); }).join('')+'</div></section>'+
    '<div class="notice">'+L('分钟数在页面上按时间推进，最终比分以赛后官方结果为准。','Minutes advance in the page; final scores follow official results.')+'</div>'+
    '</div></main>';
  return html;
}

/* ---------------- 10. 视图：数据分析 ---------------- */
function statLg(){
  var list = STATS.leagues || [];
  var cur = list.filter(function(x){ return x.k === state.statsLg; })[0];
  return cur || list[0] || null;
}
function statLogo(url, size){
  if(!url) return '';
  return '<img src="'+url+'" width="'+size+'" height="'+size+'" style="width:'+size+'px;height:'+size+'px;object-fit:contain;flex:0 0 auto" loading="lazy" onerror="this.style.display=\'none\'">';
}
function n1(v){ return (Math.round(v*10)/10).toFixed(1); }

function renderStats(){
  var list = STATS.leagues || [];
  var cur = statLg();
  var tabs = [['table','联赛排名','Standings'],['scorers','射手榜','Scorers'],['defense','球队攻防','Team stats']];
  var html = '<main><div class="wrap"><div class="dbody">'+
    '<h1 style="margin:4px 0 12px;font-size:19px;font-weight:800">'+L('数据分析中心','Analytics centre')+'</h1>'+
    '<div class="subtabs">';
  tabs.forEach(function(t){
    html += '<button class="'+(state.statsTab===t[0]?'on':'')+'" data-act="statsTab" data-v="'+t[0]+'">'+L(t[1],t[2])+'</button>';
  });
  html += '</div>';

  if(!list.length){
    html += '<div class="card" style="margin-top:12px">'+emptyBlock(L('真实数据正在同步','Real data is syncing'), L('榜单来自公开赛事数据源，稍后刷新页面即可看到','Standings come from a live data feed; refresh in a moment'))+'</div></main></div></div>';
    return html;
  }

  /* 联赛切换 */
  html += '<div class="chips" style="padding:10px 0 2px">';
  list.forEach(function(x){
    html += '<button class="chip'+(cur && x.k===cur.k?' on':'')+'" data-act="statsLg" data-k="'+x.k+'">'+L(x.cn,x.en)+'</button>';
  });
  html += '</div>';

  if(state.statsTab === 'table'){
    html += '<div class="card" style="margin-top:10px"><div class="sec-h" style="margin-bottom:8px"><span class="bar"></span>'+
      '<h2 style="font-size:14px">'+L(cur.cn,cur.en)+' '+L('积分榜','Table')+'</h2><span class="more">'+(cur.season||'')+'</span></div>'+
      '<div class="tw"><table class="tbl"><thead><tr><th>#</th><th>'+L('球队','Team')+'</th><th>'+L('场','P')+'</th><th>'+L('胜','W')+'</th><th>'+L('平','D')+'</th><th>'+L('负','L')+'</th><th>'+L('进/失','GF/GA')+'</th><th>'+L('积分','Pts')+'</th></tr></thead><tbody>';
    cur.table.forEach(function(r){
      var rankCol = r.rank===1 ? '<span style="color:#00C878">1</span>' : r.rank;
      html += '<tr><td><b>'+rankCol+'</b></td>'+
        '<td><div style="display:flex;align-items:center;gap:7px">'+statLogo(r.logo,20)+'<b>'+r.team+'</b></div></td>'+
        '<td>'+r.played+'</td><td>'+r.wins+'</td><td>'+r.draws+'</td><td>'+r.losses+'</td>'+
        '<td>'+r.gf+' / '+r.ga+'</td><td><b style="font-family:Barlow">'+r.pts+'</b></td></tr>';
    });
    html += '</tbody></table></div></div>';
  } else if(state.statsTab === 'scorers'){
    html += '<div class="card" style="margin-top:10px"><div class="sec-h" style="margin-bottom:8px"><span class="bar"></span>'+
      '<h2 style="font-size:14px">'+L(cur.cn,cur.en)+' '+L('射手榜','Top scorers')+'</h2><span class="more">'+(cur.season||'')+'</span></div>'+
      '<div class="tw"><table class="tbl"><thead><tr><th>#</th><th>'+L('球员','Player')+'</th><th>'+L('球队','Team')+'</th><th>'+L('出场','Apps')+'</th><th>'+L('进球','Goals')+'</th></tr></thead><tbody>';
    (cur.scorers||[]).slice(0,30).forEach(function(s,i){
      html += '<tr><td><b>'+(i+1)+'</b></td><td><b>'+s.player+'</b></td>'+
        '<td><div style="display:flex;align-items:center;gap:6px">'+statLogo(s.logo,18)+'<span>'+s.team+'</span></div></td>'+
        '<td>'+s.matches+'</td><td><b style="font-family:Barlow;color:#00C878">'+s.goals+'</b></td></tr>';
    });
    html += '</tbody></table></div></div>';
  } else {
    var rows = cur.table.slice().sort(function(a,b){ return b.gf - a.gf || a.ga - b.ga; });
    var totalGf = rows.reduce(function(s,r){ return s + r.gf; },0);
    var totalPlayed = rows.reduce(function(s,r){ return s + r.played; },0);
    var avg = totalPlayed ? totalGf / totalPlayed : 0;
    var bestAtk = rows.slice().sort(function(a,b){ return b.gf - a.gf; })[0];
    var bestDef = rows.slice().sort(function(a,b){ return a.ga - b.ga; })[0];
    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px">'+
      icard(L('联赛场均进球','Goals per match'),n1(avg),cur.season||'')+
      icard(L('攻击力第一','Best attack'),bestAtk?bestAtk.team:'—',bestAtk?bestAtk.gf+' '+L('球','goals'):'')+
      icard(L('防守第一','Best defence'),bestDef?bestDef.team:'—',bestDef?L('失','conceded')+' '+bestDef.ga+' '+L('球','goals'):'')+
      icard(L('已赛轮次','Matches played'),rows[0]?rows[0].played:'—',L('每队','per team'))+
      '</div>'+
      '<div class="card" style="margin-top:12px"><div class="sec-h" style="margin-bottom:8px"><span class="bar"></span>'+
      '<h2 style="font-size:14px">'+L(cur.cn,cur.en)+' '+L('球队攻防','Attack & defence')+'</h2><span class="more">'+L('按进球排序','By goals scored')+'</span></div>'+
      '<div class="tw"><table class="tbl"><thead><tr><th>#</th><th>'+L('球队','Team')+'</th><th>'+L('场','P')+'</th><th>'+L('进球','GF')+'</th><th>'+L('失球','GA')+'</th><th>'+L('场均进','GF/P')+'</th><th>'+L('场均失','GA/P')+'</th><th>'+L('净胜','GD')+'</th></tr></thead><tbody>';
    rows.forEach(function(r,i){
      html += '<tr><td><b>'+(i+1)+'</b></td>'+
        '<td><div style="display:flex;align-items:center;gap:7px">'+statLogo(r.logo,20)+'<b>'+r.team+'</b></div></td>'+
        '<td>'+r.played+'</td><td><b style="font-family:Barlow;color:#00C878">'+r.gf+'</b></td><td><b style="font-family:Barlow">'+r.ga+'</b></td>'+
        '<td>'+(r.played?n1(r.gf/r.played):'—')+'</td><td>'+(r.played?n1(r.ga/r.played):'—')+'</td>'+
        '<td><b style="font-family:Barlow">'+(r.gd>0?'+':'')+r.gd+'</b></td></tr>';
    });
    html += '</tbody></table></div></div>';
  }

  html += '<div class="notice">'+L('数据来源：ESPN 公开赛事数据，服务端每 6 小时自动更新；球队攻防由真实进失球统计得出。',
    'Source: live ESPN football data, refreshed server-side every 6 hours. Attack/defence is derived from real goals scored and conceded.')+
    (STATS.updatedAt?'<br>'+L('更新时间','Updated')+'：'+fmtStamp(STATS.updatedAt):'')+'</div>';
  html += '</div></div></main>';
  return html;
}


/* ---------------- 11. 视图：赛事详情 ---------------- */
var DETAIL_TABS = [['match','比赛','Match'],['events','动画','Events'],['stats','数据','Stats'],['lineup','阵容','Lineups'],['analysis','分析','Analysis'],['h2h','历史交锋','H2H']];

function countdownText(m){
  if(m.st !== 'up') return '';
  var now = new Date();
  var p = m.time.split(':');
  var t = new Date(now.getTime());
  t.setHours(+p[0], +p[1], 0, 0);
  if(m.day === 'tmr') t.setDate(t.getDate() + 1);
  if(m.day === 'wed'){ var add = (3 - t.getDay() + 7) % 7 || 7; t.setDate(t.getDate() + add); }
  var iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(m.day || ''));
  if(iso) t = new Date(+iso[1], +iso[2] - 1, +iso[3], +p[0], +p[1], 0, 0);
  var diff = t - now;
  if(diff <= 0) return L('即将开始','Starting soon');
  var hh = Math.floor(diff / 3600000), mm = Math.floor((diff % 3600000) / 60000);
  return L('距开赛 ','Kick-off in ') + hh + L(' 小时 ','h ') + mm + L(' 分','m');
}

function renderDetail(){
  var m = matchById(state.route.id) || MATCHES[0];
  var mkts = marketsFor(m);
  var html = '<main style="padding-top:0"><div class="wrap">';

  html += '<div class="dbar">'+
    '<button class="back" data-act="go" data-to="matches"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9AA9BC" stroke-width="2" stroke-linecap="round"><path d="M14 5l-7 7 7 7"/></svg></button>'+
    '<span class="ti">'+lgName(m.lg)+' · '+tname(m.h)+' '+L('对','vs')+' '+tname(m.a)+'</span>'+
    '<span class="sp"><button class="icon-btn'+(isFollowed(m.id)?' fav-on':'')+'" data-act="followMatch" data-id="'+m.id+'" title="'+(isFollowed(m.id)?L('已收藏','Saved'):L('收藏比赛','Save match'))+'"><svg width="16" height="16" viewBox="0 0 24 24" fill="'+(isFollowed(m.id)?'#FFC53D':'none')+'" stroke="'+(isFollowed(m.id)?'#FFC53D':'#9AA9BC')+'" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.8l2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z"/></svg></button></span>'+
    '</div>';

  /* 记分牌 */
  var scTxt = m.sc ? '<div class="sb-sc"><span>'+m.sc[0]+'</span><span class="c">:</span><span>'+m.sc[1]+'</span></div>'
                   : '<div class="sb-sc pre">'+m.time+'</div>';
  html += '<section class="sboard"><div class="stripes"></div>'+
    '<div class="sb-top"><span class="mc-lg"><i></i>'+lgName(m.lg)+'</span><span>'+fmtTime(m)+'</span>'+
      (m.st==='live'?'<span class="pill-live" style="margin-left:auto"><i></i>'+liveText(m)+'</span>'
        :(m.st==='up'?'<span class="pill" style="margin-left:auto">'+L('未开始','Upcoming')+'</span>'
        :'<span class="pill" style="margin-left:auto">'+L('已结束','Full time')+'</span>'))+'</div>'+
    '<div class="sb-main">'+
      '<div class="sb-team">'+crest(m.h,56)+'<span class="nm">'+tname(m.h)+'</span>'+
        '<span class="frm">'+formFor(m.h).map(function(f){ return f; }).join(' ')+'</span></div>'+
      '<div class="sb-mid">'+scTxt+
        '<div class="sb-sub">'+(m.st==='live'? L('比分实时更新','Live score') : (m.st==='up'? countdownText(m) : L('比赛已结束','Match finished')))+'</div>'+
      '</div>'+
      '<div class="sb-team">'+crest(m.a,56)+'<span class="nm">'+tname(m.a)+'</span>'+
        '<span class="frm">'+formFor(m.a).join(' ')+'</span></div>'+
    '</div>'+
    '<div class="hero-odds" style="margin-bottom:0">'+
      (isEnded(m) ? '<div class="ho-end">'+L('比赛已结束','Match finished')+'</div>'
        : heroOdds(m,'h',L('主胜','Home'))+heroOdds(m,'d',L('平局','Draw'))+heroOdds(m,'a',L('客胜','Away')))+
    '</div>'+
    '</section>';

  /* 标签 */
  html += '<div class="tabs">';
  DETAIL_TABS.forEach(function(tb){
    html += '<button class="'+(state.tab===tb[0]?'on':'')+'" data-act="tab" data-t="'+tb[0]+'">'+L(tb[1],tb[2])+'</button>';
  });
  html += '</div>';

  html += '<div class="dbody"><div class="tabpane">';
  if(state.tab === 'match') html += paneMatch(m);
  else if(state.tab === 'events') html += paneEvents(m);
  else if(state.tab === 'stats') html += paneStats(m);
  else if(state.tab === 'lineup') html += paneLineup(m);
  else if(state.tab === 'analysis') html += paneAnalysis(m);
  else html += paneH2H(m);
  html += '</div>';

  /* 玩法区 */
  html += '<section class="sec"><div class="sec-h"><span class="bar"></span><h2>'+L('彩票玩法','Markets')+'</h2>'+
    '<span class="tag" style="margin-left:auto">'+L('虚拟积分','Virtual points')+'</span></div>'+
    (isEnded(m)
      ? '<div class="market" style="background:transparent;padding:0;border:0"><div style="background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;text-align:center;color:var(--t2);font-size:12.5px;font-weight:600">'+L('比赛已结束','Match finished')+'</div></div>'
      : marketBlock(m, mkts, '1x2', 'ah', L('传统足球彩票','Traditional'))+
        marketBlock(m, mkts, 'goals', 'htft', L('进球玩法','Goals'))+
        marketBlock(m, mkts, 'ou', 'score', L('赛事数据玩法','Match data'))+
        '<div class="notice">'+L('赔率由管理后台统一设置，前台实时同步。','Odds are set in the admin console and synced to the site.')+'</div>')+
    '</section></div>';

  html += '</div></main>';
  return html;
}

function marketBlock(m, mkts, k1, k2, groupLabel){
  if(isEnded(m)){
    return '<div class="market" style="background:transparent;padding:0;border:0">'+
      '<div style="background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;text-align:center;color:var(--t2);font-size:12.5px;font-weight:600">'+
      L('比赛已结束','Match finished')+'</div></div>';
  }
  if(m.closed){
    return '<div class="market" style="background:transparent;padding:0;border:0">'+
      '<div style="background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;text-align:center;color:var(--t2);font-size:12.5px;font-weight:600">'+
      L('本场已封彩 · 开赛前10分钟停止下注','This match is closed · betting stops 10 minutes before kick-off')+'</div></div>';
  }
  var inner = '';
  [k1,k2].forEach(function(k){
    var mk = mkts[k];
    if(!mk) return;
    if(mk.picks.every(function(p){ return p.od == null; })) return;
    inner += '<div style="background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px;margin-bottom:10px">'+
      '<h4>'+L(mk.cn,mk.en)+(mk.line?' <span class="tag" style="font-size:9.5px">'+mk.line+'</span>':'')+'</h4>'+
      '<div class="picks '+mk.layout+'">';
    mk.picks.forEach(function(p){
      var on = state.slip.some(function(s){ return s.mid===m.id && s.mk===k && s.pk===p.k; });
      inner += '<button class="pick '+(on?'on':'')+'" data-act="pick" data-id="'+m.id+'" data-mk="'+k+'" data-pk="'+p.k+'">'+
        '<em>'+L(p.cn,p.en)+'</em><b>'+n2(p.od)+'</b></button>';
    });
    inner += '</div></div>';
  });
  if(!inner) return '';
  return '<div class="market" style="background:transparent;padding:0;border:0">'+
    '<div style="font-size:11px;color:var(--t3);letter-spacing:.08em;margin:2px 0 8px">'+groupLabel+'</div>'+inner+'</div>';
}

function paneMatch(m){
  var info = [
    [L('联赛','Competition'), lgName(m.lg)],
    [L('开赛时间','Kick-off'), dayLabel(m.day) + ' ' + m.time],
    [L('比赛场地','Venue'), m.venue],
    [L('主裁判','Referee'), m.ref],
    [L('比赛状态','Status'), stateLabel(m)],
    [L('让球盘口','Handicap'), (m.o && m.o.ahl) || '—'],
    [L('大小球盘口','O/U line'), (m.o && m.o.oul) || '—'],
    [L('竞彩编号','JC number'), m.jc || '—'],
    [L('数据来源','Feed'), L('平台数据库','Platform DB')]
  ];
  var html = '<div class="card"><div class="sec-h" style="margin-bottom:10px"><span class="bar"></span><h2 style="font-size:14px">'+L('比赛信息','Match info')+'</h2></div>';
  info.forEach(function(r){
    html += '<div class="sumrow" style="border-bottom:1px dashed rgba(255,255,255,.05);padding:8px 0">'+
      '<span>'+r[0]+'</span><b style="font-family:inherit;font-size:12.5px;color:#fff">'+r[1]+'</b></div>';
  });
  html += '</div>';
  html += '<div class="card"><div class="sec-h" style="margin-bottom:10px"><span class="bar"></span><h2 style="font-size:14px">'+L('近期状态','Recent form')+'</h2></div>'+
    formRow(m.h) + formRow(m.a) + '</div>';
  html += '<div class="card"><div class="sec-h" style="margin-bottom:10px"><span class="bar"></span><h2 style="font-size:14px">'+L('赛场条件','Conditions')+'</h2></div>'+
    '<div class="sumrow"><span>'+L('天气','Weather')+'</span><b style="font-family:inherit;font-size:12.5px">'+L('晴 24°C','Clear 24°C')+'</b></div>'+
    '<div class="sumrow"><span>'+L('场地状况','Pitch')+'</span><b style="font-family:inherit;font-size:12.5px">'+L('良好','Good')+'</b></div>'+
    '<div class="sumrow"><span>'+L('观众容量','Attendance')+'</span><b style="font-family:Barlow;font-size:13px">54,000</b></div></div>';
  return html;
}

function formRow(teamId){
  var forms = formFor(teamId);
  var html = '<div style="display:flex;align-items:center;gap:9px;padding:7px 0">'+crest(teamId,24)+
    '<span style="font-size:12.5px;font-weight:600">'+tname(teamId)+'</span><div style="margin-left:auto;display:flex;gap:4px">';
  forms.forEach(function(f){
    var col = f==='W' ? '#00C878' : (f==='D' ? '#5F6E85' : '#FF4D5E');
    html += '<span style="width:18px;height:18px;border-radius:5px;display:grid;place-items:center;font-size:9.5px;font-weight:700;color:#fff;background:'+col+'33;border:1px solid '+col+'66">'+f+'</span>';
  });
  html += '</div></div>';
  return html;
}

function paneEvents(m){
  if(m.st === 'up') return '<div class="card">'+emptyBlock(L('比赛尚未开始','Match has not started'), L('开赛后这里会显示进球、红黄牌与换人','Goals, cards and subs appear after kick-off'))+'</div>';
  var evts = eventsFor(m);
  var map = {
    start:['▶',L('比赛开始','Kick-off')], half:['Ⅱ',L('半场结束','Half-time')], end:['■',L('全场结束','Full time')],
    goal:['⚽',L('进球','Goal')], yellow:['▮',L('黄牌','Yellow')], red:['▮',L('红牌','Red')],
    sub:['⇄',L('换人','Sub')]
  };
  return '<div class="card">'+evts.map(function(e){
    var label = map[e.type] ? map[e.type][1] : e.type;
    var who = e.team ? tname(e.team) : '';
    return '<div class="evt" data-type="'+e.type+'"><div class="mn">'+e.m+"'"+'</div><div class="bx">'+
      '<b>'+label+(who?' · '+who:'')+'</b>'+
      '<small>'+(e.scorer || (e.type==='goal'? L('比分更新','Score updated') : L('比赛事件','Match event')))+'</small></div></div>';
  }).join('')+'</div>';
}

function paneStats(m){
  if(m.st === 'up') return '<div class="card">'+emptyBlock(L('比赛尚未开始，暂无技术统计','No stats before kick-off'), L('数据将在开赛后实时更新','Stats update live after kick-off'))+'</div>';
  var rows = statsFor(m);
  var html = '<div class="card"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;font-size:12px">'+
    '<div style="display:flex;align-items:center;gap:7px">'+crest(m.h,24)+'<b>'+tname(m.h)+'</b></div>'+
    '<div style="display:flex;align-items:center;gap:7px"><b>'+tname(m.a)+'</b>'+crest(m.a,24)+'</div></div>';
  rows.forEach(function(r){
    var total = r.h + r.a || 1;
    html += '<div class="statrow">'+
      '<span class="v" style="text-align:left">'+r.h+(r.unit||'')+'</span>'+
      '<div><div class="lb">'+L(r.cn,r.en)+'</div><div class="barwrap">'+
        '<i class="l" style="width:'+(r.h/total*100)+'%"></i><i class="r" style="width:'+(r.a/total*100)+'%"></i>'+
      '</div></div>'+
      '<span class="v" style="text-align:right">'+r.a+(r.unit||'')+'</span></div>';
  });
  html += '</div>';
  return html;
}

function paneLineup(m){
  var h = playersFor(m.h, m.id), a = playersFor(m.a, m.id + 'x');
  var html = '<div class="card"><div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">'+
    '<span class="tag g">'+L('首发阵容','Starting XI')+'</span><span class="tag">'+h.formation+' / '+a.formation+'</span></div>'+
    '<div class="lineup"><div class="lu-col"><div class="hd">'+crest(m.h,24)+tname(m.h)+'</div>';
  h.xi.forEach(function(p){ html += '<div class="lu-row"><span class="no">'+p.no+'</span><span>'+p.name+'</span><span class="po">'+p.pos+'</span></div>'; });
  html += '</div><div class="lu-col"><div class="hd">'+crest(m.a,24)+tname(m.a)+'</div>';
  a.xi.forEach(function(p){ html += '<div class="lu-row"><span class="no">'+p.no+'</span><span>'+p.name+'</span><span class="po">'+p.pos+'</span></div>'; });
  html += '</div></div></div>';

  html += '<div class="card"><div class="sec-h" style="margin-bottom:8px"><span class="bar"></span><h2 style="font-size:14px">'+L('替补席','Substitutes')+'</h2></div>'+
    '<div class="lineup"><div class="lu-col">';
  h.sub.forEach(function(p){ html += '<div class="lu-row"><span class="no">'+p.no+'</span><span>'+p.name+'</span><span class="po">'+p.pos+'</span></div>'; });
  html += '</div><div class="lu-col">';
  a.sub.forEach(function(p){ html += '<div class="lu-row"><span class="no">'+p.no+'</span><span>'+p.name+'</span><span class="po">'+p.pos+'</span></div>'; });
  html += '</div></div></div>';
  return html;
}

function paneAnalysis(m){
  var rows = statsFor(m);
  var shots = rows[1], onTarget = rows[2], corners = rows[3];
  var html = '<div class="card"><div class="sec-h" style="margin-bottom:10px"><span class="bar"></span><h2 style="font-size:14px">'+L('近期表现','Recent performance')+'</h2></div>'+
    formRow(m.h) + formRow(m.a) +
    '<div class="sumrow" style="border-top:1px dashed rgba(255,255,255,.06);margin-top:6px"><span>'+L('近 5 场胜率','Win rate (last 5)')+'</span>'+
    '<b style="font-family:Barlow">60% / 40%</b></div></div>';

  html += '<div class="card"><div class="sec-h" style="margin-bottom:10px"><span class="bar"></span><h2 style="font-size:14px">'+L('主客场表现','Home / away form')+'</h2></div>'+
    '<div class="sumrow"><span>'+tname(m.h)+' '+L('主场','home')+'</span><b style="font-family:Barlow">6'+L('胜','W')+' 2'+L('平','D')+' 1'+L('负','L')+'</b></div>'+
    '<div class="sumrow"><span>'+tname(m.a)+' '+L('客场','away')+'</span><b style="font-family:Barlow">4'+L('胜','W')+' 3'+L('平','D')+' 2'+L('负','L')+'</b></div>'+
    '<div class="sumrow"><span>'+L('场均进球','Goals per game')+'</span><b style="font-family:Barlow">2.1 / 1.6</b></div>'+
    '<div class="sumrow"><span>'+L('场均失球','Conceded per game')+'</span><b style="font-family:Barlow">1.0 / 1.2</b></div></div>';

  html += '<div class="card"><div class="sec-h" style="margin-bottom:10px"><span class="bar"></span><h2 style="font-size:14px">'+L('技术数据对比','Technical comparison')+'</h2></div>'+
    '<div class="sumrow"><span>'+L('射门 / 射正','Shots / on target')+'</span><b style="font-family:Barlow">'+shots.h+' / '+onTarget.h+' vs '+shots.a+' / '+onTarget.a+'</b></div>'+
    '<div class="sumrow"><span>'+L('角球','Corners')+'</span><b style="font-family:Barlow">'+corners.h+' vs '+corners.a+'</b></div>'+
    '<div class="sumrow"><span>'+L('控球率','Possession')+'</span><b style="font-family:Barlow">'+rows[0].h+'% vs '+rows[0].a+'%</b></div></div>';

  var lgStats = (STATS.leagues || []).filter(function(x){ return x.k === m.lg; })[0];
  if(lgStats && lgStats.table && lgStats.table.length){
    html += '<div class="card"><div class="sec-h" style="margin-bottom:10px"><span class="bar"></span><h2 style="font-size:14px">'+L('联赛排名','League position')+'</h2></div>'+
      '<div class="tw"><table class="tbl"><thead><tr><th>#</th><th>'+L('球队','Team')+'</th><th>'+L('场','P')+'</th><th>'+L('积分','Pts')+'</th></tr></thead><tbody>'+
      lgStats.table.slice(0,5).map(function(r){
        return '<tr><td>'+r.rank+'</td><td><div style="display:flex;align-items:center;gap:7px">'+statLogo(r.logo,20)+'<b>'+r.team+'</b></div></td><td>'+r.played+'</td><td><b style="font-family:Barlow">'+r.pts+'</b></td></tr>';
      }).join('')+'</tbody></table></div></div>';
  }
  return html;
}

function paneH2H(m){
  var h = state.h2h;
  var title = '<div class="sec-h" style="margin-bottom:10px"><span class="bar"></span><h2 style="font-size:14px">'+L('历史交锋总览','Head to head')+'</h2></div>';
  if(!h || h.id !== m.id || h.loading){
    return '<div class="card">'+title+
      '<div style="padding:24px 0;text-align:center;color:var(--t3);font-size:12px">'+L('数据加载中…','Loading…')+'</div></div>';
  }
  var list = h.list || [];
  if(!list.length){
    return '<div class="card">'+title+
      '<div class="empty"><b>'+L('暂无历史交锋数据','No H2H data yet')+'</b><span>'+L('两队近期暂无可比对的过往赛果。','No recent meetings on record.')+'</span></div></div>';
  }
  var winH = 0, winA = 0, draw = 0;
  list.forEach(function(x){
    var hs = x.sc[0], as = x.sc[1];
    var hIsHome = x.home === m.h;
    var gh = hIsHome ? hs : as, ga = hIsHome ? as : hs;
    if(gh > ga) winH++; else if(gh < ga) winA++; else draw++;
  });
  var html = '<div class="card">'+title+
    '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin-bottom:12px">'+
    '<div style="padding:10px;border-radius:11px;background:rgba(255,255,255,.04)"><div style="font-family:Barlow;font-size:20px;font-weight:700;color:#00C878">'+winH+'</div><small style="font-size:10px;color:var(--t3)">'+tname(m.h)+' '+L('胜','wins')+'</small></div>'+
    '<div style="padding:10px;border-radius:11px;background:rgba(255,255,255,.04)"><div style="font-family:Barlow;font-size:20px;font-weight:700">'+draw+'</div><small style="font-size:10px;color:var(--t3)">'+L('平局','draws')+'</small></div>'+
    '<div style="padding:10px;border-radius:11px;background:rgba(255,255,255,.04)"><div style="font-family:Barlow;font-size:20px;font-weight:700;color:#FF8A94">'+winA+'</div><small style="font-size:10px;color:var(--t3)">'+tname(m.a)+' '+L('胜','wins')+'</small></div></div>';
  list.forEach(function(x){
    html += '<div style="display:flex;align-items:center;gap:9px;padding:9px 0;border-bottom:1px dashed rgba(255,255,255,.06)">'+
      '<span style="font-size:10.5px;color:var(--t3);width:74px;flex:0 0 auto">'+x.date+'<br>'+L(x.season, x.season)+'</span>'+
      '<div style="flex:1;display:flex;align-items:center;gap:7px;min-width:0">'+crest(x.home,20)+'<span style="font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+tname(x.home)+'</span></div>'+
      '<span style="font-family:Barlow;font-weight:700;font-size:13px;padding:2px 8px;border-radius:6px;background:rgba(0,200,120,.12);color:#5CF5B8">'+x.sc[0]+' : '+x.sc[1]+'</span>'+
      '<div style="flex:1;display:flex;align-items:center;gap:7px;justify-content:flex-end;min-width:0"><span style="font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+tname(x.away)+'</span>'+crest(x.away,20)+'</div>'+
      '</div>';
  });
  html += '</div>';
  return html;
}

function renderDetailBar(){
  var n = state.slip.length;
  var last = n ? state.slip[n-1] : null;
  var lastMatch = last ? matchById(last.mid) : null;
  var lastMkt = lastMatch ? marketsFor(lastMatch)[last.mk] : null;
  var mode = lastMkt ? L(lastMkt.cn, lastMkt.en) : L('未选择','None');
  var amts = [5000,10000,50000,100000];
  var html = '<div class="slipbar"><div class="in" style="flex-direction:column;align-items:stretch;gap:8px">'+
    '<div style="display:flex;align-items:center;gap:10px">'+
      '<div class="tx"><b>'+L('已选','Selected')+' '+n+' '+L('场','match(es)')+(n?' · '+ticketType():'')+'</b>'+
      '<small>'+L('当前玩法','Market')+'：'+mode+'　'+L('预计返还','Return')+' <em>'+(n?money(potentialReturn()):'0')+'</em></small></div>'+
      '<button class="btn btn-p" style="margin-left:auto;'+(n?'':'opacity:.5')+'" data-act="'+(n?'openBet':'toastPick')+'">'+L('确认投注','Place bet')+'</button>'+
    '</div>'+
    '<div style="display:flex;align-items:center;gap:6px">'+
      '<span style="font-size:10.5px;color:var(--t3)">'+L('金额','Stake')+'</span>'+
      amts.map(function(a){
        return '<button class="amt" style="height:28px;font-size:11.5px;flex:0 0 auto;padding:0 10px;'+(state.stake===a?'background:rgba(0,200,120,.16);border-color:rgba(0,200,120,.5);color:#5CF5B8;':'')+'" data-act="amt" data-v="'+a+'">'+a+'</button>';
      }).join('')+
      '<span style="margin-left:auto;font-size:10.5px;color:var(--t3)">'+L('单注最高 100,000','Max 100,000')+'</span>'+
    '</div></div></div>';
  return html;
}

/* ---------------- 12. 视图：投注页 ---------------- */
function slipItemHtml(s, i){
  var m = matchById(s.mid);
  var mk = marketsFor(m)[s.mk];
  var p = null;
  mk.picks.forEach(function(x){ if(x.k === s.pk) p = x; });
  var label = p ? L(p.cn, p.en) : s.pk;
  return '<div class="slipitem"><span class="no"></span><div class="tx">'+
    '<b>'+tname(m.h)+' vs '+tname(m.a)+'</b>'+
    '<small>'+lgName(m.lg)+' · '+L(mk.cn,mk.en)+(mk.line?' '+mk.line:'')+' · '+label+'</small></div>'+
    '<div class="rt"><b>'+n2(s.od)+'</b><span class="del" data-act="removeSlip" data-i="'+i+'">'+L('删除','Remove')+'</span></div></div>';
}

function betSummaryHtml(){
  var n = state.slip.length;
  var bonusRow = parlayHint(n) ? '<div class="sumrow"><span>'+L('串关加成','Parlay bonus')+'</span><b style="color:#5CF5B8;font-family:Barlow">+'+parlayPct(n)+'%</b></div>' : '';
  return '<div class="sumrow"><span>'+L('投注总金额','Total stake')+'</span><b id="sumStake">'+money(state.stake)+'</b></div>'+
    '<div class="sumrow"><span>'+L('预计奖金','Potential win')+'</span><b id="sumRet">'+money(Math.max(0, potentialReturn() - state.stake))+'</b></div>'+
    '<div class="sumrow"><span>'+L('当前投注数量','Selections')+'</span><b style="font-family:inherit;font-size:13px">'+n+' '+L('场','match(es)')+'</b></div>'+
    '<div class="sumrow"><span>'+L('投注类型','Bet type')+'</span><b style="font-family:inherit;font-size:13px">'+ticketType()+'</b></div>'+
    bonusRow +
    '<div class="sumrow big" style="border-top:1px solid var(--line);margin-top:6px;padding-top:10px"><span>'+L('预计返还','Est. return')+'</span><b>'+money(potentialReturn())+' <span style="font-size:11px;color:var(--t3)">'+L('积分','pts')+'</span></b></div>';
}

function renderBet(){
  var html = '<main><div class="wrap">'+
    '<div style="display:flex;align-items:center;gap:9px;margin:4px 0 12px">'+
    '<h1 style="margin:0;font-size:19px;font-weight:800">'+L('投注单','Bet slip')+'</h1>'+
    '<span class="tag '+(state.slip.length?'g':'')+'">'+state.slip.length+' '+L('场','match(es)')+'</span>'+
    (state.slip.length?'<button class="btn btn-plain" style="margin-left:auto;font-size:12px" data-act="clearSlip">'+L('清空','Clear')+'</button>':'')+
    '</div>';

  if(!state.slip.length){
    html += '<div class="card">'+emptyBlock(L('投注单还是空的','Your bet slip is empty'), L('从赛事里选择一个玩法开始','Pick a market from any match to start'))+
      '<div style="text-align:center;padding-bottom:8px"><button class="btn btn-p btn-lg" data-act="go" data-to="matches">'+L('去选比赛','Browse matches')+'</button></div></div>';
  }else{
    html += '<div class="card"><div class="sec-h" style="margin-bottom:6px"><span class="bar"></span><h2 style="font-size:13.5px">'+L('已选赛事','Selections')+'</h2></div>'+
      state.slip.map(slipItemHtml).join('')+'</div>';

    html += '<div class="card"><div class="sec-h" style="margin-bottom:10px"><span class="bar"></span><h2 style="font-size:13.5px">'+L('投注金额','Stake')+'</h2></div>'+
      '<div class="amtgrid">'+stakePresets().map(function(a){
        return '<button class="amt '+(state.stake===a?'on':'')+'" data-act="amt" data-v="'+a+'">'+a+'</button>';
      }).join('')+'</div>'+
      '<input class="amtin" id="stakeInput" type="number" min="'+minStake()+'" max="'+MAX_STAKE+'" placeholder="'+L('自定义金额','Custom amount')+'" value="'+state.stake+'">'+
      '<div style="font-size:10.5px;color:var(--t3);margin-top:7px">'+L('可用余额','Available')+'：<span style="color:#00C878;font-family:Barlow">'+money(state.balance)+'</span> '+L('积分','pts')+' · '+minStakeTip()+'</div></div>';

    html += '<div class="card"><div class="sec-h" style="margin-bottom:6px"><span class="bar"></span><h2 style="font-size:13.5px">'+L('投注信息','Bet summary')+'</h2></div>'+betSummaryHtml()+'</div>';

    html += '<div style="margin-top:14px"><button class="btn btn-p btn-lg" style="width:100%" data-act="openBet">'+L('确认投注','Confirm bet')+'</button>'+
      '<div style="font-size:10.5px;color:var(--t3);text-align:center;margin-top:8px;line-height:1.6">'+
      L('投注仅使用虚拟积分，不涉及任何真实货币交易。','Bets use virtual points only; no real-money transaction.')+'</div></div>';
  }

  /* 记录 */
  html += '<section class="sec"><div class="sec-h"><span class="bar"></span><h2>'+L('投注记录','Bet history')+'</h2>'+
    '<span class="cnt">'+state.bets.length+'</span></div>';
  if(!state.bets.length){
    html += '<div class="card">'+emptyBlock(L('暂无投注记录','No bet records yet'), L('完成一笔投注后会显示在这里','Your tickets will appear here'))+'</div>';
  }else{
    html += '<div class="bets">';
    state.bets.forEach(function(b){
      var first = b.items[0] || {};
      var m = matchById(first.mid);
      var mk = (m ? marketsFor(m)[first.mk] : null) || { cn: (first.mk || '').toUpperCase(), en: (first.mk || '').toUpperCase(), picks: [] };
      var p = null; (mk.picks || []).forEach(function(x){ if(x.k===first.pk) p = x; });
      var stTag = betStatusTag(b.status);
      var res = b.status === 'pending' ? '—'
        : (b.status === 'won' ? '<span style="font-family:Barlow">+'+money(b.ret)+'</span>'
        : (b.status === 'void' ? L('退回','Refunded') : '0'));
      html += '<div class="bcard" data-act="betDetail" data-ticket="'+esc(b.id)+'" style="cursor:pointer"><div class="hd"><b>#'+b.id+'</b><span style="margin-left:auto">'+stTag+'</span></div>'+
        '<div class="m">'+(m ? tname(m.h)+' vs '+tname(m.a) : L('赛事已下架','Match removed')+' · '+esc(first.mid || ''))+(b.items.length>1?'<span class="tag">+'+ (b.items.length-1) +'</span>':'')+'</div>'+
        '<div class="meta">'+(m ? lgName(m.lg)+' · ' : '')+L(mk.cn,mk.en)+' · '+(p?L(p.cn,p.en):'')+' @ '+n2(first.od)+' · '+ticketTypeOf(b)+'</div>'+
        '<div class="ft"><div><small>'+L('投注金额','Stake')+'</small><b>'+money(b.stake)+'</b></div>'+
          '<div><small>'+L('预计返还','Return')+'</small><b style="color:#5CF5B8">'+money(b.ret)+'</b></div>'+
          '<div><small>'+L('结算结果','Settlement')+'</small><b style="color:'+(b.status==='won'?'#5CF5B8':(b.status==='lost'?'#FF808C':'#9AA9BC'))+'">'+res+'</b></div>'+
          '<div style="margin-left:auto;text-align:right"><small>'+L('投注时间','Time')+'</small><b style="font-family:inherit;font-size:10.5px;color:var(--t3);white-space:nowrap">'+b.time+'</b></div></div>'+
        '</div>';
    });
    html += '</div>';
  }
  html += '</section>';
  html += '</div></main>';
  return html;
}

/* ---------------- 13. 视图：个人中心 ---------------- */
function ledgerKindLabel(k){
  var map = {recharge:L('充值','Recharge'), withdraw:L('提现','Withdraw'), adjust:L('调整','Adjust'),
    bet:L('投注扣款','Bet'), payout:L('中奖派奖','Payout'), refund:L('退单返还','Refund')};
  return map[k] || k;
}
function renderMe(){
  var u = state.user;
  var pending = state.bets.filter(function(b){ return b.status === 'pending'; }).length;
  var won = state.bets.filter(function(b){ return b.status === 'won'; }).length;
  var html = '<main><div class="wrap">';

  html += '<section class="profile"><div class="row">'+
    '<div class="avatar">'+(u.loggedIn ? (u.name || u.username).slice(0,1) : '?')+'</div>'+
    '<div class="info"><b>'+(u.loggedIn ? (u.name || u.username) : L('未登录','Guest'))+
      (u.loggedIn ? '<span class="lvl">'+u.level+'</span>' : '')+'</b>'+
      '<small>'+(u.loggedIn ? (L('手机号','Phone')+' '+u.username+' · '+L('编号','ID')+' '+u.uid) : L('登录后查看账户信息','Sign in to view your account'))+'</small></div>'+
    (u.loggedIn ? '<button class="btn btn-o" style="margin-left:auto" data-act="logout">'+L('退出','Sign out')+'</button>'
      : '<button class="btn btn-p" style="margin-left:auto" data-act="go" data-to="login">'+L('登录 / 注册','Sign in')+'</button>')+
    '</div>'+
    '<div class="balbox">'+
      '<div class="b"><small>'+L('账户余额','Balance')+'</small><b>'+money(state.balance)+'</b></div>'+
      '<div class="b"><small>'+L('待结算','Pending')+'</small><b>'+pending+'</b></div>'+
      '<div class="b" data-act="openWon" style="cursor:pointer"><small>'+L('中奖记录','Won')+'</small><b>'+won+'</b></div>'+
    '</div></section>';

  html += '<div class="quad" style="margin-top:12px">'+
    qi('充值/提现','Top up / Withdraw', 'M12 4v16M4 12h16', 'goRecharge')+
    qi('账单明细','Statement', 'M5 4h14v16H5zM8 9h8M8 13h8', 'openLedger')+
    qi('玩法说明','Rules', 'M12 16v-4M12 8.5v.5M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'openFaq')+
    qi('修改密码','Password', 'M6 10V8a6 6 0 0 1 12 0v2M5 10h14v10H5z', 'openPwd')+
    '</div>';

  html += '<div class="card" style="margin-top:12px"><div class="sec-h" style="margin-bottom:6px"><span class="bar"></span><h2 style="font-size:14px">'+L('账户管理','Account')+'</h2></div>'+
    '<div class="mrow" data-act="openLedger"><div class="ic"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA9BC" stroke-width="1.7"><rect x="4" y="4" width="16" height="16" rx="3"/></svg></div>'+
      '<div class="tx"><b>'+L('账户余额','Balance')+'</b></div><div class="rt">'+money(state.balance)+' '+L('积分','pts')+'</div></div>'+
    '<div class="mrow" data-act="openLedger"><div class="ic"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA9BC" stroke-width="1.7"><rect x="4" y="4" width="16" height="16" rx="3"/></svg></div>'+
      '<div class="tx"><b>'+L('账单流水','Ledger')+'</b></div><div class="rt">'+state.ledger.length+' '+L('笔','records')+'</div></div>'+
    '<div class="mrow" data-act="openPwd"><div class="ic"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA9BC" stroke-width="1.7"><path d="M6 10V8a6 6 0 0 1 12 0v2"/><rect x="5" y="10" width="14" height="10" rx="2.5"/></svg></div>'+
      '<div class="tx"><b>'+L('登录密码','Password')+'</b></div><div class="rt">'+L('可修改','Editable')+'</div></div>'+
    '</div>';

  if(state.ledger.length){
    html += '<div class="card"><div class="sec-h" style="margin-bottom:6px"><span class="bar"></span><h2 style="font-size:14px">'+L('最近账单','Recent ledger')+'</h2>'+
      '<span class="cnt" data-act="openLedger" style="cursor:pointer">'+L('全部','All')+'</span></div>'+
      state.ledger.slice(0, 5).map(function(r){
        return '<div class="mrow"><div class="ic"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA9BC" stroke-width="1.7"><rect x="4" y="5" width="16" height="14" rx="2.5"/><path d="M4 9.5h16"/></svg></div>'+
          '<div class="tx"><b>'+ledgerKindLabel(r.kind)+'</b><small>'+fmtStamp(r.createdAt)+(r.ref?' · '+r.ref:'')+'</small></div>'+
          '<div class="rt" style="color:'+(r.amount>=0?'#5CF5B8':'#FF808C')+'">'+(r.amount>=0?'+':'')+money(r.amount)+'</div></div>';
      }).join('')+'</div>';
  }

  /* 中奖记录（点击可查看注单详情） */
  var wonList = state.bets.filter(function(b){ return b.status === 'won'; });
  html += '<div class="card"><div class="sec-h" style="margin-bottom:6px"><span class="bar"></span><h2 style="font-size:14px">'+L('中奖记录','Winnings')+'</h2>'+
    '<span class="cnt" data-act="openWon" style="cursor:pointer">'+wonList.length+' '+L('单 · 全部','all')+'</span></div>';
  if(!wonList.length){
    html += '<div style="padding:6px 0 8px;color:var(--t3);font-size:11.5px;line-height:1.8">'+L('还没有中奖记录。赛事结束、管理员在后台改好比分后，中奖注会立即结算并自动把奖金打到余额里，这里就能看到并可点开查看每注明细。','No wins yet. After admins enter the final score, winning tickets settle instantly, the payout lands in your balance, and the ticket shows up here.')+'</div>';
  }else{
    wonList.slice(0, 4).forEach(function(b){
      var first = b.items[0] || {};
      var m = matchById(first.mid);
      html += '<div class="mrow" data-act="betDetail" data-ticket="'+esc(b.id)+'" style="cursor:pointer">'+
        '<div class="ic"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#5CF5B8" stroke-width="1.7"><path d="M7 12.5l3.2 3L17 8.5"/><rect x="3.5" y="4" width="17" height="16" rx="4"/></svg></div>'+
        '<div class="tx"><b>'+(m ? tname(m.h)+' vs '+tname(m.a) : L('赛事已下架','Match removed'))+'</b>'+
          '<small>'+b.time+' · '+ticketTypeOf(b)+' · #'+b.id+'</small></div>'+
        '<div class="rt" style="color:#5CF5B8">+'+money(b.ret)+'</div>'+
        '<div style="margin-left:6px;color:var(--t3);font-size:14px">›</div></div>';
    });
    if(wonList.length > 4){
      html += '<div class="mrow" data-act="openWon" style="cursor:pointer;justify-content:center"><div class="tx" style="text-align:center;color:var(--t2);font-size:11.5px">'+L('查看全部 '+(wonList.length)+' 条中奖记录','View all '+wonList.length+' wins')+' ›</div></div>';
    }
  }
  html += '</div>';

  html += '<div class="card"><div class="sec-h" style="margin-bottom:4px"><span class="bar"></span><h2 style="font-size:14px">'+L('投注管理','Betting')+'</h2></div>';
  [[L('当前投注','Pending bets'), pending],[L('历史投注','All bets'), state.bets.length],[L('已结算订单','Settled'), state.bets.length-pending],[L('中奖记录','Wins'), won]].forEach(function(r){
    html += '<div class="mrow" data-act="go" data-to="bet"><div class="ic"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA9BC" stroke-width="1.7"><rect x="3.5" y="6" width="17" height="12" rx="2.4"/><path d="M3.5 10.5h17"/></svg></div>'+
      '<div class="tx"><b>'+r[0]+'</b></div><div class="rt">'+r[1]+' </div></div>';
  });
  html += '</div>';

  html += '<div class="card"><div class="sec-h" style="margin-bottom:4px"><span class="bar"></span><h2 style="font-size:14px">'+L('客服与帮助','Support')+'</h2></div>'+
    (SUPPORT.url
      ? '<a class="mrow" href="'+esc(SUPPORT.url)+'" target="_blank" rel="noopener noreferrer" style="text-decoration:none;color:inherit">'
      : '<div class="mrow" data-act="supportMissing" style="cursor:pointer">')+
      '<div class="ic"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#2AABEE" stroke-width="1.7"><path d="M21 4L3.4 11.1c-.8.3-.8 1.4 0 1.7l4.4 1.4 1.7 4.3c.3.8 1.4.9 1.8.1l2.4-2.3 4 2.9c.6.4 1.4 0 1.6-.7L22.5 5c.2-.8-.6-1.5-1.5-1z"/><path d="M8.2 14.5L18 7.4"/></svg></div>'+
      '<div class="tx"><b>'+L('Telegram 客服','Telegram support')+'</b><small>'+(SUPPORT.url ? esc(SUPPORT.telegram || L('点击联系在线客服','Tap to chat with us')) : L('客服暂未配置，请联系管理员','Support is not configured yet'))+'</small></div>'+
      '<div class="rt">›</div>'+
    (SUPPORT.url ? '</a>' : '</div>')+
    '<div class="mrow" data-act="openFaq"><div class="ic"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA9BC" stroke-width="1.7"><circle cx="12" cy="12" r="8.5"/><path d="M12 16v-4M12 8.5v.5"/></svg></div>'+
      '<div class="tx"><b>'+L('常见问题','FAQ')+'</b><small>'+L('投注规则 / 结算 / 积分来源','Betting rules · settlement · points')+'</small></div>'+
      '<div class="rt">›</div></div>'+
    '<div class="mrow" data-act="goRecharge"><div class="ic"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA9BC" stroke-width="1.7"><path d="M12 5v14M5 12h14"/></svg></div>'+
      '<div class="tx"><b>'+L('充值/提现','Top up / Withdraw')+'</b><small>'+L('充值与提现由平台管理员记账办理','Recharge & withdrawal handled by admins')+'</small></div>'+
      '<div class="rt">›</div></div>'+
    '</div>';

  html += '<div class="card"><div class="mrow" style="border:0;padding:2px 0"><div class="tx"><b>'+L('语言设置','Language')+'</b><small>'+L('随时切换界面语言','Switch interface language anytime')+'</small></div>'+
    '<div class="rt"><div class="seg"><button class="'+(state.lang==='cn'?'on':'')+'" data-act="setLang" data-v="cn">简体中文</button><button class="'+(state.lang==='en'?'on':'')+'" data-act="setLang" data-v="en">English</button></div></div></div></div>';

  html += '<div class="notice" style="padding-bottom:10px">'+L('账号、余额、投注与账单均保存在平台服务器数据库，换设备登录数据一致。','Your account, balance, bets and ledger are stored on the server and follow you across devices.')+'</div>';
  html += '</div></main>';
  return html;
}

function qi(cn, en, path, act){
  return '<div class="qi" data-act="'+(act||'openFaq')+'"><span class="ic"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#00C878" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg></span>'+
    L(cn,en)+'</div>';
}
/* 账单明细弹层 */
function openLedgerSheet(){
  if(!state.user.loggedIn){ toast(L('请先登录','Please sign in')); go('login'); return; }
  var rows = state.ledger.length ? state.ledger.map(function(r){
    return '<div class="sumrow"><span>'+ledgerKindLabel(r.kind)+'<br><small style="color:var(--t3);font-size:9.5px">'+fmtStamp(r.createdAt)+(r.ref?' · '+r.ref:'')+'</small></span>'+
      '<b style="color:'+(r.amount>=0?'#5CF5B8':'#FF808C')+'">'+(r.amount>=0?'+':'')+money(r.amount)+'</b></div>';
  }).join('') : '<div style="color:var(--t3);font-size:12px;padding:10px 0">'+L('暂无账单记录','No ledger entries yet')+'</div>';
  var html = '<div class="sheet"><div class="sheet-h"><b>'+L('账单明细','Ledger')+'</b><button class="x" data-act="closeModal">✕</button></div>'+
    '<div class="sheet-b">'+
    '<div style="font-size:11px;color:var(--t3);margin:0 0 12px">'+L('当前余额','Balance')+' '+money(state.balance)+' '+L('积分','pts')+'</div>'+
    rows+'</div><div class="sheet-f" style="display:flex"><button class="btn btn-o btn-lg" style="flex:1" data-act="closeModal">'+L('关闭','Close')+'</button></div></div>';
  openModal(html);
}

function betStatusTag(s){
  if(s === 'pending') return '<span class="tag y">'+L('待结算','Pending')+'</span>';
  if(s === 'won') return '<span class="tag g">'+L('已中奖','Won')+'</span>';
  if(s === 'void') return '<span class="tag">'+L('已取消 · 退回本金','Void · refunded')+'</span>';
  return '<span class="tag r">'+L('未中奖','Lost')+'</span>';
}
function betStatusText(s){
  return s === 'pending' ? L('待结算','Pending') : (s === 'won' ? L('已中奖 · 奖金已到账','Won · paid') : (s === 'void' ? L('已取消 · 已退回本金','Void · refunded') : L('未中奖','Lost')));
}
/* 注单详情弹层：从投注记录、中奖记录都能点开 */
function openBetDetailSheet(ticket){
  var b = null;
  state.bets.forEach(function(x){ if(String(x.id) === String(ticket)) b = x; });
  if(!b){ toast(L('未找到该注单','Ticket not found')); return; }
  var rows = b.items.map(function(it){
    var m = matchById(it.mid);
    var mk = (m ? marketsFor(m)[it.mk] : null) || { cn: (it.mk || '').toUpperCase(), en: (it.mk || '').toUpperCase(), picks: [] };
    var p = null; (mk.picks || []).forEach(function(x){ if(x.k === it.pk) p = x; });
    var sc = (m && m.sc) ? L('比分','Score') + ' ' + m.sc[0] + ' : ' + m.sc[1] : '';
    return '<div class="sumrow"><span>'+(m ? tname(m.h)+' vs '+tname(m.a) : L('赛事已下架','Match removed'))+
      '<br><small style="color:var(--t3);font-size:9.5px">'+(m ? lgName(m.lg)+' · ' : '')+L(mk.cn, mk.en)+' · '+(p ? L(p.cn,p.en) : it.pk)+(sc ? ' · '+sc : '')+'</small></span>'+
      '<b style="font-family:Barlow">@ '+n2(it.od)+'</b></div>';
  }).join('');
  function line(k, v){ return '<div class="sumrow"><span>'+k+'</span><b style="font-family:Barlow;font-size:13px">'+v+'</b></div>'; }
  var html = '<div class="sheet"><div class="sheet-h"><b>'+L('注单详情','Ticket detail')+'</b><button class="x" data-act="closeModal">✕</button></div>'+
    '<div class="sheet-b">'+
    line(L('注单编号','Ticket'), b.id)+
    line(L('状态','Status'), betStatusTag(b.status))+
    line(L('投注时间','Time'), '<span style="font-family:inherit;font-size:12px">'+b.time+'</span>')+
    line(L('投注类型','Type'), ticketTypeOf(b))+
    line(L('投注金额','Stake'), money(b.stake)+' '+L('积分','pts'))+
    line(L('预计返还','Return'), money(b.ret)+' '+L('积分','pts'))+
    line(L('结算结果','Settlement'), b.status === 'won' ? '<span style="color:#5CF5B8">+'+money(b.ret)+'</span>'
      : (b.status === 'lost' ? '<span style="color:#FF808C">0</span>' : (b.status === 'void' ? L('退回本金','Refunded') : '—')))+
    '<div style="margin-top:14px"><b style="font-size:12px;color:#EAF0F8">'+L('投注明细','Selections')+'</b></div>'+rows+
    '</div><div class="sheet-f" style="display:flex"><button class="btn btn-o btn-lg" style="flex:1" data-act="closeModal">'+L('关闭','Close')+'</button></div></div>';
  openModal(html);
}
/* 中奖记录弹层 */
function openWonSheet(){
  if(!state.user.loggedIn){ toast(L('请先登录','Please sign in')); go('login'); return; }
  var won = state.bets.filter(function(b){ return b.status === 'won'; });
  var rows = won.length ? won.map(function(b){
    var first = b.items[0] || {};
    var m = matchById(first.mid);
    return '<div class="sumrow" data-act="betDetail" data-ticket="'+esc(b.id)+'" style="cursor:pointer">'+
      '<span>'+(m ? tname(m.h)+' vs '+tname(m.a) : L('赛事已下架','Match removed'))+
      '<br><small style="color:var(--t3);font-size:9.5px">'+b.time+' · '+ticketTypeOf(b)+(b.items.length>1?' · '+b.items.length+L(' 注',' legs'):'')+'</small></span>'+
      '<b style="color:#5CF5B8;font-family:Barlow">+'+money(b.ret)+'</b></div>';
  }).join('') : '<div style="color:var(--t3);font-size:12px;padding:10px 0">'+L('暂无中奖记录，结算后奖金会自动到账并显示在这里','No wins yet — payouts appear here after settlement')+'</div>';
  var total = won.reduce(function(s, b){ return s + (+b.ret || 0); }, 0);
  var html = '<div class="sheet"><div class="sheet-h"><b>'+L('中奖记录','Winnings')+'</b><button class="x" data-act="closeModal">✕</button></div>'+
    '<div class="sheet-b">'+
    '<div style="font-size:11px;color:var(--t3);margin:0 0 10px">'+L('共','Total')+' '+won.length+' '+L('单，累计奖金','tickets, won')+' <b style="color:#5CF5B8;font-family:Barlow">'+money(total)+'</b> '+L('积分（已入账，可在账单明细核对）','pts, already credited')+'</div>'+
    rows+'</div><div class="sheet-f" style="display:flex"><button class="btn btn-o btn-lg" style="flex:1" data-act="closeModal">'+L('关闭','Close')+'</button></div></div>';
  openModal(html);
}

/* 常见问题弹层 */
function openFaqSheet(){
  var items = [
    [L('怎么开始投注？','How do I bet?'), L('注册登录后，在比赛详情里选玩法，加入投注单，输入积分金额确认投注。未登录不能投注。','Sign up, pick a market, add to slip, then confirm with points. You must be signed in.')],
    [L('串关和投注金额有限制吗？','Parlay and stake limits'), L('串关最多 8 场（8串1）；单注最高 100,000 积分。最低投注：单关 10,000 积分，串关 1,000 积分。','Up to 8 legs (8-fold); maximum 100,000 pts per bet. Minimum: 10,000 pts for a single, 1,000 pts for a parlay.')],
    [L('积分从哪里来？','Where do points come from?'), L('注册不再赠送积分，账户初始余额为 0；需要投注请点「申请充值」联系平台管理员，由管理员在后台记账充值。','New accounts start at 0 points. Use “Top up request” to ask an admin, who credits points from the console.')],
    [L('中奖什么时候到账？','When is a win paid?'), L('赛事结束后，管理员在后台把状态改为「已结束」并填好最终比分，系统会立刻按比分结算所有注单：中奖的注单奖金直接打到余额并生成「中奖派奖」流水，未中的注单标记为未中奖。串关需要所有场次都中才算中奖。可在「我的 → 中奖记录」点开每张注单查看明细。','After admins enter the final score, tickets settle automatically: winners are credited and logged, losers are marked lost. Parlays need every leg to win. See “Me → Winnings” for details.')],
    [L('比分与结算范围','Score & settlement scope'), L('✅ 所有玩法结算，只统计全场 90 分钟常规时间 + 裁判给出的伤停补时。<br>❌ 加时赛（上下半场各 15 分钟）、点球大战全部不算，里面的进球、胜负都不计入结算。','✅ All markets settle on 90 minutes of regulation time plus referee stoppage time.<br>❌ Extra time (two 15-minute halves) and penalty shoot-outs do not count — goals or results from them are excluded from settlement.')],
    [L('换设备后数据还在吗？','Is my data kept on other devices?'), L('账号、余额、投注、账单都存在平台数据库，用同一账号登录即可看到。','Everything is stored server-side; sign in with the same account anywhere.')]
  ];
  var html = '<div class="sheet"><div class="sheet-h"><b>'+L('常见问题','FAQ')+'</b><button class="x" data-act="closeModal">✕</button></div>'+
    '<div class="sheet-b">'+items.map(function(it){
      return '<div style="margin-top:12px"><b style="font-size:12.5px;color:#EAF0F8">'+it[0]+'</b>'+
        '<div style="font-size:11px;color:#93A3B8;line-height:1.75;margin-top:4px">'+it[1]+'</div></div>';
    }).join('')+'</div><div class="sheet-f" style="display:flex"><button class="btn btn-o btn-lg" style="flex:1" data-act="closeModal">'+L('关闭','Close')+'</button></div></div>';
  openModal(html);
}

/* 申请充值 / 提现弹层 */
var rcKind = 'recharge'; // recharge | withdraw
var rcMsg = '';
var rcAmountLast = '';
function rcAmountLabel(){ return rcKind === 'withdraw' ? L('提现金额','Withdrawal amount') : L('充值金额','Recharge amount'); }
function buildRcMsg(amount){
  var kind = rcKind === 'withdraw' ? L('提现','Withdraw') : L('充值','Recharge');
  return [
    L('申请类型','Type')+'：'+kind,
    L('手机号','Phone')+'：'+state.user.username,
    L('用户编号','User ID')+'：'+state.user.uid,
    L('当前余额','Balance')+'：'+money(state.balance)+' '+L('积分','pts'),
    rcAmountLabel()+'：'+money(amount)+' '+L('积分','pts')
  ].join('\n');
}
function openRechargeSheet(){
  if(!state.user.loggedIn){ toast(L('请先登录','Please sign in')); go('login'); return; }
  var amountField = '<div class="field" style="margin-top:12px"><label>'+rcAmountLabel()+'</label><div class="bi"><input id="rcAmount" type="number" inputmode="numeric" min="1" step="1" value="'+esc(rcAmountLast)+'" placeholder="'+L('请输入积分数量','Enter points amount')+'"></div></div>';
  var preview = rcMsg
    ? '<div style="margin-top:12px;border:1px solid rgba(0,200,120,.3);border-radius:12px;padding:12px;background:rgba(0,200,120,.06);font-size:12px;line-height:1.9;white-space:pre-wrap;color:#D7F5E7">'+esc(rcMsg)+'</div>'
    : '<div style="margin-top:12px;font-size:11px;color:var(--t3);line-height:1.7">'+L('填写金额后点「确认生成信息」，再复制联系客服办理。','Enter the amount, tap confirm, then copy and contact support.')+'</div>';
  var html = '<div class="sheet"><div class="sheet-h"><b>'+L('充值 / 提现申请','Top up / Withdraw request')+'</b>'+
    '<button class="x" data-act="closeModal">✕</button></div>'+
    '<div class="sheet-b">'+
    '<div class="seg" style="display:flex;gap:6px;margin:2px 0 12px">'+
      '<button class="'+(rcKind==='recharge'?'on':'')+'" data-act="setRcKind" data-v="recharge">'+L('充值','Recharge')+'</button>'+
      '<button class="'+(rcKind==='withdraw'?'on':'')+'" data-act="setRcKind" data-v="withdraw">'+L('提现','Withdraw')+'</button>'+
    '</div>'+
    '<div style="margin-top:12px;border:1px solid var(--line);border-radius:12px;padding:12px;background:rgba(255,255,255,.03)">'+
      '<div class="sumrow" style="border:0;padding:5px 0"><span>'+L('手机号','Phone')+'</span><b style="font-family:inherit;font-size:13px">'+state.user.username+'</b></div>'+
      '<div class="sumrow" style="border:0;padding:5px 0"><span>'+L('用户编号','User ID')+'</span><b style="font-family:inherit;font-size:13px">'+state.user.uid+'</b></div>'+
      '<div class="sumrow" style="border:0;padding:5px 0"><span>'+L('当前余额','Balance')+'</span><b>'+money(state.balance)+' '+L('积分','pts')+'</b></div>'+
    '</div>'+
    amountField +
    preview +
    '</div>'+
    '<div class="sheet-f" style="display:flex;gap:8px">'+
      '<button class="btn btn-o btn-lg" style="flex:1" data-act="closeModal">'+L('关闭','Close')+'</button>'+
      (rcMsg
        ? '<button class="btn btn-p btn-lg" style="flex:1.3" data-act="copyAccount">'+L('复制并联系客服','Copy & contact support')+'</button>'
        : '<button class="btn btn-p btn-lg" style="flex:1.3" data-act="confirmRc">'+L('确认生成信息','Confirm details')+'</button>')+
    '</div></div>';
  openModal(html);
}
function confirmRc(){
  var el = document.getElementById('rcAmount');
  var v = Math.round(Number(el && el.value));
  if(!Number.isFinite(v) || v <= 0){ toast(L('请输入正确的申请金额','Enter a valid amount')); return; }
  if(rcKind === 'withdraw' && v > state.balance){ toast(L('提现金额不能超过当前余额','Withdrawal exceeds balance')); return; }
  rcAmountLast = String(v);
  rcMsg = buildRcMsg(v);
  openRechargeSheet();
}
function copyAccount(){
  if(!rcMsg){ toast(L('请先确认申请信息','Confirm details first')); return; }
  var tgUrl = null;
  if(SUPPORT.url){
    var sep = SUPPORT.url.indexOf('?') >= 0 ? '&' : '?';
    tgUrl = SUPPORT.url + sep + 'text=' + encodeURIComponent(rcMsg);
    var opened = window.open(tgUrl, '_blank', 'noopener');
    if(!opened){ location.href = tgUrl; }
  }
  closeModal();
  try{
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(rcMsg).catch(function(){});
    }
  }catch(e){}
  toast(L('信息已复制，请联系 Telegram 客服办理充值/提现','Copied — send it to Telegram support'));
}

/* 修改密码弹层 */
function openPwdSheet(){
  if(!state.user.loggedIn){ toast(L('请先登录','Please sign in')); go('login'); return; }
  var html = '<div class="sheet"><div class="sheet-h"><b>'+L('修改登录密码','Change password')+'</b><button class="x" data-act="closeModal">✕</button></div>'+
    '<div class="sheet-b">'+
    '<div class="field" style="margin-top:2px"><label>'+L('原密码','Current password')+'</label><div class="bi"><input id="pOld" type="password"></div></div>'+
    '<div class="field"><label>'+L('新密码（至少 6 位）','New password (6+ chars)')+'</label><div class="bi"><input id="pNew" type="password"></div></div>'+
    '<div style="color:#FF808C;font-size:11.5px;min-height:16px" id="pErr"></div></div>'+
    '<div class="sheet-f" style="display:flex;gap:8px"><button class="btn btn-o btn-lg" style="flex:1" data-act="closeModal">'+L('取消','Cancel')+'</button>'+
    '<button class="btn btn-p btn-lg" style="flex:1.2" data-act="savePwd">'+L('保存','Save')+'</button></div></div>';
  openModal(html);
}
function savePwd(){
  var o = document.getElementById('pOld'), n = document.getElementById('pNew');
  var err = document.getElementById('pErr');
  if(!o.value || !n.value){ err.textContent = L('请填写完整','Fill in both fields'); return; }
  fetch('/api/auth/password', {method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({oldPassword:o.value, newPassword:n.value})})
    .then(function(r){ return r.json().then(function(d){ return {ok:r.ok, d:d}; }); })
    .then(function(x){
      if(!x.ok){ err.textContent = x.d.error || L('修改失败','Failed'); return; }
      closeModal(); toast(L('密码已更新','Password updated'));
    }).catch(function(){ err.textContent = L('网络错误，请重试','Network error'); });
}

/* ---------------- 14. 视图：登录 / 注册 ---------------- */
function renderAuth(isReg){
  state.authTab = isReg ? 'reg' : 'login';
  var html = '<main><div class="wrap"><div class="auth">'+
    '<div class="card" style="padding:18px">'+
    '<div class="auth-hd"><b>'+(isReg?L('创建账户','Create account'):L('欢迎回来','Welcome back'))+'</b>'+
    '<small>'+L('登录后即可用虚拟积分投注','Sign in to bet with virtual points')+'</small></div>'+
    '<div class="subtabs" style="margin-bottom:14px">'+
      '<button class="'+(isReg?'':'on')+'" data-act="go" data-to="login">'+L('登录','Sign in')+'</button>'+
      '<button class="'+(isReg?'on':'')+'" data-act="go" data-to="register">'+L('注册','Sign up')+'</button>'+
    '</div>'+
    '<div class="field"><label>'+L('手机号','Phone number')+'</label>'+
    '<div class="bi"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5F6E85" stroke-width="1.7"><rect x="6.5" y="2.5" width="11" height="19" rx="2.4"/><path d="M10.5 5.5h3"/></svg>'+
    '<input id="fAcct" type="tel" inputmode="numeric" maxlength="11" autocomplete="tel" placeholder="'+L('09 开头，例如 0912345678','Start with 09, e.g. 0912345678')+'"></div></div>'+
    (isReg ? '<div class="field"><label>'+L('昵称（选填）','Nickname (optional)')+'</label>'+
      '<div class="bi"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5F6E85" stroke-width="1.7"><path d="M4 20c1-3.6 4-5.4 8-5.4s7 1.8 8 5.4"/><circle cx="12" cy="7" r="3.4"/></svg>'+
      '<input id="fNick" placeholder="'+L('显示在账户页的名字','Shown on your account')+'"></div></div>' : '')+
    '<div class="field"><label>'+L('密码','Password')+'</label>'+
    '<div class="bi"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5F6E85" stroke-width="1.7"><rect x="5" y="10" width="14" height="10" rx="2.5"/><path d="M8 10V8a4 4 0 0 1 8 0v2"/></svg>'+
    '<input id="fPwd" type="password" autocomplete="current-password" placeholder="'+L('至少 6 位','6 characters or more')+'"></div></div>'+
    (isReg ? '<div class="field"><label>'+L('确认密码','Confirm password')+'</label><div class="bi">'+
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5F6E85" stroke-width="1.7"><path d="M5 12.5l4.5 4.5L19 7"/></svg>'+
      '<input id="fPwd2" type="password" placeholder="'+L('再次输入密码','Repeat password')+'"></div></div>' : '')+
    '<div id="authErr" style="color:#FF808C;font-size:11.5px;min-height:16px;margin:2px 0 8px"></div>'+
    '<button class="btn btn-p btn-lg" style="width:100%" data-act="submitAuth">'+(isReg?L('立即注册','Create account'):L('登录','Sign in'))+'</button>'+
    '<div style="font-size:10.5px;color:var(--t3);line-height:1.7;margin-top:12px;text-align:center">'+
      L('注册成功后余额为 0，需向平台充值积分解锁投注；投注仅使用虚拟积分，不涉及真实货币。',
        'New accounts start with 0 points; top up from the platform to start betting. No real money is involved.')+'</div>'+
    '</div></div></div></main>';
  return html;
}

/* ---------------- 15. 管理后台入口（真实后台在 /admin） ---------------- */
function renderAdmin(){
  return '<main><div class="wrap"><div class="card" style="padding:26px 20px;text-align:center">'+
    '<b style="font-size:16px">'+L('管理后台已独立部署','Admin console runs separately')+'</b>'+
    '<div style="font-size:11.5px;color:var(--t3);line-height:1.9;margin:10px auto 18px;max-width:520px">'+
      L('赛事、用户、投注与账单管理都在独立后台完成，使用管理员账号登录，会话由服务端签发。',
        'Matches, users, bets and ledger are managed in the dedicated console with server-side admin auth.')+'</div>'+
    '<a class="btn btn-p btn-lg" href="/admin" target="_blank" style="text-decoration:none;display:inline-block">'+L('打开管理后台','Open admin console')+'</a>'+
    '<div style="margin-top:14px"><button class="btn btn-o" data-act="go" data-to="home">'+L('返回首页','Back to home')+'</button></div>'+
    '</div></div></main>';
}

/* ---------------- 16. 投注流程 ---------------- */
function togglePick(mid, mk, pk){
  var m = matchById(mid);
  if(!m) return;
  if(isEnded(m)){ toast(L('比赛已结束，无法投注','Match finished — betting closed')); return; }
  if(m.closed && (m.st === 'up' || m.st === 'live')){ toast(L('本场已封彩，开赛前10分钟停止下注','This match is closed 10 minutes before kick-off')); return; }
  var mkObj = marketsFor(m)[mk];
  var p = null;
  mkObj.picks.forEach(function(x){ if(x.k === pk) p = x; });
  if(!p) return;
  var idx = -1;
  state.slip.forEach(function(s,i){ if(s.mid===mid && s.mk===mk && s.pk===pk) idx = i; });
  if(idx >= 0){
    state.slip.splice(idx,1);
    toast(L('已取消选择','Selection removed'));
  }else{
    state.slip = state.slip.filter(function(s){ return s.mid !== mid; });
    if(state.slip.length >= MAX_SLIP){ toast(L('串关最多选择 8 场赛事','Up to 8 selections')); return; }
    state.slip.push({mid:mid, mk:mk, pk:pk, od:p.od});
    toast(L('已加入投注单','Added to bet slip'));
  }
  saveState(); fixStake(); render();
}

function summaryHtml(compact){
  var n = state.slip.length;
  return '<div class="sumrow"><span>'+L('投注总金额','Total stake')+'</span><b id="sumStake">'+money(state.stake)+'</b></div>'+
    '<div class="sumrow"><span>'+L('预计奖金','Potential win')+'</span><b id="sumRet">'+money(Math.max(0, potentialReturn() - state.stake))+'</b></div>'+
    (compact ? '' :
    '<div class="sumrow"><span>'+L('当前投注数量','Selections')+'</span><b style="font-family:inherit;font-size:13px">'+n+' '+L('场','match(es)')+'</b></div>'+
    '<div class="sumrow"><span>'+L('投注类型','Bet type')+'</span><b style="font-family:inherit;font-size:13px">'+ticketType()+'</b></div>')+
    '<div class="sumrow big" style="border-top:1px solid var(--line);margin-top:6px;padding-top:10px"><span>'+L('预计返还','Est. return')+'</span><b>'+money(potentialReturn())+' <span style="font-size:11px;color:var(--t3)">'+L('积分','pts')+'</span></b></div>';
}

function openBetSheet(){
  if(!state.user.loggedIn){ go('login'); toast(L('请先登录后再投注','Please sign in before betting')); return; }
  if(!state.slip.length){ toast(L('请先在赛事中选择玩法','Pick a market first')); return; }
  var rows = state.slip.map(function(s,i){ return slipItemHtml(s,i); }).join('');
  var html = '<div class="sheet"><div class="sheet-h"><b>'+L('投注单','Bet slip')+'</b>'+
    '<span class="tag">'+state.slip.length+' '+L('场','sel.')+'</span>'+
    '<button class="x" data-act="closeModal">✕</button></div>'+
    '<div class="sheet-b">'+
      '<div style="margin:-4px 0 10px">'+rows+'</div>'+
      '<div style="font-size:11px;color:var(--t3);margin:10px 0 6px">'+L('投注金额（虚拟积分）','Stake (virtual points)')+'</div>'+
      '<div class="amtgrid">'+stakePresets().map(function(a){
        return '<button class="amt '+(state.stake===a?'on':'')+'" data-act="amt" data-v="'+a+'">'+a+'</button>';
      }).join('')+'</div>'+
      '<input class="amtin" id="stakeInput" type="number" min="'+minStake()+'" max="'+MAX_STAKE+'" value="'+state.stake+'" placeholder="'+L('自定义金额','Custom')+'">'+
      '<div style="margin-top:12px">'+summaryHtml()+'</div>'+
    '</div>'+
    '<div class="sheet-f"><button class="btn btn-p btn-lg" style="width:100%" data-act="confirmSheet">'+L('确认投注','Confirm bet')+'</button>'+
    '<div style="font-size:10px;color:var(--t3);text-align:center;margin-top:6px">'+L('虚拟积分投注','Virtual points only')+'</div></div></div>';
  openModal(html);
}

function openConfirmSheet(){
  if(!state.user.loggedIn){ closeModal(); go('login'); toast(L('请先登录后再投注','Please sign in before betting')); return; }
  if(!state.slip.length){ toast(L('投注单为空','Bet slip empty')); return; }
  if(state.stake <= 0){ toast(L('请输入有效的投注金额','Enter a valid stake')); return; }
  if(state.stake < minStake()){ toast(minStakeTip()); return; }
  if(state.stake > MAX_STAKE){ toast(L('单注最高 100,000 积分','Max 100,000 pts per bet')); return; }
  if(state.stake > state.balance){ toast(L('积分不足，请先充值积分','Not enough points — please top up')); return; }
  var items = state.slip.map(function(s){
    var m = matchById(s.mid), mk = marketsFor(m)[s.mk], p = null;
    mk.picks.forEach(function(x){ if(x.k===s.pk) p = x; });
    return '<div class="sumrow" style="border-bottom:1px dashed rgba(255,255,255,.06);padding:8px 0;align-items:flex-start">'+
      '<span style="flex:1;color:#fff;font-size:12px">'+tname(m.h)+' vs '+tname(m.a)+
      '<div style="font-size:10px;color:var(--t3);margin-top:2px">'+lgName(m.lg)+' · '+L(mk.cn,mk.en)+'</div></span>'+
      '<b style="font-family:inherit;font-size:12px;color:#5CF5B8">'+(p?L(p.cn,p.en):'')+' @ '+n2(s.od)+'</b></div>';
  }).join('');
  var html = '<div class="sheet"><div class="sheet-h"><b>'+L('确认投注','Confirm bet')+'</b><button class="x" data-act="closeModal">✕</button></div>'+
    '<div class="sheet-b">'+
      '<div style="display:flex;align-items:center;gap:9px;padding:10px;border-radius:11px;background:rgba(0,200,120,.1);border:1px solid rgba(0,200,120,.28);margin-bottom:12px">'+
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00C878" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5M12 15.5v.5"/></svg>'+
        '<span style="font-size:11px;color:var(--t2);line-height:1.6">'+L('请核对以下比赛与投注选项，确认后将生成投注记录并扣除虚拟积分。','Please review your selections. Confirming creates a bet record and deducts virtual points.')+'</span></div>'+
      items +
      '<div style="margin-top:12px">'+
        '<div class="sumrow"><span>'+L('投注总金额','Total stake')+'</span><b>'+money(state.stake)+'</b></div>'+
        '<div class="sumrow"><span>'+L('投注类型','Bet type')+'</span><b style="font-family:inherit;font-size:13px">'+ticketType()+'</b></div>'+
        (parlayHint() ? '<div class="sumrow"><span>'+L('串关加成','Parlay bonus')+'</span><b style="color:#5CF5B8;font-family:Barlow">+'+parlayPct(state.slip.length)+'%</b></div>' : '')+
        '<div class="sumrow big" style="border-top:1px solid var(--line);margin-top:6px;padding-top:10px"><span>'+L('预计返还','Est. return')+'</span><b>'+money(potentialReturn())+'</b></div>'+
        '<div class="sumrow"><span>'+L('确认后余额','Balance after')+'</span><b style="font-size:13px">'+money(state.balance - state.stake)+'</b></div>'+
      '</div></div>'+
    '<div class="sheet-f" style="display:flex;gap:8px"><button class="btn btn-o btn-lg" style="flex:1" data-act="openBet">'+L('返回修改','Back')+'</button>'+
    '<button class="btn btn-p btn-lg" style="flex:1.4" data-act="placeBet">'+L('确认投注','Confirm')+'</button></div></div>';
  openModal(html);
}

var _sending = false;
function placeBet(){
  if(_sending) return;
  if(!state.user.loggedIn){ closeModal(); go('login'); toast(L('请先登录后再投注','Please sign in before betting')); return; }
  if(!state.slip.length){ toast(L('投注单为空','Bet slip empty')); return; }
  if(state.stake <= 0){ toast(L('请输入有效的投注金额','Enter a valid stake')); return; }
  if(state.stake < minStake()){ toast(minStakeTip()); return; }
  if(state.stake > MAX_STAKE){ toast(L('单注最高 100,000 积分','Max 100,000 pts per bet')); return; }
  if(state.stake > state.balance){ toast(L('积分不足，请先充值积分','Not enough points — please top up')); return; }
  var closedSel = state.slip.some(function(s){ var mm = matchById(s.mid); return mm && mm.closed && (mm.st === 'up' || mm.st === 'live'); });
  if(closedSel){ toast(L('投注单里有已封彩的比赛，请移除后再投注','Your slip contains a closed match — remove it first')); return; }
  var endedSel = state.slip.some(function(s){ var mm = matchById(s.mid); return mm && isEnded(mm); });
  if(endedSel){ toast(L('投注单里有已结束的比赛，请移除后再投注','Your slip contains a finished match — remove it first')); return; }
  _sending = true;
  var ret = potentialReturn();
  var id = orderNo();
  var stake0 = state.stake;
  fetch('/api/bets', {method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ticket:id, items:state.slip, stake:stake0, ret:ret})})
    .then(function(r){ return r.json().then(function(d){ return {ok:r.ok, d:d}; }); })
    .then(function(x){
      if(!x.ok){
        _sending = false;
        closeModal();
        toast(x.d.error || L('投注失败，请重试','Bet failed, please retry'));
        if(r401(x)) go('login');
        return;
      }
      if(typeof x.d.balance === 'number') state.balance = x.d.balance;
      if(typeof x.d.ret === 'number') ret = x.d.ret;
      state.bets.unshift({
        id: id, uid: state.user.uid, items: JSON.parse(JSON.stringify(state.slip)),
        stake: stake0, ret: ret, time: nowStr(), status: 'pending', result: '—'
      });
      state.slip = [];
      saveState(); loadMyBets(); loadMyLedger(); closeModal(); render();
      toast(L('投注成功，已记入账单','Bet placed and logged'));
      setTimeout(function(){ _sending = false; }, 600);
      openSuccessSheet(id, stake0, ret);
    })
    .catch(function(){ _sending = false; toast(L('网络错误，请重试','Network error, please retry')); });
}
function r401(x){ return x && x.d && (x.d.error || '').indexOf('登录') === 0; }
function openSuccessSheet(id, stake, ret){
  var html = '<div class="sheet"><div class="sheet-b" style="text-align:center;padding:24px 18px">'+
    '<div style="width:54px;height:54px;border-radius:50%;background:rgba(0,200,120,.16);border:1px solid rgba(0,200,120,.45);display:grid;place-items:center;margin:0 auto 12px">'+
    '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#00C878" stroke-width="2"><path d="M5 12.5l4.5 4.5L19 7"/></svg></div>'+
    '<b style="font-size:16px">'+L('投注成功','Bet placed')+'</b>'+
    '<div style="font-size:11px;color:var(--t3);margin-top:5px">'+L('投注编号','Ticket')+'</div>'+
    '<div class="num" style="font-family:Barlow;font-size:17px;font-weight:700;color:#5CF5B8;letter-spacing:.04em">'+id+'</div>'+
    '<div class="sumrow" style="margin-top:12px"><span>'+L('投注金额','Stake')+'</span><b>'+money(stake)+'</b></div>'+
    '<div class="sumrow"><span>'+L('预计返还','Est. return')+'</span><b style="color:#00C878">'+money(ret)+'</b></div>'+
    '<div class="sumrow"><span>'+L('账户余额','Balance')+'</span><b>'+money(state.balance)+'</b></div>'+
    '</div><div class="sheet-f" style="display:flex;gap:8px"><button class="btn btn-o btn-lg" style="flex:1" data-act="closeModal">'+L('继续浏览','Keep browsing')+'</button>'+
    '<button class="btn btn-p btn-lg" style="flex:1.3" data-act="goBet">'+L('查看投注记录','View records')+'</button></div></div>';
  openModal(html);
}
function orderNo(){
  var d = new Date();
  function p(n){ return n<10 ? '0'+n : ''+n; }
  var seq = String(Math.floor(Math.random()*9000)+1000);
  return 'TY' + d.getFullYear() + p(d.getMonth()+1) + p(d.getDate()) + '-' + seq;
}
function nowStr(){
  var d = new Date();
  function p(n){ return n<10 ? '0'+n : ''+n; }
  return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes());
}

/* ---------------- 17. 弹层 / 提示 ---------------- */
function openModal(html){
  document.getElementById('modal-root').innerHTML = '<div class="overlay" data-act="closeModal">'+html+'</div>';
  document.body.style.overflow = 'hidden';
}
function closeModal(){
  document.getElementById('modal-root').innerHTML = '';
  document.body.style.overflow = '';
}
var toastTimer = null;
function toast(msg){
  var root = document.getElementById('toast-root');
  root.innerHTML = '<div class="toast">'+msg+'</div>';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ root.innerHTML = ''; }, 2200);
}
function updateSummary(){
  var s = document.getElementById('sumStake'), r = document.getElementById('sumRet');
  if(s) s.textContent = money(state.stake);
  if(r) r.textContent = money(Math.max(0, potentialReturn() - state.stake));
}

/* ---------------- 18. 渲染调度 ---------------- */
function render(){
  var r = state.route;
  var app = document.getElementById('app');
  if(r.name === 'admin'){
    app.innerHTML = renderHeader() + renderAdmin() + renderBottomNav();
    closeModal();
    return;
  }
  var view = '';
  if(r.name === 'detail') view = renderDetail();
  else if(r.name === 'matches') view = renderMatches();
  else if(r.name === 'live') view = renderLive();
  else if(r.name === 'stats') view = renderStats();
  else if(r.name === 'bet') view = renderBet();
  else if(r.name === 'me') view = renderMe();
  else if(r.name === 'login') view = renderAuth(false);
  else if(r.name === 'register') view = renderAuth(true);
  else view = renderHome();

  app.innerHTML = renderHeader() + view + renderBottomNav() + (r.name === 'detail' ? renderDetailBar() : renderSlipBar());
}

function go(name, id){
  state.route = {name: name, id: id || null};
  if(name === 'detail'){ state.tab = 'match'; if(id) loadH2H(id); }
  if(name === 'matches') state.filter = 'all';
  var h = name + (id ? '/' + id : '');
  if(location.hash.slice(1) !== h){ location.hash = h; }
  window.scrollTo(0, 0);
  render();
  if(name === 'home') refreshFocus(true);
}

/* ---------------- 19. 事件 ---------------- */
document.addEventListener('click', function(e){
  var el = e.target.closest('[data-act]');
  if(!el) return;
  var act = el.getAttribute('data-act');

  if(act === 'closeModal'){
    var t = e.target;
    var hit = t.closest ? t.closest('[data-act="closeModal"]') : null;
    /* 点遮罩本身，或点弹层内的 ✕ / 关闭 / 取消 按钮，都关闭 */
    if((t.classList && t.classList.contains('overlay')) || (hit && !hit.classList.contains('overlay'))){ closeModal(); }
    return;
  }
  if(act === 'go'){
    e.preventDefault();
    var to = el.getAttribute('data-to');
    if(to === 'bet' && state.route.name !== 'bet'){ /* normal nav */ }
    go(to); return;
  }
  if(act === 'goBet'){ closeModal(); go('bet'); return; }
  if(act === 'lang'){ state.lang = state.lang === 'cn' ? 'en' : 'cn'; saveState(); render(); return; }
  if(act === 'setLang'){ state.lang = el.getAttribute('data-v'); saveState(); render(); return; }
  if(act === 'league'){
    state.league = el.getAttribute('data-k');
    if(el.getAttribute('data-nav')){ state.filter = 'all'; go('matches'); return; }
    render();
    return;
  }
  if(act === 'filter'){ state.filter = el.getAttribute('data-f'); render(); return; }
  if(act === 'statsTab'){ state.statsTab = el.getAttribute('data-v'); render(); return; }
  if(act === 'statsLg'){ state.statsLg = el.getAttribute('data-k'); render(); return; }
  if(act === 'followMatch'){
    e.stopPropagation();
    toggleFollow(el.getAttribute('data-id')); return;
  }
  if(act === 'detail'){
    e.stopPropagation();
    go('detail', el.getAttribute('data-id')); return;
  }
  if(act === 'pick'){
    e.stopPropagation();
    togglePick(el.getAttribute('data-id'), el.getAttribute('data-mk'), el.getAttribute('data-pk'));
    return;
  }
  if(act === 'tab'){ state.tab = el.getAttribute('data-t'); if(state.tab === 'h2h' && state.route.id) loadH2H(state.route.id); render();
    var tabs = document.querySelector('.tabs');
    if(tabs){ var pane = document.querySelector('.tabpane'); if(pane){ window.scrollTo(0, tabs.offsetTop - 120); } }
    return;
  }
  if(act === 'amt'){
    state.stake = +el.getAttribute('data-v');
    saveState();
    var input = document.getElementById('stakeInput');
    if(input) input.value = state.stake;
    Array.prototype.forEach.call(document.querySelectorAll('.amt'), function(b){ b.classList.remove('on'); });
    el.classList.add('on');
    document.querySelectorAll('.slipbar .amt').forEach(function(b){
      if(+b.getAttribute('data-v') === state.stake){ b.style.background = 'rgba(0,200,120,.16)'; b.style.borderColor = 'rgba(0,200,120,.5)'; b.style.color = '#5CF5B8'; }
      else{ b.style.background = ''; b.style.borderColor = ''; b.style.color = ''; }
    });
    updateSummary();
    return;
  }
  if(act === 'removeSlip'){
    state.slip.splice(+el.getAttribute('data-i'), 1);
    fixStake();
    saveState();
    var sheetOpen = !!document.getElementById('modal-root').innerHTML;
    render();
    if(sheetOpen){
      if(state.slip.length) openBetSheet();
      else { closeModal(); toast(L('投注单已清空','Bet slip is now empty')); }
    }
    updateSummary(); return;
  }
  if(act === 'clearSlip'){ state.slip = []; saveState(); render(); toast(L('已清空投注单','Bet slip cleared')); return; }
  if(act === 'openBet'){ openBetSheet(); return; }
  if(act === 'confirmSheet'){ openConfirmSheet(); return; }
  if(act === 'placeBet'){ placeBet(); return; }
  if(act === 'toastPick'){ toast(L('请先选择比赛玩法','Select a market first')); return; }
  if(act === 'openLedger'){ openLedgerSheet(); return; }
  if(act === 'openWon'){ openWonSheet(); return; }
  if(act === 'betDetail'){ openBetDetailSheet(el.getAttribute('data-ticket')); return; }
  if(act === 'openFaq'){ openFaqSheet(); return; }
  if(act === 'supportMissing'){ toast(L('客服 Telegram 暂未配置，请联系管理员','Telegram support is not configured yet')); return; }
  if(act === 'openPwd'){ openPwdSheet(); return; }
  if(act === 'savePwd'){ savePwd(); return; }
  if(act === 'goRecharge'){ openRechargeSheet(); return; }
  if(act === 'setRcKind'){ rcKind = el.getAttribute('data-v') === 'withdraw' ? 'withdraw' : 'recharge'; rcMsg = ''; rcAmountLast = ''; openRechargeSheet(); return; }
  if(act === 'confirmRc'){ confirmRc(); return; }
  if(act === 'copyAccount'){ copyAccount(); return; }
  if(act === 'submitAuth'){
    var isReg = state.authTab === 'reg';
    var acct = document.getElementById('fAcct'), pwd = document.getElementById('fPwd');
    var pwd2 = document.getElementById('fPwd2'), nick = document.getElementById('fNick');
    var errBox = document.getElementById('authErr');
    function fail(msg){ if(errBox) errBox.textContent = msg; else toast(msg); }
    var a = acct ? acct.value.replace(/\s/g,'') : '', p = pwd ? pwd.value : '';
    if(!a || !p){ fail(L('请输入手机号和密码','Enter phone number and password')); return; }
    if(!/^09\d{7,9}$/.test(a)){ fail(L('手机号格式不正确，请输入 09 开头的号码','Phone must start with 09, 9-11 digits')); return; }
    if(isReg){
      if(p.length < 6){ fail(L('密码至少 6 位','Password needs 6+ characters')); return; }
      if(pwd2 && pwd2.value !== p){ fail(L('两次输入的密码不一致','Passwords do not match')); return; }
    }
    var payload = isReg
      ? {username:a, password:p, nickname: nick ? nick.value.trim() : ''}
      : {username:a, password:p};
    var url = isReg ? '/api/auth/register' : '/api/auth/login';
    fetch(url, {method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)})
      .then(function(r){ return r.json().then(function(d){ return {ok:r.ok, d:d}; }); })
      .then(function(x){
        if(!x.ok){ fail(x.d.error || L('操作失败','Request failed')); return; }
        kickedOnce = false;
        state.user = {
          loggedIn: true, uid: x.d.user.uid, username: x.d.user.username,
          name: x.d.user.name || x.d.user.username,
          level: x.d.user.status === 'banned' ? L('已封禁','Banned') : L('正式会员','Member')
        };
        state.balance = x.d.user.balance;
        loadMyBets(); loadMyLedger(); loadFollows();
        state.slip = state.slip; saveState();
        go('me');
        toast(isReg ? L('注册成功，请充值积分后再投注','Registered — top up points to start betting')
                    : L('登录成功','Signed in'));
      })
      .catch(function(){ fail(L('网络错误，请重试','Network error, please retry')); });
    return;
  }
  if(act === 'logout'){
    fetch('/api/auth/logout', {method:'POST', credentials:'same-origin'}).catch(function(){});
    state.user = { loggedIn:false, uid:'', username:'', name:'', level:'' };
    state.balance = 0; state.bets = []; state.ledger = [];
    saveState(); render();
    toast(L('已退出登录','Signed out')); return;
  }
  if(act === 'notice'){ toast(L('该功能正在接入中','Coming soon')); return; }
  if(act === 'follow'){ toast(L('已更新关注','Following updated')); return; }
  if(act === 'noop'){ return; }
});

document.addEventListener('input', function(e){
  if(e.target && e.target.id === 'stakeInput'){
    var v = Math.floor(+e.target.value || 0);
    if(v > MAX_STAKE){ v = MAX_STAKE; e.target.value = String(MAX_STAKE); }
    state.stake = v < 0 ? 0 : v;
    updateSummary();
  }
});

/* 登录 / 注册页支持回车提交；弹层支持 Esc 关闭 */
document.addEventListener('keydown', function(e){
  if(e.key === 'Escape'){
    if(document.getElementById('modal-root') && document.getElementById('modal-root').innerHTML){ closeModal(); }
    return;
  }
  if(e.key !== 'Enter') return;
  if(state.route.name !== 'login' && state.route.name !== 'register') return;
  var btn = document.querySelector('[data-act="submitAuth"]');
  if(btn){ e.preventDefault(); btn.click(); }
});

window.addEventListener('hashchange', function(){
  var raw = location.hash.slice(1) || 'home';
  var parts = raw.split('/');
  if(state.route.name !== parts[0] || (state.route.id || null) !== (parts[1] || null)){
    state.route = {name: parts[0], id: parts[1] || null};
    if(parts[0] === 'detail'){ state.tab = 'match'; if(parts[1]) loadH2H(parts[1]); }
    render();
  }
});

/* 比赛时间按开赛时间实时推进，状态由服务端每 5 分钟自动更新 */
setInterval(function(){
  document.querySelectorAll('[data-state-for]').forEach(function(el){
    var m = matchById(el.getAttribute('data-state-for'));
    if(m && m.st === 'live') el.innerHTML = stateLabelBody(m);
  });
  document.querySelectorAll('[data-min-for]').forEach(function(el){
    var m = matchById(el.getAttribute('data-min-for'));
    if(m && m.st === 'live' && liveMin(m) !== 45) el.textContent = liveMin(m) + "'";
  });
}, 30000);

/* ---------------- 20. 启动 ---------------- */
loadState();
syncAccount();
function bootRoute(){
  var raw = (location.hash || '#home').slice(1);
  var parts = raw.split('/');
  var known = ['home','matches','live','stats','bet','me','login','register','detail','admin'];
  var name = known.indexOf(parts[0]) >= 0 ? parts[0] : 'home';
  state.route = {name: name, id: parts[1] || null};
  if(name === 'stats'){
    if(['table','scorers','defense'].indexOf(parts[1]) >= 0) state.statsTab = parts[1];
    if(parts[2]) state.statsLg = parts[2];
  }
  if(name === 'detail' && !matchById(state.route.id)) state.route = {name:'home', id:null};
  render();
}
bootData();
