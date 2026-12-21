{
const KEY = 'system-v1'; // kept so existing saves still load
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const STAGES = RANKS.map(([, n]) => n).reverse(); // Seed ... Ancient Oak
const rankOf = l => RANKS.find(([m]) => l >= m)[1];
const fmtDay = d => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;

let s;
try { s = JSON.parse(localStorage.getItem(KEY)); } catch { s = null; }
s = s ? migrate(s) : newState();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };

// ---------- Sound: soft synthesised tones. iOS plays them only after a tap and not on silent mode.
let ac;
function tone(notes, dur = 0.12, vol = 0.06) {
  if (!s.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    let t = ac.currentTime;
    for (const f of notes) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 2);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur * 2);
      t += dur * 0.8;
    }
  } catch {}
}
const SFX = {
  tick: () => tone([660, 990], 0.08), untick: () => tone([660, 494], 0.08),
  clear: () => tone([523, 659, 784, 1047], 0.13), level: () => tone([392, 523, 659, 784, 1047], 0.16),
  warn: () => tone([330, 262], 0.2), gate: () => tone([440, 554, 659, 880], 0.16),
  coin: () => tone([1047, 1568], 0.07, 0.04), open: () => {},
};

// ---------- Drifting pollen
const cv = $('fx'), cx = cv.getContext('2d');
let P = [], raf = 0;
const spawn = y => ({ x: Math.random() * cv.width, y: y ?? Math.random() * cv.height, r: (Math.random() * 1.4 + 0.6) * devicePixelRatio, v: (Math.random() * 0.25 + 0.08) * devicePixelRatio, a: Math.random() * 0.25 + 0.12, w: Math.random() * 6 });
function sizeFx() { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; P = Array.from({ length: 24 }, () => spawn()); }
function frame() {
  cx.clearRect(0, 0, cv.width, cv.height);
  for (const p of P) {
    p.y -= p.v; p.w += 0.008;
    if (p.y < -10) Object.assign(p, spawn(cv.height + 10));
    cx.fillStyle = `rgba(242,234,216,${p.a})`;
    cx.beginPath(); cx.arc(p.x + Math.sin(p.w) * 10 * devicePixelRatio, p.y, p.r, 0, 7); cx.fill();
  }
  raf = document.hidden ? 0 : requestAnimationFrame(frame);
}
if (motion) { sizeFx(); addEventListener('resize', sizeFx); frame(); }

// ---------- The tree grows one stage per rank (0 Seed ... 5 Ancient Oak)
function tree(i) {
  const G = 215;
  let g = '';
  if (i === 0) g = `<ellipse cx="100" cy="${G - 2}" rx="9" ry="6" fill="#8a6a3a"/><path d="M100 ${G - 6} C100 ${G - 16} 104 ${G - 21} 111 ${G - 23} C109 ${G - 15} 105 ${G - 12} 100 ${G - 10}Z" fill="#4f8f66"/>`;
  else if (i === 1) g = `<path d="M100 ${G} V${G - 48}" stroke="#3b5a3f" stroke-width="3" stroke-linecap="round"/><path d="M100 ${G - 26} C84 ${G - 26} 76 ${G - 36} 76 ${G - 48} C90 ${G - 48} 100 ${G - 40} 100 ${G - 26}Z" fill="#a9c4a6"/><path d="M100 ${G - 36} C116 ${G - 36} 124 ${G - 46} 124 ${G - 58} C110 ${G - 58} 100 ${G - 50} 100 ${G - 36}Z" fill="#4f8f66"/>`;
  else {
    const h = [0, 0, 70, 95, 112, 126][i], w = [0, 0, 5, 9, 13, 17][i], r = [0, 0, 26, 34, 40, 46][i], n = [0, 0, 3, 5, 7, 9][i], top = G - h;
    const O = [[0, 0, 1], [-0.85, 0.25, 0.78], [0.85, 0.25, 0.78], [-0.5, -0.6, 0.74], [0.5, -0.6, 0.74], [-1.35, 0.6, 0.6], [1.35, 0.6, 0.6], [0, -1.05, 0.7], [0, 0.7, 0.72]].slice(0, n);
    g += `<path d="M${100 - w / 2} ${G} L${100 - w * 0.35} ${top + 10} L${100 + w * 0.35} ${top + 10} L${100 + w / 2} ${G}Z" fill="#6b4f2e"/>`;
    if (i >= 4) g += `<path d="M100 ${top + 40} L${100 - r * 0.9} ${top + 8} M100 ${top + 48} L${100 + r * 0.9} ${top + 12}" stroke="#6b4f2e" stroke-width="${w * 0.35}" stroke-linecap="round"/>`;
    g += O.map(([x, y, k], j) => `<circle cx="${100 + x * r}" cy="${top + y * r}" r="${r * k}" fill="${['#2f6b48', '#3d7d55', '#24573a'][j % 3]}"/>`).join('');
    g += O.map(([x, y, k]) => `<circle cx="${100 + x * r - r * k * 0.3}" cy="${top + y * r - r * k * 0.3}" r="${r * k * 0.35}" fill="#5f9e72" opacity=".55"/>`).join('');
    if (i === 5) g += [[-0.6, 0.1], [0.4, -0.3], [0.9, 0.5], [-0.2, 0.7], [0, -0.8], [-1.1, 0.5]].map(([x, y]) => `<circle cx="${100 + x * r}" cy="${top + y * r}" r="3.5" fill="#e3bd6a"/>`).join('');
  }
  return `<circle cx="152" cy="62" r="24" fill="#f0d998" opacity=".6"/><path d="M-300 ${G + 4} Q100 ${G - 14} 500 ${G + 4} V240 H-300Z" fill="#d6c8a2"/><g class="grow">${g}</g>`;
}

