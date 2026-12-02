const fs=require('fs');
let a=fs.readFileSync('public/admin.html','utf8');
a=a.replace(`      '<button class="btn btn-o" id="resultsBtn">结算同步</button>' +`,
`      '<button class="btn btn-o" id="jcBtn">竞彩同步</button>' +
      '<button class="btn btn-o" id="jcResBtn">竞彩赛果</button>' +
      '<button class="btn btn-o" id="resultsBtn">结算同步</button>' +`);
a=a.replace(`  var settleBtn = document.getElementById('settleBtn');`,
`  var jcBtn = document.getElementById('jcBtn');
  if(jcBtn) jcBtn.onclick = function(){
    jcBtn.textContent = '竞彩同步中…';
    api('/api/admin/jc', {method:'POST', body: JSON.stringify({})})
      .then(function(s){
        jcBtn.textContent = '竞彩同步';
        if(!s.ok){ alert('竞彩同步失败：' + (s.error || '未知错误')); return; }
        alert('竞彩同步完成：' + (s.day || '') + '\\n在售 ' + s.events + ' 场，新增 ' + s.upserted + ' 场，合并已有 ' + s.merged + ' 场，全玩法 ' + s.oddsFull + ' 场' + ((s.errors && s.errors.length) ? ('\\n异常：' + s.errors.slice(0,3).join('；')) : ''));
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
          (st.checked != null ? ('\\n结算：检查 ' + st.checked + ' 单，中奖 ' + st.won + ' 单，未中 ' + st.lost + ' 单' + (st.waiting ? '，待定 ' + st.waiting + ' 单' : '')) : ''));
        loadMatches(); loadBets(); loadStats();
      })
      .catch(function(err){ jcResBtn.textContent = '竞彩赛果'; alert(err.message); });
  };
  var settleBtn = document.getElementById('settleBtn');`);
fs.writeFileSync('public/admin.html',a);console.log('admin patched');
