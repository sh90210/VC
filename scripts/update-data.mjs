// Fetches live data and writes it into data/<competition>/ in the shape the app reads.
// GitHub runs this on a schedule (see .github/workflows/pages.yml). The token comes from a repo secret,
// so it never appears in the app or in the repo.
//
// If anything goes wrong (no token, API down, rate limit) the existing files are left alone,
// so the app keeps showing the last good data.
//
// To add another competition from the same service, add a line to SOURCES.
// To add a different data service, write another adapter like footDataAdapter below.
import { mkdir, writeFile } from 'node:fs/promises';
import { findHighlights } from './highlights.mjs';
import { findClubHighlights } from './club-highlights.mjs';

const TOKEN = process.env.FOOTBALL_DATA_TOKEN;

// espn: ESPN's name for the league (for goal scorers, lineups and stats).
// highlights: where to look for YouTube highlight videos: TV broadcasters' channels, the clubs' own channels, or both.
const SOURCES = [
  { id: 'ucl', adapter: 'football-data', code: 'CL', out: 'data/ucl', espn: 'uefa.champions', highlights: ['broadcasters', 'clubs'] },
  { id: 'pl', adapter: 'football-data', code: 'PL', out: 'data/pl', espn: 'eng.1', highlights: ['clubs'] },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- football-data.org ----------
const STAGES = {
  LEAGUE_STAGE: 'league', GROUP_STAGE: 'league', REGULAR_SEASON: 'league',
  PLAYOFFS: 'playoffs', KNOCKOUT_ROUND_PLAYOFFS: 'playoffs',
  LAST_16: 'r16', ROUND_OF_16: 'r16',
  QUARTER_FINALS: 'qf', SEMI_FINALS: 'sf', FINAL: 'final',
};
const STATUSES = {
  FINISHED: 'finished', AWARDED: 'finished',
  IN_PLAY: 'live', PAUSED: 'live',
  SCHEDULED: 'upcoming', TIMED: 'upcoming',
};

const team = (t) => (t && t.id
  ? { id: t.id, name: t.name, short: t.shortName || t.name, tla: t.tla || '', crest: t.crest || null }
  : { id: null, name: 'To be decided', short: 'TBD', tla: '', crest: null });

function finalScore(score) {
  // Use the score after normal time and extra time. Penalty shoot-outs are kept separate.
  if ((score.duration === 'PENALTY_SHOOTOUT' || score.duration === 'EXTRA_TIME') && score.regularTime && score.extraTime) {
    return { home: score.regularTime.home + score.extraTime.home, away: score.regularTime.away + score.extraTime.away };
  }
  return { home: score.fullTime?.home ?? null, away: score.fullTime?.away ?? null };
}

function mapMatch(m) {
  const pens = m.score?.penalties;
  return {
    id: m.id,
    utc: m.utcDate,
    status: STATUSES[m.status] || 'other',
    stage: STAGES[m.stage] || String(m.stage || '').toLowerCase(),
    matchday: m.matchday ?? null,
    home: team(m.homeTeam),
    away: team(m.awayTeam),
    score: finalScore(m.score || {}),
    ...(pens && pens.home != null ? { pens: { home: pens.home, away: pens.away } } : {}),
  };
}

async function footDataAdapter(source) {
  const get = async (path) => {
    const res = await fetch(`https://api.football-data.org/v4/competitions/${source.code}${path}`, {
      headers: { 'X-Auth-Token': TOKEN },
    });
    if (!res.ok) throw new Error(`football-data.org ${path} answered ${res.status}`);
    return res.json();
  };

  const standingsRes = await get('/standings');
  await sleep(1500); // the free plan allows 10 requests a minute
  const matchesRes = await get('/matches');
  await sleep(1500);
  let scorers = [];
  try {
    const scorersRes = await get('/scorers?limit=30');
    scorers = (scorersRes.scorers || []).map((s) => ({
      player: { id: s.player.id, name: s.player.name },
      team: team(s.team),
      played: s.playedMatches ?? 0,
      goals: s.goals ?? 0,
      assists: s.assists ?? 0,
      penalties: s.penalties ?? 0,
    }));
  } catch (err) {
    console.warn(`  Scorers not available (${err.message}). The Stats tab will say so.`);
  }

  const total = (standingsRes.standings || []).find((s) => s.type === 'TOTAL') || (standingsRes.standings || [])[0];
  const standings = ((total && total.table) || []).map((r) => ({
    pos: r.position, team: team(r.team), played: r.playedGames, won: r.won, draw: r.draw, lost: r.lost,
    gf: r.goalsFor, ga: r.goalsAgainst, gd: r.goalDifference, pts: r.points,
  }));

  const start = standingsRes.season?.startDate?.slice(0, 4);
  const end = standingsRes.season?.endDate?.slice(2, 4);
  const meta = {
    source: 'live',
    updated: new Date().toISOString(),
    season: start && end ? `${start}/${end}` : 'This season',
    competition: standingsRes.competition?.name || source.code,
  };
  return { meta, standings, matches: (matchesRes.matches || []).map(mapMatch), scorers };
}

const ADAPTERS = { 'football-data': footDataAdapter };

// ---------- ESPN extras: goal scorers, cards, stadium, lineups, team stats, highlights ----------
// football-data.org gives the table and scores; ESPN's free feed adds match details.
// Each game is matched to ESPN's by date + team names. Anything that fails is simply left out.
const espnBase = (league) => `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}`;
const espnGet = async (url) => {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
};
const STOP = new Set(['fc', 'cf', 'kv', 'ac', 'sc', 'afc', 'pae', 'club', 'de', 'the', 'sk', 'fk', 'sv', 'vfb', 'vfl', 'rc', 'as', 'ssc', 'us', 'cd', 'sl', 'bv', 'borussia', 'calcio', 'milano', 'and', '1', '04', '09']);
const ALIAS = { internazionale: 'inter', 'paris saint germain': 'psg', 'manchester united': 'man utd', 'manchester city': 'man city' };
function words(...names) {
  const out = new Set();
  for (const n of names) {
    if (!n) continue;
    let t = n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim();
    for (const [k, v] of Object.entries(ALIAS)) if (t.includes(k)) t += ` ${v}`;
    t.split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)).forEach((w) => out.add(w.replace(/ø/g, 'o')));
  }
  return out;
}
const overlap = (a, b) => [...a].filter((w) => b.has(w)).length;

