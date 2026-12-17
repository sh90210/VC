// One-off probe: finds channel IDs and prints recent video titles from YouTube's public feeds.
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9', Cookie: 'CONSENT=YES+cb; SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg' };
for (const u of ['https://www.youtube.com/feeds/videos.xml?user=ChampionsLeague','https://www.youtube.com/feeds/videos.xml?user=UEFA']) { const r = await fetch(u,{headers:UA}); const x = await r.text(); console.log('\n###', u, r.status, (x.match(/<yt:channelId>([^<]*)/)||[])[1], [...x.matchAll(/<title>([^<]*)<\/title>/g)].slice(0,6).map(m=>m[1]).join(' | ')); }
for (const handle of ['ChampionsLeague', 'UEFA', 'SPOTVFOOTBALL', 'spotvfootball']) {
  try {
    const html = await (await fetch(`https://www.youtube.com/@${handle}`, { headers: UA })).text();
    const id = (html.match(/"externalId":"(UC[\w-]{22})"/) || html.match(/channel\/(UC[\w-]{22})/) || [])[1];
    console.log(`\n=== @${handle}: ${id}`);
    if (!id) continue;
    const xml = await (await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`, { headers: UA })).text();
    const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => m[1]);
    for (const e of entries) {
      const t = (e.match(/<title>([^<]*)<\/title>/) || [])[1];
      const v = (e.match(/<yt:videoId>([^<]*)</) || [])[1];
      const p = (e.match(/<published>([^<]*)</) || [])[1];
      const d = ((e.match(/<media:description>([\s\S]*?)<\/media:description>/) || [])[1] || '').slice(0, 120).replace(/\s+/g, ' ');
      console.log(`${p} ${v} | ${t} || ${d}`);
    }
  } catch (err) { console.log(handle, 'failed', err.message); }
}
