(async()=>{
 const t=await (await fetch('https://xx.spftll.cn/js/app.abbbb91e.js',{headers:{'User-Agent':'Mozilla/5.0'}})).text();
 let i=0;
 for(let k=0;k<8;k++){const p=t.indexOf('dataserviceURL',i); if(p<0)break; console.log('---'); console.log(t.slice(Math.max(0,p-350),p+450).replace(/\n/g,' ')); i=p+1;}
})();
