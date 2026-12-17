// My Scores: streak, stars, level, best score, and a chart of the last two weeks.
import { h, section, emptyCard } from '../../ui.js';
import { load, summary, levelFor, todayKey, PER_DAY } from '../../quiz/daily.js';

const dayLabel = (key) => new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(`${key}T00:00:00Z`));
const shortDay = (key) => new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', day: 'numeric' }).format(new Date(`${key}T00:00:00Z`));

function tile(emoji, value, label) {
  return h('div', { class: 'sticker q-tile' }, h('span', { class: 'q-tile-e' }, emoji), h('b', {}, value), h('span', {}, label));
}

export default function scores({ go }) {
  const state = load();
  const sum = summary(state);
  const level = levelFor(sum.stars);
  const todayDay = state.days[todayKey()];
  const playedToday = todayDay && todayDay.done;

  // Last 14 days, oldest first; days not played show an empty bar.
  const byKey = new Map(sum.played.map((d) => [d.key, d]));
  const last = Array.from({ length: 14 }, (_, i) => {
    const k = new Date(Date.parse(`${todayKey()}T00:00:00Z`) - (13 - i) * 86400000).toISOString().slice(0, 10);
    return { key: k, d: byKey.get(k) };
  });

  const toNext = level.next ? level.next.at - sum.stars : 0;
  const pct = level.next ? Math.round(((sum.stars - level.at) / (level.next.at - level.at)) * 100) : 100;

  return h('div', {},
    h('div', { class: 'hero q-hero' },
      h('div', {},
        h('h1', {}, `${level.emoji} ${level.name}`),
        h('p', {}, `${sum.stars} star${sum.stars === 1 ? '' : 's'} collected`),
        h('div', { class: 'q-bar', role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: `width:${pct}%` })),
        h('p', { class: 'q-small' }, level.next ? `${toNext} more star${toNext === 1 ? '' : 's'} to become ${level.next.emoji} ${level.next.name}` : 'Top level reached. Legend!'))),

    !playedToday && h('div', { class: 'section' },
      h('button', { class: 'btn q-go', type: 'button', onclick: () => go('play') }, todayDay && todayDay.picks.length ? 'Finish today\'s quiz ➜' : 'Play today\'s quiz ➜')),

    h('div', { class: 'section q-tiles' },
      tile('🔥', sum.streak, sum.streak === 1 ? 'day in a row' : 'days in a row'),
      tile('🏅', sum.played.length ? `${sum.best}/${PER_DAY}` : '–', 'best score'),
      tile('✅', sum.totalCorrect, 'right answers'),
      tile('🎯', sum.totalAsked ? `${Math.round((sum.totalCorrect / sum.totalAsked) * 100)}%` : '–', 'correct')),

    section('Last 2 weeks',
      h('div', { class: 'sticker q-chart' },
        last.map(({ key, d }) => h('div', { class: 'q-col', title: d ? `${dayLabel(key)}: ${d.correct}/${d.total}` : dayLabel(key) },
          h('span', { class: 'q-val' }, d ? d.correct : ''),
          h('div', { class: 'q-track' }, h('i', { class: d ? `s${d.stars}` : '', style: `height:${d ? Math.max(6, (d.correct / d.total) * 100) : 0}%` })),
          h('span', { class: 'q-day' }, shortDay(key)))))),

    section('All my games',
      sum.played.length
        ? h('div', { class: 'sticker flush' }, [...sum.played].reverse().map((d) => h('div', { class: 'q-hist' },
          h('span', {}, dayLabel(d.key)),
          h('span', { class: 'q-hstars' }, '★'.repeat(d.stars), h('span', { class: 'dim' }, '★'.repeat(3 - d.stars))),
          h('b', {}, `${d.correct}/${d.total}`))))
        : emptyCard('No games yet. Play today\'s quiz to get your first score!')),

    h('p', { class: 'fresh' }, 'Scores are saved on this phone.'));
}