function eventsFromDetails(details, homeId) {
  return (details || []).map((d) => {
    const t = (d.type && d.type.text) || '';
    let kind = null;
    if (d.redCard) kind = 'red';
    else if (d.yellowCard) kind = 'yellow';
    else if (d.scoringPlay && !d.shootout) kind = d.ownGoal ? 'og' : d.penaltyKick ? 'pen' : 'goal';
    if (!kind) return null;
    const who = d.athletesInvolved && d.athletesInvolved[0];
    return {
      kind, min: (d.clock && d.clock.displayValue) || '', side: d.team && String(d.team.id) === String(homeId) ? 'home' : 'away',
      who: who ? who.displayName : t,
    };
  }).filter(Boolean);
}

function stat(list, name) {
  const s = (list || []).find((x) => x.name === name);
  return s ? s.displayValue : null;
}

function detailFromSummary(sum, ev) {
  const teams = (sum.boxscore && sum.boxscore.teams) || [];
  const comp = ev.competitions[0];
  const homeEspn = comp.competitors.find((c) => c.homeAway === 'home');
  const sideOf = (teamId) => (String(teamId) === String(homeEspn.team.id) ? 'home' : 'away');
  const STATS = [
    ['possessionPct', 'Ball possession', '%'], ['totalShots', 'Shots', ''], ['shotsOnTarget', 'Shots on target', ''],
    ['wonCorners', 'Corners', ''], ['saves', 'Saves', ''], ['foulsCommitted', 'Fouls', ''], ['offsides', 'Offsides', ''],
  ];
  const stats = {};
  for (const t of teams) {
    const side = sideOf(t.team && t.team.id);
    for (const [name] of STATS) {
      const v = stat(t.statistics, name);
      if (v != null) (stats[name] ||= { home: null, away: null })[side] = v;
    }
  }
  const statRows = STATS.filter(([n]) => stats[n] && stats[n].home != null && stats[n].away != null)
    .map(([n, label, unit]) => ({ label, unit, home: stats[n].home, away: stats[n].away }));

  const lineups = {};
  for (const r of sum.rosters || []) {
    const side = r.homeAway === 'home' || r.homeAway === 'away' ? r.homeAway : sideOf(r.team && r.team.id);
    const players = (r.roster || []).map((p) => ({
      name: (p.athlete && (p.athlete.displayName || p.athlete.shortName)) || '',
      no: p.jersey || '',
      pos: (p.position && p.position.abbreviation) || '',
      starter: !!p.starter,
      off: !!p.subbedOut,
      on: !!p.subbedIn,
    })).filter((p) => p.name);
    if (players.length) lineups[side] = { formation: r.formation || '', players };
  }

  const videos = (sum.videos || []).map((v) => ({
    title: v.headline || v.title || 'Highlights',
    url: (v.links && v.links.web && v.links.web.href) || null,
    secs: v.duration || null,
  })).filter((v) => v.url).slice(0, 3);

  const gi = sum.gameInfo || {};
  const refs = (gi.officials || []).map((o) => o.displayName || o.fullName).filter(Boolean);
  return { stats: statRows, lineups, videos, referee: refs[0] || null };
}

