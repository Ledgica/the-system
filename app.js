{
const KEY = 'system-v1';
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const TITLES = [[70, 'Monarch of Self'], [50, 'Unyielding'], [35, 'Gatebreaker'], [20, 'Iron Will'], [10, 'Persistent'], [5, 'Early Riser'], [1, 'Awakened']];

let s;
try { s = JSON.parse(localStorage.getItem(KEY)); } catch { s = null; }
if (!s) s = newState();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };

// Popups queue so a penalty and a level-up on the same open both show
const queue = [];
const notify = (head, text, warn) => { queue.push({ head, text, warn }); if ($('pop').hidden) next(); };
function next() {
  const n = queue.shift();
  if (!n) { $('pop').hidden = true; return; }
  $('popHead').textContent = n.head; $('popHead').className = 'head' + (n.warn ? ' warn' : '');
  $('popText').innerHTML = n.text; $('pop').hidden = false;
}
$('popOk').onclick = next;

function checkLevel() {
  const { lvl, rank } = levelInfo(totalXP(s));
  const prev = s.lastLevel || 1;
  if (lvl > prev) notify('LEVEL UP!', `You have reached <b>Level ${lvl}</b>.<br>Rank: <b>${rank}</b>`);
  if (lvl < prev) notify('LEVEL DOWN', `Penalties dropped you to Level ${lvl}. Complete your Daily Quest.`, true);
  s.lastLevel = lvl;
}

function render() {
  const today = dayKey();
  const xp = totalXP(s), L = levelInfo(xp), st = stats(s);
  $('rank').textContent = L.rank;
  $('lvl').textContent = L.lvl;
  $('pname').textContent = s.name;
  $('title').textContent = TITLES.find(([m]) => L.lvl >= m)[1];
  $('streak').textContent = streak(s);
  $('xpbar').style.width = (L.into / L.need * 100) + '%';
  $('xptext').textContent = `${L.into} / ${L.need}  ·  total ${xp}`;
  $('stats').innerHTML = STATS.map(k => `<div class="stat"><span><span class="tag">${k}</span> <span class="sub">${STAT_NAMES[k]}</span></span><b>${st[k]}</b></div>`).join('');

  const longest = longestRun(s), total = s.runs.reduce((a, r) => a + r.km, 0);
  const pct = Math.min(100, Math.round(longest / HALF * 100));
  $('mqpct').textContent = pct + '%';
  $('mqbar').style.width = pct + '%';
  $('mqtext').textContent = longest >= HALF ? 'Half marathon distance conquered. Now race it.' : `Longest run ${longest} km of ${HALF} km. Next gate: ${DUNGEONS.find(d => longest < d.km).name}.`;

  const done = s.days[today] || {};
  $('qlist').innerHTML = s.quests.map(q => `<button class="quest${done[q.id] ? ' done' : ''}" data-q="${esc(q.id)}" aria-pressed="${!!done[q.id]}"><span class="box"></span><span class="qn">${esc(q.name)}</span><span class="qx">${esc(q.stat)} +${q.xp}</span></button>`).join('');
  const n = Object.keys(done).length;
  $('qprog').textContent = n >= s.quests.length ? 'DAILY QUEST COMPLETE' : `${n} / ${s.quests.length} complete`;
  const mid = new Date(); mid.setHours(24, 0, 0, 0);
  const left = mid - new Date();
  $('qtime').textContent = `Resets in ${Math.floor(left / 36e5)}h ${Math.floor(left % 36e5 / 6e4)}m`;

  $('longest').innerHTML = `${longest}<small class="sub"> km</small>`;
  $('totalkm').innerHTML = `${Math.round(total * 10) / 10}<small class="sub"> km</small>`;
  const nextGate = DUNGEONS.find(d => longest < d.km);
  $('gates').innerHTML = DUNGEONS.map(d => `<div class="gate ${longest >= d.km ? 'clear' : d === nextGate ? 'next' : ''}"><span class="g">${d.rank}</span><span>${d.name}</span><span class="sub">${longest >= d.km ? 'CLEARED' : d.km + ' km'}</span></div>`).join('');
  $('runlog').innerHTML = s.runs.slice().reverse().slice(0, 30).map((r, i) => `<li><span>${esc(r.date)}</span><span>${r.km} km · +${Math.round(r.km * 10)} EXP <button class="del" data-run="${s.runs.length - 1 - i}" aria-label="Delete run">×</button></span></li>`).join('') || '<li>No runs logged yet.</li>';

  $('penlog').innerHTML = s.penalties.slice().reverse().slice(0, 30).map(p => `<li><span>${esc(p.date)}</span><span class="warn">−${p.xp} EXP (${p.missed} missed)</span></li>`).join('') || '<li>No penalties. Keep it that way.</li>';
}

