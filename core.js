// Pure game logic for Evergreen. XP and gold are derived from logs, so undoing anything never drifts.
const STATS = ['STR', 'AGI', 'VIT', 'INT', 'SEN'];
const STAT_NAMES = { STR: 'Strength', AGI: 'Endurance', VIT: 'Recovery', INT: 'Mind', SEN: 'Calm' };
const RANKS = [[70, 'Ancient Oak'], [50, 'Oak'], [35, 'Tree'], [20, 'Sapling'], [10, 'Sprout'], [1, 'Seed']]; // growth stages
const PENALTY_PER_QUEST = 10, RUN_XP_PER_KM = 10, HALF = 21.1, CLEAR_BONUS = 20, POINTS_PER_LEVEL = 3, BOSS_DMG_PER_KM = 15, GOLD_RATE = 4;
const DUNGEONS = [
  { km: 5, name: '5 km run' }, { km: 10, name: '10 km run' }, { km: 15, name: '15 km run' },
  { km: 18, name: '18 km run' }, { km: HALF, name: 'Half marathon' },
];
const SKILLS = [
  { lv: 3, id: 'sprint', name: 'Light feet', desc: 'Runs earn 20% more XP' },
  { lv: 6, id: 'iron', name: 'Forgiving', desc: 'Missed-day penalties halved' },
  { lv: 10, id: 'learner', name: 'Momentum', desc: 'All-habits bonus doubled' },
  { lv: 15, id: 'bloodlust', name: 'Focus', desc: 'Weekly challenge progress +25%' },
  { lv: 20, id: 'wind', name: 'Second wind', desc: 'Catch-up task restores all lost XP' },
  { lv: 30, id: 'domain', name: 'Deep roots', desc: 'All habit XP +10%' },
];
const BOSSES = ['Steady start', 'Find the rhythm', 'Hold the line', 'Build momentum', 'Go a little further', 'Keep the fire', 'Stay the course', 'Finish strong'];
const PZ_TASKS = ['Run 3 km or 30 min cardio', '100 burpees (any sets)', 'Plank 5 minutes total', 'Cold shower + 20 min tidy-up', 'No social media until bedtime', 'Walk 8,000 extra steps'];
const PLAN = [6, 7, 8, 6, 9, 10, 11, 8, 12, 13, 14, 10, 16, 18, 12, HALF]; // long run per week, 16-week build to race
const DEFAULT_QUESTS = [
  { id: 'q1', name: 'Run or training session (as per plan)', stat: 'AGI', xp: 30 },
  { id: 'q2', name: '50 push-ups · 50 squats · 50 sit-ups', stat: 'STR', xp: 25 },
  { id: 'q3', name: 'Read 20 pages', stat: 'INT', xp: 20 },
  { id: 'q4', name: 'Meditate 10 min or journal', stat: 'SEN', xp: 15 },
  { id: 'q5', name: 'In bed by 11 pm, no phone first hour awake', stat: 'VIT', xp: 15 },
];
const DEFAULT_SHOP = [
  { id: 's1', name: 'Favourite meal / cheat meal', g: 150 },
  { id: 's2', name: 'Movie or gaming night', g: 200 },
  { id: 's3', name: 'Lazy morning (sleep in)', g: 250 },
  { id: 's4', name: 'New book', g: 400 },
  { id: 's5', name: 'New running gear', g: 2000 },
];
const REST_PASS_PRICE = 300;

const dayKey = (d = new Date()) => d.toLocaleDateString('en-CA'); // local YYYY-MM-DD
const addDays = (key, n) => { const d = new Date(key + 'T12:00:00'); d.setDate(d.getDate() + n); return dayKey(d); };
const weekKey = key => { const d = new Date(key + 'T12:00:00'); return addDays(key, -((d.getDay() + 6) % 7)); }; // Monday
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);

function newState(today = dayKey()) {
  return {
    name: 'Player', quests: DEFAULT_QUESTS.map(q => ({ ...q })), days: {}, runs: [], penalties: [], start: today, lastSeen: today,
    alloc: {}, spent: [], inv: { rest: 0 }, shop: DEFAULT_SHOP.map(x => ({ ...x })), rest: [], pq: null, recovered: [], bosses: {},
    title: '', sound: true, raceDate: '2027-10-17', seenAch: [], lastLevel: 1,
  };
}

// Old saves keep working: fill new fields, mark old full days with the clear bonus
function migrate(s, today = dayKey()) {
  s = Object.assign(newState(s.start || today), s);
  for (const d of Object.values(s.days)) if (!d._bonus && s.quests.every(q => d[q.id])) d._bonus = [CLEAR_BONUS, '-'];
  return s;
}

const need = n => 100 + 20 * (n - 1);
const runXP = r => r.xp ?? Math.round(r.km * RUN_XP_PER_KM);

