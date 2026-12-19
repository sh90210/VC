// Everything the app knows about sports lives here.
// To add a sport: add an entry to SPORTS, drop its data in data/<id>/,
// and (if it needs different screens) add view files under js/views/<sport>/.

// Tabs shown at the bottom of a competition. "icon" names live in ui.js.
// Views marked hidden are pages you open by tapping something (they get no tab).
export const VIEWS = {
  overview: { label: 'Overview', icon: 'home' },
  results: { label: 'Results', icon: 'ball' },
  table: { label: 'Table', icon: 'table' },
  stats: { label: 'Stats', icon: 'star' },
  bracket: { label: 'Bracket', icon: 'bracket' },
  live: { label: 'Live', icon: 'live' },
  schedule: { label: 'Schedule', icon: 'calendar' },
  course: { label: 'Course', icon: 'flag' },
  match: { label: 'Game', icon: 'ball', hidden: true },
  play: { label: 'Quiz', icon: 'quiz' },
  scores: { label: 'My Scores', icon: 'trophy' },
};

export const SPORTS = [
  {
    id: 'soccer',
    name: 'Soccer',
    emoji: '⚽',
    competitions: [
      {
        id: 'ucl',
        kind: 'soccer',
        name: 'Champions League',
        blurb: 'The biggest club tournament in Europe',
        dataPath: 'data/ucl/',
        espn: 'uefa.champions', // ESPN's name for it, for live scores during games
        leagueMatchdays: 8,
        // Which file draws each tab (paths are inside js/views/).
        views: {
          overview: 'soccer/overview',
          results: 'soccer/results',
          table: 'soccer/table',
          stats: 'soccer/stats',
          bracket: 'soccer/bracket',
          match: 'soccer/match',
        },
        // Table colours: the places each colour covers and what they mean.
        zones: [
          { from: 1, to: 8, tone: 'grass', title: 'Round of 16', text: 'These teams skip the playoffs.' },
          { from: 9, to: 24, tone: 'sun', title: 'Playoffs', text: 'These teams play two extra games to stay in.' },
          { from: 25, to: 36, tone: 'coral', title: 'Out', text: 'These teams are knocked out.' },
        ],
        // Knockout rounds, in order, with how many ties each one has.
        rounds: [
          { key: 'playoffs', label: 'Playoffs', ties: 8 },
          { key: 'r16', label: 'Round of 16', ties: 8 },
          { key: 'qf', label: 'Quarter-finals', ties: 4 },
          { key: 'sf', label: 'Semi-finals', ties: 2 },
          { key: 'final', label: 'Final', ties: 1 },
        ],
      },
      {
        id: 'pl',
        kind: 'soccer',
        name: 'Premier League',
        blurb: 'The top league in England',
        dataPath: 'data/pl/',
        espn: 'eng.1',
        leagueMatchdays: 38,
        phaseLabel: '',
        // Words added to a YouTube search when a game has no highlight video saved yet.
        highlightSearch: { en: 'highlights Premier League', ko: '하이라이트 프리미어리그' }, // the whole season is one league, so the header just says "Matchday 17 of 38"
        views: {
          overview: 'soccer/overview',
          results: 'soccer/results',
          table: 'soccer/table',
          stats: 'soccer/stats',
          match: 'soccer/match',
        },
        // Which places go where can change a little each season (cup winners, extra European spots).
        zones: [
          { from: 1, to: 4, tone: 'grass', title: 'Champions League', text: 'These teams play in the Champions League next season.' },
          { from: 5, to: 17, tone: 'sun', title: 'Safe', text: 'These teams stay in the Premier League. Places 5 and 6 can also play in Europe.' },
          { from: 18, to: 20, tone: 'coral', title: 'Going down', text: 'These teams drop to the Championship.' },
        ],
      },
      {
        id: 'quiz',
        kind: 'quiz',
        name: 'Soccer Quiz',
        blurb: '20 new questions every day',
        views: { play: 'quiz/play', scores: 'quiz/scores' },
      },
    ],
  },
  {
    id: 'golf',
    name: 'Golf',
    emoji: '⛳',
    competitions: [
      {
        id: 'pga',
        kind: 'golf',
        name: 'PGA Tour',
        blurb: 'Live scores from the top US golf tour',
        espn: 'pga', // ESPN's name for this tour
        dataPath: 'data/golf/pga.json',
        views: { live: 'golf/live', schedule: 'golf/schedule', course: 'golf/course', stats: 'golf/stats' },
      },
      {
        id: 'eur',
        kind: 'golf',
        name: 'DP World Tour',
        blurb: 'Live scores from the European tour',
        espn: 'eur',
        dataPath: 'data/golf/eur.json',
        views: { live: 'golf/live', schedule: 'golf/schedule', course: 'golf/course', stats: 'golf/stats' },
      },
    ],
  },
];
