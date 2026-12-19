// Finds official highlight videos on YouTube for finished Champions League games.
//
// English first: CBS Sports Golazo (the official US broadcaster, English commentary).
// Korean second: SPOTV (the official Korean broadcaster).
// UEFA's own YouTube channel does not post full Champions League highlights (broadcasters own them).
//
// YouTube's public channel feeds need no key but only list each channel's ~15 newest videos,
// so every run keeps what earlier runs found (read back from the live site) and adds new finds.

const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36' };

const CHANNELS = [
  { lang: 'en', name: 'CBS Sports Golazo', id: 'UCET00YnetHT7tOpu12v8jxg' },
  { lang: 'ko', name: 'SPOTV', id: 'UCtm_QoN2SIxwCE-59shX7Qg' },
];

// Korean names used in SPOTV titles. Keys are matched against football-data's English team names.
// Add a line when a new team joins the Champions League.
const KO = [
  [/real madrid/i, ['레알 마드리드', '레알마드리드']],
  [/barcelona|barça/i, ['바르셀로나', '바르사', 'FC 바르셀로나']],
  [/paris saint|psg/i, ['파리 생제르맹', '파리 생제르망', 'PSG', '파리']],
  [/como/i, ['코모']],
  [/betis/i, ['레알 베티스', '베티스']],
  [/dortmund/i, ['도르트문트']],
  [/liverpool/i, ['리버풀']],
  [/sporting/i, ['스포르팅', '스포르팅 CP', '스포르팅 리스본']],
  [/arsenal/i, ['아스널']],
  [/aston villa/i, ['아스톤 빌라', '애스턴 빌라', '아스턴 빌라']],
  [/manchester city|man city/i, ['맨체스터 시티', '맨시티', '맨 시티']],
  [/galatasaray/i, ['갈라타사라이']],
  [/internazionale|^inter\b/i, ['인터 밀란', '인테르', '인터밀란']],
  [/porto/i, ['포르투']],
  [/brugge/i, ['브뤼헤', '클럽 브뤼헤']],
  [/villarreal/i, ['비야레알']],
  [/fenerbah/i, ['페네르바체', '페네르바흐체']],
  [/bayern/i, ['바이에른 뮌헨', '뮌헨', '바이에른']],
  [/atl[eé]tico/i, ['아틀레티코 마드리드', 'AT 마드리드', '아틀레티코']],
  [/manchester united|man united/i, ['맨체스터 유나이티드', '맨유']],
  [/shakhtar|shaktar/i, ['샤흐타르', '샤흐타르 도네츠크']],
  [/lask/i, ['LASK', '린츠', 'LASK 린츠']],
  [/stuttgart/i, ['슈투트가르트']],
  [/viking/i, ['바이킹']],
  [/napoli/i, ['나폴리']],
  [/leipzig/i, ['라이프치히', 'RB 라이프치히']],
  [/lille/i, ['릴', '릴 OSC', 'LOSC 릴']],
  [/bod[øo]/i, ['보되/글림트', '보되 글림트', '보되']],
  [/roma\b/i, ['AS 로마', '로마']],
  [/lens/i, ['랑스', 'RC 랑스']],
  [/^psv/i, ['PSV', 'PSV 에인트호번', '에인트호번']],
  [/slavia/i, ['슬라비아 프라하', '슬라비아']],
  [/aek/i, ['AEK 아테네', 'AEK']],
  [/feyenoord/i, ['페예노르트', '페예노르트 로테르담']],
  [/sabah/i, ['사바흐', '사바']],
  [/slovan/i, ['슬로반 브라티슬라바', '슬로반']],
  [/benfica/i, ['벤피카']],
  [/juventus/i, ['유벤투스']],
  [/milan/i, ['AC 밀란', 'AC밀란']],
  [/tottenham/i, ['토트넘']],
  [/chelsea/i, ['첼시']],
  [/leverkusen/i, ['레버쿠젠']],
  [/newcastle/i, ['뉴캐슬']],
  [/atalanta/i, ['아탈란타']],
  [/monaco/i, ['모나코']],
  [/marseille/i, ['마르세유']],
  [/frankfurt/i, ['프랑크푸르트']],
  [/olympiacos|olympiakos/i, ['올림피아코스']],
  [/celtic/i, ['셀틱']],
  [/ajax/i, ['아약스']],
  [/athletic/i, ['아틀레틱 빌바오', '빌바오']],
  [/qarabag|qarabağ/i, ['카라바흐']],
  [/copenhagen|københavn/i, ['코펜하겐']],
];