// ---------- Effects
function floatText(text, x, y, cls = '') {
  const el = document.createElement('div');
  el.className = 'float ' + cls; el.textContent = text;
  el.style.left = Math.min(x, innerWidth - 110) + 'px'; el.style.top = y + 'px';
  document.body.appendChild(el); setTimeout(() => el.remove(), 1200);
}

// ---------- Dialog queue: messages, confirms and the level-up screen take turns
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
    $('lvupText').textContent = `Level ${n.from} → ${n.lvl}`;
    $('lvupSub').innerHTML = n.sub;
    $('lvupRank').textContent = n.rankUp;
    $('lvup').hidden = false; SFX.level(); return;
  }
  $('popHead').textContent = n.head;
  $('pop').querySelector('.win').className = 'win' + (n.warn ? ' red' : '');
  $('popText').innerHTML = n.text;
  $('popNo').hidden = !n.yes;
  $('popOk').textContent = n.yes ? 'Confirm' : 'OK';
  $('popOk').onclick = () => { next(); n.yes && n.yes(); };
  $('pop').hidden = false;
  if (n.warn && !n.yes) SFX.warn();
}
$('popNo').onclick = next;
$('lvupOk').onclick = next;

// ---------- After every change: challenge, level, badges, save, redraw
function checkLevel() {
  const { lvl, rank } = levelInfo(totalXP(s)), prev = s.lastLevel || 1;
  if (lvl > prev) {
    const perks = SKILLS.filter(k => k.lv > prev && k.lv <= lvl).map(k => `<br>New perk: <b style="color:#f2ead8">${k.name}</b>`).join('');
    push({ lvl, from: prev, rankUp: rankOf(prev) !== rank ? `You've grown into a ${rank}` : '', sub: `+${(lvl - prev) * POINTS_PER_LEVEL} strength points${perks}` });
  }
  if (lvl < prev) notify('Level down', `Missed days dropped you to <b>level ${lvl}</b>. Finish today's habits to grow back.`, true);
  s.lastLevel = lvl;
}
function checkAch() {
  for (const a of ACH) if (!s.seenAch.includes(a.id) && a.test(s)) {
    s.seenAch.push(a.id);
    notify('New badge', `<b class="serif ttl" style="font-size:20px">${a.title}</b><br><span class="sub">${a.desc}</span><br>Show it on your profile from Progress.`);
  }
}
function after() {
  const b = checkBoss(s);
  if (b) { SFX.gate(); notify('Challenge complete', `You hit this week's target.<br><b>+${s.bosses[b.wk].xp} XP</b>, <b style="color:var(--gold)">+100 coins</b> and a rest day pass.`); }
  checkLevel(); checkAch(); save(); render();
}

