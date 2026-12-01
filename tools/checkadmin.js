const fs=require('fs');
const s=fs.readFileSync('public/admin.html','utf8');
const m=s.match(/<script>([\s\S]*?)<\/script>/g)||[];
const js=m.map(x=>x.replace(/^<script>/,'').replace(/<\/script>$/,'')).join('\n;\n');
fs.writeFileSync('tools/_check_admin.js',js);
console.log('bytes',js.length);
