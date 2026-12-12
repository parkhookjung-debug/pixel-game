// 천 번 베기 — 흐름·입력·화면 글자. 규칙은 sim.js, 그림은 render.js.
import { createGame, step, pick, reroll, bot, botPick, embersOf, banish, skip } from './sim.js?v=mxk3zksr';
import { WEAPONS, PASSIVES, CHARS, META, ENEMIES, GOAL, ULTS, ULT_NEED, HEAT, ARCANA, AFFIX } from './data.js?v=mxk3zksr';
import { makeRenderer, W, H } from './render.js?v=mxk3zksr';
import { iconCanvas, heroFrames } from './art.js?v=mxk3zksr';
import { Sfx } from './audio.js?v=mxk3zksr';

const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const AUTO = Q.has('auto'), MUTE = Q.has('mute');
window.addEventListener('error', (e) => { $('err').textContent += e.message + '\n'; });

const view = $('view');
function fit() {
  // 화면을 꽉 채운다. 내부 해상도는 정수 배율로 키워 두고 CSS로 살짝 줄인다(줄일 때 생기는 고르지 않은 픽셀을 줄인다)
  const s = Math.min(innerWidth / W, innerHeight / H), k = Math.max(1, Math.round(s));
  view.width = W * k; view.height = H * k;
  view.style.width = W * s + 'px'; view.style.height = H * s + 'px';
}
addEventListener('resize', fit); fit();

const sfx = new Sfx(); sfx.setMuted(MUTE);

// ── 저장 ──
const save = {
  load() { try { return JSON.parse(localStorage.getItem('horde.save')) || null; } catch { return null; } },
  write(s) { try { localStorage.setItem('horde.save', JSON.stringify(s)); } catch {} },
};
let S = save.load() || { embers: 0, meta: {}, chars: { hwi: true }, char: 'hwi', best: { t: 0, kills: 0 }, wins: 0 };
S.chars ||= { hwi: true }; S.meta ||= {}; S.heat ||= 0; S.heatMax ||= 0; S.ach ||= {}; S.total ||= { kills: 0, ults: 0, runs: 0 };

// ── 업적: 처음 이루면 잿불 ──
const ACH = [
  { id: 'first', name: '첫 새벽', desc: '여왕을 베고 이긴다', r: 100, ok: (g) => g.won },
  { id: 'k1000', name: '천 번 베기', desc: '한 판에 1,000마리', r: 40, ok: (g) => g.kills >= 1000 },
  { id: 'k10000', name: '만 번 베기', desc: '한 판에 10,000마리', r: 200, ok: (g) => g.kills >= 10000 },
  { id: 'evo', name: '벼린 칼', desc: '무기를 진화시킨다', r: 50, ok: (g) => g.stats.evos >= 1 },
  { id: 'fuse', name: '둘이 하나로', desc: '무기를 합체시킨다', r: 80, ok: (g) => g.stats.fusions >= 1 },
  { id: 'spec3', name: '장인', desc: '한 판에 특화 셋', r: 60, ok: (g) => g.stats.specs >= 3 },
  { id: 'legend', name: '전설의 손', desc: '전설 카드를 고른다', r: 40, ok: (g) => g.stats.legend >= 1 },
  { id: 'ult10', name: '쏟아지는 칼날', desc: '한 판에 궁극기 다섯 번', r: 60, ok: (g) => g.stats.ults >= 5 },
  { id: 'lv50', name: '깨달은 자', desc: '레벨 50', r: 60, ok: (g) => g.lvl >= 50 },
  { id: 'shrine', name: '순례자', desc: '한 판에 성소 넷', r: 50, ok: (g) => g.stats.shrines >= 4 },
  { id: 'buyer', name: '단골', desc: '한 판에 상인에게 다섯 번', r: 40, ok: (g) => g.stats.bought >= 5 },
  { id: 'cursed', name: '저주받은 칼', desc: '저주 5레벨로 이긴다', r: 150, ok: (g) => g.won && (g.ps.curse || 0) >= 5 },
  { id: 'heat3', name: '핏빛 달 III', desc: '핏빛 달 III 이상에서 이긴다', r: 200, ok: (g) => g.won && g.heat >= 3 },
  { id: 'heat5', name: '핏빛 달 V', desc: '핏빛 달 V에서 이긴다', r: 500, ok: (g) => g.won && g.heat >= 5 },
  { id: 'endless', name: '끝나지 않는 밤', desc: '15분을 버틴다', r: 150, ok: (g) => g.t >= 900 },
  { id: 'nohit', name: '바람처럼', desc: '5분 동안 한 대도 안 맞는다', r: 120, ok: (g) => g.t >= 300 && g.hurtTaken === 0 },
];
let achT = 0;
function checkAch() {
  if (!g || AUTO) return;
  for (const a of ACH) if (!S.ach[a.id] && a.ok(g)) {
    S.ach[a.id] = true; S.embers += a.r; save.write(S);
    const t = $('achToast'); t.textContent = `업적 · ${a.name}  +${a.r} 잿불`; t.classList.add('on'); clearTimeout(achT); achT = setTimeout(() => t.classList.remove('on'), 2600);
  }
}