// ---------- Render
function render() {
  const today = dayKey(), xp = totalXP(s), L = levelInfo(xp), st = stats(s), g = gold(s), fp = freePoints(s);
  const equipped = ACH.find(a => a.id === s.title && a.test(s));
  $('goldTop').textContent = g + ' coins';
  $('rank').textContent = L.rank;
  $('tree').innerHTML = tree(STAGES.indexOf(L.rank));
  $('lvl').textContent = L.lvl;
  $('pname').textContent = s.name;
  $('title').textContent = equipped ? equipped.title : `${L.rank} stage`;
  $('streak').textContent = streak(s);
  $('xpbar').style.width = (L.into / L.need * 100) + '%';
  $('xptext').textContent = `${L.into} / ${L.need} · ${xp} total`;
  $('pts').textContent = fp > 0 ? `${fp} points to spend` : '';
  $('radar').innerHTML = radar(st);
  $('stats').innerHTML = STATS.map(k => `<div class="stat"><span class="tag">${STAT_NAMES[k]}</span><b>${st[k]}</b>${fp > 0 ? `<button class="plus" data-stat="${k}" aria-label="Add point to ${STAT_NAMES[k]}">+</button>` : '<span></span>'}</div>`).join('');
  $('skills').innerHTML = SKILLS.map(k => `<div class="skill${L.lvl >= k.lv ? '' : ' lock'}"><span class="ic">${k.lv}</span><span><b>${k.name}</b>${L.lvl >= k.lv ? '' : ` <span class="sub">· unlocks at level ${k.lv}</span>`}<br><span class="sub">${k.desc}</span></span></div>`).join('');

  const longest = longestRun(s), tkm = totalKm(s);
  const pct = Math.min(100, Math.round(longest / HALF * 100));
  $('mqpct').textContent = pct + '%';
  $('mqbar').style.width = pct + '%';
  $('mqtext').textContent = longest >= HALF ? 'You have run the full distance. Now race it.' : `Longest run ${longest} km of ${HALF} km. Next milestone: ${DUNGEONS.find(d => longest < d.km).name}.`;

  // Habits
  const pzOn = s.pq && !s.pq.done && s.pq.date === today;
  $('pzWin').hidden = !pzOn;
  if (pzOn) { $('pzTask').textContent = s.pq.task; $('pzRec').textContent = Math.round(s.pq.xp * (has(s, 'wind') ? 1 : 0.5)); }
  $('restWin').hidden = !s.rest.includes(today);
  const done = s.days[today] || {};
  $('qlist').innerHTML = s.quests.map(q => `<button class="quest${done[q.id] ? ' done' : ''}" data-q="${esc(q.id)}" aria-pressed="${!!done[q.id]}"><span class="box"></span><span class="qn">${esc(q.name)}</span><span class="qx">+${q.xp} XP</span></button>`).join('');
  const n = doneCount(s, today);
  $('qprog').textContent = n >= s.quests.length ? `All done · +${done._bonus ? done._bonus[0] : 0} bonus XP` : `${n} of ${s.quests.length} done · all for +${CLEAR_BONUS * (has(s, 'learner') ? 2 : 1)} bonus`;
  document.querySelector('[data-tab=quests]').classList.toggle('alert', !!pzOn || n < s.quests.length);

  const b = boss(s), frac = Math.min(1, b.dmg / b.hp);
  $('bossRank').textContent = `Week ${b.idx + 1}`;
  $('bossName').textContent = b.name;
  $('bossHp').style.width = frac * 100 + '%';
  $('ring').style.strokeDashoffset = 207.3 * (1 - frac);
  $('bossHpText').textContent = b.defeated ? 'Completed' : `${b.dmg} / ${b.hp} points`;
  const dl = daysBetween(today, addDays(b.wk, 7));
  $('bossDays').textContent = b.defeated ? 'New challenge Monday' : `${dl} day${dl > 1 ? 's' : ''} left`;

  // Running
  $('longest').innerHTML = `${longest}<small> km</small>`;
  $('totalkm').innerHTML = `${tkm}<small> km</small>`;
  $('runinfo').textContent = `+${has(s, 'sprint') ? 12 : 10} XP and ${BOSS_DMG_PER_KM} challenge points per km`;
  const pl = plan(s);
  $('phase').textContent = pl.phase;
  $('weeksLeft').textContent = pl.weeksLeft >= 0 ? `Race ${fmtDay(s.raceDate)} · ${pl.weeksLeft} wk${pl.weeksLeft === 1 ? '' : 's'}` : '';
  $('planLong').textContent = `${pl.done.long} / ${pl.long} km`;
  $('planLongBar').style.width = Math.min(100, pl.long ? pl.done.long / pl.long * 100 : 100) + '%';
  $('planKm').textContent = `${pl.done.km} / ${pl.km} km`;
  $('planKmBar').style.width = Math.min(100, pl.km ? pl.done.km / pl.km * 100 : 100) + '%';
  $('planTip').textContent = pl.phase === 'Base building' ? 'Build your base: 3 easy runs a week, one of them about 6 km, at a pace you can talk at. The 16-week plan starts on its own before race day.'
    : pl.phase === 'Race week' ? 'Race week: two short easy runs, rest the 2 days before, then run your 21.1 km.'
    : pl.phase === 'Race complete' ? 'Your race date has passed. Set a new one in Settings.'
    : `This week: one long run of ${pl.long} km at an easy pace, the rest spread over 3–4 runs.`;
  const nextGate = DUNGEONS.find(d => longest < d.km);
  $('gates').innerHTML = DUNGEONS.map(d => `<div class="gate ${longest >= d.km ? 'clear' : d === nextGate ? 'next' : ''}"><span class="g">${d.km}</span><span>${d.name}</span><span class="sub">${longest >= d.km ? 'Reached' : d === nextGate ? 'Next' : ''}</span></div>`).join('');
  const wk = weekKey(today);
  $('kmChart').innerHTML = chart(Array.from({ length: 10 }, (_, i) => { const w = addDays(wk, (i - 9) * 7), e = addDays(w, 7); return [w, Math.round(s.runs.filter(r => r.date >= w && r.date < e).reduce((a, r) => a + r.km, 0) * 10) / 10]; }));
  $('runlog').innerHTML = s.runs.map((r, i) => [r, i]).reverse().slice(0, 30).map(([r, i]) => `<li><span>${fmtDay(r.date)}</span><span>${r.km} km · +${runXP(r)} XP <button class="del" data-run="${i}" aria-label="Delete run">×</button></span></li>`).join('') || '<li>No runs logged yet.</li>';

  // Progress
  const fulls = Object.values(s.days).filter(d => d._bonus).length;
  $('nums').innerHTML = [[bestStreak(s), 'Best streak'], [fulls, 'Perfect days'], [Object.keys(s.bosses).length, 'Challenges met'], [s.recovered.length, 'Comebacks']].map(([v, l]) => `<div><b>${v}</b><span class="sub">${l}</span></div>`).join('');
  const hs = addDays(wk, -17 * 7), pen = new Set(s.penalties.map(p => p.date));
  $('heat').innerHTML = Array.from({ length: 126 }, (_, i) => {
    const d = addDays(hs, i), c = doneCount(s, d) / (s.quests.length || 1);
    const k = d > today ? 'hf' : s.rest.includes(d) ? 'hr' : pen.has(d) ? 'hp' : isFull(s, d) ? 'h3' : c >= 0.5 ? 'h2' : c > 0 ? 'h1' : '';
    return `<i class="${k}${d === today ? ' ht' : ''}" title="${d}"></i>`;
  }).join('');
  const xd = xpByDate(s);
  $('xpChart').innerHTML = chart(Array.from({ length: 8 }, (_, i) => { const w = addDays(wk, (i - 7) * 7); let t = 0; for (let j = 0; j < 7; j++) t += xd[addDays(w, j)] || 0; return [w, t]; }));
  const got = ACH.filter(a => a.test(s));
  $('achCount').textContent = `${got.length} of ${ACH.length} earned · tap Show to put one on your profile`;
  $('ach').innerHTML = ACH.map(a => { const on = a.test(s); return `<div class="ach${on ? '' : ' lock'}${s.title === a.id && on ? ' on' : ''}"><span><b>${a.title}</b><br><span class="sub">${a.desc}</span></span>${on ? `<button class="sm ${s.title === a.id ? '' : 'ghost'}" data-equip="${a.id}">${s.title === a.id ? 'Shown' : 'Show'}</button>` : '<span class="sub">Locked</span>'}</div>`; }).join('');

  // Rewards
  $('goldBig').innerHTML = `${g}<small style="color:#a9bdb0"> coins</small>`;
  $('invRest').textContent = s.inv.rest || 0;
  $('useRest').disabled = !(s.inv.rest > 0) || s.rest.includes(today);
  $('buyRest').disabled = g < REST_PASS_PRICE;
  $('shop').innerHTML = s.shop.map(x => `<div class="item"><span><b>${esc(x.name)}</b><br><span class="price">${x.g} coins</span></span><button class="sm" data-buy="${esc(x.id)}"${g < x.g ? ' disabled' : ''}>Buy</button></div>`).join('');
  $('spentlog').innerHTML = s.spent.map((x, i) => [x, i]).reverse().slice(0, 30).map(([x, i]) => `<li><span>${fmtDay(x.date)} · ${esc(x.name)}</span><span class="price">−${x.g}${x.rest ? '' : ` <button class="del" data-refund="${i}" aria-label="Refund">×</button>`}</span></li>`).join('') || '<li>Nothing redeemed yet.</li>';

  $('penlog').innerHTML = s.penalties.slice().reverse().slice(0, 30).map(p => `<li><span>${fmtDay(p.date)}</span><span class="warn">−${p.xp} XP (${p.missed} missed)</span></li>`).join('') || '<li>No missed days yet.</li>';
  timers();
}

