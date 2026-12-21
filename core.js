// Pure game logic. XP is always derived from the logs, so undoing a quest never drifts.
const STATS = ['STR', 'AGI', 'VIT', 'INT', 'SEN'];
const STAT_NAMES = { STR: 'Strength', AGI: 'Agility', VIT: 'Vitality', INT: 'Intelligence', SEN: 'Sense' };
const RANKS = [[70, 'S'], [50, 'A'], [35, 'B'], [20, 'C'], [10, 'D'], [1, 'E']];
const PENALTY_PER_QUEST = 10;
const RUN_XP_PER_KM = 10;
const HALF = 21.1;
const DUNGEONS = [
  { km: 5, name: '5K Gate', rank: 'E' },
  { km: 10, name: '10K Gate', rank: 'D' },
  { km: 15, name: '15K Gate', rank: 'C' },
  { km: 18, name: '18K Gate', rank: 'B' },
  { km: HALF, name: 'Half Marathon', rank: 'S' },
];

const DEFAULT_QUESTS = [
  { id: 'q1', name: 'Run or training session (as per plan)', stat: 'AGI', xp: 30 },
  { id: 'q2', name: '50 push-ups · 50 squats · 50 sit-ups', stat: 'STR', xp: 25 },
  { id: 'q3', name: 'Read 20 pages', stat: 'INT', xp: 20 },
  { id: 'q4', name: 'Meditate 10 min or journal', stat: 'SEN', xp: 15 },
  { id: 'q5', name: 'In bed by 11 pm, no phone first hour awake', stat: 'VIT', xp: 15 },
];

const dayKey = (d = new Date()) => d.toLocaleDateString('en-CA'); // local YYYY-MM-DD
const addDays = (key, n) => { const d = new Date(key + 'T12:00:00'); d.setDate(d.getDate() + n); return dayKey(d); };

function newState(today = dayKey()) {
  return { name: 'Player', quests: DEFAULT_QUESTS.map(q => ({ ...q })), days: {}, runs: [], penalties: [], start: today, lastSeen: today };
}

// XP needed to go from level n to n+1
const need = n => 100 + 20 * (n - 1);

function totalXP(s) {
  let xp = 0;
  for (const d of Object.values(s.days)) for (const [qxp] of Object.values(d)) xp += qxp;
  for (const r of s.runs) xp += Math.round(r.km * RUN_XP_PER_KM);
  for (const p of s.penalties) xp -= p.xp;
  return Math.max(0, xp);
}

function levelInfo(xp) {
  let lvl = 1;
  while (xp >= need(lvl)) { xp -= need(lvl); lvl++; }
  return { lvl, into: xp, need: need(lvl), rank: RANKS.find(([min]) => lvl >= min)[1] };
}

function stats(s) {
  const pts = Object.fromEntries(STATS.map(k => [k, 0]));
  for (const d of Object.values(s.days)) for (const [qxp, stat] of Object.values(d)) pts[stat] += qxp;
  for (const r of s.runs) pts.AGI += r.km * RUN_XP_PER_KM;
  return Object.fromEntries(STATS.map(k => [k, 10 + Math.floor(pts[k] / 30)]));
}

// Called on open: every unfinished day between lastSeen and yesterday costs XP. Returns new penalties.
function settle(s, today = dayKey()) {
  const added = [];
  for (let d = s.lastSeen; d < today; d = addDays(d, 1)) {
    if (d < s.start || s.penalties.some(p => p.date === d)) continue;
    const done = Object.keys(s.days[d] || {}).length;
    const missed = Math.max(0, s.quests.length - done);
    if (missed) { const p = { date: d, xp: missed * PENALTY_PER_QUEST, missed }; s.penalties.push(p); added.push(p); }
  }
  s.lastSeen = today;
  return added;
}

function toggleQuest(s, q, today = dayKey()) {
  const d = s.days[today] || (s.days[today] = {});
  if (d[q.id]) delete d[q.id]; else d[q.id] = [q.xp, q.stat];
  if (!Object.keys(d).length) delete s.days[today];
}

function streak(s, today = dayKey()) {
  const full = d => Object.keys(s.days[d] || {}).length >= s.quests.length;
  let n = 0, d = full(today) ? today : addDays(today, -1);
  while (full(d)) { n++; d = addDays(d, -1); }
  return n;
}

const longestRun = s => s.runs.reduce((m, r) => Math.max(m, r.km), 0);

if (typeof module !== 'undefined') module.exports = { need, totalXP, levelInfo, stats, settle, toggleQuest, streak, newState, addDays, longestRun };
