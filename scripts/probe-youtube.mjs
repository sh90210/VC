const UA = { 'User-Agent': 'Mozilla/5.0' };
for (const id of ['UCET00YnetHT7tOpu12v8jxg', 'UCtm_QoN2SIxwCE-59shX7Qg']) {
  const xml = await (await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`, { headers: UA })).text();
  const lists = [...new Set([...xml.matchAll(/list=([\w-]+)/g)].map((m) => m[1]))];
  console.log('PLAYLISTS', id, lists.join(' '));
  for (const l of lists.slice(0, 6)) {
    const px = await (await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${l}`, { headers: UA })).text();
    const t = [...px.matchAll(/<entry>[\s\S]*?<title>([^<]*)<\/title>[\s\S]*?<published>([^<]*)</g)].map((m) => `${m[2].slice(0, 10)} ${m[1]}`);
    console.log('LIST', l, (px.match(/<title>([^<]*)<\/title>/) || [])[1], t.length, '\n   ' + t.slice(0, 4).join('\n   '));
  }
}