function timers() {
  const mid = new Date(); mid.setHours(24, 0, 0, 0);
  const left = mid - new Date(), hh = Math.floor(left / 36e5), mm = Math.floor(left % 36e5 / 6e4), ss = Math.floor(left % 6e4 / 1e3);
  $('qtime').textContent = `Resets in ${hh}h ${mm}m`;
  $('pzTime').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function radar(st) {
  const max = Math.max(20, ...STATS.map(k => st[k])) * 1.1, R = 80;
  const pt = (i, r) => { const a = (-90 + i * 72) * Math.PI / 180; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const ring = f => STATS.map((_, i) => pt(i, R * f).join(',')).join(' ');
  const poly = STATS.map((k, i) => pt(i, R * st[k] / max).join(',')).join(' ');
  return [1, 0.75, 0.5, 0.25].map(f => `<polygon points="${ring(f)}" fill="${f === 1 ? '#f8f2e4' : 'none'}" stroke="rgba(23,55,42,${f === 1 ? 0.3 : 0.12})"/>`).join('')
    + STATS.map((_, i) => `<line x1="0" y1="0" x2="${pt(i, R)[0]}" y2="${pt(i, R)[1]}" stroke="rgba(23,55,42,.12)"/>`).join('')
    + `<polygon points="${poly}" fill="rgba(47,107,72,.35)" stroke="#2f6b48" stroke-width="2" stroke-linejoin="round"/>`
    + STATS.map((k, i) => { const [x, y] = pt(i, R * st[k] / max); return `<circle cx="${x}" cy="${y}" r="3.5" fill="#2f6b48"/>`; }).join('')
    + STATS.map((k, i) => { const [x, y] = pt(i, R + 22); return `<text x="${x}" y="${y - 4}" text-anchor="middle">${STAT_NAMES[k]}</text><text class="val" x="${x}" y="${y + 13}" text-anchor="middle">${st[k]}</text>`; }).join('');
}

function chart(rows) {
  const max = Math.max(1, ...rows.map(([, v]) => Math.abs(v)));
  return rows.map(([w, v]) => `<div><b>${v || ''}</b><i class="${v < 0 ? 'neg' : ''}" style="height:${Math.abs(v) / max * 100}%"></i><span>${new Date(w + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'numeric' })}</span></div>`).join('');
}

function renderEdit() {
  $('nameIn').value = s.name;
  $('raceIn').value = s.raceDate;
  $('soundIn').checked = s.sound;
  $('qedit').innerHTML = s.quests.map((q, i) => `<div class="qedit"><input data-i="${i}" data-f="name" value="${esc(q.name)}" aria-label="Habit name"><select data-i="${i}" data-f="stat" aria-label="Strength it builds">${STATS.map(k => `<option value="${k}"${k === q.stat ? ' selected' : ''}>${STAT_NAMES[k]}</option>`).join('')}</select><input data-i="${i}" data-f="xp" type="number" inputmode="numeric" min="1" max="200" value="${q.xp}" aria-label="XP"><button class="del" data-delq="${i}" aria-label="Delete habit">×</button></div>`).join('');
  $('sedit').innerHTML = s.shop.map((x, i) => `<div class="sedit"><input data-i="${i}" data-f="name" value="${esc(x.name)}" aria-label="Treat name"><input data-i="${i}" data-f="g" type="number" inputmode="numeric" min="1" max="99999" value="${x.g}" aria-label="Price in coins"><button class="del" data-dels="${i}" aria-label="Delete treat">×</button></div>`).join('');
  $('backup').value = JSON.stringify(s);
}

// ---------- Events
function show(tab) {
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === tab));
  document.querySelectorAll('main section').forEach(sec => sec.hidden = sec.id !== tab);
  if (tab === 'system') renderEdit();
  scrollTo(0, 0);
}
document.querySelector('nav').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); };
$('gear').onclick = () => show('system');

