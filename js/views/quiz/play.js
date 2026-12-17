// Today's Soccer Quiz: 20 questions, one at a time, with a fun fact after each answer.
import { h } from '../../ui.js';
import { CATEGORIES } from '../../quiz/bank.js';
import { load, save, today, correctCount, starsFor, summary, levelFor, todayKey, PER_DAY } from '../../quiz/daily.js';

const CHEERS = ['Goal! ⚽', 'Yes! 🙌', 'Top bins! 🎯', 'Nailed it! 💥', 'What a strike! 🚀', 'Golazo! 🔥', 'Clean sheet brain! 🧠'];
const OOPS = ['So close! 😅', 'Off the post! 🥅', 'Saved! 🧤', 'Nice try! 💪'];

function message(correct, total) {
  const pct = correct / total;
  if (pct === 1) return 'PERFECT SCORE! You are a soccer genius! 🏆';
  if (pct >= 0.9) return 'World-class! Ballon d\'Or stuff! 🌟';
  if (pct >= 0.7) return 'Great game! You really know your soccer! ⚽';
  if (pct >= 0.5) return 'Good match! Keep training and come back tomorrow! 💪';
  return 'Tough game, but every legend practices! Try again tomorrow! 🌱';
}

function untilMidnightKst() {
  const nowKst = new Date(Date.now() + 9 * 3600 * 1000);
  const mins = (24 * 60) - (nowKst.getUTCHours() * 60 + nowKst.getUTCMinutes());
  const hrs = Math.floor(mins / 60);
  return hrs > 0 ? `${hrs} h ${mins % 60} min` : `${mins} min`;
}

// Bonus questions made from this season's real Champions League data (only when live data is on).
async function liveExtras() {
  try {
    const get = async (f) => { const r = await fetch(`data/ucl/${f}`, { cache: 'no-cache' }); if (!r.ok) throw new Error(f); return r.json(); };
    const [meta, standings, scorers] = await Promise.all([get('meta.json'), get('standings.json'), get('scorers.json').catch(() => [])]);
    if (meta.source !== 'live') return [];
    const out = [];
    const top = standings.slice(0, 6);
    if (top.length >= 4 && top[0].pts > top[1].pts) {
      const name = (r) => r.team.short || r.team.name;
      out.push({
        id: `live:table:${name(top[0])}`, cat: 'live', q: 'Which team is top of the Champions League table right now?',
        a: name(top[0]), wrong: [name(top[1]), name(top[2]), name(top[3])],
        fact: `${name(top[0])} have ${top[0].pts} points. Check the Table tab to see everyone!`,
      });
    }
    const sorted = [...scorers].sort((x, y) => y.goals - x.goals);
    if (sorted.length >= 4 && sorted[0].goals > sorted[1].goals) {
      out.push({
        id: `live:scorer:${sorted[0].player.name}`, cat: 'live', q: 'Who is the top scorer in this season\'s Champions League?',
        a: sorted[0].player.name, wrong: sorted.slice(1, 4).map((s) => s.player.name),
        fact: `${sorted[0].player.name} has ${sorted[0].goals} goals for ${sorted[0].team.short || sorted[0].team.name}.`,
      });
    }
    return out;
  } catch {
    return [];
  }
}

function confetti() {
  const bits = ['⚽', '⭐', '🎉', '🏆', '✨'];
  return h('div', { class: 'confetti', 'aria-hidden': 'true' },
    Array.from({ length: 18 }, (_, i) => h('span', { style: `--x:${(i * 37) % 100}%;--d:${(i % 6) * 0.12}s;--r:${(i * 53) % 360}deg` }, bits[i % bits.length])));
}

export default function play({ go, onLeave }) {
  const root = h('div', { class: 'quiz' }, h('div', { class: 'skel' }));
  let alive = true;
  onLeave(() => { alive = false; });

  const state = load();
  const start = (extras) => {
    if (!alive) return;
    const { day } = today(state, extras);
    draw(root, state, day, go);
  };
  // Only fetch live data the first time today's quiz is made.
  if (state.days[todayKey()]) start([]); else liveExtras().then(start);
  return root;
}

