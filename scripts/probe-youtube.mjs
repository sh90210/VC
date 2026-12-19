// Temporary: checks which YouTube channels the build can read, and what their highlight titles look like.
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9' };
const HANDLES = ['LiverpoolFC', 'OfficialCPFC', 'CrystalPalaceFC', 'Everton', 'EvertonFootballClub', 'TottenhamHotspur', 'LUFC', 'LeedsUnited', 'WolvesOfficial', 'officialwolves', 'Wolves_Official', 'NottinghamForestFC', 'officialnffc', 'NFFCofficial', 'IpswichTown', 'ITFCofficial', 'CoventryCity', 'OfficialCCFC', 'ccfcofficial', 'HullCity', 'MiddlesbroughFC', 'wrexhamafc', 'NorwichCityFC', 'afcbournemouth', 'BrentfordFC'];
const IDS = { golazo: 'UCET00YnetHT7tOpu12v8jxg', spotv: 'UCtm_QoN2SIxwCE-59shX7Qg' };
async function feed(id) {
  const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`, { headers: UA });
  const xml = await res.text();
  const titles = [...xml.matchAll(/<entry>[\s\S]*?<title>([^<]*)<\/title>[\s\S]*?<published>([^<]*)</g)].map((m) => `${m[2].slice(0, 10)} ${m[1]}`);
  return { status: res.status, titles };
}
try { const st = JSON.parse(await (await import('node:fs/promises')).readFile('data/pl/standings.json','utf8')); console.log('PLTEAMS ' + st.map((r) => r.team.name).join(' | ')); } catch (e) { console.log('PLTEAMS none ' + e.message); }
for (const [k, id] of Object.entries({})) {
  try { const f = await feed(id); console.log(`FEED ${k} ${f.status} ${f.titles.length}`); f.titles.slice(0, 15).forEach((t) => console.log(`   ${t}`)); } catch (e) { console.log(`FEED ${k} ERR ${e.message}`); }
}
for (const h of HANDLES) {
  try {
    const res = await fetch(`https://www.youtube.com/@${h}`, { headers: UA });
    const html = await res.text();
    const id = (html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) || html.match(/"externalId":"(UC[\w-]{22})"/) || [])[1];
    const name = (html.match(/<meta property="og:title" content="([^"]*)"/) || [])[1];
    if (!id) { console.log(`HANDLE @${h} ${res.status} no id`); continue; }
    const f = await feed(id);
    const hl = f.titles.filter((t) => /highlight/i.test(t));
    console.log(`HANDLE @${h} ${res.status} ${id} "${name}" feed=${f.status} n=${f.titles.length} highlights=${hl.length}`);
    f.titles.slice(0, 3).concat(hl.slice(0, 3)).forEach((t) => console.log(`   ${t}`));
  } catch (e) { console.log(`HANDLE @${h} ERR ${e.message}`); }
}
