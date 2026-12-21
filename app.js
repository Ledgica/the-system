{
const KEY = 'system-v1';
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const TITLES = [[70, 'Monarch of Self'], [50, 'Unyielding'], [35, 'Gatebreaker'], [20, 'Iron Will'], [10, 'Persistent'], [5, 'Early Riser'], [1, 'Awakened']];
const RCOL = { E: '#9fb3cc', D: '#3ee6c4', C: '#58b4ff', B: '#a77bff', A: '#ffcf5a', S: '#ff4d6a' };
const rankOf = l => RANKS.find(([m]) => l >= m)[1];
const JOBS = { E: 'Novice', D: 'Runner', C: 'Striver', B: 'Vanguard', A: 'Champion', S: 'Monarch' };
const fmtDay = d => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;

let s;
try { s = JSON.parse(localStorage.getItem(KEY)); } catch { s = null; }
s = s ? migrate(s) : newState();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };

// ---------- Sound (synthesised, no files). iOS plays it only after a tap and not on silent mode.
let ac;
function tone(notes, type = 'triangle', dur = 0.1, vol = 0.07) {
  if (!s.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    let t = ac.currentTime;
    for (const f of notes) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.6);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur * 1.6);
      t += dur * 0.75;
    }
  } catch {}
}
const SFX = {
  tick: () => tone([880, 1320], 'triangle', 0.07), untick: () => tone([660, 440], 'triangle', 0.07),
  clear: () => tone([523, 659, 784, 1047], 'triangle', 0.12), level: () => tone([392, 523, 659, 784, 1047, 1319, 1568], 'sawtooth', 0.13, 0.045),
  warn: () => tone([233, 175, 233, 175], 'square', 0.16, 0.05), gate: () => tone([330, 494, 659, 988], 'sine', 0.18),
  coin: () => tone([1319, 1976], 'square', 0.06, 0.035), open: () => tone([1200], 'sine', 0.05, 0.03),
};

// ---------- Particles
const cv = $('fx'), cx = cv.getContext('2d');
let P = [], raf = 0;
const spawn = (y) => ({ x: Math.random() * cv.width, y: y ?? Math.random() * cv.height, r: (Math.random() * 1.5 + 0.5) * devicePixelRatio, v: (Math.random() * 0.35 + 0.12) * devicePixelRatio, a: Math.random() * 0.5 + 0.2, w: Math.random() * 6 });
function sizeFx() { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; P = Array.from({ length: 42 }, () => spawn()); }
function frame() {
  cx.clearRect(0, 0, cv.width, cv.height);
  const col = document.body.classList.contains('pz') ? '255,80,100' : '120,190,255';
  for (const p of P) {
    p.y -= p.v; p.w += 0.01;
    if (p.y < -10) Object.assign(p, spawn(cv.height + 10));
    const x = p.x + Math.sin(p.w) * 8 * devicePixelRatio;
    const g = cx.createRadialGradient(x, p.y, 0, x, p.y, p.r * 4);
    g.addColorStop(0, `rgba(${col},${p.a})`); g.addColorStop(1, `rgba(${col},0)`);
    cx.fillStyle = g; cx.fillRect(x - p.r * 4, p.y - p.r * 4, p.r * 8, p.r * 8);
  }
  raf = document.hidden ? 0 : requestAnimationFrame(frame);
}
if (motion) { sizeFx(); addEventListener('resize', sizeFx); frame(); }

// ---------- City skyline
{
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let x = 0, b = '', w = '';
  while (x < 400) {
    const bw = 14 + rnd() * 26, bh = 30 + rnd() * 120;
    b += `<rect x="${x}" y="${200 - bh}" width="${bw}" height="${bh}"/>`;
    if (rnd() > 0.6) b += `<rect x="${x + bw / 2 - 1}" y="${200 - bh - 14}" width="2" height="14"/>`;
    for (let wy = 200 - bh + 8; wy < 196; wy += 9) for (let wx = x + 4; wx < x + bw - 4; wx += 7) if (rnd() > 0.86) w += `<rect x="${wx}" y="${wy}" width="2.5" height="3.5"/>`;
    x += bw + 1;
  }
  const c = $('city'); c.setAttribute('viewBox', '0 0 400 200');
  c.innerHTML = `<defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1630"/><stop offset="1" stop-color="#02040a"/></linearGradient></defs><g fill="url(#cg)" stroke="rgba(88,180,255,.25)" stroke-width=".5">${b}</g><g fill="#7cc4ff" opacity=".55">${w}</g>`;
}