function draw(root, state, day, go) {
  if (day.done || day.picks.length >= day.questions.length) {
    if (!day.done) { day.done = true; save(state); }
    root.replaceChildren(results(state, day, go));
    window.scrollTo(0, 0);
    return;
  }
  const i = day.picks.length;
  const item = day.questions[i];
  const cat = CATEGORIES[item.cat] || CATEGORIES.fun;
  const sofar = correctCount(day);

  // Combo: how many right answers in a row right now.
  let combo = 0;
  for (let j = day.picks.length - 1; j >= 0 && day.picks[j] === day.questions[j].a; j--) combo++;

  const dots = h('div', { class: 'q-dots', 'aria-hidden': 'true' }, day.questions.map((q, j) => h('i', {
    class: j < day.picks.length ? (day.picks[j] === q.a ? 'ok' : 'no') : j === i ? 'now' : '',
  })));

  const feedback = h('div', { class: 'q-feedback', 'aria-live': 'polite' });
  const buttons = item.choices.map((choice) => h('button', {
    class: 'q-choice', type: 'button',
    onclick: () => pick(choice),
  }, choice));

  function pick(choice) {
    if (day.picks.length !== i) return; // already answered
    day.picks.push(choice);
    save(state);
    const right = choice === item.a;
    buttons.forEach((b) => {
      b.disabled = true;
      if (b.textContent === item.a) b.classList.add('right');
      else if (b.textContent === choice) b.classList.add('wrong');
    });
    const last = i + 1 >= day.questions.length;
    feedback.replaceChildren(h('div', { class: `sticker q-fact ${right ? 'yay' : 'nope'}` },
      h('p', { class: 'q-verdict' }, right ? CHEERS[(i + sofar) % CHEERS.length] : OOPS[i % OOPS.length]),
      !right && h('p', {}, 'The answer is ', h('b', {}, item.a), '.'),
      item.fact && h('p', {}, '💡 ', item.fact),
      h('button', { class: 'btn q-next', type: 'button', onclick: () => draw(root, state, day, go) }, last ? 'See my score 🏁' : 'Next question ➜')));
    feedback.querySelector('.q-next').focus({ preventScroll: true });
    feedback.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  root.replaceChildren(
    h('div', { class: 'section' },
      h('div', { class: 'q-top' },
        h('span', { class: 'q-count' }, `Question ${i + 1} of ${day.questions.length}`),
        h('span', { class: 'q-score' }, `✅ ${sofar}`),
        combo >= 2 && h('span', { class: 'q-combo' }, `🔥 ${combo} in a row`)),
      dots),
    h('div', { class: 'section' },
      h('div', { class: 'sticker q-card' },
        h('span', { class: `q-cat c-${item.cat}` }, `${cat.emoji} ${cat.label}`),
        h('h2', { class: 'q-text' }, item.q),
        h('div', { class: `q-choices${item.choices.length === 2 ? ' two' : ''}` }, buttons)),
      feedback));
  window.scrollTo(0, 0);
}

function results(state, day, go) {
  const correct = correctCount(day);
  const total = day.questions.length;
  const stars = starsFor(correct, total);
  const sum = summary(state);
  const level = levelFor(sum.stars);
  const showReview = h('div', { class: 'sticker', hidden: true }, day.questions.map((q, j) => {
    const ok = day.picks[j] === q.a;
    return h('div', { class: `q-review ${ok ? 'ok' : 'no'}` },
      h('span', { class: 'q-mark' }, ok ? '✅' : '❌'),
      h('div', {},
        h('p', { class: 'q-rq' }, q.q),
        h('p', { class: 'q-ra' }, ok ? q.a : h('span', {}, `You said ${day.picks[j]} · Answer: `, h('b', {}, q.a)))));
  }));
  const toggle = h('button', { class: 'link-btn', type: 'button', onclick: () => {
    showReview.hidden = !showReview.hidden;
    toggle.textContent = showReview.hidden ? 'Check my answers' : 'Hide answers';
  } }, 'Check my answers');

  return h('div', {},
    h('div', { class: 'hero q-hero' },
      confetti(),
      h('div', {},
        h('h1', {}, `${correct} / ${total}`),
        h('p', { class: 'q-stars', 'aria-label': `${stars} of 3 stars` }, '★'.repeat(stars), h('span', { class: 'dim' }, '★'.repeat(3 - stars))),
        h('p', {}, message(correct, total)))),
    h('div', { class: 'section' },
      h('div', { class: 'sticker q-next-day' },
        h('p', {}, h('b', {}, '🔥 ', `${sum.streak} day${sum.streak === 1 ? '' : 's'} in a row`), ` · ${level.emoji} ${level.name}`),
        h('p', {}, `A brand-new quiz of ${PER_DAY} questions arrives in `, h('b', {}, untilMidnightKst()), '.'),
        h('button', { class: 'btn', type: 'button', onclick: () => go('scores') }, 'See my scores 📊'))),
    h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, 'Today\'s answers'), toggle),
      showReview));
}

