// 박자 주먹 — 흐름·입력·시계. 화면과 판정은 모두 오디오 시계로 계산한 곡 시간을 쓴다.
import { newGame, step, bot, rank, intro } from './sim.js?v=mxhompx5';
import { STAGES, BOSSES } from './data.js?v=mxhompx5';
import { Music, makeSong } from './music.js?v=mxhompx5';
import { render, W, H } from './render.js?v=mxhompx5';

const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const AUTO = Q.has('auto'), MUTE = Q.has('mute');
window.addEventListener('error', (e) => { $('err').textContent += e.message + '\n'; });

const cv = $('view'), ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;
function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  const k = s >= 2 ? Math.floor(s) : s;
  cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px';
  const r = cv.getBoundingClientRect();
  $('bossName').style.top = r.top + 22 * k + 'px';
}
addEventListener('resize', fit); fit();

const music = new Music();
music.setMuted(MUTE);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('beat.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('beat.' + k, JSON.stringify(v)); } catch {} } };
let offset = store.get('offset', 0);

// ── 시계 ──
// 오디오가 안 돌면(자동 재생 막힘 등) performance 시계로 대신한다.
let clk = { mode: 'perf', p0: 0, lastCt: -1, lastPn: 0, pausedAt: null };
function songTime() {
  const c = music.ctx;
  if (clk.mode === 'audio' && c) {
    const pn = performance.now(), ct = c.currentTime;
    if (ct !== clk.lastCt) { clk.lastCt = ct; clk.lastPn = pn; }
    const smooth = c.state === 'running' ? Math.min(0.03, (pn - clk.lastPn) / 1000) : 0;
    return ct + smooth - music.t0 - music.latency() - offset;
  }
  if (clk.pausedAt !== null) return clk.pausedAt;
  return (performance.now() - clk.p0) / 1000 - offset;
}

// ── 상태 ──
let g = null, mode = 'title', presses = [], keys = new Set(), stageI = 0, lastT = 0;
const KEYMAP = { KeyJ: 'P', KeyZ: 'P', KeyK: 'K', KeyX: 'K', KeyL: 'D', KeyC: 'D', ShiftLeft: 'D', ShiftRight: 'D', Space: 'S' };

async function startStage(i) {
  stageI = i;
  const keepHp = g && g.clear && i === g.stage + 1 ? Math.min(100, g.p.hp + 40) : 100;
  g = newGame(i, { hp: keepHp, seed: (Date.now() & 0xffff) + i });
  presses = [];
  try {
    music.ensure();
    if (music.ctx.state !== 'running') await Promise.race([music.ctx.resume(), new Promise((r) => setTimeout(r, 300))]);
  } catch {}
  const song = makeSong(i, STAGES[i].bpm);
  if (music.ctx && music.ctx.state === 'running') { music.start(song, 0.25); clk.mode = 'audio'; }
  else { clk.mode = 'perf'; clk.p0 = performance.now() + 250; music.song = song; }
  music.setTier(0);
  mode = 'play';
  for (const id of ['title', 'result', 'pause', 'cal']) $(id).classList.remove('on');
  banner(STAGES[i].name, STAGES[i].sub + ' · ' + STAGES[i].bpm + ' BPM');
  cv.focus();
}

let bannerT = 0;
function banner(t, s = '', red = false, ms = 1600) {
  const b = $('banner'); b.querySelector('.t').textContent = t; b.querySelector('.s').textContent = s;
  b.querySelector('.t').classList.toggle('red', red); b.classList.add('on');
  clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('on'), ms);
}
function callout(text) { const c = $('call'); c.textContent = text; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); }