// ---------- Effects
function floatText(text, x, y, cls = '') {
  const el = document.createElement('div');
  el.className = 'float ' + cls; el.textContent = text;
  el.style.left = Math.min(x, innerWidth - 110) + 'px'; el.style.top = y + 'px';
  document.body.appendChild(el); setTimeout(() => el.remove(), 1200);
}

// ---------- Dialog queue: messages, confirms and the level-up scene take turns
const queue = [];
let showing = false;
const notify = (head, text, warn) => push({ head, text, warn });
const ask = (head, text, yes, warn) => push({ head, text, warn, yes });
const push = n => { queue.push(n); if (!showing) next(); };
function next() {
  $('pop').hidden = true; $('lvup').hidden = true;
  const n = queue.shift();
  showing = !!n;
  if (!n) return;
  if (n.lvl) {
    $('lvupText').textContent = `LV. ${n.from}  →  LV. ${n.lvl}`;
    $('lvupSub').innerHTML = n.sub;
    $('lvupRank').textContent = n.rankUp;
    $('lvup').hidden = false; SFX.level(); return;
  }
  $('popHead').textContent = n.head;
  $('pop').querySelector('.win').className = 'win' + (n.warn ? ' red' : '');
  $('popText').innerHTML = n.text;
  $('popNo').hidden = !n.yes;
  $('popOk').textContent = n.yes ? 'CONFIRM' : 'OK';
  $('popOk').onclick = () => { next(); n.yes && n.yes(); };
  $('pop').hidden = false;
  if (n.warn && !n.yes) SFX.warn(); else SFX.open();
}
$('popNo').onclick = next;
$('lvupOk').onclick = next;

// ---------- After every change: raid, level, titles, save, redraw
function checkLevel() {
  const { lvl, rank } = levelInfo(totalXP(s)), prev = s.lastLevel || 1;
  if (lvl > prev) {
    const skills = SKILLS.filter(k => k.lv > prev && k.lv <= lvl).map(k => `<br>Skill unlocked: <b class="ttl">${k.name}</b>`).join('');
    push({ lvl, from: prev, rankUp: rankOf(prev) !== rank ? `RANK UP · ${rankOf(prev)} → ${rank}` : '', sub: `+${(lvl - prev) * POINTS_PER_LEVEL} stat points${skills}` });
  }
  if (lvl < prev) notify('LEVEL DOWN', `Penalties dropped you to <b>Level ${lvl}</b>.<br>Complete your Daily Quest.`, true);
  s.lastLevel = lvl;
}
function checkAch() {
  for (const a of ACH) if (!s.seenAch.includes(a.id) && a.test(s)) {
    s.seenAch.push(a.id);
    notify('TITLE ACQUIRED', `<b class="ttl" style="font-size:20px">「${a.title}」</b><br><span class="sub">${a.desc}</span><br>Equip it in Records.`);
  }
}
function after() {
  const b = checkBoss(s);
  if (b) { SFX.gate(); notify('RAID CLEARED', `<b>${esc(b.name)}</b> has been defeated.<br>Reward: <b>+${s.bosses[b.wk].xp} EXP</b>, <b style="color:var(--gold)">+100 G</b>, <b>1 Rest Pass</b>`); }
  checkLevel(); checkAch(); save(); render();
}

