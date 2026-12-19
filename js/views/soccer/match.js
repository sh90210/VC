// One game, up close: big badges, goals and cards, highlights, team stats and line-ups.
// Opens when you tap a game anywhere in the app (#/soccer/ucl/match/<id>).
import { h, crest, fmtDay, fmtTime, teamName, emptyCard, section } from '../../ui.js';
import { roundLabel, formFor, byTime } from './common.js';

const POS = { G: 'GK', D: 'DEF', M: 'MID', F: 'FWD' };
const ICON = { goal: '⚽', pen: '⚽', og: '⚽', yellow: '🟨', red: '🟥' };
const minuteNum = (m) => {
  const [a, b] = String(m || '').replace(/'/g, '').split('+').map((x) => parseInt(x, 10) || 0);
  return a + b / 100;
};

const yt = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
const watch = (id) => `https://www.youtube.com/watch?v=${id}`;

function hero(m) {
  const done = m.status === 'finished', live = m.status === 'live';
  const hs = m.score?.home ?? 0, as = m.score?.away ?? 0;
  const side = (t, win) => h('div', { class: `mx-team${win ? ' win' : ''}` }, crest(t, 64), h('b', {}, teamName(t)));
  return h('div', { class: 'section' },
    h('div', { class: 'sticker mx-hero' },
      h('p', { class: 'mx-round' }, `${roundLabel(m)} · ${fmtDay(m.utc)}`),
      h('div', { class: 'mx-row' },
        side(m.home, done && hs > as),
        h('div', { class: 'mx-mid' },
          done || live
            ? h('div', { class: `scorebox big${live ? ' live' : ''}` }, `${hs} – ${as}`)
            : h('div', { class: 'scorebox soon' }, fmtTime(m.utc)),
          live && h('span', { class: 'sub live-tag' }, m.clock || 'Live'),
          done && h('span', { class: 'sub' }, 'Full time'),
          m.pens && h('span', { class: 'sub' }, `${m.pens.home}–${m.pens.away} on penalties`)),
        side(m.away, done && as > hs)),
      (m.venue || m.crowd) && h('p', { class: 'mx-venue' },
        m.venue && `🏟️ ${m.venue}`,
        m.crowd && h('span', {}, ` · 👥 ${Number(m.crowd).toLocaleString()} fans`))));
}

function timeline(m) {
  const evs = [...(m.events || [])].sort((a, b) => minuteNum(a.min) - minuteNum(b.min));
  if (!evs.length) return null;
  return section('What happened',
    h('div', { class: 'sticker flush' }, evs.map((e) => {
      const tag = e.kind === 'pen' ? ' (penalty)' : e.kind === 'og' ? ' (own goal)' : '';
      const body = [h('span', { class: 'mx-ev-icon' }, ICON[e.kind]), h('span', {}, h('b', {}, e.who), tag)];
      return h('div', { class: `mx-ev ${e.side} k-${e.kind}` },
        h('span', { class: 'mx-min' }, e.min),
        h('div', { class: 'mx-ev-body' }, e.side === 'home' ? body : body.reverse()));
    })),
    null);
}

function highlights(m, det, comp) {
  const search = comp.highlightSearch || { en: 'extended highlights CBS Sports Golazo', ko: '하이라이트 SPOTV' };
  if (m.status !== 'finished') return null;
  const v = m.video || {};
  const link = (href, cls, main, small) => h('a', { class: `btn mx-yt ${cls}`, href, target: '_blank', rel: 'noopener' },
    h('span', {}, main), small && h('small', {}, small));
  const en = v.en
    ? link(watch(v.en.id), 'en', '▶ Watch highlights', `English · ${v.en.channel}`)
    : link(yt(`${m.home.short || m.home.name} vs ${m.away.short || m.away.name} ${search.en}`), 'en search', '🔎 Find English highlights', 'Searches YouTube');
  const koQ = m.home.ko && m.away.ko ? `${m.home.ko} vs ${m.away.ko} ${search.ko}` : `${m.home.name} ${m.away.name} ${search.ko}`;
  const ko = v.ko
    ? link(watch(v.ko.id), 'ko', '▶ 하이라이트 보기', `한국어 · ${v.ko.channel}`)
    : link(yt(koQ), 'ko search', '🔎 한국어 하이라이트 찾기', 'YouTube 검색');
  return section('Watch highlights',
    h('div', { class: 'sticker mx-hl' }, en, ko,
      h('p', { class: 'mx-note' }, 'Ask a grown-up before opening videos.')));
}

function statBars(det) {
  if (!det || !det.stats || !det.stats.length) return null;
  return section('Team stats',
    h('div', { class: 'sticker mx-stats' }, det.stats.map((s) => {
      const a = parseFloat(s.home) || 0, b = parseFloat(s.away) || 0;
      const pct = a + b > 0 ? (a / (a + b)) * 100 : 50;
      return h('div', { class: 'mx-stat' },
        h('div', { class: 'mx-stat-top' }, h('b', {}, `${s.home}${s.unit}`), h('span', {}, s.label), h('b', {}, `${s.away}${s.unit}`)),
        h('div', { class: 'mx-bar' }, h('i', { class: 'h', style: `width:${pct}%` }), h('i', { class: 'a', style: `width:${100 - pct}%` })));
    })));
}

function lineups(m, det) {
  const lu = det && det.lineups;
  if (!lu || (!lu.home && !lu.away)) return null;
  let side = lu.home ? 'home' : 'away';
  const body = h('div', {});
  const tabs = h('div', { class: 'chips mx-chips', role: 'group', 'aria-label': 'Choose a team' });
  const draw = () => {
    tabs.replaceChildren(...['home', 'away'].filter((s) => lu[s]).map((s) => h('button', {
      class: 'chip', type: 'button', 'aria-pressed': String(s === side), onclick: () => { side = s; draw(); },
    }, crest(m[s], 22), ` ${teamName(m[s])}`)));
    const team = lu[side];
    const row = (p) => h('div', { class: 'mx-pl' },
      h('span', { class: 'mx-shirt', style: `--h:${hueOf(m[side].name)}` }, p.no || '–'),
      h('span', { class: 'mx-pname' }, p.name, p.off && h('span', { class: 'mx-sub' }, ' 🔽'), p.on && h('span', { class: 'mx-sub' }, ' 🔼')),
      h('span', { class: 'mx-pos' }, POS[String(p.pos).charAt(0).toUpperCase()] || p.pos));
    const starters = team.players.filter((p) => p.starter);
    const bench = team.players.filter((p) => !p.starter && p.on);
    body.replaceChildren(
      h('div', { class: 'sticker flush' },
        team.formation && h('div', { class: 'mx-form' }, `Formation: ${team.formation}`),
        starters.map(row),
        bench.length > 0 && h('div', { class: 'mx-form' }, 'Came on as subs'),
        bench.map(row)));
  };
  draw();
  return section('Line-ups', h('div', {}, tabs, body));
}

function hueOf(text) {
  let n = 0;
  for (const c of String(text)) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return n % 360;
}

function preview(m, data) {
  if (m.status !== 'upcoming') return null;
  const row = (t) => {
    const st = data.standings.find((r) => r.team.id === t.id);
    const form = formFor(data.matches, t.id);
    return h('div', { class: 'mini' },
      crest(t, 30),
      h('span', { class: 'grow' }, teamName(t), st && h('small', {}, `#${st.pos} in the table · ${st.pts} pts`)),
      h('span', {}, form.map((f) => h('span', { class: `dot ${f}` }, f))));
  };
  const ms = Date.parse(m.utc) - Date.now();
  const days = Math.floor(ms / 86400000), hrs = Math.floor((ms % 86400000) / 3600000);
  return [
    ms > 0 && h('div', { class: 'section' }, h('div', { class: 'sticker mx-count' }, '⏰ Kick-off in ', h('b', {}, days > 0 ? `${days} day${days > 1 ? 's' : ''} ${hrs} h` : `${hrs} h`))),
    section('How they are doing', h('div', { class: 'sticker flush' }, row(m.home), row(m.away))),
  ];
}

function sameTeams(m, data) {
  const ids = [m.home.id, m.away.id];
  const other = data.matches.filter((x) => x.id !== m.id && ids.includes(x.home.id) && ids.includes(x.away.id)).sort(byTime);
  return other;
}

export default function match({ data, comp, param, go }) {
  const m = data.matches.find((x) => String(x.id) === String(param));
  if (!m) return h('div', { class: 'section' }, emptyCard('Could not find that game.'));
  const wrap = h('div', {});
  const draw = (det) => {
    const meet = sameTeams(m, data);
    wrap.replaceChildren(...[
      hero(m),
      highlights(m, det, comp),
      m.recap && section('Match story', h('div', { class: 'sticker' }, h('p', { class: 'mx-recap' }, m.recap))),
      timeline(m),
      statBars(det),
      lineups(m, det),
      preview(m, data),
      meet.length > 0 && section('Other games between them', h('div', { class: 'sticker rows flush' }, meet.map((x) => h('div', { class: 'mx-other' }, h('span', {}, `${roundLabel(x)} · ${fmtDay(x.utc)}`), h('b', {}, `${teamName(x.home)} ${x.score?.home ?? ''} – ${x.score?.away ?? ''} ${teamName(x.away)}`))))),
      det && det.referee && h('p', { class: 'fresh' }, `Referee: ${det.referee}`),
      h('div', { class: 'section' }, h('button', { class: 'link-btn', type: 'button', onclick: () => history.length > 1 ? history.back() : go('results') }, '← Back to games')),
    ].flat().filter(Boolean));
  };
  draw(null);
  if (m.hasDetail) {
    fetch(`${comp.dataPath}match/${m.id}.json`, { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null)).then((det) => det && draw(det)).catch(() => {});
  }
  return wrap;
}