function renderEdit() {
  $('nameIn').value = s.name;
  $('qedit').innerHTML = s.quests.map((q, i) => `<div class="qedit"><input data-i="${i}" data-f="name" value="${esc(q.name)}" aria-label="Quest name"><select data-i="${i}" data-f="stat" aria-label="Stat">${STATS.map(k => `<option${k === q.stat ? ' selected' : ''}>${k}</option>`).join('')}</select><input data-i="${i}" data-f="xp" type="number" inputmode="numeric" min="1" max="200" value="${q.xp}" aria-label="EXP"><button class="del" data-delq="${i}" aria-label="Delete quest">×</button></div>`).join('');
  $('backup').value = JSON.stringify(s);
}

// Events
document.querySelector('nav').onclick = e => {
  const t = e.target.dataset.tab; if (!t) return;
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', b === e.target));
  document.querySelectorAll('main section').forEach(sec => sec.hidden = sec.id !== t);
  if (t === 'system') renderEdit();
  scrollTo(0, 0);
};

$('qlist').onclick = e => {
  const b = e.target.closest('[data-q]'); if (!b) return;
  const q = s.quests.find(x => x.id === b.dataset.q);
  const before = Object.keys(s.days[dayKey()] || {}).length;
  toggleQuest(s, q);
  const after = Object.keys(s.days[dayKey()] || {}).length;
  if (after === s.quests.length && before < after) notify('QUEST COMPLETE', 'Daily Quest complete.<br>Reward: <b>EXP</b> and <b>stat growth</b>. Penalty avoided.');
  checkLevel(); save(); render();
};

$('runform').onsubmit = e => {
  e.preventDefault();
  const km = Math.round(parseFloat($('km').value) * 100) / 100;
  if (!(km > 0 && km <= 100)) return;
  const prevLong = longestRun(s);
  s.runs.push({ date: dayKey(), km });
  const cleared = DUNGEONS.filter(d => prevLong < d.km && km >= d.km);
  cleared.forEach(d => notify('GATE CLEARED', `<b>${d.name}</b> (${d.rank}-rank) cleared.<br>You ran ${km} km.`));
  $('km').value = '';
  checkLevel(); save(); render();
};

$('runlog').onclick = e => {
  const i = e.target.dataset.run; if (i == null) return;
  s.runs.splice(+i, 1); checkLevel(); save(); render();
};

$('nameIn').onchange = () => { s.name = $('nameIn').value.trim() || 'Player'; save(); render(); };
$('qedit').oninput = e => {
  const { i, f } = e.target.dataset; if (i == null) return;
  const q = s.quests[i];
  if (f === 'xp') { const v = parseInt(e.target.value, 10); if (v > 0 && v <= 200) q.xp = v; }
  else q[f] = f === 'name' ? (e.target.value || 'Quest') : e.target.value;
  save(); render();
};
$('qedit').onclick = e => {
  const i = e.target.dataset.delq; if (i == null) return;
  s.quests.splice(+i, 1); save(); renderEdit(); render();
};
$('addq').onclick = () => { s.quests.push({ id: 'q' + Date.now(), name: 'New quest', stat: 'SEN', xp: 15 }); save(); renderEdit(); render(); };

$('copy').onclick = async () => {
  $('backup').value = JSON.stringify(s); $('backup').select();
  try { await navigator.clipboard.writeText($('backup').value); $('copy').textContent = 'COPIED'; }
  catch { $('copy').textContent = 'SELECTED — COPY IT'; }
};
$('restore').onclick = () => {
  try {
    const d = JSON.parse($('backup').value);
    if (!Array.isArray(d.quests) || typeof d.days !== 'object' || !Array.isArray(d.runs)) throw 0;
    s = d; save(); renderEdit(); render(); notify('SYSTEM', 'Data restored.');
  } catch { notify('ERROR', 'That backup code is not valid. Nothing was changed.', true); }
};

// Day rollover: on open, when returning to the app, and every minute for the reset timer
function tick() {
  const pens = settle(s);
  pens.forEach(p => notify('PENALTY', `Daily Quest for ${esc(p.date)} was not completed.<br><b class="warn">−${p.xp} EXP</b>`, true));
  checkLevel(); save(); render();
}
document.addEventListener('visibilitychange', () => document.hidden || tick());
setInterval(tick, 60000);
tick();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