// ---------- Render
function render() {
  const today = dayKey(), xp = totalXP(s), L = levelInfo(xp), st = stats(s), g = gold(s), fp = freePoints(s);
  const equipped = ACH.find(a => a.id === s.title && a.test(s));
  $('goldTop').textContent = g + ' G';
  $('rank').textContent = L.rank;
  document.body.style.setProperty('--rk', RCOL[L.rank]);
  $('lvl').textContent = L.lvl;
  $('pname').textContent = s.name;
  $('title').textContent = equipped ? equipped.title : TITLES.find(([m]) => L.lvl >= m)[1];
  $('job').textContent = JOBS[L.rank];
  $('streak').textContent = streak(s);
  $('xpbar').style.width = (L.into / L.need * 100) + '%';
  $('xptext').textContent = `${L.into} / ${L.need}  ·  total ${xp}`;
  $('pts').textContent = fp > 0 ? `AVAILABLE POINTS: ${fp}` : '';
  $('radar').innerHTML = radar(st);
  $('stats').innerHTML = STATS.map(k => `<div class="stat"><span><span class="tag">${k}</span><br><span class="sub">${STAT_NAMES[k]}</span></span><b>${st[k]}</b>${fp > 0 ? `<button class="plus" data-stat="${k}" aria-label="Add point to ${STAT_NAMES[k]}">+</button>` : '<span></span>'}</div>`).join('');
  $('skills').innerHTML = SKILLS.map(k => `<div class="skill${L.lvl >= k.lv ? '' : ' lock'}"><span class="ic"><span>${k.lv}</span></span><span><b>${k.name}</b>${L.lvl >= k.lv ? '' : ` <span class="sub">· Lv ${k.lv}</span>`}<br><span class="sub">${k.desc}</span></span></div>`).join('');

  const longest = longestRun(s), tkm = totalKm(s);
  const pct = Math.min(100, Math.round(longest / HALF * 100));
  $('mqpct').textContent = pct + '%';
  $('mqbar').style.width = pct + '%';
  $('mqtext').textContent = longest >= HALF ? 'Half marathon distance conquered. Now race it.' : `Longest run ${longest} km of ${HALF} km. Next gate: ${DUNGEONS.find(d => longest < d.km).name}.`;

  // Quests
  const pzOn = s.pq && !s.pq.done && s.pq.date === today;
  document.body.classList.toggle('pz', !!pzOn);
  $('pzWin').hidden = !pzOn;
  if (pzOn) { $('pzTask').textContent = s.pq.task; $('pzRec').textContent = Math.round(s.pq.xp * (has(s, 'wind') ? 1 : 0.5)); }
  $('restWin').hidden = !s.rest.includes(today);
  const done = s.days[today] || {};
  $('qlist').innerHTML = s.quests.map(q => `<button class="quest${done[q.id] ? ' done' : ''}" data-q="${esc(q.id)}" aria-pressed="${!!done[q.id]}"><span class="box"></span><span class="qn">${esc(q.name)}</span><span class="qx">${esc(q.stat)} +${q.xp}</span></button>`).join('');
  const n = doneCount(s, today);
  $('qprog').textContent = n >= s.quests.length ? `DAILY QUEST COMPLETE · +${done._bonus ? done._bonus[0] : 0} BONUS` : `${n} / ${s.quests.length} complete · clear all for +${CLEAR_BONUS * (has(s, 'learner') ? 2 : 1)} bonus`;
  document.querySelector('[data-tab=quests]').classList.toggle('alert', !!pzOn || n < s.quests.length);

  const b = boss(s);
  $('bossBox').classList.toggle('dead', !!b.defeated);
  $('bossBox').querySelector('svg').style.filter = `hue-rotate(${-(b.idx % 4) * 22}deg) drop-shadow(0 0 10px var(--red))`;
  $('bossRank').textContent = `RAID BOSS · WEEK ${b.idx + 1}`;
  $('bossName').textContent = b.name;
  $('bossHp').style.width = Math.max(0, 100 - b.dmg / b.hp * 100) + '%';
  $('bossHpText').textContent = b.defeated ? 'DEFEATED' : `HP ${Math.max(0, b.hp - b.dmg)} / ${b.hp}`;
  const dl = daysBetween(today, addDays(b.wk, 7));
  $('bossDays').textContent = b.defeated ? 'Next boss Monday' : `${dl} day${dl > 1 ? 's' : ''} left`;

  // Dungeon
  $('longest').innerHTML = `${longest}<small> km</small>`;
  $('totalkm').innerHTML = `${tkm}<small> km</small>`;
  $('runinfo').textContent = `+${has(s, 'sprint') ? 12 : 10} EXP per km · ${BOSS_DMG_PER_KM} raid damage per km · boosts Agility`;
  const pl = plan(s);
  $('phase').textContent = pl.phase;
  $('weeksLeft').textContent = pl.weeksLeft >= 0 ? `Race ${fmtDay(s.raceDate)} · ${pl.weeksLeft} wk${pl.weeksLeft === 1 ? '' : 's'}` : '';
  $('planLong').textContent = `${pl.done.long} / ${pl.long} km`;
  $('planLongBar').style.width = Math.min(100, pl.long ? pl.done.long / pl.long * 100 : 100) + '%';
  $('planKm').textContent = `${pl.done.km} / ${pl.km} km`;
  $('planKmBar').style.width = Math.min(100, pl.km ? pl.done.km / pl.km * 100 : 100) + '%';
  $('planTip').textContent = pl.phase === 'Base building' ? 'Build your engine: 3 easy runs a week, one of them about 6 km. Keep the pace conversational. The 16-week build starts automatically before race day.'
    : pl.phase === 'Race week' ? 'Race week: two short easy runs, rest the 2 days before, then run your 21.1 km.'
    : pl.phase === 'Race complete' ? 'Race date has passed. Set a new one in Settings.'
    : `This week: one long run of ${pl.long} km at easy pace, the rest spread over 3–4 runs.`;
  const nextGate = DUNGEONS.find(d => longest < d.km);
  $('gates').innerHTML = DUNGEONS.map(d => `<div class="gate ${longest >= d.km ? 'clear' : d === nextGate ? 'next' : ''}"><span class="g">${d.rank}</span><span>${d.name}</span><span class="sub">${longest >= d.km ? 'CLEARED' : d.km + ' km'}</span></div>`).join('');
  const wk = weekKey(today);
  const kmWeeks = Array.from({ length: 10 }, (_, i) => { const w = addDays(wk, (i - 9) * 7), e = addDays(w, 7); return [w, Math.round(s.runs.filter(r => r.date >= w && r.date < e).reduce((a, r) => a + r.km, 0) * 10) / 10]; });
  $('kmChart').innerHTML = chart(kmWeeks);
  $('runlog').innerHTML = s.runs.map((r, i) => [r, i]).reverse().slice(0, 30).map(([r, i]) => `<li><span>${fmtDay(r.date)}</span><span>${r.km} km · +${runXP(r)} EXP <button class="del" data-run="${i}" aria-label="Delete run">×</button></span></li>`).join('') || '<li>No runs logged yet.</li>';

  // Records
  const fulls = Object.values(s.days).filter(d => d._bonus).length;
  $('nums').innerHTML = [[bestStreak(s), 'Best streak'], [fulls, 'Full clears'], [Object.keys(s.bosses).length, 'Bosses defeated'], [s.recovered.length, 'Penalties survived']].map(([v, l]) => `<div><b>${v}</b><span class="sub">${l}</span></div>`).join('');
  const hs = addDays(wk, -17 * 7), pen = new Set(s.penalties.map(p => p.date));
  $('heat').innerHTML = Array.from({ length: 126 }, (_, i) => {
    const d = addDays(hs, i), c = doneCount(s, d) / (s.quests.length || 1);
    const k = d > today ? 'hf' : s.rest.includes(d) ? 'hr' : pen.has(d) ? 'hp' : isFull(s, d) ? 'h3' : c >= 0.5 ? 'h2' : c > 0 ? 'h1' : '';
    return `<i class="${k}${d === today ? ' ht' : ''}" title="${d}"></i>`;
  }).join('');
  const xd = xpByDate(s);
  $('xpChart').innerHTML = chart(Array.from({ length: 8 }, (_, i) => { const w = addDays(wk, (i - 7) * 7); let t = 0; for (let j = 0; j < 7; j++) t += xd[addDays(w, j)] || 0; return [w, t]; }));
  const got = ACH.filter(a => a.test(s));
  $('achCount').textContent = `${got.length} / ${ACH.length} unlocked · tap EQUIP to wear a title`;
  $('ach').innerHTML = ACH.map(a => { const on = a.test(s); return `<div class="ach${on ? '' : ' lock'}${s.title === a.id && on ? ' on' : ''}"><span><b>「${a.title}」</b><br><span class="sub">${a.desc}</span></span>${on ? `<button class="sm ${s.title === a.id ? '' : 'ghost'}" data-equip="${a.id}">${s.title === a.id ? 'EQUIPPED' : 'EQUIP'}</button>` : '<span class="sub">LOCKED</span>'}</div>`; }).join('');

  // Store
  $('goldBig').textContent = g + ' G';
  $('invRest').textContent = s.inv.rest || 0;
  $('useRest').disabled = !(s.inv.rest > 0) || s.rest.includes(today);
  $('buyRest').disabled = g < REST_PASS_PRICE;
  $('shop').innerHTML = s.shop.map(x => `<div class="item"><span><b>${esc(x.name)}</b><br><span class="price">${x.g} G</span></span><button class="sm" data-buy="${esc(x.id)}"${g < x.g ? ' disabled' : ''}>BUY</button></div>`).join('') || '<p class="sub">No rewards yet. Add some in Settings.</p>';
  $('spentlog').innerHTML = s.spent.map((x, i) => [x, i]).reverse().slice(0, 30).map(([x, i]) => `<li><span>${fmtDay(x.date)} · ${esc(x.name)}</span><span class="price">−${x.g} G${x.rest ? '' : ` <button class="del" data-refund="${i}" aria-label="Refund">×</button>`}</span></li>`).join('') || '<li>Nothing redeemed yet.</li>';

  $('penlog').innerHTML = s.penalties.slice().reverse().slice(0, 30).map(p => `<li><span>${fmtDay(p.date)}</span><span class="warn">−${p.xp} EXP (${p.missed} missed)</span></li>`).join('') || '<li>No penalties. Keep it that way.</li>';
  timers();
}