$('stats').onclick = e => {
  const k = e.target.dataset.stat; if (!k || freePoints(s) <= 0) return;
  s.alloc[k] = (s.alloc[k] || 0) + 1; SFX.tick();
  floatText(`+1 ${STAT_NAMES[k]}`, e.clientX - 40, e.clientY - 30);
  save(); render();
};

$('qlist').onclick = e => {
  const btn = e.target.closest('[data-q]'); if (!btn) return;
  const q = s.quests.find(x => x.id === btn.dataset.q), today = dayKey();
  const was = !!(s.days[today] || {})[q.id], hadBonus = !!(s.days[today] || {})._bonus;
  toggleQuest(s, q);
  const day = s.days[today] || {};
  if (!was) { SFX.tick(); floatText(`+${day[q.id][0]} XP`, e.clientX - 30, e.clientY - 30); } else { SFX.untick(); floatText('Undone', e.clientX - 30, e.clientY - 30, 'neg'); }
  if (day._bonus && !hadBonus) { SFX.clear(); notify('All habits done', `Nice work today.<br>Bonus <b>+${day._bonus[0]} XP</b>.`); }
  after();
};

$('pzDone').onclick = () => ask('Catch-up task', `Did you finish:<br><b>${esc(s.pq.task)}</b>?`, () => {
  const xp = clearPZ(s);
  if (xp) { SFX.clear(); notify('Back on track', `<b>+${xp} XP</b> won back.`); }
  after();
});

