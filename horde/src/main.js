// 천 번 베기 — 흐름·입력·화면 글자. 규칙은 sim.js, 그림은 render.js.
import { createGame, step, pick, reroll, bot, embersOf, cardOf } from './sim.js';
import { WEAPONS, PASSIVES, CHARS, META, ENEMIES, GOAL } from './data.js';
import { makeRenderer, W, H } from './render.js';
import { iconCanvas, heroFrames } from './art.js';
import { Sfx } from './audio.js';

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
S.chars ||= { hwi: true }; S.meta ||= {};

// ── 상태 ──
let g = null, R = null, mode = 'title', keys = new Set(), dashQ = false;
let mouse = { x: 0, y: 0, t: -99 };
let shownChoice = null, cardFocus = 0;

const show = (id, on = true) => $(id).classList.toggle('on', on);
const OVS = ['title', 'shop', 'level', 'chestOv', 'victory', 'pause', 'result'];
const only = (id) => { for (const o of OVS) show(o, o === id); };

function start() {
  sfx.ensure();
  const seed = +(Q.get('seed') || (Date.now() & 0xffffff));
  g = createGame({ seed, char: S.char, meta: S.meta });
  window.__game = g;
  // 스크린샷·데모용: ?ff=초 만큼 봇으로 빨리 감기
  const ff = +(Q.get('ff') || 0);
  while (g.t < ff && !g.over) { if (g.choice) pick(g, g.choice.kind === 'level' ? Math.max(0, g.choice.cards.findIndex((c) => c.kind === 'weapon')) : 0); else step(g, 1 / 60, bot(g)); g.ev.length = 0; }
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
    if (e.code === 'Escape' || e.code === 'KeyP') pause(true);
    if (g && g.choice) choiceKey(e);
    if (e.code === 'KeyM') { sfx.setMuted(!sfx.muted); }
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
  let mx = 0, my = 0;
  for (const k of keys) if (MOVE[k]) { mx += MOVE[k][0]; my += MOVE[k][1]; }
  let aim = null;
  if (performance.now() - mouse.t < 2500 && R) {
    const c = R.st.cam, wx = c.x - W / 2 + mouse.x, wy = c.y - H / 2 + mouse.y;
    if (Math.hypot(wx - g.p.x, wy - (g.p.y - 6)) > 6) aim = Math.atan2(wy - (g.p.y - 6), wx - g.p.x);
  }
  const d = dashQ; dashQ = false;
  return { mx, my, dash: d, aim };
}