function timers() {
  const mid = new Date(); mid.setHours(24, 0, 0, 0);
  const left = mid - new Date(), hh = Math.floor(left / 36e5), mm = Math.floor(left % 36e5 / 6e4), ss = Math.floor(left % 6e4 / 1e3);
  $('qtime').textContent = `Resets in ${hh}h ${mm}m`;
  $('pzTime').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function radar(st) {
  const max = Math.max(20, ...STATS.map(k => st[k])) * 1.1, R = 82;
  const pt = (i, r) => { const a = (-90 + i * 72) * Math.PI / 180; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const ring = f => STATS.map((_, i) => pt(i, R * f).join(',')).join(' ');
  const poly = STATS.map((k, i) => pt(i, R * st[k] / max).join(',')).join(' ');
  return `<defs><radialGradient id="rf"><stop offset="0" stop-color="#58b4ff" stop-opacity=".15"/><stop offset="1" stop-color="#58b4ff" stop-opacity=".55"/></radialGradient></defs>`
    + [1, 0.75, 0.5, 0.25].map(f => `<polygon points="${ring(f)}" fill="none" stroke="rgba(120,195,255,${f === 1 ? 0.6 : 0.2})"/>`).join('')
    + STATS.map((_, i) => `<line x1="0" y1="0" x2="${pt(i, R)[0]}" y2="${pt(i, R)[1]}" stroke="rgba(120,195,255,.2)"/>`).join('')
    + `<polygon points="${poly}" fill="url(#rf)" stroke="#9fd4ff" stroke-width="2" style="filter:drop-shadow(0 0 6px #58b4ff)"/>`
    + STATS.map((k, i) => { const [x, y] = pt(i, R * st[k] / max); return `<circle cx="${x}" cy="${y}" r="3.5" fill="#fff"/>`; }).join('')
    + STATS.map((k, i) => { const [x, y] = pt(i, R + 20); return `<text x="${x}" y="${y - 4}" text-anchor="middle">${k}</text><text class="val" x="${x}" y="${y + 12}" text-anchor="middle">${st[k]}</text>`; }).join('');
}

function chart(rows) {
  const max = Math.max(1, ...rows.map(([, v]) => Math.abs(v)));
  return rows.map(([w, v]) => `<div><b>${v || ''}</b><i class="${v < 0 ? 'neg' : ''}" style="height:${Math.abs(v) / max * 100}%"></i><span>${new Date(w + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'numeric' })}</span></div>`).join('');
}

function renderEdit() {
  $('nameIn').value = s.name;
  $('raceIn').value = s.raceDate;
  $('soundIn').checked = s.sound;
  $('qedit').innerHTML = s.quests.map((q, i) => `<div class="qedit"><input data-i="${i}" data-f="name" value="${esc(q.name)}" aria-label="Quest name"><select data-i="${i}" data-f="stat" aria-label="Stat">${STATS.map(k => `<option${k === q.stat ? ' selected' : ''}>${k}</option>`).join('')}</select><input data-i="${i}" data-f="xp" type="number" inputmode="numeric" min="1" max="200" value="${q.xp}" aria-label="EXP"><button class="del" data-delq="${i}" aria-label="Delete quest">×</button></div>`).join('');
  $('sedit').innerHTML = s.shop.map((x, i) => `<div class="sedit"><input data-i="${i}" data-f="name" value="${esc(x.name)}" aria-label="Reward name"><input data-i="${i}" data-f="g" type="number" inputmode="numeric" min="1" max="99999" value="${x.g}" aria-label="Price in gold"><button class="del" data-dels="${i}" aria-label="Delete reward">×</button></div>`).join('');
  $('backup').value = JSON.stringify(s);
}

// ---------- Events
function show(tab) {
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === tab));
  document.querySelectorAll('main section').forEach(sec => sec.hidden = sec.id !== tab);
  if (tab === 'system') renderEdit();
  SFX.open(); scrollTo(0, 0);
}
document.querySelector('nav').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); };
$('gear').onclick = () => show('system');