function xpByDate(s) {
  const m = {}, add = (d, x) => (m[d] = (m[d] || 0) + x);
  for (const [d, day] of Object.entries(s.days)) for (const [x] of Object.values(day)) add(d, x);
  for (const r of s.runs) add(r.date, runXP(r));
  for (const b of Object.values(s.bosses)) add(b.date, b.xp);
  for (const r of s.recovered) add(r.date, r.xp);
  for (const p of s.penalties) add(p.date, -p.xp);
  return m;
}
const totalXP = s => Math.max(0, Object.values(xpByDate(s)).reduce((a, b) => a + b, 0));

function levelInfo(xp) {
  let lvl = 1;
  while (xp >= need(lvl)) { xp -= need(lvl); lvl++; }
  return { lvl, into: xp, need: need(lvl), rank: RANKS.find(([min]) => lvl >= min)[1] };
}
const level = s => levelInfo(totalXP(s)).lvl;
const has = (s, id) => level(s) >= SKILLS.find(k => k.id === id).lv;

function gold(s) {
  const earned = totalXP(s) + s.penalties.reduce((a, p) => a + p.xp, 0); // penalties cost EXP, not gold
  return Math.floor(earned / GOLD_RATE) + Object.values(s.bosses).reduce((a, b) => a + b.gold, 0) - s.spent.reduce((a, x) => a + x.g, 0);
}

const freePoints = s => (level(s) - 1) * POINTS_PER_LEVEL - Object.values(s.alloc).reduce((a, b) => a + b, 0);

function stats(s) {
  const pts = Object.fromEntries(STATS.map(k => [k, 0]));
  for (const d of Object.values(s.days)) for (const [x, stat] of Object.values(d)) if (stat in pts) pts[stat] += x;
  for (const r of s.runs) pts.AGI += runXP(r);
  return Object.fromEntries(STATS.map(k => [k, 10 + Math.floor(pts[k] / 30) + (s.alloc[k] || 0)]));
}

const doneCount = (s, d) => s.quests.filter(q => (s.days[d] || {})[q.id]).length;
const isFull = (s, d) => !!(s.days[d] && s.days[d]._bonus) || s.rest.includes(d);

function toggleQuest(s, q, today = dayKey()) {
  const d = s.days[today] || (s.days[today] = {});
  if (d[q.id]) delete d[q.id]; else d[q.id] = [Math.round(q.xp * (has(s, 'domain') ? 1.1 : 1)), q.stat];
  if (s.quests.length && doneCount(s, today) >= s.quests.length) d._bonus = d._bonus || [CLEAR_BONUS * (has(s, 'learner') ? 2 : 1), '-'];
  else delete d._bonus;
  if (!Object.keys(d).length) delete s.days[today];
}

function addRun(s, km, today = dayKey()) {
  s.runs.push({ date: today, km, xp: Math.round(km * RUN_XP_PER_KM * (has(s, 'sprint') ? 1.2 : 1)) });
}

// On open: unfinished past days cost EXP and open a Penalty Zone for today. Returns new penalties.
function settle(s, today = dayKey()) {
  if (s.pq && s.pq.date < today) s.pq = null; // unfinished Penalty Zone expires
  const added = [];
  for (let d = s.lastSeen; d < today; d = addDays(d, 1)) {
    if (d < s.start || s.rest.includes(d) || s.penalties.some(p => p.date === d)) continue;
    const missed = Math.max(0, s.quests.length - doneCount(s, d));
    if (missed) {
      const p = { date: d, xp: Math.round(missed * PENALTY_PER_QUEST * (has(s, 'iron') ? 0.5 : 1)), missed };
      s.penalties.push(p); added.push(p);
    }
  }
  if (added.length) {
    const h = [...today].reduce((a, c) => a + c.charCodeAt(0), 0);
    s.pq = { date: today, task: PZ_TASKS[h % PZ_TASKS.length], xp: added.reduce((a, p) => a + p.xp, 0), done: false };
  }
  s.lastSeen = today;
  return added;
}

function clearPZ(s, today = dayKey()) {
  if (!s.pq || s.pq.done || s.pq.date !== today) return 0;
  const xp = Math.round(s.pq.xp * (has(s, 'wind') ? 1 : 0.5));
  s.pq.done = true;
  s.recovered.push({ date: today, xp });
  return xp;
}

function boss(s, today = dayKey()) {
  const wk = weekKey(today), idx = Math.max(0, Math.round(daysBetween(weekKey(s.start), wk) / 7));
  const end = addDays(wk, 7);
  let dmg = 0;
  for (const [d, day] of Object.entries(s.days)) if (d >= wk && d < end) for (const [k, [x]] of Object.entries(day)) if (k !== '_bonus') dmg += x;
  for (const r of s.runs) if (r.date >= wk && r.date < end) dmg += r.km * BOSS_DMG_PER_KM;
  dmg = Math.round(dmg * (has(s, 'bloodlust') ? 1.25 : 1));
  return { wk, name: BOSSES[idx % BOSSES.length], idx, hp: Math.min(1200, 600 + 40 * idx), dmg, defeated: s.bosses[wk] };
}