// ── 고르기 화면 ──
function choiceKey(e) {
  const c = g.choice;
  if (c.kind === 'level') {
    const n = +e.key; if (n >= 1 && n <= c.cards.length) choose(n - 1);
    if (e.code === 'KeyR') doReroll();
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { cardFocus = (cardFocus + 1) % c.cards.length; focusCard(); }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { cardFocus = (cardFocus + c.cards.length - 1) % c.cards.length; focusCard(); }
    if (e.code === 'Enter' || e.code === 'Space') choose(cardFocus);
  } else if (c.kind === 'chest' && (e.code === 'Enter' || e.code === 'Space')) choose(0);
}
function focusCard() { [...$('cards').children].forEach((el, i) => el.classList.toggle('focus', i === cardFocus)); }
let choiceAt = 0;
function choose(i) {
  if (performance.now() - choiceAt < 250) return; // 실수로 눌러 넘기지 않게
  pick(g, i); shownChoice = null; only(null); items(); view.focus();
}
function doReroll() { if (reroll(g)) { shownChoice = null; sfx.play('pick'); } }
function renderChoice() {
  const c = g.choice;
  if (!c) { if (shownChoice) { shownChoice = null; only(null); } return; }
  if (shownChoice === c && !(c.kind === 'level' && c.cards !== shownChoice._cards)) return;
  shownChoice = c; choiceAt = performance.now();
  if (c.kind === 'level') {
    c._cards = c.cards; cardFocus = 0;
    $('lvTitle').textContent = `레벨 업 · Lv ${g.lvl - g.pending + 1}`;
    const box = $('cards'); box.innerHTML = '';
    c.cards.forEach((cd, i) => {
      const el = document.createElement('div');
      el.className = 'card ' + cd.kind;
      el.innerHTML = `${cd.isNew ? '<div class="new">새로 얻기</div>' : ''}<div class="key">${i + 1}</div>`;
      const ic = iconCanvas(cd.id, 4); const cv = document.createElement('canvas'); cv.width = ic.width; cv.height = ic.height; cv.className = 'px'; cv.getContext('2d').drawImage(ic, 0, 0); el.appendChild(cv);
      el.insertAdjacentHTML('beforeend', `<div class="nm">${cd.name}</div><div class="lvl">${cd.lv ? (cd.isNew ? (cd.kind === 'weapon' ? '무기' : '강화') : 'Lv ' + cd.lv) : ''}</div><div class="tx">${cd.text}</div>${cd.evo ? `<div class="evo">진화: ${cd.evo}</div>` : ''}`);
      el.onclick = () => choose(i);
      box.appendChild(el);
    });
    $('bReroll').style.display = g.rerolls > 0 ? '' : 'none';
    $('bReroll').textContent = `다시 뽑기 (${g.rerolls}) · R`;
    only('level'); focusCard();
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
  if (AUTO && c.kind === 'level') setTimeout(() => g.choice === c && choose(Math.max(0, c.cards.findIndex((x) => x.kind === 'weapon'))), 700);
}
$('bReroll').onclick = doReroll;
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
function toast(text, gold = false, ms = 1800) { const t = $('toast'); t.textContent = text; t.classList.toggle('gold', gold); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
function hud() {
  $('xp').firstElementChild.style.width = Math.min(100, (g.xp / g.need) * 100) + '%';
  $('time').textContent = fmt(g.t);
  $('time').style.color = g.t >= GOAL ? '#ffd060' : '';
  $('lv').textContent = 'Lv ' + g.lvl;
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
    }
  }
}

// ── 멈춤·결과 ──
function statsHTML() {
  const P = g.P;
  const rows = [['체력', `${Math.ceil(g.p.hp)} / ${P.maxHp}`], ['피해', `×${P.might.toFixed(2)}`], ['범위', `×${P.area.toFixed(2)}`], ['재사용', `×${P.haste.toFixed(2)}`], ['이동', `×${P.speed.toFixed(2)}`], ['치명타', `${Math.round(P.crit * 100)}%`], ['방어', P.armor], ['회복', `${P.regen.toFixed(2)}/초`]];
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
  const em = embersOf(g);
  S.embers += em; S.best.t = Math.max(S.best.t, g.t); S.best.kills = Math.max(S.best.kills, g.kills); save.write(S);
  $('rTitle').textContent = g.won ? '새벽을 지켜냈다' : '쓰러졌다';
  $('rTitle').style.color = g.won ? '#ffe8a0' : '#ff6a7a';
  $('rStats').innerHTML = [['버틴 시간', fmt(g.t)], ['처치', g.kills.toLocaleString()], ['레벨', g.lvl], ['보스', g.bossKills], ['얻은 잿불', `+${em}`], ['가진 잿불', S.embers]].map(([a, b]) => `<span>${a}</span><i>${b}</i>`).join('');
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

// ── 고리 ──
let last = performance.now(), acc = 0;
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
    if (mode === 'play') { hud(); renderChoice(); }
    if (g.over && mode === 'play') { if (!g.deadAt) g.deadAt = now; if (now - g.deadAt > (g.quit ? 0 : 1400)) result(); }
  }
  requestAnimationFrame(frame);
}
title();
if (AUTO || Q.has('go')) start();
requestAnimationFrame(frame);