$('stats').onclick = e => {
  const k = e.target.dataset.stat; if (!k || freePoints(s) <= 0) return;
  s.alloc[k] = (s.alloc[k] || 0) + 1; SFX.tick();
  floatText(`+1 ${k}`, e.clientX - 20, e.clientY - 30);
  save(); render();
};

$('qlist').onclick = e => {
  const btn = e.target.closest('[data-q]'); if (!btn) return;
  const q = s.quests.find(x => x.id === btn.dataset.q), today = dayKey();
  const was = !!(s.days[today] || {})[q.id], hadBonus = !!(s.days[today] || {})._bonus;
  toggleQuest(s, q);
  const day = s.days[today] || {};
  if (!was) { SFX.tick(); floatText(`+${day[q.id][0]} EXP`, e.clientX - 30, e.clientY - 30); } else { SFX.untick(); floatText('UNDONE', e.clientX - 30, e.clientY - 30, 'neg'); }
  if (day._bonus && !hadBonus) { SFX.clear(); notify('QUEST COMPLETE', `Daily Quest complete.<br>Clear bonus <b>+${day._bonus[0]} EXP</b>. Penalty avoided.`); }
  after();
};

$('pzDone').onclick = () => ask('PENALTY ZONE', `Did you really complete:<br><b>${esc(s.pq.task)}</b>?`, () => {
  const xp = clearPZ(s);
  if (xp) { SFX.clear(); notify('SURVIVED', `You survived the Penalty Zone.<br><b>+${xp} EXP</b> recovered.`); }
  after();
}, true);

