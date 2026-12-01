const fs = require('fs');
const p = 'C:/Users/Administrator/Doubao/chats/2026-12-01/new-chat-1/sports-app/public/index.html';
let s = fs.readFileSync(p, 'utf8');
const startMark = '/* ---------------- 15. 视图：管理后台 ---------------- */';
const endMark = '/* ---------------- 16. 投注流程 ---------------- */';
const a = s.indexOf(startMark);
const b = s.indexOf(endMark);
if (a < 0 || b < 0 || b < a) { console.log('MARKERS NOT FOUND', a, b); process.exit(1); }
const block = `/* ---------------- 15. 管理后台入口（真实后台在 /admin） ---------------- */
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

`;
s = s.slice(0, a) + block + s.slice(b);
fs.writeFileSync(p, s);
console.log('section 15 replaced, removed chars', b - a, 'new file size', s.length);
