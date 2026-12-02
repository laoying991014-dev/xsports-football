const fs=require('fs');
let h=fs.readFileSync('public/index.html','utf8');
h=h.replace(/,\s*pickOdds\(m\.id,\s*\d+,\s*[\d.]+\)\)/g, ', null)');
h=h.replace(`    '<span class="mc-lg"><i></i>'+lgName(m.lg)+'</span>'+`,
`    '<span class="mc-lg"><i></i>'+lgName(m.lg)+(m.jc? ' <b style="font-weight:600;color:#9FB0C8;letter-spacing:.02em">'+m.jc+'</b>':'')+'</span>'+`);
h=h.replace(`function marketBlock(m, mkts, k1, k2, groupLabel){
  var html = '<div class="market" style="background:transparent;padding:0;border:0">'+
    '<div style="font-size:11px;color:var(--t3);letter-spacing:.08em;margin:2px 0 8px">'+groupLabel+'</div>';
  [k1,k2].forEach(function(k){
    var mk = mkts[k];
    html += '<div style="background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px;margin-bottom:10px">'+`,
`function marketBlock(m, mkts, k1, k2, groupLabel){
  var inner = '';
  [k1,k2].forEach(function(k){
    var mk = mkts[k];
    if(!mk) return;
    if(mk.picks.every(function(p){ return p.od == null; })) return;
    inner += '<div style="background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px;margin-bottom:10px">'+`);
h=h.replace(`    html += '</div></div>';
  });
  html += '</div>';
  return html;
}`,
`    inner += '</div></div>';
  });
  if(!inner) return '';
  return '<div class="market" style="background:transparent;padding:0;border:0">'+
    '<div style="font-size:11px;color:var(--t3);letter-spacing:.08em;margin:2px 0 8px">'+groupLabel+'</div>'+inner+'</div>';
}`);
h=h.replace(`    [L('让球盘口','Handicap'), m.o.ahl],
    [L('大小球盘口','O/U line'), m.o.oul],`,
`    [L('让球盘口','Handicap'), (m.o && m.o.ahl) || '—'],
    [L('大小球盘口','O/U line'), (m.o && m.o.oul) || '—'],
    [L('竞彩编号','JC number'), m.jc || '—'],`);
fs.writeFileSync('public/index.html',h);
console.log('front patched');