function handleEvents() {
  for (const e of g.events) {
    switch (e.k) {
      case 'count': banner(String(e.n), '박에 맞춰 J·K', false, 380); break;
      case 'go': banner('GO!', '', false, 500); break;
      case 'hit': music.sfx('hit', e); break;
      case 'dropHit': music.sfx('hit', { ...e, combo: true }); break;
      case 'whiff': music.sfx('whiff'); break;
      case 'miss': music.sfx('miss'); break;
      case 'parry': case 'block': music.sfx('parry'); break;
      case 'hurt': music.sfx('hurt'); break;
      case 'ko': music.sfx('ko'); break;
      case 'dodge': music.sfx('dodge'); break;
      case 'combo': callout(e.name); break;
      case 'drop': music.sfx('drop'); banner('DROP!', '8박 동안 박마다 때리면 화면 전체 타격', false, 1200); break;
      case 'wave': banner(`${e.n} / ${e.of}`, '', false, 700); break;
      case 'boss': banner(e.name, '빨간 마름모가 오는 박에 받아치기', true, 2000); break;
      case 'phase': banner('광폭', '패턴이 빨라진다', true, 1000); break;
      case 'clear': setTimeout(() => showResult(true), 1200); banner('CLEAR!', '', false, 1200); break;
      case 'over': setTimeout(() => showResult(false), 900); banner('K.O.', '', true, 900); break;
    }
  }
}

function showResult(win) {
  if (mode !== 'play') return;
  mode = 'result';
  music.stop();
  const r = rank(g), s = g.stats;
  $('rTitle').textContent = win ? `${STAGES[g.stage].name} 클리어` : '쓰러졌다';
  $('rRank').textContent = win ? r.r : '—';
  $('rRank').style.color = { S: '#ffd23a', A: '#ff4fa3', B: '#3de0ff', C: '#7cff6a', D: '#aaa' }[r.r] || '#aaa';
  $('rStats').innerHTML = [['점수', Math.floor(g.score)], ['정확도', Math.round(r.acc * 100) + '%'], ['PERFECT', s.PERFECT], ['GREAT', s.GREAT], ['GOOD', s.GOOD], ['MISS', s.MISS],
    ['받아치기', s.parry], ['연속기', s.combos], ['최대 콤보', g.p.maxCombo], ['맞음', s.hurt]].map(([a, b]) => `<span>${a}</span><i>${b}</i>`).join('');
  const next = win && g.stage + 1 < STAGES.length;
  $('rNext').style.display = next ? '' : 'none';
  if (win) {
    store.set('unlocked', Math.max(store.get('unlocked', 0), Math.min(STAGES.length - 1, g.stage + 1)));
    const best = store.get('best', {}); best[g.stage] = Math.max(best[g.stage] || 0, Math.floor(g.score)); store.set('best', best);
    if (!next) $('rTitle').textContent = '소음왕을 쓰러뜨렸다 — 도시의 박자가 돌아왔다';
  }
  $('result').classList.add('on');
  ($('rNext').style.display ? $('rRetry') : $('rNext')).focus();
  drawStages();
}

// ── 입력 ──
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const t = songTime();
  if (mode === 'cal') { if (e.code === 'Space') calTap(t); e.preventDefault(); return; }
  if (mode === 'play' && e.code === 'Escape') return pause(true);
  if (mode === 'pause' && e.code === 'Escape') return pause(false);
  if (mode !== 'play') return;
  if (e.code === 'BracketLeft' || e.code === 'BracketRight') { offset += e.code === 'BracketLeft' ? -0.01 : 0.01; store.set('offset', offset); showOffT = performance.now(); return; }
  keys.add(e.code);
  const k = KEYMAP[e.code];
  if (k && !AUTO) { presses.push({ k, t }); e.preventDefault(); }
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); if (mode === 'play') pause(true); });
let showOffT = -1e9;

function pause(on) {
  if (on) { mode = 'pause'; $('pause').classList.add('on'); if (clk.mode === 'audio') music.ctx.suspend(); else clk.pausedAt = songTime(); $('bResume').focus(); }
  else {
    $('pause').classList.remove('on'); mode = 'play'; cv.focus();
    if (clk.mode === 'audio') music.ctx.resume(); else { clk.p0 = performance.now() - clk.pausedAt * 1000 - offset * 1000; clk.pausedAt = null; }
  }
}