// ── 상태 ──
let g = null, R = null, mode = 'title', keys = new Set(), dashQ = false, ultQ = false;
let mouse = { x: 0, y: 0, t: -99 };
let shownChoice = null, cardFocus = 0;

const show = (id, on = true) => $(id).classList.toggle('on', on);
const OVS = ['title', 'shop', 'level', 'chestOv', 'victory', 'pause', 'result', 'shopOv', 'ach'];
const only = (id) => { for (const o of OVS) show(o, o === id); };

function start() {
  sfx.ensure();
  const seed = +(Q.get('seed') || (Date.now() & 0xffffff));
  g = createGame({ seed, char: S.char, meta: S.meta, heat: Math.min(S.heat, S.heatMax) });
  window.__game = g;
  // 스크린샷·데모용: ?ff=초 만큼 봇으로 빨리 감기
  const ff = +(Q.get('ff') || 0);
  while (g.t < ff && !g.over) { if (g.choice) pick(g, botPick(g)); else step(g, 1 / 60, bot(g)); g.ev.length = 0; }
  R = makeRenderer(view, S.char); R.snap(g);
  mode = 'play'; shownChoice = null;
  only(null); show('hud');
  $('hint').style.opacity = 1; setTimeout(() => ($('hint').style.opacity = 0), 6000);
  items(); view.focus();
}

// ── 입력 ──
const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', (e) => {
  if (e.repeat && !MOVE[e.code]) return;
  keys.add(e.code);
  if (mode === 'play') {
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { dashQ = true; e.preventDefault(); }
    if (e.code === 'KeyQ' || e.code === 'KeyE') ultQ = true;
    if (e.code === 'Escape' || e.code === 'KeyP') pause(true);
    if (g && g.choice) choiceKey(e);
    if (e.code === 'KeyM') { sfx.setMuted(!sfx.muted); }
    if (e.code === 'KeyV' && R) R.toggleCrt();
  } else if (mode === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) pause(false);
  else if (mode === 'title' && e.code === 'Enter') start();
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); if (mode === 'play' && g && !g.choice) pause(true); });
view.addEventListener('mousemove', (e) => { const r = view.getBoundingClientRect(); mouse.x = ((e.clientX - r.left) / r.width) * W; mouse.y = ((e.clientY - r.top) / r.height) * H; mouse.t = performance.now(); });
view.addEventListener('mousedown', (e) => { if (e.button === 2) dashQ = true; });
view.addEventListener('contextmenu', (e) => e.preventDefault());

function input() {
  if (AUTO) return bot(g);
  const u = ultQ; ultQ = false;
  let mx = 0, my = 0;
  for (const k of keys) if (MOVE[k]) { mx += MOVE[k][0]; my += MOVE[k][1]; }
  let aim = null;
  if (performance.now() - mouse.t < 2500 && R) {
    const c = R.st.cam, wx = c.x - W / 2 + mouse.x, wy = c.y - H / 2 + mouse.y;
    if (Math.hypot(wx - g.p.x, wy - (g.p.y - 6)) > 6) aim = Math.atan2(wy - (g.p.y - 6), wx - g.p.x);
  }
  const d = dashQ; dashQ = false;
  return { mx, my, dash: d, aim, ult: u };
}

