// Live soccer scores, straight from ESPN's free feed while games are on.
// The scheduled GitHub job publishes tables, fixtures and highlights, but GitHub often runs it late,
// so during games the app asks ESPN itself (the same way golf works) and updates the scores it shows.
// Nothing here is saved: the next published data replaces it.

const BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const BEFORE = 15 * 60000; // start asking 15 minutes before kick-off
const AFTER = 3 * 3600000; // and keep asking until 3 hours after it

const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');

// Games that could be on now, by the published kick-off times.
function inWindow(matches, now = Date.now()) {
  return matches.filter((m) => {
    if (!m.utc || m.status === 'other') return false;
    const ko = Date.parse(m.utc);
    return now >= ko - BEFORE && now <= ko + AFTER;
  });
}

// True when the app should keep checking for live scores.
export const wantsLive = (comp, data) => !!comp.espn && inWindow(data.matches).length > 0;

function eventsFromDetails(details, homeId) {
  return (details || []).map((d) => {
    let kind = null;
    if (d.redCard) kind = 'red';
    else if (d.yellowCard) kind = 'yellow';
    else if (d.scoringPlay && !d.shootout) kind = d.ownGoal ? 'og' : d.penaltyKick ? 'pen' : 'goal';
    if (!kind) return null;
    const who = d.athletesInvolved && d.athletesInvolved[0];
    return {
      kind, min: (d.clock && d.clock.displayValue) || '',
      side: d.team && String(d.team.id) === String(homeId) ? 'home' : 'away',
      who: who ? who.displayName : ((d.type && d.type.text) || ''),
    };
  }).filter(Boolean);
}

// Turns one ESPN game into the fields the app shows.
export function liveFields(ev) {
  const c = ev.competitions && ev.competitions[0];
  if (!c) return null;
  const st = (c.status || ev.status || {});
  const type = st.type || {};
  const h = c.competitors.find((x) => x.homeAway === 'home');
  const a = c.competitors.find((x) => x.homeAway === 'away');
  if (!h || !a) return null;
  let status = 'upcoming';
  if (/POSTPONED|CANCELED|SUSPENDED|ABANDONED/.test(type.name || '')) status = 'other';
  else if (type.state === 'in') status = 'live';
  else if (type.state === 'post' || type.completed) status = 'finished';
  const num = (v) => { const n = parseInt(v, 10); return Number.isNaN(n) ? null : n; };
  const out = { status, score: { home: num(h.score), away: num(a.score) } };
  if (status === 'live') out.clock = type.shortDetail || st.displayClock || 'Live';
  const events = eventsFromDetails(c.details, h.team && h.team.id);
  if (events.length) out.events = events;
  if (h.shootoutScore != null && a.shootoutScore != null) out.pens = { home: num(h.shootoutScore), away: num(a.shootoutScore) };
  return out;
}

// Adds games that finished or are being played to the published table, when the
// published data doesn't count them yet, so the table moves with the live scores.
export function liveTable(standings, published, live) {
  const rows = new Map(standings.map((r) => [r.team.id, { ...r }]));
  let changed = false;
  for (const m of live) {
    const before = published.get(m.id);
    if (!before || before.status === 'finished' || m.stage !== 'league') continue;
    if (m.status !== 'finished' && m.status !== 'live') continue;
    const hs = m.score.home, as = m.score.away;
    if (hs == null || as == null) continue;
    const add = (id, gf, ga) => {
      const r = rows.get(id);
      if (!r) return;
      r.played++; r.gf += gf; r.ga += ga; r.gd = r.gf - r.ga;
      if (gf > ga) { r.won++; r.pts += 3; } else if (gf === ga) { r.draw++; r.pts += 1; } else r.lost++;
      changed = true;
    };
    add(m.home.id, hs, as);
    add(m.away.id, as, hs);
  }
  if (!changed) return standings;
  return [...rows.values()]
    .sort((x, y) => y.pts - x.pts || y.gd - x.gd || y.gf - x.gf || x.team.name.localeCompare(y.team.name))
    .map((r, i) => ({ ...r, pos: i + 1 }));
}

// Asks ESPN for the games on now and returns a copy of data with their scores updated.
// "original" is the published data, kept so each check starts from it again.
export async function applyLive(comp, original) {
  const games = inWindow(original.matches);
  if (!comp.espn || !games.length) return null;
  const days = [...new Set(games.map((m) => ymd(new Date(m.utc))))];
  const events = [];
  for (const d of days) {
    const res = await fetch(`${BASE}/${comp.espn}/scoreboard?dates=${d}&limit=100`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`ESPN ${res.status}`);
    events.push(...((await res.json()).events || []));
  }
  const byId = new Map(events.map((e) => [String(e.id), e]));
  const published = new Map(original.matches.map((m) => [m.id, m]));
  let updated = 0;
  const matches = original.matches.map((m) => {
    const ev = m.espn && byId.get(String(m.espn));
    const f = ev && liveFields(ev);
    if (!f) return m;
    updated++;
    return { ...m, ...f, events: f.events || m.events };
  });
  if (!updated) return null;
  return {
    ...original,
    matches,
    standings: liveTable(original.standings, published, matches),
    live: { at: new Date().toISOString(), games: updated },
  };
}
