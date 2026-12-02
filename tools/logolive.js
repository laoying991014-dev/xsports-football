const fs = require('fs');
(async () => {
  for (const k of ['MCI', 'MUN']) {
    const r = await fetch('https://xsports-football.onrender.com/api/logo/' + k + '?v=9');
    console.log(k, r.status, r.headers.get('content-type'));
    if (r.ok) fs.writeFileSync('C:/Users/Administrator/Doubao/chats/2026-12-01/new-chat-1/live-' + k + '.png', Buffer.from(await r.arrayBuffer()));
  }
})();