async function espnExtras(result, out, league) {
  const ESPN = espnBase(league);
  const matches = result.matches;
  const dates = [...new Set(matches.filter((m) => m.status !== 'upcoming' || Date.parse(m.utc) - Date.now() < 3 * 86400000)
    .map((m) => m.utc.slice(0, 10).replace(/-/g, '')))];
  const events = [];
  for (const d of dates) {
    try {
      const sb = await espnGet(`${ESPN}/scoreboard?dates=${d}&limit=100`);
      events.push(...(sb.events || []));
    } catch (err) { console.warn(`  ESPN scoreboard ${d}: ${err.message}`); }
  }
  let matched = 0, detailed = 0, sampleLogged = false;
  await mkdir(`${out}/match`, { recursive: true });
  const jobs = [];
  for (const m of matches) {
    const day = m.utc.slice(0, 10);
    const hw = words(m.home.name, m.home.short), aw = words(m.away.name, m.away.short);
    let ev = null, best = 0;
    for (const e of events) {
      const c = e.competitions && e.competitions[0];
      if (!c || Math.abs(Date.parse(e.date) - Date.parse(m.utc)) > 36 * 3600 * 1000) continue;
      const h = c.competitors.find((x) => x.homeAway === 'home'), a = c.competitors.find((x) => x.homeAway === 'away');
      if (!h || !a) continue;
      const sh = overlap(hw, words(h.team.displayName, h.team.shortDisplayName, h.team.name));
      const sa = overlap(aw, words(a.team.displayName, a.team.shortDisplayName, a.team.name));
      if (sh > 0 && sa > 0 && sh + sa > best) { best = sh + sa; ev = e; }
    }
    if (!ev) continue;
    matched++;
    const c = ev.competitions[0];
    const h = c.competitors.find((x) => x.homeAway === 'home'), a = c.competitors.find((x) => x.homeAway === 'away');
    if (!m.home.crest && h.team.logo) m.home.crest = h.team.logo;
    if (!m.away.crest && a.team.logo) m.away.crest = a.team.logo;
    m.espn = String(ev.id);
    const v = c.venue || {};
    if (v.fullName) m.venue = [v.fullName, v.address && v.address.city].filter(Boolean).join(', ');
    if (c.attendance) m.crowd = c.attendance;
    const evs = eventsFromDetails(c.details, h.team.id);
    if (evs.length) m.events = evs;
    const recap = (c.headlines || []).find((x) => x.description);
    if (recap && m.status === 'finished') m.recap = recap.description;
    const hl = (ev.links || []).find((l) => (l.rel || []).includes('highlights'));
    if (hl && hl.href) m.espnHighlights = hl.href;

    if (m.status === 'finished' || m.status === 'live') {
      jobs.push(async () => {
        try {
          const sum = await espnGet(`${ESPN}/summary?event=${ev.id}`);
          if (!sampleLogged) {
            sampleLogged = true;
            console.log('  ESPN summary keys:', Object.keys(sum).join(', '));
            const r0 = (sum.rosters || [])[0];
            if (r0) console.log('  roster sample:', JSON.stringify({ ...r0, roster: (r0.roster || []).slice(0, 1) }).slice(0, 700));
            console.log('  stat names:', ((sum.boxscore?.teams?.[0]?.statistics) || []).map((s) => s.name).join(','));
            console.log('  video sample:', JSON.stringify((sum.videos || [])[0] || null).slice(0, 500));
            console.log('  officials:', JSON.stringify(sum.gameInfo?.officials || null).slice(0, 200));
          }
          const det = detailFromSummary(sum, ev);
          await writeFile(`${out}/match/${m.id}.json`, JSON.stringify(det) + '\n');
          m.hasDetail = true;
          detailed++;
        } catch (err) { console.warn(`  ESPN summary ${ev.id}: ${err.message}`); }
      });
    }
  }
  // A few at a time, to be polite to ESPN.
  for (let i = 0; i < jobs.length; i += 6) await Promise.all(jobs.slice(i, i + 6).map((j) => j()));
  console.log(`  ESPN: ${events.length} events on ${dates.length} days, matched ${matched}/${matches.length} games, details for ${detailed}.`);
  const missing = matches.filter((m) => !m.espn && m.status === 'finished').slice(0, 5).map((m) => `${m.home.name} v ${m.away.name}`);
  if (missing.length) console.log('  Not matched (sample):', missing.join(' | '));
}

// ---------- run ----------
if (!TOKEN) {
  console.log('No FOOTBALL_DATA_TOKEN set. Keeping the demo data.');
  process.exit(0);
}

for (const [i, source] of SOURCES.entries()) {
  if (i > 0) await sleep(6000); // stay well under the free plan's 10 requests a minute
  console.log(`Updating ${source.id}...`);
  try {
    const result = await ADAPTERS[source.adapter](source);
    if (!result.standings.length || !result.matches.length) throw new Error('the service sent back no table or no games');
    await mkdir(source.out, { recursive: true });
    try { await espnExtras(result, source.out, source.espn); } catch (err) { console.warn(`  ESPN extras skipped: ${err.message}`); }
    for (const where of source.highlights || []) {
      const find = where === 'clubs' ? findClubHighlights : findHighlights;
      try { await find(result.matches, source.out, { mkdir, writeFile }); } catch (err) { console.warn(`  Highlights (${where}) skipped: ${err.message}`); }
    }
    for (const name of ['meta', 'standings', 'matches', 'scorers']) {
      await writeFile(`${source.out}/${name}.json`, JSON.stringify(result[name]) + '\n');
    }
    console.log(`  Done: ${result.standings.length} teams, ${result.matches.length} games, ${result.scorers.length} players.`);
  } catch (err) {
    console.warn(`  Could not update ${source.id}: ${err.message}. Keeping the existing data.`);
  }
}