// Returns the boss if this call defeated it
function checkBoss(s, today = dayKey()) {
  const b = boss(s, today);
  if (b.defeated || b.dmg < b.hp) return null;
  s.bosses[b.wk] = { date: today, xp: 150 + 10 * b.idx, gold: 100, name: b.name };
  s.inv.rest = (s.inv.rest || 0) + 1;
  return b;
}

function streak(s, today = dayKey()) {
  let n = 0, d = isFull(s, today) ? today : addDays(today, -1);
  while (isFull(s, d)) { n++; d = addDays(d, -1); }
  return n;
}

function bestStreak(s) {
  const full = [...new Set([...Object.keys(s.days).filter(d => s.days[d]._bonus), ...s.rest])].sort();
  let best = 0, run = 0, prev = null;
  for (const d of full) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}

const longestRun = s => s.runs.reduce((m, r) => Math.max(m, r.km), 0);
const totalKm = s => Math.round(s.runs.reduce((a, r) => a + r.km, 0) * 10) / 10;

const ACH = [
  ['first', 'First step', 'Complete your first habit', s => Object.keys(s.days).length > 0],
  ['full10', 'Consistent', 'Finish all habits on 10 days', s => Object.values(s.days).filter(d => d._bonus).length >= 10],
  ['full100', 'The routine', 'Finish all habits on 100 days', s => Object.values(s.days).filter(d => d._bonus).length >= 100],
  ['streak7', 'Unbroken', '7-day streak', s => bestStreak(s) >= 7],
  ['streak30', 'Relentless', '30-day streak', s => bestStreak(s) >= 30],
  ['streak100', 'Evergreen', '100-day streak', s => bestStreak(s) >= 100],
  ['run5', '5K finisher', 'Run 5 km in one go', s => longestRun(s) >= 5],
  ['run10', '10K finisher', 'Run 10 km in one go', s => longestRun(s) >= 10],
  ['half', 'Half marathoner', 'Run 21.1 km in one go', s => longestRun(s) >= HALF],
  ['km100', '100 km club', 'Run 100 km in total', s => totalKm(s) >= 100],
  ['km500', 'The long road', 'Run 500 km in total', s => totalKm(s) >= 500],
  ['read50', 'Bookworm', 'Complete Mind habits 50 times', s => Object.values(s.days).reduce((a, d) => a + Object.values(d).filter(e => e[1] === 'INT').length, 0) >= 50],
  ['boss1', 'Challenge met', 'Complete a weekly challenge', s => Object.keys(s.bosses).length >= 1],
  ['boss10', 'Ten strong weeks', 'Complete 10 weekly challenges', s => Object.keys(s.bosses).length >= 10],
  ['pz', 'Bounced back', 'Finish a catch-up task', s => s.recovered.length >= 1],
  ['lv10', 'Level 10', 'Reach level 10', s => level(s) >= 10],
  ['lv25', 'Level 25', 'Reach level 25', s => level(s) >= 25],
  ['lv50', 'Level 50', 'Reach level 50', s => level(s) >= 50],
].map(([id, title, desc, test]) => ({ id, title, desc, test }));

// Half marathon plan: 16-week build ending on race day; base building before that
function plan(s, today = dayKey()) {
  const weeksLeft = Math.floor(daysBetween(weekKey(today), s.raceDate) / 7); // 0 = race is this week
  const wk = weekKey(today), end = addDays(wk, 7), runs = s.runs.filter(r => r.date >= wk && r.date < end);
  const done = { km: Math.round(runs.reduce((a, r) => a + r.km, 0) * 10) / 10, long: runs.reduce((m, r) => Math.max(m, r.km), 0) };
  if (weeksLeft < 0) return { phase: 'Race complete', weeksLeft, long: 0, km: 0, done };
  if (weeksLeft >= PLAN.length) return { phase: 'Base building', weeksLeft, long: 6, km: 15, done };
  const week = PLAN.length - weeksLeft, long = PLAN[week - 1];
  return { phase: week === PLAN.length ? 'Race week' : `Build week ${week} of ${PLAN.length}`, weeksLeft, long, km: Math.round(long * 2.2), done };
}

if (typeof module !== 'undefined') module.exports = {
  need, totalXP, levelInfo, stats, settle, toggleQuest, addRun, streak, bestStreak, newState, migrate, addDays, weekKey, longestRun,
  gold, freePoints, clearPZ, boss, checkBoss, plan, ACH, isFull, xpByDate, has,
};
