// Decides whether this run should fetch scores and publish, so the site only updates when games are on.
// Reads data/schedule.json from the live site (written by the last update, see write-schedule.mjs).
//
// Scheduled runs update when:
//   - a game is on: every hour, from 1 hour before kick-off until 3 hours after it
//   - a game ended in the last 12 hours: every 3 hours (late score fixes, highlight videos)
//   - a golf tournament is on: every hour
//   - a competition's last fetch failed: every hour, until it works
//   - otherwise: once a day, so tables and kick-off times stay right
// Any other run (a change to the code, or "Run workflow" by hand) always updates.
// If the schedule can't be read, it updates, to be safe.
import { appendFile } from 'node:fs/promises';

const HOUR = 3600000;
const RULES = {
  matchBefore: 1 * HOUR, matchAfter: 3 * HOUR, matchEvery: 55 * 60000,
  recentWithin: 12 * HOUR, recentEvery: 3 * HOUR - 5 * 60000,
  golfEvery: 55 * 60000,
  dailyEvery: 23 * HOUR,
};

function decide(schedule, now, event) {
  if (event !== 'schedule') return [true, `started by ${event}`];
  if (!schedule || !schedule.updated) return [true, 'no schedule yet'];
  const since = now - Date.parse(schedule.updated);
  const ago = `last update ${Math.round(since / 60000)} min ago`;
  const kickoffs = Object.values(schedule.soccer || {}).flat().map((t) => Date.parse(t)).filter(Number.isFinite);
  const onNow = kickoffs.some((k) => now >= k - RULES.matchBefore && now <= k + RULES.matchAfter);
  if (onNow) return [since >= RULES.matchEvery, `game on, ${ago}`];
  const golfOn = Object.values(schedule.golf || {}).flat()
    .some((e) => now >= Date.parse(e.start) - RULES.matchBefore && now <= Date.parse(e.end) + 12 * HOUR);
  if (golfOn) return [since >= RULES.golfEvery, `golf tournament on, ${ago}`];
  if ((schedule.missing || []).length) return [since >= RULES.matchEvery, `last fetch failed for ${schedule.missing.join(', ')}, ${ago}`];
  const recent = kickoffs.some((k) => now > k && now - k <= RULES.recentWithin);
  if (recent) return [since >= RULES.recentEvery, `games ended recently, ${ago}`];
  return [since >= RULES.dailyEvery, `no games on, ${ago}`];
}

async function liveSchedule() {
  const repo = process.env.GITHUB_REPOSITORY; // "owner/Repo"
  if (!repo) return null;
  const [owner, name] = repo.split('/');
  try {
    const res = await fetch(`https://${owner.toLowerCase()}.github.io/${name}/data/schedule.json`, { cache: 'no-store' });
    return res.ok ? await res.json() : null;
  } catch { return null; }
}

export { decide, RULES };

if (import.meta.url === `file://${process.argv[1]}`) {
  const [run, why] = decide(await liveSchedule(), Date.now(), process.env.GITHUB_EVENT_NAME || 'manual');
  console.log(`${run ? 'Updating' : 'Skipping'}: ${why}.`);
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `run=${run}\n`);
}
