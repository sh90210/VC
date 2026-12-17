// Picks today's quiz and keeps score. Everything is saved on this phone only (localStorage).
//
// How "new questions every day" works: all questions are put in a shuffled order, and each day takes
// the next 20. When the list runs out, it is shuffled again in a different order. A new day starts at
// midnight Korea time.
import { QUESTIONS, PLAYERS } from './bank.js';
import { dayKey } from '../ui.js';

export const PER_DAY = 20;
const STORE = 'scorehub.quiz.v1';
const POSITIONS = ['Goalkeeper', 'Defender', 'Midfielder', 'Forward'];

// ---------- Random numbers that are the same for everyone on the same day ----------
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(list, rand) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function hash(text) {
  let n = 2166136261;
  for (const c of String(text)) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
  return n;
}

// ---------- The full pool: hand-written questions + questions built from the player list ----------
function buildPool() {
  const pool = QUESTIONS.map(([cat, q, a, wrong, fact]) => ({ id: `q:${hash(q)}`, cat, q, a, wrong, fact }));
  const countries = [...new Set(PLAYERS.map((p) => p[1]))];
  PLAYERS.forEach(([name, country, flag, pos]) => {
    const rand = seeded(hash(name));
    const wrongCountries = shuffle(countries.filter((c) => c !== country), rand).slice(0, 3);
    pool.push({
      id: `c:${hash(name)}`, cat: 'players', q: `Which country does ${name} play for?`,
      a: country, wrong: wrongCountries, fact: `${name} plays for ${country} ${flag}`,
    });
    if (pos) {
      pool.push({
        id: `p:${hash(name)}`, cat: 'players', q: `What position does ${name} play?`,
        a: pos, wrong: POSITIONS.filter((p) => p !== pos), fact: `${name} is a ${pos.toLowerCase()}.`,
      });
    }
  });
  return pool;
}
const POOL = buildPool();
export const poolSize = POOL.length;

// Day number counted from 1 Jan 2026 (Korea time).
function dayNumber(key) {
  return Math.round((Date.parse(`${key}T00:00:00Z`) - Date.parse('2026-01-01T00:00:00Z')) / 86400000);
}

function withChoices(item, key) {
  const rand = seeded(hash(`${key}:${item.id}`));
  const yesNo = item.wrong.length === 1;
  const choices = yesNo ? [item.a, item.wrong[0]].sort((x, y) => (/^(true|yes)$/i.test(x) ? -1 : /^(true|yes)$/i.test(y) ? 1 : 0))
    : shuffle([item.a, ...item.wrong.slice(0, 3)], rand);
  return { id: item.id, cat: item.cat, q: item.q, a: item.a, fact: item.fact, choices };
}

// Today's (or any day's) 20 questions. `extra` are bonus questions from live data, put at the end.
export function questionsFor(key, extra = []) {
  const perDay = PER_DAY - extra.length;
  const daysPerLap = Math.max(1, Math.floor(POOL.length / perDay));
  const n = dayNumber(key);
  const lap = Math.floor(n / daysPerLap);
  const order = shuffle(POOL, seeded(hash(`lap:${lap}`)));
  const start = (((n % daysPerLap) + daysPerLap) % daysPerLap) * perDay;
  const picks = order.slice(start, start + perDay);
  return [...picks, ...extra].map((item) => withChoices(item, key));
}

// ---------- Saving ----------
export function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) || '{}');
    return { days: raw.days || {} };
  } catch {
    return { days: {} };
  }
}
export function save(state) {
  try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* private mode: ignore */ }
}

export const todayKey = () => dayKey(new Date().toISOString());

// Gets today's game, creating it the first time it is opened today.
export function today(state, extra) {
  const key = todayKey();
  if (!state.days[key]) {
    state.days[key] = { questions: questionsFor(key, extra), picks: [], done: false };
    save(state);
  }
  return { key, day: state.days[key] };
}

export const correctCount = (day) => day.picks.filter((p, i) => p === day.questions[i].a).length;

export function starsFor(correct, total = PER_DAY) {
  const pct = correct / total;
  if (pct >= 0.9) return 3;
  if (pct >= 0.7) return 2;
  if (pct >= 0.5) return 1;
  return 0;
}

// Score summary for the My Scores screen.
export function summary(state) {
  const keys = Object.keys(state.days).sort();
  const played = keys.filter((k) => state.days[k].done).map((k) => {
    const d = state.days[k];
    const correct = correctCount(d);
    return { key: k, correct, total: d.questions.length, stars: starsFor(correct, d.questions.length) };
  });
  const totalCorrect = played.reduce((s, d) => s + d.correct, 0);
  const totalAsked = played.reduce((s, d) => s + d.total, 0);
  const best = played.reduce((m, d) => Math.max(m, d.correct), 0);
  const stars = played.reduce((s, d) => s + d.stars, 0);

  // Days in a row, counting back from today (or yesterday, if today is not finished yet).
  const doneSet = new Set(played.map((d) => d.key));
  const step = (k, by) => new Date(Date.parse(`${k}T00:00:00Z`) + by * 86400000).toISOString().slice(0, 10);
  let k = todayKey();
  if (!doneSet.has(k)) k = step(k, -1);
  let streak = 0;
  while (doneSet.has(k)) { streak++; k = step(k, -1); }

  return { played, totalCorrect, totalAsked, best, stars, streak };
}

// Levels you unlock with stars.
export const LEVELS = [
  { at: 0, name: 'Rookie', emoji: '🌱' },
  { at: 5, name: 'Sub', emoji: '🪑' },
  { at: 15, name: 'Starter', emoji: '👟' },
  { at: 30, name: 'Star player', emoji: '⭐' },
  { at: 50, name: 'Captain', emoji: '©️' },
  { at: 80, name: 'Legend', emoji: '👑' },
  { at: 120, name: 'Ballon d\'Or', emoji: '🏆' },
];
export function levelFor(stars) {
  let i = 0;
  while (i + 1 < LEVELS.length && stars >= LEVELS[i + 1].at) i++;
  return { ...LEVELS[i], next: LEVELS[i + 1] || null };
}
