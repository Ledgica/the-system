// Run: node test.js
const assert = require('assert');
const c = require('./core.js');

assert.deepStrictEqual(c.levelInfo(0), { lvl: 1, into: 0, need: 100, rank: 'E' });
assert.strictEqual(c.levelInfo(100).lvl, 2);
assert.strictEqual(c.levelInfo(219).lvl, 2); // 100 + 120 = 220 for level 3
assert.strictEqual(c.levelInfo(220).lvl, 3);

const s = c.newState('2027-01-01');
const q = s.quests[0];
c.toggleQuest(s, q, '2027-01-01');
assert.strictEqual(c.totalXP(s), 30);
c.toggleQuest(s, q, '2027-01-01'); // undo
assert.strictEqual(c.totalXP(s), 0);
assert.deepStrictEqual(s.days, {});

// Complete all on Jan 1, nothing Jan 2, open Jan 4 -> penalties for Jan 2 and 3 only
s.quests.forEach(x => c.toggleQuest(s, x, '2027-01-01'));
assert.strictEqual(c.streak(s, '2027-01-01'), 1);
const p = c.settle(s, '2027-01-04');
assert.deepStrictEqual(p.map(x => x.date), ['2027-01-02', '2027-01-03']);
assert.strictEqual(p[0].xp, 50);
assert.strictEqual(c.settle(s, '2027-01-04').length, 0); // idempotent
assert.strictEqual(c.totalXP(s), 5); // 105 earned - 100 penalty
assert.strictEqual(c.streak(s, '2027-01-04'), 0);

s.runs.push({ date: '2027-01-04', km: 6.5 });
assert.strictEqual(c.totalXP(s), 70);
assert.strictEqual(c.longestRun(s), 6.5);
assert.strictEqual(c.stats(s).AGI, 10 + Math.floor((30 + 65) / 30));
console.log('all tests passed');