// ── 고르기 화면 ──
function choiceKey(e) {
  const c = g.choice;
  if (c.kind === 'level') {
    const n = +e.key; if (n >= 1 && n <= c.cards.length) choose(n - 1);
    if (e.code === 'KeyR') doReroll();
    if (e.code === 'KeyX') doSkip();
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { cardFocus = (cardFocus + 1) % c.cards.length; focusCard(); }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { cardFocus = (cardFocus + c.cards.length - 1) % c.cards.length; focusCard(); }
    if (e.code === 'Enter' || e.code === 'Space') choose(cardFocus);
  } else if (c.kind === 'arcana') { const n = +e.key; if (n >= 1 && n <= c.cards.length) choose(n - 1); }
  else if (c.kind === 'shop') { const n = +e.key; if (n >= 1 && n <= c.items.length) buyAt(n - 1); if (e.code === 'Escape' || e.code === 'Enter') choose(99); }
  else if (c.kind === 'chest' && (e.code === 'Enter' || e.code === 'Space')) choose(0);
}
function focusCard() { [...$('cards').children].forEach((el, i) => el.classList.toggle('focus', i === cardFocus)); }
let choiceAt = 0;
function choose(i) {
  if (performance.now() - choiceAt < 250) return; // 실수로 눌러 넘기지 않게
  pick(g, i); shownChoice = null; only(null); items(); view.focus();
}
function doReroll() { if (reroll(g)) { shownChoice = null; sfx.play('pick'); } }
function doSkip() { skip(g); shownChoice = null; only(null); view.focus(); }
function buyAt(i) { pick(g, i); shownChoice = null; sfx.play('pick'); }
const cardEl = (cd, i, cls, onclick) => {
  const el = document.createElement('div');
  el.className = 'card ' + cls;
  el.innerHTML = `${cd.isNew ? '<div class="new">새로 얻기</div>' : ''}<div class="key">${i + 1}</div>`;
  const ic = iconCanvas(cd.icon || (cd.wid ? cd.wid : cd.id), 4); const cv = document.createElement('canvas'); cv.width = ic.width; cv.height = ic.height; cv.className = 'px'; cv.getContext('2d').drawImage(ic, 0, 0); el.appendChild(cv);
  el.onclick = onclick;
  return el;
};
function renderChoice() {
  const c = g.choice;
  if (!c) { if (shownChoice) { shownChoice = null; only(null); } return; }
  if (shownChoice === c && !(c.kind === 'level' && c.cards !== shownChoice._cards) && !(c.kind === 'shop' && c.ver !== c._ver)) return;
  shownChoice = c; choiceAt = performance.now();
  if (c.kind === 'level') {
    c._cards = c.cards; cardFocus = 0;
    $('lvTitle').textContent = `레벨 업 · Lv ${g.lvl - g.pending + 1}`;
    const box = $('cards'); box.innerHTML = '';
    c.cards.forEach((cd, i) => {
      const el = cardEl(cd, i, cd.kind + ' ' + (cd.rarity || ''), () => choose(i));
      const lv = cd.spec ? '특화' : cd.lv ? (cd.isNew ? (cd.kind === 'weapon' ? '무기' : '강화') : cd.n > 1 ? `Lv ${cd.lv - cd.n + 1} → ${cd.lv}` : 'Lv ' + cd.lv) : '';
      el.insertAdjacentHTML('beforeend', `<div class="nm">${cd.name}</div><div class="lvl">${lv}</div><div class="tx">${cd.text}</div>${cd.evo ? `<div class="evo">진화: ${cd.evo}</div>` : ''}${cd.rname ? `<div class="rr">${cd.rname}</div>` : ''}`);
      if (g.banishes > 0 && cd.id !== 'heal' && cd.id !== 'gold') {
        const b = document.createElement('button'); b.className = 'ban'; b.textContent = '추방';
        b.onclick = (ev) => { ev.stopPropagation(); if (banish(g, i)) { shownChoice = null; sfx.play('pick'); } };
        el.appendChild(b);
      }
      box.appendChild(el);
    });
    $('bReroll').style.display = g.rerolls > 0 ? '' : 'none';
    $('bReroll').textContent = `다시 뽑기 (${g.rerolls}) · R`;
    $('bSkip').style.display = '';
    only('level'); focusCard();
  } else if (c.kind === 'arcana') {
    $('lvTitle').textContent = g.arcana.length ? '두 번째 비전' : '비전을 고르세요';
    const box = $('cards'); box.innerHTML = '';
    c.cards.forEach((cd, i) => { const el = cardEl({ ...cd, icon: 'arcana' }, i, 'arcana', () => choose(i)); el.insertAdjacentHTML('beforeend', `<div class="nm">${cd.name}</div><div class="lvl">비전 · 판 전체</div><div class="tx">${cd.text}</div>`); box.appendChild(el); });
    $('bReroll').style.display = 'none'; $('bSkip').style.display = 'none';
    only('level');
    if (AUTO) setTimeout(() => g.choice === c && choose(0), 900);
  } else if (c.kind === 'shop') {
    c._ver = c.ver;
    $('shGold').textContent = `은전 ${g.gold}`;
    const box = $('shopItems'); box.innerHTML = '';
    c.items.forEach((it, i) => {
      const nm = it.card ? it.card.name : it.name, tx = it.card ? (it.card.isNew ? '새로 얻기 · ' : `Lv ${it.card.lv} · `) + it.card.text : it.text;
      const el = document.createElement('div'); el.className = 'row' + (it.sold ? ' sold' : '');
      const ic = iconCanvas(it.card ? it.card.id : it.id, 3), cv = document.createElement('canvas'); cv.width = ic.width; cv.height = ic.height; cv.className = 'px'; cv.getContext('2d').drawImage(ic, 0, 0);
      el.appendChild(cv); el.insertAdjacentHTML('beforeend', `<div><div class="nm">${nm}</div><div class="tx">${tx}</div></div>`);
      const b = document.createElement('button'); b.textContent = it.sold ? '팔림' : `${i + 1} · 은전 ${it.price}`; b.disabled = it.sold || g.gold < it.price;
      b.onclick = () => buyAt(i); el.appendChild(b); box.appendChild(el);
    });
    only('shopOv');
    if (AUTO) setTimeout(() => { if (g.choice === c) { const k = botPick(g); if (k === 99) choose(99); else buyAt(k); } }, 600);
  } else if (c.kind === 'chest') {
    const box = $('chestList'); box.innerHTML = '';
    c.items.forEach((it, i) => {
      const el = document.createElement('div'); el.className = 'row' + (it.evo ? ' evo' : ''); el.style.animationDelay = i * 0.25 + 's';
      const ic = iconCanvas(it.id, 3); const cv = document.createElement('canvas'); cv.width = ic.width; cv.height = ic.height; cv.className = 'px'; cv.getContext('2d').drawImage(ic, 0, 0);
      el.appendChild(cv); el.insertAdjacentHTML('beforeend', `<div><div class="nm">${it.name}</div><div class="tx">${it.text}</div></div>`);
      box.appendChild(el);
    });
    only('chestOv');
    if (AUTO) setTimeout(() => g.choice === c && choose(0), 900);
  } else if (c.kind === 'victory') { only('victory'); S.wins = (S.wins || 0) + 1; save.write(S); }
  if (AUTO && c.kind === 'level') setTimeout(() => g.choice === c && choose(botPick(g)), 700);
}
$('bReroll').onclick = doReroll;
$('bSkip').onclick = doSkip;
$('bShopLeave').onclick = () => choose(99);
$('bChest').onclick = () => choose(0);
$('bOn').onclick = () => choose(0);
$('bEnd').onclick = () => { pick(g, 1); shownChoice = null; };