// ── 박자 맞추기 ──
let cal = null;
async function calStart() {
  mode = 'cal'; $('title').classList.remove('on'); $('cal').classList.add('on');
  music.ensure(); await music.ctx.resume().catch(() => {});
  const old = offset; offset = 0;
  music.start(makeSong(0, 100), 0.3); clk.mode = 'audio'; music.setTier(0);
  cal = { taps: [], old };
  $('calN').textContent = '0 / 8'; $('calR').textContent = '';
}
function calTap(t) {
  if (!cal || cal.taps.length >= 8) return;
  const B = 60 / 100, n = Math.round(t / B);
  if (n < 4) return; // 카운트 마디는 건너뜀
  cal.taps.push(t - n * B);
  $('calN').textContent = cal.taps.length + ' / 8';
  if (cal.taps.length === 8) {
    const s = cal.taps.slice().sort((a, b) => a - b), med = (s[3] + s[4]) / 2;
    offset = Math.max(-0.25, Math.min(0.25, med)); store.set('offset', offset);
    $('calR').textContent = `보정 ${Math.round(offset * 1000)}ms 저장 (게임 중 [ ] 키로 10ms씩 조절)`;
  }
}
$('calDone').onclick = () => { music.stop(); if (cal && cal.taps.length < 8) offset = cal.old; mode = 'title'; $('cal').classList.remove('on'); $('title').classList.add('on'); };
$('bCal').onclick = calStart;

// ── 메뉴 ──
function drawStages() {
  const un = store.get('unlocked', 0), best = store.get('best', {});
  $('stages').innerHTML = '';
  STAGES.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = i === 0 ? 'big' : '';
    b.textContent = i === 0 ? '시작 — ' + s.name : `${s.sub} ${s.name}` + (best[i] ? ` (${best[i]})` : '');
    b.disabled = i > un;
    b.onclick = () => startStage(i);
    $('stages').appendChild(b);
    if (i === 0) $('stages').appendChild(document.createElement('br'));
  });
}
drawStages();
$('bResume').onclick = () => pause(false);
$('bQuit').onclick = () => home();
$('rNext').onclick = () => startStage(stageI + 1);
$('rRetry').onclick = () => { g = null; startStage(stageI); };
$('rHome').onclick = () => home();
function home() { music.stop(); if (music.ctx && music.ctx.state === 'suspended') music.ctx.resume(); mode = 'title'; for (const id of ['result', 'pause']) $(id).classList.remove('on'); $('title').classList.add('on'); $('bossName').style.display = 'none'; }

// ── 루프 ──
function frame() {
  requestAnimationFrame(frame);
  if (window.__frozen) return;
  if (!g) { ctx.fillStyle = '#07040e'; ctx.fillRect(0, 0, W, H); return; }
  if (mode === 'play') {
    const t = songTime();
    if (t > lastT || t < lastT - 1) {
      let mx = 0, my = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
      let inp = { mx, my, presses };
      if (AUTO) inp = bot(g, t, 0);
      presses = [];
      step(g, t, inp);
      lastT = t;
      handleEvents();
      music.setTier(g.tier);
    }
  }
  render(ctx, g, { offset, showOffset: performance.now() - showOffT < 2000 });
  const bn = $('bossName');
  if (g.boss && !g.boss.dead && mode === 'play') { bn.style.display = 'block'; bn.textContent = g.boss.T.name; } else bn.style.display = 'none';
}
requestAnimationFrame(frame);

// 테스트·시연용
window.__beat = { get g() { return g; }, startStage, music, songTime, get mode() { return mode; } };
if (Q.has('stage')) {
  const go = () => { removeEventListener('pointerdown', go); startStage(+Q.get('stage') || 0); };
  addEventListener('pointerdown', go);
}
