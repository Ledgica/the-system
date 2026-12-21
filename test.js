// Run: node test.js
const assert = require('assert');
const c = require('./core.js');

assert.deepStrictEqual(c.levelInfo(0), { lvl: 1, into: 0, need: 100, rank: 'Seed' });
assert.strictEqual(c.levelInfo(219).lvl, 2);
assert.strictEqual(c.levelInfo(220).lvl, 3);
assert.strictEqual(c.weekKey('2027-01-03'), '2026-12-28'); // Sunday -> Monday
assert.strictEqual(c.weekKey('2027-01-04'), '2027-01-04');

const s = c.newState('2027-01-01');
const q = s.quests[0];
c.toggleQuest(s, q, '2027-01-01');
assert.strictEqual(c.totalXP(s), 30);
c.toggleQuest(s, q, '2027-01-01'); // undo
assert.strictEqual(c.totalXP(s), 0);
assert.deepStrictEqual(s.days, {});

// Full clear adds the bonus; untick removes it
s.quests.forEach(x => c.toggleQuest(s, x, '2027-01-01'));
assert.strictEqual(c.totalXP(s), 105 + 20);
assert.strictEqual(c.streak(s, '2027-01-01'), 1);
assert.strictEqual(c.gold(s), Math.floor(125 / 4));

// Miss Jan 2 and 3, open Jan 4: two penalties and a Penalty Zone
const p = c.settle(s, '2027-01-04');
assert.deepStrictEqual(p.map(x => x.date), ['2027-01-02', '2027-01-03']);
assert.strictEqual(c.settle(s, '2027-01-04').length, 0); // idempotent
assert.strictEqual(c.totalXP(s), 25);
assert.strictEqual(c.gold(s), Math.floor(125 / 4)); // penalties do not cost gold
assert.strictEqual(s.pq.xp, 100);
assert.strictEqual(c.clearPZ(s, '2027-01-04'), 50);
assert.strictEqual(c.clearPZ(s, '2027-01-04'), 0); // only once
assert.strictEqual(c.totalXP(s), 75);

// Penalty Zone expires next day; rest day blocks penalty and keeps streak
c.settle(s, '2027-01-05');
assert.strictEqual(s.pq.date, '2027-01-05'); // Jan 4 missed -> new PZ for Jan 5
s.rest.push('2027-01-05');
c.settle(s, '2027-01-06');
assert.ok(!s.penalties.some(x => x.date === '2027-01-05'));
assert.strictEqual(s.pq, null);

// Runs, gates, boss
const r = c.newState('2027-01-04');
c.addRun(r, 30, '2027-01-04');
assert.strictEqual(c.longestRun(r), 30);
let b = c.boss(r, '2027-01-06');
assert.strictEqual(b.dmg, 450);
assert.strictEqual(c.checkBoss(r, '2027-01-06'), null);
c.addRun(r, 10, '2027-01-07');
assert.ok(c.checkBoss(r, '2027-01-07'));
assert.strictEqual(r.inv.rest, 1);
assert.strictEqual(c.checkBoss(r, '2027-01-07'), null); // claimed once
assert.ok(c.ACH.find(a => a.id === 'boss1').test(r));

// Stat points and migration of an old save
assert.strictEqual(c.freePoints(r), (c.levelInfo(c.totalXP(r)).lvl - 1) * 3);
const old = { name: 'Player', quests: c.newState().quests, days: { '2026-12-21': { q1: [30, 'AGI'], q2: [25, 'STR'], q3: [20, 'INT'], q4: [15, 'SEN'], q5: [15, 'VIT'] } }, runs: [{ date: '2026-12-21', km: 5 }], penalties: [], start: '2026-12-21', lastSeen: '2026-12-21' };
const m = c.migrate(old);
assert.ok(m.days['2026-12-21']._bonus);
assert.strictEqual(c.totalXP(m), 105 + 20 + 50);
assert.deepStrictEqual(m.inv, { rest: 0 });

// Plan
const pl = c.newState('2027-01-01'); pl.raceDate = '2027-10-17';
assert.strictEqual(c.plan(pl, '2027-01-04').phase, 'Base building');
assert.strictEqual(c.plan(pl, '2027-10-14').phase, 'Race week');
assert.strictEqual(c.plan(pl, '2027-06-28').phase, 'Build week 1 of 16');
assert.strictEqual(c.plan(pl, '2027-10-18').phase, 'Race complete');
console.log('all tests passed');
