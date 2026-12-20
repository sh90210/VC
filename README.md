# Score Hub

A phone-friendly sports app (web app + installable PWA). It covers the UEFA Champions League, the Premier League,
a soccer quiz and golf, and is built so more sports can be added later.

## How it works

- `index.html`, `css/`, `js/` are the app. It runs in the browser and needs no build step.
- `data/<competition>/*.json` is the data the app reads (`meta`, `standings`, `matches`, `scorers`).
- `scripts/update-data.mjs` downloads live data from football-data.org and writes those files.
- `.github/workflows/pages.yml` checks every 15 minutes whether games are on (`scripts/should-update.mjs`).
  It fetches and publishes every hour from 1 hour before kick-off to 3 hours after, every 3 hours for
  12 hours after games, every hour during golf tournaments, and once a day otherwise.
  The kick-off times come from `data/schedule.json`, which each update writes (`scripts/write-schedule.mjs`).
- During games (15 minutes before kick-off until 3 hours after), the app also gets the scores straight from ESPN
  every minute (`js/soccer-live.js`) and moves the table with them, because GitHub often runs the scheduled job late.
  Your API token stays in a GitHub secret, never in the app.
- The files already in `data/ucl/` and `data/pl/` are demo data, so the app works before live data is switched on.

## One-time setup

1. Repo **Settings > Pages**: set **Source** to **GitHub Actions**.
2. Repo **Settings > Secrets and variables > Actions > New repository secret**:
   name `FOOTBALL_DATA_TOKEN`, value = your football-data.org token.
3. Repo **Actions** tab > **Update scores and publish** > **Run workflow**.
4. Open `https://<your-username>.github.io/<repo-name>/` on your phone.
   In Chrome, tap the menu (three dots) > **Add to Home screen** (or **Install app**).

GitHub Pages is free for public repositories.
GitHub pauses scheduled runs after 60 days without any activity in the repo; press **Run workflow** to wake it up.

## Adding another sport

1. Add an entry to `SPORTS` in `js/config.js` (name, emoji, competitions, which screens to use).
2. Put its data in `data/<id>/` (same four files, or whatever its screens need).
3. If it needs different screens, add files under `js/views/<sport>/`.
4. Add a line to `SOURCES` in `scripts/update-data.mjs` (or a new adapter for a different data service).
5. Add the new screen files to the `SHELL` list in `sw.js` so they work offline.

## Game pages and highlights

- Tap any Champions League game to open its page: badges, stadium and crowd, goals and cards by minute,
  team stats, line-ups, and highlight buttons. Upcoming games show a countdown, table position and form.
- Match details come from ESPN's free soccer feed (`espnExtras` in `scripts/update-data.mjs`), one file per game in `data/ucl/match/`.
- Highlights (`scripts/highlights.mjs`): English first from CBS Sports Golazo (official US broadcaster),
  then Korean from SPOTV (official Korean broadcaster). UEFA's own channel doesn't post full UCL highlights.
  YouTube's free feeds only show each channel's newest videos, so highlights are found for games from
  now on; older games get a YouTube search button instead. If a new team joins, add its Korean name to `KO`.

## Soccer Quiz

- Home > Soccer > **Soccer Quiz**: 20 questions a day, new set at midnight Korea time.
- Questions live in `js/quiz/bank.js`. Add a line there to add a question (the format is explained at the top).
  More questions means more days before any question repeats.
- When live Champions League data is on, up to 2 bonus questions come from this season's table and top scorers.
- Scores, stars and the daily streak are saved on the phone (in the browser), so they stay on that device.

## Helpers

- `node scripts/make_sample_data.mjs` rebuilds the demo data.
- `python3 scripts/make_icons.py` redraws the app icons.