export const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const STOP = new Set(['fc', 'cf', 'kv', 'ac', 'sc', 'afc', 'pae', 'club', 'de', 'sk', 'fk', 'rc', 'as', 'ssc', 'osc', 'cp', 'clube', 'portugal', 'milano', 'calcio', 'vfb', 'rb', 'sl']);
function enWords(team) {
  const out = new Set();
  for (const n of [team.name, team.short]) {
    norm(n).replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).forEach((w) => out.add(w));
  }
  if (/internazionale/i.test(team.name)) out.add('inter');
  if (/paris saint/i.test(team.name)) out.add('psg');
  if (/manchester city/i.test(team.name)) out.add('man city');
  if (/manchester united/i.test(team.name)) { out.add('man united'); out.add('man utd'); }
  if (/atl[eé]tico/i.test(team.name)) out.add('atletico');
  return out;
}
// A team name counts only as a whole word in the title (so "Roma" doesn't match "Romania").
const hasWord = (title, w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(title);
const wordAt = (title, w) => {
  const m = new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).exec(title);
  return m ? m.index : -1;
};
// Where a team's name first appears in the title, or -1.
const enAt = (title, team) => Math.min(...[...enWords(team)].map((w) => wordAt(title, w)).filter((i) => i >= 0), Infinity);

export function koNames(team) {
  const row = KO.find(([re]) => re.test(team.name) || re.test(team.short || ''));
  return row ? row[1] : [];
}
const koAt = (title, team) => Math.min(...koNames(team).map((k) => { const m = new RegExp(`(^|[\\s\\[\\]|｜(:·,])${k.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}($|[\\s\\[\\]|｜):·,])`).exec(title); return m ? m.index : Infinity; }), Infinity);

export async function feed(channel) {
  const xml = await (await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channel.id}`, { headers: UA })).text();
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    id: (e.match(/<yt:videoId>([^<]*)</) || [])[1],
    title: ((e.match(/<title>([^<]*)<\/title>/) || [])[1] || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'"),
    published: (e.match(/<published>([^<]*)</) || [])[1],
  })).filter((v) => v.id && v.title);
}

function isHighlights(v, lang) {
  if (lang === 'en') return /highlights/i.test(v.title) && /(\bUCL\b|champions league)/i.test(v.title) && !/#shorts/i.test(v.title);
  return /하이라이트/.test(v.title) && /(UCL|챔피언스리그|챔스)/i.test(v.title) && !/#shorts/i.test(v.title);
}

// What earlier runs found, from the live site. Tries twice, because a missed read would
// otherwise publish an empty list and lose every video found before.
export async function loadKnown(out) {
  const repo = process.env.GITHUB_REPOSITORY; // "owner/Repo"
  if (!repo) return {};
  const [owner, name] = repo.split('/');
  for (let i = 0; i < 2; i++) {
    try {
      const res = await fetch(`https://${owner.toLowerCase()}.github.io/${name}/${out}/highlights.json`, { cache: 'no-store' });
      if (res.status === 404) return {}; // first run: nothing yet
      if (res.ok) return await res.json();
    } catch { /* try again */ }
    await new Promise((r) => setTimeout(r, 3000));
  }
  return {};
}

export async function findHighlights(matches, out, { mkdir, writeFile }) {
  const known = await loadKnown(out);

  let found = 0;
  for (const ch of CHANNELS) {
    let videos = [];
    try { videos = (await feed(ch)).filter((v) => isHighlights(v, ch.lang)); } catch (err) { console.warn(`  YouTube ${ch.name}: ${err.message}`); continue; }
    for (const v of videos) {
      const t = ch.lang === 'en' ? norm(v.title) : v.title;
      const pub = Date.parse(v.published);
      const m = matches.find((x) => {
        if (x.status !== 'finished' && x.status !== 'live') return false;
        const ko = Date.parse(x.utc);
        if (!(pub > ko && pub - ko < 5 * 86400000)) return false;
        const at = ch.lang === 'en' ? enAt : koAt;
        const h = at(t, x.home), a = at(t, x.away);
        return h !== Infinity && a !== Infinity && h < a; // both teams named, home team first
      });
      if (!m) continue;
      const slot = (known[m.id] ||= {});
      if (!slot[ch.lang]) { found++; console.log(`  Highlights (${ch.lang}): ${m.home.short} v ${m.away.short} <- ${v.title}`); }
      slot[ch.lang] = { id: v.id, title: v.title, channel: ch.name };
    }
  }

  for (const m of matches) {
    if (known[m.id]) m.video = known[m.id];
    for (const t of [m.home, m.away]) { const k = koNames(t)[0]; if (k) t.ko = k; }
  }
  await mkdir(out, { recursive: true });
  await writeFile(`${out}/highlights.json`, JSON.stringify(known) + '\n');
  console.log(`  Highlights: ${found} new, ${Object.keys(known).length} games with videos.`);
}
