// Finds official highlight videos for Premier League games on the clubs' own YouTube channels.
// Each club posts its own games' highlights, usually within a day, with the home team named first
// ("Crystal Palace 2-1 Man Utd | Highlights"). A game is covered if either club has a channel here.
//
// The channel feeds only list each club's ~15 newest videos, so every run keeps what earlier runs found.
// When a club is promoted, add a line to CLUBS with its channel id (the "UC..." part of its channel address).
import { feed, norm, koNames, loadKnown } from './highlights.mjs';

// [pattern for football-data's team name, channel id, the club's own nicknames in its titles]
const CLUBS = [
  [/arsenal/i, 'UCpryVRk_VDudG8SHXgWcG0w', ['gunners']],
  [/aston villa/i, 'UCICNP0mvtr0prFwGUQIABfQ', ['villa']],
  [/bournemouth/i, 'UCeOCuVSSweaEj6oVtJZEKQw', ['cherries']],
  [/brentford/i, 'UCAalMUm3LIf504ItA3rqfug', ['bees']],
  [/brighton/i, 'UCf-cpC9WAdOsas19JHipukA', ['albion', 'seagulls']],
  [/chelsea/i, 'UCU2PacFf99vhb3hNiYDmxww', ['blues']],
  [/crystal palace/i, 'UCWB9N0012fG6bGyj486Qxmg', ['palace', 'eagles']],
  [/everton/i, 'UCtK4QAczAN2mt2ow_jlGinQ', ['toffees']],
  [/fulham/i, 'UC2VLfz92cTT8jHIFOecC-LA', ['cottagers']],
  [/ipswich/i, 'UCjNwxJec96lMWgCXjEDhXgQ', ['town']],
  [/leeds/i, 'UCyQcJHDN4uYfPa1DHzKVSnw', ['whites']],
  [/liverpool/i, 'UC9LQwHZoucFT94I2h6JOcjw', ['reds']],
  [/manchester city/i, 'UCkzCjdRMrW2vXLx8mvPVLdQ', ['city']],
  [/manchester united/i, 'UC6yW44UGJJBvYTlfC7CRg2Q', ['united']],
  [/newcastle/i, 'UCywGl_BPp9QhD0uAcP2HsJw', ['magpies']],
  [/nottingham/i, 'UCyAxjuAr8f_BFDGCO3Htbxw', ['forest']],
  [/sunderland/i, 'UCrw-7k6yJc0EMJdf-0BAkoQ', ['black cats']],
  [/tottenham/i, 'UCEg25rdRZXg32iwai6N6l0w', ['spurs']],
  [/west ham/i, 'UCCNOsmurvpEit9paBOzWtUg', ['hammers']],
  [/leicester/i, 'UCBkRQtxofyXr09mWtgoUUqw', ['foxes']],
  [/southampton/i, 'UCxvXjfiIHQ2O6saVx_ZFqnw', ['saints']],
  [/burnley/i, 'UChvUXuSDeEFSQZS8GcPMtkg', ['clarets']],
  [/middlesbrough/i, 'UCdXWsJhkXzx5hFJGcxjy_5Q', ['boro']],
];

// Words that can name another club too, so they only count as a club's name on its own channel.
const SHARED = new Set(['city', 'united', 'town', 'albion', 'hove', 'and', 'afc', 'fc', 'the', 'county', 'rovers', 'wanderers', 'athletic']);
const SPECIAL = [
  [/manchester city/i, ['manchester city', 'man city']],
  [/manchester united/i, ['manchester united', 'man united', 'man utd']],
  [/tottenham/i, ['tottenham', 'spurs']],
  [/nottingham/i, ['nottingham forest', 'forest']],
  [/wolverhampton/i, ['wolverhampton', 'wolves']],
  [/brighton/i, ['brighton']],
  [/west ham/i, ['west ham']],
];

// The words that name a team in a title.
function names(team) {
  const special = SPECIAL.find(([re]) => re.test(team.name));
  const out = new Set(special ? special[1] : []);
  if (!special) {
    for (const n of [team.name, team.short]) {
      norm(n).replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !SHARED.has(w)).forEach((w) => out.add(w));
    }
  }
  return [...out];
}
// Where a team is named in a title. On a club's own channel its nickname counts too ("TOWN 0 NEWCASTLE 3"),
// but only when its real name isn't there, since a title can also start with a nickname ("Cherries defeated...").
const teamAt = (title, team, nick) => {
  const i = at(title, names(team));
  return i !== Infinity || !nick ? i : at(title, nick);
};
const at = (title, words) => Math.min(...words.map((w) => {
  const m = new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).exec(title);
  return m ? m.index : Infinity;
}), Infinity);

const NOT_FIRST_TEAM = /\b(u\d\d|u-\d\d|under ?\d\d|women|wsl|pl2|premier league 2|academy|next gen|youth|international cup|press conference|preview|matchday live|build-up|reaction|uncut|tunnel|unseen|behind the scenes|all access|inside|interview|pitchside|fan cam)\b|#shorts/;
const isHighlights = (t) => !NOT_FIRST_TEAM.test(t) && (/highlights?\b/.test(t) || /\d+\s*[-–]\s*\d+/.test(t));

const rank = (title) => { const t = norm(title); return (/highlights?\b/.test(t) ? 2 : 0) + (/extended/.test(t) ? 0 : 1); };

export async function findClubHighlights(matches, out, { mkdir, writeFile }) {
  const known = await loadKnown(out);
  const played = matches.filter((m) => m.status === 'finished' || m.status === 'live');
  let found = 0, read = 0;
  const clubs = CLUBS.filter(([re]) => played.some((m) => re.test(m.home.name) || re.test(m.away.name)));
  for (const [re, id, nick] of clubs) {
    let videos = [];
    try { videos = (await feed({ id })).filter((v) => isHighlights(norm(v.title))); read++; } catch (err) { console.warn(`  YouTube ${id}: ${err.message}`); continue; }
    for (const v of videos) {
      const t = norm(v.title);
      const pub = Date.parse(v.published);
      const m = played.find((x) => {
        const ko = Date.parse(x.utc);
        if (!(pub > ko && pub - ko < 5 * 86400000)) return false;
        const ownHome = re.test(x.home.name);
        if (!ownHome && !re.test(x.away.name)) return false;
        const h = teamAt(t, x.home, ownHome ? nick : null);
        const a = teamAt(t, x.away, ownHome ? null : nick);
        return h !== Infinity && a !== Infinity && h < a;
      });
      if (!m) continue;
      const slot = (known[m.id] ||= {});
      // A title that says "highlights" beats one that only has the score, and the shorter
      // regular highlights beat the extended ones.
      if (slot.en && rank(v.title) <= rank(slot.en.title)) continue;
      if (!slot.en) { found++; console.log(`  Highlights: ${m.home.short} v ${m.away.short} <- ${v.title}`); }
      slot.en = { id: v.id, title: v.title, channel: clubName(m, re) };
    }
  }
  for (const m of matches) {
    if (known[m.id]) m.video = known[m.id];
    for (const t of [m.home, m.away]) { const k = koNames(t)[0]; if (k) t.ko = k; }
  }
  await mkdir(out, { recursive: true });
  await writeFile(`${out}/highlights.json`, JSON.stringify(known) + '\n');
  console.log(`  Club highlights: read ${read}/${clubs.length} channels, ${found} new, ${Object.keys(known).length} games with videos.`);
}

function clubName(m, re) {
  const t = re.test(m.home.name) ? m.home : m.away;
  return `${t.short || t.name} (official)`;
}