// ── HUD ──
const fmt = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let itemsKey = '';
function items() {
  const key = g.wp.map((w) => w.id + w.lv).join() + JSON.stringify(g.ps);
  if (key === itemsKey) return; itemsKey = key;
  const box = $('items'); box.innerHTML = '';
  const add = (id, lv, cls) => { const d = document.createElement('div'); d.className = 'it ' + cls; const ic = iconCanvas(id, 2), cv = document.createElement('canvas'); cv.width = ic.width; cv.height = ic.height; cv.className = 'px'; cv.getContext('2d').drawImage(ic, 0, 0); d.appendChild(cv); d.insertAdjacentHTML('beforeend', `<b>${WEAPONS[id]?.evolved ? '★' : lv}</b>`); box.appendChild(d); };
  for (const w of g.wp) add(w.id, w.lv, WEAPONS[w.id].evolved ? 'w e' : 'w');
  for (let i = g.wp.length; i < 6; i++) { const d = document.createElement('div'); d.className = 'it'; d.style.opacity = 0.35; box.appendChild(d); }
  for (const k in g.ps) add(k, g.ps[k], '');
}
let toastT = 0;
function hudExtra() {
  const u = $('ult'), full = g.ult >= ULT_NEED;
  u.classList.toggle('full', full);
  u.querySelector('.n').textContent = g.ultT > 0 ? ULTS[g.char].name + '!' : full ? `Q · ${ULTS[g.char].name}` : ULTS[g.char].name;
  u.querySelector('i').style.width = (g.ultT > 0 ? 100 : (100 * g.ult) / ULT_NEED) + '%';
  $('gold').textContent = `은전 ${g.gold}`;
  const tags = [];
  if (g.heat) tags.push(`<div class="heat">${HEAT[g.heat].name}</div>`);
  for (const a of g.arcana) tags.push(`<div>◆ ${ARCANA[a].name}</div>`);
  if (g.buffT > 0) tags.push(`<div class="buff">축복 ${Math.ceil(g.buffT)}초</div>`);
  const h = tags.join(''); if ($('tags').innerHTML !== h) $('tags').innerHTML = h;
}
function toast(text, gold = false, ms = 1800) { const t = $('toast'); t.textContent = text; t.classList.toggle('gold', gold); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
function hud() {
  $('xp').firstElementChild.style.width = Math.min(100, (g.xp / g.need) * 100) + '%';
  $('time').textContent = fmt(g.t);
  $('time').style.color = g.t >= GOAL ? '#ffd060' : '';
  $('lv').textContent = 'Lv ' + g.lvl;
  hudExtra();
  $('kills').textContent = '처치 ' + g.kills.toLocaleString();
  const b = g.bosses[0];
  show('boss', !!b);
  if (b) { $('boss').querySelector('.n').textContent = ENEMIES[b.type].name + (b.hp < b.max * 0.5 ? ' · 격노' : ''); $('boss').querySelector('i').style.width = (100 * Math.max(0, b.hp)) / b.max + '%'; }
  items();
}

function events() {
  for (const e of g.ev) {
    switch (e.k) {
      case 'swing': sfx.play('swing', e); break;
      case 'hit': sfx.play('hit'); break;
      case 'die': sfx.play('die'); break;
      case 'gem': sfx.play('gem'); break;
      case 'level': sfx.play('level'); break;
      case 'chest': sfx.play('chest'); break;
      case 'hurt': sfx.play('hurt'); break;
      case 'dash': sfx.play('dash'); break;
      case 'bolt': sfx.play('bolt'); break;
      case 'nova': sfx.play('nova'); break;
      case 'throw': sfx.play('throw'); break;
      case 'boom': case 'slam': sfx.play(e.k); break;
      case 'toll': sfx.play('toll'); break;
      case 'cast': sfx.play('cast'); break;
      case 'fuse': sfx.play('fuse'); break;
      case 'pick': sfx.play('pick'); if (e.what === 'bomb') toast('성수가 터졌다', true, 1000); break;
      case 'event': sfx.play(e.boss ? 'boss' : 'event'); toast(e.text, false, e.boss ? 2600 : 1600); break;
      case 'elite': toast('정예가 나타났다', true, 1200); break;
      case 'bossdie': sfx.play('bossdie'); toast(ENEMIES[e.type].name + ' 처치', true, 2200); break;
      case 'revive': toast('되살아났다', true); break;
      case 'dead': sfx.play('dead'); break;
      case 'ult': sfx.play('boss'); sfx.play('bolt'); toast(ULTS[e.char].name, true, 1400); break;
      case 'shrineup': toast('성소가 깨어났다', true, 1200); break;
      case 'shrine': sfx.play('chest'); toast(e.what === 'spring' ? '축복의 샘 · 체력 회복, 20초 강해짐' : '시련 시작 · 모두 쓰러뜨려라', e.what === 'spring', 1800); break;
      case 'trialdone': sfx.play('chest'); toast('시련을 넘었다', true, 1400); break;
      case 'merchant': toast('떠돌이 상인이 왔다', true, 1600); break;
      case 'merchantgone': toast('상인이 떠났다', false, 1000); break;
      case 'buy': sfx.play('chest'); break;
      case 'shieldbreak': sfx.play('hit'); break;
      case 'arcana': toast('비전 · ' + ARCANA[e.id].name, true, 1400); break;
    }
  }
}

// ── 멈춤·결과 ──
function statsHTML() {
  const P = g.P;
  const rows = [['비전', g.arcana.map((a) => ARCANA[a].name).join(', ') || '-'], ['특화', g.wp.filter((w) => w.spec).length + '개'], ['체력', `${Math.ceil(g.p.hp)} / ${P.maxHp}`], ['피해', `×${P.might.toFixed(2)}`], ['범위', `×${P.area.toFixed(2)}`], ['재사용', `×${P.haste.toFixed(2)}`], ['이동', `×${P.speed.toFixed(2)}`], ['치명타', `${Math.round(P.crit * 100)}%`], ['방어', P.armor], ['회복', `${P.regen.toFixed(2)}/초`]];
  return rows.map(([a, b]) => `<span>${a}</span><i>${b}</i>`).join('');
}
function pause(on) {
  if (!g || g.over) return;
  if (on && g.choice) return;
  mode = on ? 'pause' : 'play';
  if (on) { $('pStats').innerHTML = statsHTML(); only('pause'); } else { only(null); view.focus(); }
}
$('bResume').onclick = () => pause(false);
$('bQuit').onclick = () => { g.over = true; g.quit = true; mode = 'play'; only(null); };

let resultShown = false;
function result() {
  if (resultShown) return; resultShown = true;
  checkAch();
  const em = embersOf(g);
  if (!AUTO && g.won && g.heat >= S.heatMax && S.heatMax < HEAT.length - 1) S.heatMax = g.heat + 1;
  S.total.kills += g.kills; S.total.runs++;
  S.embers += em; S.best.t = Math.max(S.best.t, g.t); S.best.kills = Math.max(S.best.kills, g.kills); save.write(S);
  $('rTitle').textContent = g.won ? '새벽을 지켜냈다' : '쓰러졌다';
  $('rTitle').style.color = g.won ? '#ffe8a0' : '#ff6a7a';
  $('rStats').innerHTML = [['버틴 시간', fmt(g.t)], ['처치', g.kills.toLocaleString()], ['레벨', g.lvl], ['보스', g.bossKills], ['난이도', HEAT[g.heat].name], ['얻은 잿불', `+${em}`], ['가진 잿불', S.embers]].map(([a, b]) => `<span>${a}</span><i>${b}</i>`).join('');
  const dm = Object.entries(g.dmgBy).filter(([k]) => WEAPONS[k]).sort((a, b) => b[1] - a[1]);
  const top = dm[0] ? dm[0][1] : 1;
  $('rDmg').innerHTML = dm.map(([k, v]) => `<div><span>${WEAPONS[k].name}</span><u><i style="width:${(100 * v) / top}%"></i></u><em>${Math.round(v).toLocaleString()}</em></div>`).join('');
  mode = 'result'; show('hud', false); only('result');
}
$('rRetry').onclick = () => { resultShown = false; start(); };
$('rHome').onclick = () => { resultShown = false; title(); };

// ── 처음 화면·제단 ──
function title() {
  mode = 'title'; show('hud', false); only('title');
  const box = $('chars'); box.innerHTML = '';
  for (const id in CHARS) {
    const c = CHARS[id], own = S.chars[id];
    const el = document.createElement('div'); el.className = 'char' + (S.char === id ? ' sel' : '') + (own ? '' : ' lock');
    const f = heroFrames(id).idle, cv = document.createElement('canvas'); cv.width = f.w * 4; cv.height = f.h * 4; cv.className = 'px';
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(f.c, 0, 0, cv.width, cv.height);
    el.appendChild(cv);
    el.insertAdjacentHTML('beforeend', `<div class="nm">${c.name}</div><div class="tt">${c.title}</div><div class="ds">${own ? c.desc : `잿불 ${c.cost}으로 풀기`}</div>`);
    el.onclick = () => {
      if (!own) { if (S.embers >= c.cost) { S.embers -= c.cost; S.chars[id] = true; S.char = id; save.write(S); sfx.ensure(); sfx.play('chest'); } title(); return; }
      S.char = id; save.write(S); title();
    };
    box.appendChild(el);
  }
  const hb = $('heat'); hb.innerHTML = '';
  if (S.heatMax > 0) for (let i = 0; i <= S.heatMax; i++) { const b = document.createElement('button'); b.textContent = HEAT[i].name; b.className = S.heat === i ? 'sel' : ''; b.onclick = () => { S.heat = i; save.write(S); title(); }; hb.appendChild(b); }
  if (S.heatMax > 0 && S.heat > 0) hb.insertAdjacentHTML('beforeend', `<div style="color:#ff8a9a;font-size:12px">${HEAT.slice(1, S.heat + 1).map((h) => h.desc).join(' · ')} · 잿불 ×${1 + 0.25 * S.heat}</div>`);
  $('tEmbers').textContent = `잿불 ${S.embers}` + (S.best.t ? ` · 최고 ${fmt(S.best.t)} 생존, ${S.best.kills.toLocaleString()} 처치` : '');
}
function shop() {
  mode = 'shop'; only('shop');
  $('sEmbers').textContent = `잿불 ${S.embers}`;
  const box = $('shopList'); box.innerHTML = '';
  for (const k in META) {
    const m = META[k], lv = S.meta[k] || 0, cost = m.cost * (lv + 1), max = lv >= m.max;
    const el = document.createElement('div'); el.className = 's';
    el.innerHTML = `<div><div class="nm">${m.name}</div><div class="ds">${m.desc}</div><div class="pip">${'◆'.repeat(lv)}${'◇'.repeat(m.max - lv)}</div></div>`;
    const b = document.createElement('button'); b.textContent = max ? '완성' : `${cost} 잿불`; b.disabled = max || S.embers < cost;
    b.onclick = () => { S.embers -= cost; S.meta[k] = lv + 1; save.write(S); sfx.ensure(); sfx.play('pick'); shop(); };
    el.appendChild(b); box.appendChild(el);
  }
}
$('bStart').onclick = start;
$('bShop').onclick = shop;
$('bShopBack').onclick = title;
$('bAch').onclick = () => {
  mode = 'ach'; only('ach');
  $('achList').innerHTML = ACH.map((a) => `<div class="${S.ach[a.id] ? 'got' : ''}"><i>${a.r}</i><b>${S.ach[a.id] ? '✓ ' : ''}${a.name}</b>${a.desc}</div>`).join('');
};
$('bAchBack').onclick = title;

// ── 고리 ──
let last = performance.now(), acc = 0, achT2 = 0;
function frame(now) {
  const real = Math.min(0.1, (now - last) / 1000); last = now;
  if (g && (mode === 'play' || mode === 'pause' || mode === 'result')) {
    let simDt = 0;
    if (mode === 'play' && !g.choice && !g.over) {
      if (g.stop > 0) g.stop -= real;
      else {
        acc += real; let n = 0;
        while (acc >= 1 / 60 && n < 4) { acc -= 1 / 60; n++; step(g, 1 / 60, input()); simDt += 1 / 60; if (g.choice || g.stop > 0) { acc = 0; break; } }
      }
    }
    events();
    R.draw(g, simDt, mode === 'play' && !g.choice ? real : 0);
    g.ev.length = 0;
    if (mode === 'play') { hud(); renderChoice(); if ((achT2 = (achT2 + 1) % 30) === 0) checkAch(); }
    if (g.over && mode === 'play') { if (!g.deadAt) g.deadAt = now; if (now - g.deadAt > (g.quit ? 0 : 1400)) result(); }
  }
  requestAnimationFrame(frame);
}
title();
if (AUTO || Q.has('go')) start();
requestAnimationFrame(frame);
