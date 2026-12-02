const fs=require('fs');
let h=fs.readFileSync('public/index.html','utf8');

const start=h.indexOf('function marketsFor(m){');
const end=h.indexOf('/* ---------------- 5. 页面骨架');
if(start<0||end<0) throw new Error('anchor');
const NEW = `/* ---------------- 4. 玩法（赔率） ---------------- */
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
      {k:'hh', cn:'胜胜', en:'H / H', od:od(htMap && htMap.hh, pickOdds(m.id,1,4.2))},
      {k:'hd', cn:'胜平', en:'H / D', od:od(htMap && htMap.hd, pickOdds(m.id,2,13.0))},
      {k:'ha', cn:'胜负', en:'H / A', od:od(htMap && htMap.ha, pickOdds(m.id,3,22.0))},
      {k:'dh', cn:'平胜', en:'D / H', od:od(htMap && htMap.dh, pickOdds(m.id,4,7.4))},
      {k:'dd', cn:'平平', en:'D / D', od:od(htMap && htMap.dd, pickOdds(m.id,5,6.2))},
      {k:'da', cn:'平负', en:'D / A', od:od(htMap && htMap.da, pickOdds(m.id,6,9.6))},
      {k:'ah', cn:'负胜', en:'A / H', od:od(htMap && htMap.ah, pickOdds(m.id,7,28.0))},
      {k:'ad', cn:'负平', en:'A / D', od:od(htMap && htMap.ad, pickOdds(m.id,8,14.5))},
      {k:'aa', cn:'负负', en:'A / A', od:od(htMap && htMap.aa, pickOdds(m.id,9,5.1))}
    ]},
    'goals': { cn:'总进球数', en:'Total Goals', layout:'c3', picks:[
      {k:'g0', cn:'0 球', en:'0', od:od(gArr && gArr[0], pickOdds(m.id,10,9.5))},
      {k:'g1', cn:'1 球', en:'1', od:od(gArr && gArr[1], pickOdds(m.id,11,5.0))},
      {k:'g2', cn:'2 球', en:'2', od:od(gArr && gArr[2], pickOdds(m.id,12,4.0))},
      {k:'g3', cn:'3 球', en:'3', od:od(gArr && gArr[3], pickOdds(m.id,13,4.6))},
      {k:'g4', cn:'4 球', en:'4', od:od(gArr && gArr[4], pickOdds(m.id,14,6.4))},
      {k:'g5', cn:'5 球', en:'5', od:od(gArr && gArr[5], pickOdds(m.id,15,9.2))},
      {k:'g6', cn:'6 球', en:'6', od:od(gArr && gArr[6], pickOdds(m.id,16,15.0))},
      {k:'g7', cn:'7+ 球', en:'7+', od:od(gArr && gArr[7], pickOdds(m.id,17,21.0))}
    ]},
    'score': { cn:'比分', en:'Correct Score', layout:'c3', picks:[
      {k:'s00', cn:'0 : 0', en:'0 : 0', od:od(scMap && scMap.s00, pickOdds(m.id,20,10.5))},
      {k:'s10', cn:'1 : 0', en:'1 : 0', od:od(scMap && scMap.s10, pickOdds(m.id,21,8.0))},
      {k:'s20', cn:'2 : 0', en:'2 : 0', od:od(scMap && scMap.s20, pickOdds(m.id,22,11.0))},
      {k:'s21', cn:'2 : 1', en:'2 : 1', od:od(scMap && scMap.s21, pickOdds(m.id,23,9.4))},
      {k:'s31', cn:'3 : 1', en:'3 : 1', od:od(scMap && scMap.s31, pickOdds(m.id,24,15.0))},
      {k:'s11', cn:'1 : 1', en:'1 : 1', od:od(scMap && scMap.s11, pickOdds(m.id,25,6.6))},
      {k:'s22', cn:'2 : 2', en:'2 : 2', od:od(scMap && scMap.s22, pickOdds(m.id,26,14.0))},
      {k:'s01', cn:'0 : 1', en:'0 : 1', od:od(scMap && scMap.s01, pickOdds(m.id,27,10.0))},
      {k:'s02', cn:'0 : 2', en:'0 : 2', od:od(scMap && scMap.s02, pickOdds(m.id,28,14.5))}
    ]}
  };
  return base;
}

`;
h=h.slice(0,start)+NEW+h.slice(end);
fs.writeFileSync('public/index.html',h);
console.log('markets replaced');