$('runform').onsubmit = e => {
  e.preventDefault();
  const km = Math.round(parseFloat($('km').value) * 100) / 100;
  if (!(km > 0 && km <= 100)) return;
  const prevLong = longestRun(s);
  addRun(s, km);
  const r = $('runform').getBoundingClientRect();
  floatText(`+${runXP(s.runs[s.runs.length - 1])} XP`, r.left + 20, r.top - 10);
  SFX.tick();
  DUNGEONS.filter(d => prevLong < d.km && km >= d.km).forEach(d => { SFX.gate(); notify('Milestone reached', `<b>${d.name}</b><br>You ran ${km} km in one go.`); });
  $('km').value = ''; $('km').blur();
  after();
};
$('runlog').onclick = e => { const i = e.target.dataset.run; if (i != null) ask('Delete run', `Remove the ${s.runs[i].km} km run from ${fmtDay(s.runs[i].date)}?`, () => { s.runs.splice(+i, 1); after(); }); };

$('ach').onclick = e => { const id = e.target.dataset.equip; if (!id) return; s.title = s.title === id ? '' : id; SFX.tick(); save(); render(); };

function buy(name, g, rest) {
  if (gold(s) < g) return;
  ask('Buy treat', `Spend <b style="color:var(--gold)">${g} coins</b> on <b>${esc(name)}</b>?`, () => {
    s.spent.push({ date: dayKey(), name, g, ...(rest ? { rest: 1 } : {}) });
    if (rest) s.inv.rest = (s.inv.rest || 0) + 1;
    SFX.coin(); floatText(`−${g} coins`, innerWidth / 2 - 40, innerHeight / 2, 'g');
    if (!rest) notify('Enjoy it', `<b>${esc(name)}</b><br>You earned this.`);
    after();
  });
}
$('shop').onclick = e => { const x = s.shop.find(y => y.id === e.target.dataset.buy); if (x) buy(x.name, x.g); };
$('buyRest').onclick = () => buy('Rest day pass', REST_PASS_PRICE, true);
$('useRest').onclick = () => ask('Rest day', 'Use a rest day pass for today? No penalty tonight and your streak is kept.', () => {
  s.inv.rest--; s.rest.push(dayKey()); SFX.clear(); after();
});
$('spentlog').onclick = e => { const i = e.target.dataset.refund; if (i != null) ask('Refund', `Refund <b>${esc(s.spent[i].name)}</b>?`, () => { s.spent.splice(+i, 1); after(); }); };