$('runform').onsubmit = e => {
  e.preventDefault();
  const km = Math.round(parseFloat($('km').value) * 100) / 100;
  if (!(km > 0 && km <= 100)) return;
  const prevLong = longestRun(s);
  addRun(s, km);
  const r = $('runform').getBoundingClientRect();
  floatText(`+${runXP(s.runs[s.runs.length - 1])} EXP`, r.left + 20, r.top - 10);
  SFX.tick();
  DUNGEONS.filter(d => prevLong < d.km && km >= d.km).forEach(d => { SFX.gate(); notify('GATE CLEARED', `<b>${d.name}</b> (${d.rank}-rank) cleared.<br>You ran ${km} km.`); });
  $('km').value = ''; $('km').blur();
  after();
};
$('runlog').onclick = e => { const i = e.target.dataset.run; if (i != null) ask('DELETE RUN', `Remove the ${s.runs[i].km} km run from ${fmtDay(s.runs[i].date)}?`, () => { s.runs.splice(+i, 1); after(); }); };

$('ach').onclick = e => { const id = e.target.dataset.equip; if (!id) return; s.title = s.title === id ? '' : id; SFX.tick(); save(); render(); };

function buy(name, g, rest) {
  if (gold(s) < g) return;
  ask('PURCHASE', `Buy <b>${esc(name)}</b> for <b style="color:var(--gold)">${g} G</b>?`, () => {
    s.spent.push({ date: dayKey(), name, g, ...(rest ? { rest: 1 } : {}) });
    if (rest) s.inv.rest = (s.inv.rest || 0) + 1;
    SFX.coin(); floatText(`−${g} G`, innerWidth / 2 - 30, innerHeight / 2, 'g');
    if (!rest) notify('REWARD UNLOCKED', `Enjoy it: <b>${esc(name)}</b>.<br>You earned it.`);
    after();
  });
}
$('shop').onclick = e => { const x = s.shop.find(y => y.id === e.target.dataset.buy); if (x) buy(x.name, x.g); };
$('buyRest').onclick = () => buy('Rest Pass', REST_PASS_PRICE, true);
$('useRest').onclick = () => ask('REST PASS', 'Use a Rest Pass for today? No penalty tonight and your streak is kept.', () => {
  s.inv.rest--; s.rest.push(dayKey()); SFX.clear(); after();
});
$('spentlog').onclick = e => { const i = e.target.dataset.refund; if (i != null) ask('REFUND', `Refund <b>${esc(s.spent[i].name)}</b>?`, () => { s.spent.splice(+i, 1); after(); }); };

