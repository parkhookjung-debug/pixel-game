// main.js — pixelcore 앱 하나, 장면 하나. 입력 → sim → 그리기.
import { createApp, registerSynthAlias } from '../engine/pixelcore.js';
import { createSim, W, H, STAGES } from './sim.js?v=mxfmhiz4';
import { bakeStage, envFor, ambFor, rampForEnemy, drawPlayer, drawEnemy, drawProjs, drawFx, drawHidden, drawWorldText, drawWorldText2d, disintegrate } from './render.js?v=mxfmhiz4';
import { startFallback } from './fallback.js?v=mxfmhiz4';
import { ELEMS } from './data.js?v=mxfmhiz4';
import { createHud, loadDex } from './hud.js?v=mxfmhiz4';
import { loadForge, saveForge, checkUnlocks, swordOptions } from './forge.js?v=mxfmhiz4';

const KEYS = {
  ArrowLeft: ['left'], KeyA: ['left'], ArrowRight: ['right'], KeyD: ['right'], ArrowUp: ['up'], KeyW: ['up'], ArrowDown: ['down'], KeyS: ['down'],
  KeyJ: ['attack'], Space: ['dash'], ShiftLeft: ['dash'], ShiftRight: ['dash'], KeyK: ['dash'],
  Digit1: ['s1'], Digit2: ['s2'], Digit3: ['s3'], Digit4: ['s4'], Digit5: ['s5'], KeyR: ['hidden'], Escape: ['pause'], KeyP: ['pause'],
};
const ACTIONS = ['left', 'right', 'up', 'down', 'attack', 'dash', 's1', 's2', 's3', 's4', 's5', 'hidden', 'pause'];

registerSynthAlias('sword_parry', 'pickup', 1.8);
registerSynthAlias('sword_deflect', 'blip', 1.5);
registerSynthAlias('skill_cast', 'ignite', 1.1);
registerSynthAlias('hidden_burst', 'explosion', 0.7);

let app = null, hud = null, bakedStage = 0;
const forge = loadForge(); // 대장간: 강화 수치와 검혼은 판이 끝나도 남는다
let saveT = 0;
// 이번 판에 든 검: 출정할 때 대장간 설정에서 시작해, 스킬 조합에 따라 판 중에 바꿀 수 있다
const run = { path: forge.path, variant: null, hidden: null };
const equip = () => g.setSword(forge.lv, run.path, forge.dye, run.hidden, run.variant);
const SOUND = { swing: ['whoosh', 0.35], hit: ['hit', 0.45], parry: ['sword_parry', 1], deflect: ['sword_deflect', 0.8], hurt: ['hurt', 0.8], kill: ['land', 0.5], dash: ['dash', 0.5],
  skill: ['skill_cast', 0.6], hidden: ['hidden_burst', 1], hiddenTick: ['hit', 0.7], hiddenEnd: ['explosion', 1], groggy: ['growl', 0.8], offer: ['pickup', 0.6], shoot: ['blip', 0.15], soul: ['blip', 0.12] };
let lastHit = 0;
function sound(name, d) {
  const s = SOUND[name]; if (!s || !app?.audio) return;
  if (name === 'hit' || name === 'swing' || name === 'soul') { const now = performance.now(); if (now - lastHit < 45) return; lastHit = now; }
  try { app.audio.play(s[0], { gain: s[1], pitch: name === 'swing' && d ? 0.8 : 0.9 + Math.random() * 0.2 }); } catch { /* 소리 없음 */ }
}

const g = createSim({
  wallet: () => forge.souls, // 상점은 대장간과 같은 검혼 주머니
  spend(n) { forge.souls = Math.max(0, forge.souls - n); saveForge(forge); },
  dress(e) { e.ramp = e.tint != null ? ELEMS[e.tint].ramp : rampForEnemy(e); }, // 새 잡몹은 속성 색으로 물든다 (팔레트 안의 색)
  event(name, d) {
    sound(name, d); hud?.onEvent(name, d); if (name === 'kill') disintegrate(g, d);
    if (name === 'soul') { forge.souls += d; forge.total += d; const now = performance.now(); if (now - saveT > 1500) { saveT = now; saveForge(forge); } }
    // 여러 판에 걸친 기록 → 히든 검 해금
    const S = forge.stats;
    if (!g.lab) {
      if (name === 'parry') S.parries++;
      else if (name === 'kill' && !d.type.startsWith('dummy')) S.kills++;
      else if (name === 'dead') { S.deaths++; S.runs++; if (g.endless) S.bestEndless = Math.max(S.bestEndless ?? 0, g.endless.t); }
      else if (name === 'victory') { S.clears++; S.runs++; }
      else if (name === 'infuse' && !S.elems.includes(d.main)) S.elems.push(d.main);
      if (['parry', 'kill', 'dead', 'victory', 'infuse', 'hiddenUnlocked'].includes(name)) {
        const fresh = checkUnlocks(forge, Object.keys(loadDex()).length);
        for (const k of fresh) { (g.newHidden ??= []).push(k); hud?.onEvent('hsword', k); sound('hidden'); }
        if (fresh.length) saveForge(forge);
      }
    }
    if (name === 'dead' || name === 'victory') saveForge(forge);
  },
});

/** 갈림길에서만 가는 땅은 비슷한 땅의 그림을 빌린다 (STAGES[].look) */
const lookOf = (stage) => STAGES[stage - 1]?.look ?? stage;
function rebake(stage) {
  if (!app || bakedStage === stage) return;
  bakedStage = stage;
  app.setLayers(bakeStage(stage));
  app.renderer.setEnvironment(envFor(stage));
}