$('nameIn').onchange = () => { s.name = $('nameIn').value.trim() || 'Player'; save(); render(); };
$('raceIn').onchange = () => { if ($('raceIn').value) { s.raceDate = $('raceIn').value; save(); render(); } };
$('soundIn').onchange = () => { s.sound = $('soundIn').checked; save(); SFX.tick(); };
$('qedit').oninput = e => {
  const { i, f } = e.target.dataset; if (i == null) return;
  const q = s.quests[i];
  if (f === 'xp') { const v = parseInt(e.target.value, 10); if (v > 0 && v <= 200) q.xp = v; }
  else q[f] = f === 'name' ? (e.target.value || 'Habit') : e.target.value;
  save(); render();
};
$('qedit').onclick = e => { const i = e.target.dataset.delq; if (i != null) ask('Delete habit', `Delete “${esc(s.quests[i].name)}”?`, () => { s.quests.splice(+i, 1); save(); renderEdit(); render(); }); };
$('addq').onclick = () => { s.quests.push({ id: 'q' + Date.now(), name: 'New habit', stat: 'SEN', xp: 15 }); save(); renderEdit(); render(); };
$('sedit').oninput = e => {
  const { i, f } = e.target.dataset; if (i == null) return;
  if (f === 'g') { const v = parseInt(e.target.value, 10); if (v > 0) s.shop[i].g = v; } else s.shop[i].name = e.target.value || 'Treat';
  save(); render();
};
$('sedit').onclick = e => { const i = e.target.dataset.dels; if (i != null) { s.shop.splice(+i, 1); save(); renderEdit(); render(); } };
$('adds').onclick = () => { s.shop.push({ id: 's' + Date.now(), name: 'New treat', g: 300 }); save(); renderEdit(); render(); };

$('copy').onclick = async () => {
  $('backup').value = JSON.stringify(s); $('backup').select();
  try { await navigator.clipboard.writeText($('backup').value); $('copy').textContent = 'Copied'; }
  catch { $('copy').textContent = 'Selected, copy it'; }
};
$('restore').onclick = () => {
  let d;
  try { d = JSON.parse($('backup').value); if (!Array.isArray(d.quests) || typeof d.days !== 'object' || !Array.isArray(d.runs)) throw 0; }
  catch { return notify('That code did not work', 'The backup code is not valid. Nothing was changed.', true); }
  ask('Restore backup', 'Replace everything on this phone with this backup?', () => { s = migrate(d); save(); renderEdit(); render(); notify('Restored', 'Your data is back.'); }, true);
};

// ---------- Day rollover: on open, on return to the app, and every second for the timers
function tick() {
  settle(s).forEach((p, i, all) => notify('Missed day', `Habits for ${fmtDay(p.date)} weren't finished.<br><b class="warn">−${p.xp} XP</b>${i === all.length - 1 ? '<br><br>A catch-up task is waiting in Habits.' : ''}`, true));
  after();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) return; tick(); if (motion && !raf) frame(); });
setInterval(() => { if (dayKey() !== s.lastSeen) tick(); else timers(); }, 1000);
tick();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
