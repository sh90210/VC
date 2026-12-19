// Finds official highlight videos on the clubs' own YouTube channels (Premier League and Champions League).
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
  // Champions League clubs from other countries. Titles may be in the club's own language.
  [/real madrid/i, 'UCWV3obpZVGgJ3j9FVhEjF2Q', ['madrid']],
  [/barcelona/i, 'UC14UlmYlSNiQCBe9Eookf_A', ['barca']],
  [/atl[eé]tico/i, 'UCuzKFwdh7z2GHcIOX_tXgxA', ['atleti']],
  [/villarreal/i, 'UC0MLWyQ0L7uEZY8wbkDSTkw', []],
  [/paris saint/i, 'UCt9a_qP9CqHCNwilf-iULag', ['paris']],
  [/lille/i, 'UCae9u1pNGzaklyZC8OKkeCQ', ['losc']],
  [/lens/i, 'UCE-f1Taamum6q2S-Ve4koSw', ['rcl']],
  [/monaco/i, 'UCHy548EHHX9f-ETJlm18Jiw', []],
  [/bayern/i, 'UCZkcxFIsqW5htimoUQKA0iA', ['fcb']],
  [/dortmund/i, 'UCK8rTVgp3-MebXkmeJcQb1Q', ['bvb']],
  [/leipzig/i, 'UCkZwB4IGoNBvRmVT2gaO4XA', ['rbl']],
  [/stuttgart/i, 'UCNjHTx_URHNiZvjW-uzIf4Q', ['vfb']],
  [/frankfurt/i, 'UCDFp4bscTFm8hYxCBx-tIXg', ['sge']],
  [/internazionale|^inter\b/i, 'UCvXzEblUa0cfny4HAJ_ZOWw', []],
  [/^(ac )?milan\b/i, 'UCKcx1uK38H4AOkmfv4ywlrg', []],
  [/juventus/i, 'UCLzKhsxrExAC6yAdtZ-BOWw', ['juve']],
  [/napoli/i, 'UCTnCzHi0P6MH83er5OfZbzQ', []],
  [/atalanta/i, 'UC0R-isVeRhMDe3vFTWP5Spg', []],
  [/como/i, 'UCCSgBfz78cc9JmIN7a7MCSg', []],
  [/benfica/i, 'UC8zrah5cNf2c3jKKeD_Z3fw', []],
  [/sporting/i, 'UCnJj6L93JX3Jrhzv81ayywA', []],
  [/porto/i, 'UCQegzQwEExHgXvm_yHptzQg', []],
  [/^psv/i, 'UC_2ynsXrRrKP8zYrU7Hc06A', []],
  [/feyenoord/i, 'UCg_DGzRRIQlXpHxCrMMiAIQ', []],
  [/ajax/i, 'UCGpf7WX7R1one-NwOvg_PbQ', []],
  [/galatasaray/i, 'UCQpeujIamj2ZOKXZnrxTRhA', []],
  [/fenerbah/i, 'UCgqlho3-8a6FmDqQm7Q6gJw', []],
  [/aek/i, 'UCX8HprRO1BYnQ6Mu2nB9VsQ', []],
  [/celtic/i, 'UCBN-bb-hE7jYlcp4exwXRsQ', []],
];

// Words that can name another club too, so they only count as a club's name on its own channel.
const SHARED = new Set(['city', 'united', 'town', 'albion', 'hove', 'and', 'afc', 'fc', 'the', 'county', 'rovers', 'wanderers', 'athletic',
  'real', 'club', 'clube', 'sport', 'lisboa', 'portugal', 'milano', 'calcio', 'racing', 'rotterdam', 'madrid', 'paris', 'saint', 'germain', 'borussia', 'olympique']);
const SPECIAL = [
  [/manchester city/i, ['manchester city', 'man city']],
  [/manchester united/i, ['manchester united', 'man united', 'man utd']],
  [/tottenham/i, ['tottenham', 'spurs']],
  [/nottingham/i, ['nottingham forest', 'forest']],
  [/wolverhampton/i, ['wolverhampton', 'wolves']],
  [/brighton/i, ['brighton']],
  [/west ham/i, ['west ham']],
  [/real madrid/i, ['real madrid']],
  [/atl[eé]tico/i, ['atletico', 'atleti']],
  [/real betis/i, ['betis']],
  [/paris saint/i, ['psg', 'paris saint germain', 'paris sg']],
  [/internazionale/i, ['inter', 'internazionale']],
  [/^(ac )?milan\b/i, ['ac milan', 'milan']],
  [/sporting/i, ['sporting']],
  [/dortmund/i, ['dortmund', 'bvb']],
  [/bayern/i, ['bayern']],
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

const NOT_FIRST_TEAM = /\b(u\d\d|o\d\d|u-\d\d|youth league|under ?\d\d|women|wsl|pl2|premier league 2|academy|next gen|youth|international cup|press conference|preview|matchday live|build-up|reaction|uncut|tunnel|unseen|behind the scenes|all access|inside|interview|pitchside|fan cam)\b|#shorts/;
// "Highlights" in English, Spanish, French, Italian, Portuguese, Dutch, German and Turkish, or a score like 2-1 or 2:1.
const HL_WORD = /highlights?\b|resumen|resume|sintesi|melhores momentos|samenvatting|zusammenfassung|ozet/;
const isHighlights = (t) => !NOT_FIRST_TEAM.test(t) && (HL_WORD.test(t) || /\d+\s*[-–:]\s*\d+/.test(t));

const rank = (title) => { const t = norm(title); return (HL_WORD.test(t) ? 2 : 0) + (/extended/.test(t) ? 0 : 1); };

export async function findClubHighlights(matches, out, { mkdir, writeFile }) {
  const known = await loadKnown(out);
  // Keep what another search found earlier in this run (the Champions League also reads broadcasters).
  for (const m of matches) if (m.video) known[m.id] = { ...known[m.id], ...m.video };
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