$('nameIn').onchange = () => { s.name = $('nameIn').value.trim() || 'Player'; save(); render(); };
$('raceIn').onchange = () => { if ($('raceIn').value) { s.raceDate = $('raceIn').value; save(); render(); } };
$('soundIn').onchange = () => { s.sound = $('soundIn').checked; save(); SFX.tick(); };
$('qedit').oninput = e => {
  const { i, f } = e.target.dataset; if (i == null) return;
  const q = s.quests[i];
  if (f === 'xp') { const v = parseInt(e.target.value, 10); if (v > 0 && v <= 200) q.xp = v; }
  else q[f] = f === 'name' ? (e.target.value || 'Quest') : e.target.value;
  save(); render();
};
$('qedit').onclick = e => { const i = e.target.dataset.delq; if (i != null) ask('DELETE QUEST', `Delete “${esc(s.quests[i].name)}”?`, () => { s.quests.splice(+i, 1); save(); renderEdit(); render(); }); };
$('addq').onclick = () => { s.quests.push({ id: 'q' + Date.now(), name: 'New quest', stat: 'SEN', xp: 15 }); save(); renderEdit(); render(); };
$('sedit').oninput = e => {
  const { i, f } = e.target.dataset; if (i == null) return;
  if (f === 'g') { const v = parseInt(e.target.value, 10); if (v > 0) s.shop[i].g = v; } else s.shop[i].name = e.target.value || 'Reward';
  save(); render();
};
$('sedit').onclick = e => { const i = e.target.dataset.dels; if (i != null) { s.shop.splice(+i, 1); save(); renderEdit(); render(); } };
$('adds').onclick = () => { s.shop.push({ id: 's' + Date.now(), name: 'New reward', g: 300 }); save(); renderEdit(); render(); };

$('copy').onclick = async () => {
  $('backup').value = JSON.stringify(s); $('backup').select();
  try { await navigator.clipboard.writeText($('backup').value); $('copy').textContent = 'COPIED'; }
  catch { $('copy').textContent = 'SELECTED — COPY IT'; }
};
$('restore').onclick = () => {
  let d;
  try { d = JSON.parse($('backup').value); if (!Array.isArray(d.quests) || typeof d.days !== 'object' || !Array.isArray(d.runs)) throw 0; }
  catch { return notify('ERROR', 'That backup code is not valid. Nothing was changed.', true); }
  ask('RESTORE', 'Replace everything on this phone with this backup?', () => { s = migrate(d); save(); renderEdit(); render(); notify('SYSTEM', 'Data restored.'); }, true);
};

// ---------- Day rollover: on open, on return to the app, and every second for the timers
function tick() {
  settle(s).forEach((p, i, all) => notify('PENALTY', `Daily Quest for ${fmtDay(p.date)} was not completed.<br><b class="warn">−${p.xp} EXP</b>${i === all.length - 1 ? '<br><br>You have entered the <b class="warn">Penalty Zone</b>.' : ''}`, true));
  after();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) return; tick(); if (motion && !raf) frame(); });
setInterval(() => { if (dayKey() !== s.lastSeen) tick(); else timers(); }, 1000);
tick();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
