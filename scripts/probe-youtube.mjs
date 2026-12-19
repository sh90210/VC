// Temporary: finds Champions League clubs' YouTube channels.
import { readFile } from 'node:fs/promises';
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9' };
const HANDLES = process.env.HANDLES.split(',');
try { const st = JSON.parse(await readFile('data/ucl/standings.json', 'utf8')); console.log('UCLTEAMS ' + st.map((r) => r.team.name).join(' | ')); } catch (e) { console.log('UCLTEAMS none'); }
async function feed(id) {
  const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`, { headers: UA });
  const xml = await res.text();
  return [...xml.matchAll(/<entry>[\s\S]*?<title>([^<]*)<\/title>[\s\S]*?<published>([^<]*)</g)].map((m) => `${m[2].slice(0, 10)} ${m[1]}`);
}
await Promise.all(HANDLES.map(async (h) => {
  try {
    const res = await fetch(`https://www.youtube.com/@${h}`, { headers: UA });
    const html = await res.text();
    const id = (html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) || [])[1];
    const name = (html.match(/<meta property="og:title" content="([^"]*)"/) || [])[1];
    const subs = (html.match(/"subscriberCountText":\{[^}]*?"simpleText":"([^"]*)"/) || html.match(/([\d.]+[KM]) subscribers/) || [])[1];
    if (!id) { console.log(`HANDLE @${h} ${res.status} no id`); return; }
    const t = await feed(id);
    const hl = t.filter((x) => /highlight|resumen|sintesi|melhores|samenvatting|özet|résumé|zusammenfassung/i.test(x));
    console.log(`HANDLE @${h} ${id} "${name}" subs=${subs} n=${t.length} hl=${hl.length} || ${(hl.length ? hl : t).slice(0, 2).join(' || ')}`);
  } catch (e) { console.log(`HANDLE @${h} ERR ${e.message}`); }
}));
