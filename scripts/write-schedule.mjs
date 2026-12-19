// Writes data/schedule.json: when the next games and golf tournaments are.
// Runs after the score fetchers. The next scheduled run reads this file back from the live site
// (see should-update.mjs) to decide whether there is anything to update.
//
// Only live data goes in. A competition still showing demo data (its fetch failed) is listed
// under "missing", and should-update.mjs then tries again every hour.
import { readFile, writeFile } from 'node:fs/promises';

const SOCCER = ['ucl', 'pl'];
const GOLF = ['pga', 'eur'];
const DAY = 86400000;

const read = async (path) => { try { return JSON.parse(await readFile(path, 'utf8')); } catch { return null; } };

const out = { updated: new Date().toISOString(), soccer: {}, golf: {}, missing: [] };
const now = Date.now();

for (const id of SOCCER) {
  const meta = await read(`data/${id}/meta.json`);
  const matches = await read(`data/${id}/matches.json`);
  if (!meta || meta.source !== 'live' || !Array.isArray(matches)) { out.missing.push(id); continue; }
  // Kick-off times of games from the last day onwards (that is all the next run needs).
  out.soccer[id] = [...new Set(matches
    .filter((m) => m.utc && Date.parse(m.utc) > now - DAY && m.status !== 'other')
    .map((m) => m.utc))].sort();
}

for (const id of GOLF) {
  const snap = await read(`data/golf/${id}.json`);
  if (!snap || !snap.meta || snap.meta.source !== 'live' || !Array.isArray(snap.schedule)) continue;
  out.golf[id] = snap.schedule
    .filter((e) => e.start && e.end && Date.parse(e.end) > now - 2 * DAY)
    .map((e) => ({ start: e.start, end: e.end }));
}

await writeFile('data/schedule.json', JSON.stringify(out) + '\n');
const counts = Object.entries(out.soccer).map(([k, v]) => `${k} ${v.length} games`)
  .concat(Object.entries(out.golf).map(([k, v]) => `${k} ${v.length} tournaments`));
console.log(`Schedule written: ${counts.join(', ') || 'no live data yet'}.`);
