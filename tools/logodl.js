const fs = require('fs');
const ids = [50, 33, 75, 1338];
(async () => {
  for (const id of ids) {
    const r = await fetch('https://media.api-sports.io/football/teams/' + id + '.png');
    console.log(id, r.status, r.headers.get('content-type'));
    if (r.ok) fs.writeFileSync('C:/Users/Administrator/Doubao/chats/2026-12-01/new-chat-1/logo' + id + '.png', Buffer.from(await r.arrayBuffer()));
  }
})();