const scene = {
  camera: { x: 0, y: 0, shakeX: 0, shakeY: 0 },
  enter(a) { app = a; app.renderer.preloadPalette('sword'); bakedStage = 0; rebake(1); },
  update(dt) {
    const I = app.input, P = I.pointer;
    if (I.pressed('pause') && hud) { if (hud.mode === 'pause') hud.resume(); else if (g.lab && hud.mode === 'play') { quit(); hud.title(); } else hud.pause(); }
    if (g.paused || hud?.mode !== 'play') { g.update(dt * 0, NOINPUT); return; }
    const aim = P && P.x >= 0 && P.inside !== false ? [P.x, P.y] : null;
    g.update(dt, {
      left: I.down('left'), right: I.down('right'), up: I.down('up'), down: I.down('down'), aim,
      attackPressed: I.pressed('attack') || !!P?.pressed, attackHeld: I.down('attack') || !!P?.down,
      dashPressed: I.pressed('dash'), hiddenPressed: I.pressed('hidden'), click: P?.pressed && aim ? aim : null,
      skill: [I.pressed('s1'), I.pressed('s2'), I.pressed('s3'), I.pressed('s4'), I.pressed('s5')], skillDown: [I.down('s1'), I.down('s2'), I.down('s3'), I.down('s4'), I.down('s5')],
    });
    rebake(lookOf(g.stage));
    const s = g.shake; this.camera.shakeX = s > 0 ? Math.round((Math.random() - 0.5) * s) : 0; this.camera.shakeY = s > 0 ? Math.round((Math.random() - 0.5) * s) : 0;
  },
  render(r) {
    if (hud?.mode === 'title' || !g.player) return;
    const list = [...g.enemies.filter((e) => !e.dead), g.player].sort((a, b) => a.y - b.y);
    for (const e of list) if (e === g.player) drawPlayer(r, g); else drawEnemy(r, g, e);
    drawProjs(r, g);
    drawFx(r, g);
    drawHidden(r, g);
  },
  drawUi(ui) {
    if (hud?.mode !== 'title') drawWorldText(ui, g);
  },
  drawUi2d(ui) {
    if (hud?.mode !== 'title') drawWorldText2d(ui, g);
  },
  inspect() { const p = g.player; return { state: g.state, stage: g.stage, phase: g.phase, hp: Math.round(p.hp), combo: p.combo, enemies: g.enemies.length, hidden: g.hiddenSpec?.name ?? null, mode: hud?.mode }; },
  boxes() { const p = g.player; return [{ name: 'hero', x: p.x - 6, y: p.y - 18, w: 12, h: 18 }]; },
};
const NOINPUT = { skill: [] };

function quit() { g.state = 'idle'; g.endless = null; g.enemies = []; g.projs = []; g.fx = []; g.parts = []; g.floats = []; g.hidden = null; g.lab = false; rebake(1); }

const canvas = document.getElementById('view');
const OPTS = { input: { actions: ACTIONS, keys: KEYS, padButtons: {} }, audio: { manifest: {}, storageKey: 'oneSword.audio' } };
// pixelcore 렌더러(WebGL2)가 이 기기에서 안 뜨면 Canvas 2D 예비 렌더러로 같은 게임을 돌린다. ?lite=1 로 강제할 수 있다.
const forceLite = new URLSearchParams(location.search).has('lite');
try {
  if (forceLite) throw new Error('lite mode');
  app = await createApp({ canvas, width: W, height: H, seed: 7, scenes: { game: scene }, initial: 'game', ...OPTS });
} catch (err) {
  console.warn('[one-sword] pixelcore renderer unavailable, using the Canvas 2D fallback:', err);
  try { app?.stop?.(); } catch { /* 이미 멈춤 */ }
  bakedStage = 0;
  app = await startFallback({ scene, width: W, height: H, input: OPTS.input, audio: OPTS.audio, mood: () => ambFor(lookOf(g.stage)) });
  document.body.classList.add('lite');
}
hud = createHud(g, {
  start() { Object.assign(run, { path: forge.path, variant: null, hidden: forge.hidden }); equip(); g.newHidden = []; g.startRun(); rebake(1); },
  lab(ids) { Object.assign(run, { path: forge.path, variant: null, hidden: forge.hidden }); equip(); g.startLab(ids); rebake(1); },
  quit() { if (g.endless && g.state === 'play') forge.stats.bestEndless = Math.max(forge.stats.bestEndless ?? 0, g.endless.t); saveForge(forge); quit(); },
  /** 무한 모드: keep = 천하 평정한 그 검·스킬 그대로 이어서 */
  endless(keep) { if (!keep) { Object.assign(run, { path: forge.path, variant: null, hidden: forge.hidden }); equip(); g.newHidden = []; } g.startEndless(keep); rebake(1); }, sound, forge,
  applySword() { Object.assign(run, { path: forge.path, variant: null, hidden: forge.hidden }); equip(); },
  /** 스킬 조합(skills)으로 고를 수 있는 검들 */
  swordOptions: (skills) => swordOptions(skills, forge.lv, run),
  runSword: () => ({ ...run }),
  pickSword(choice) { Object.assign(run, choice); equip(); },
});
let lastT = performance.now();
(function hudLoop(t) { hud.sync(Math.min(0.1, (t - lastT) / 1000)); lastT = t; requestAnimationFrame(hudLoop); })(lastT);
hud.title();
if (!app.fallback) { app.start(); canvas.focus(); }
globalThis.__game = g;
addEventListener('pagehide', () => saveForge(forge));
