// gamefx.js — 게임성(Claude) 쪽에서 새로 만든 규칙의 그림: 보스 위험 지대(hz), 낙인(brand), 결계(ward),
// 적 표시(etag: 정예 기운·방패·폭탄 심지·추격귀 속도), 무당의 축복(link), 중간 보스 호위 사슬(tether), 최후의 결전(arena), 독늪 웅덩이(bog).
// 판정은 sim.js가 하고 여기서는 g.fx를 읽어 그리기만 한다. render.js의 drawFx가 부른다.
// 모양은 '무엇이 언제 맞는지'를 읽히게 하는 최소한만 그린다 — 더 예쁘게 다듬는 건 디자인(Codex) 몫.
import { ELEMS } from './data.js?v=mxhompx5';

const TAU = Math.PI * 2;
const ADD = { blend: 'add', lit: false, gain: 1.4, z: 0 }, ALPHA = { blend: 'alpha', lit: false, gain: 1, z: 0 };
const WARN = 0xff3048, HOT = 0xffe0a0;

/** 그렸으면 true */
export function drawGameFx(r, g, f) {
  const fx = r.fx;
  switch (f.kind) {
    case 'hz': hazard(fx, g, f); return true;
    case 'brand': brand(fx, g, f); return true;
    case 'ward': ward(fx, g, f); return true;
    case 'etag': etag(fx, g, f.owner); return true;
    case 'link': { const k = f.t / f.life, E = f.ramp ?? [0, 0, 0xe62a44, 0xff8a98, 0xffe0e4]; fx.style(ADD); fx.line(f.x, f.y - 6, f.x2, f.y2 - 6, 1, E[3], 1 - k); fx.ring(f.x2, f.y2 - 6, 4 + k * 8, 1, E[4], 1 - k); return true; }
    case 'tether': tether(fx, g, f.owner); return true;
    case 'arena': arena(fx, g, f); return true;
    case 'bog': { // 독늪 웅덩이: 부글거리는 타원
      const E = ELEMS[5].ramp, a = Math.min(1, f.t / 0.4) * Math.min(1, (f.life - f.t) / 0.6), sq = 1 / 1.6;
      fx.style(ALPHA); fx.ellipse(f.x, f.y, f.rad, f.rad * sq, E[1], 0.45 * a);
      fx.style(ADD); fx.ring(f.x, f.y, f.rad, 1, E[2], 0.6 * a, sq);
      for (let i = 0; i < 3; i++) { const q = (g.t * 0.8 + i / 3) % 1, x = f.x + Math.cos(i * 2.1 + f.x) * f.rad * 0.5, y = f.y + Math.sin(i * 2.1 + f.y) * f.rad * 0.3; fx.ring(x, y - q * 3, 1 + q * 2, 1, E[3], a * (1 - q)); }
      return true; }
  }
  return false;
}

/** 보스 위험 지대: 경고(바닥에 차오르는 붉은 표시) → 터짐 */
function hazard(fx, g, f) {
  const E = f.ramp ?? [0x3a0610, 0x8c1024, 0xe62a44, 0xff8a98, 0xffe0e4];
  const warn = f.t < f.warn, k = warn ? f.t / f.warn : (f.t - f.warn) / Math.max(0.01, f.life - f.warn);
  const blink = 0.5 + 0.5 * Math.sin(g.t * (warn && k > 0.7 ? 40 : 18));
  if (f.shape === 'circle') {
    if (warn) {
      fx.style(ALPHA); fx.ellipse(f.x, f.y, f.rad, f.rad * 0.6, WARN, 0.12 + 0.1 * k);
      fx.style(ADD); fx.ring(f.x, f.y, f.rad, 1, WARN, 0.5 + 0.4 * blink, 0.6); fx.ring(f.x, f.y, f.rad * k, 1, E[3], 0.8, 0.6);
    } else {
      fx.style(ADD); fx.glow(f.x, f.y - 4, f.rad * 1.4, E[3], 0.7 * (1 - k)); fx.ring(f.x, f.y, f.rad * (0.8 + k * 0.6), 2, HOT, 1 - k, 0.6);
      for (let i = 0; i < 5; i++) { const a = i * 1.26 + f.x; fx.line(f.x, f.y, f.x + Math.cos(a) * f.rad * (0.5 + k), f.y + Math.sin(a) * f.rad * 0.6 * (0.5 + k), 1, E[4], 0.8 * (1 - k)); }
    }
  } else if (f.shape === 'line') {
    const a = f.a + (warn ? 0 : (f.sweep ?? 0) * (f.t - f.warn)), x2 = f.x + Math.cos(a) * f.len, y2 = f.y + Math.sin(a) * f.len;
    if (warn) {
      fx.style(ADD); fx.line(f.x, f.y - 4, x2, y2 - 4, 1, WARN, 0.4 + 0.5 * blink);
      fx.band(f.x, f.y - 4, x2, y2 - 4, f.w * 2 * k, f.w * 2 * k, WARN, 0.15);
    } else {
      fx.style(ADD); fx.band(f.x, f.y - 4, x2, y2 - 4, f.w * 2.2, f.w * 2.2, E[3], 0.55 * (1 - k * 0.6)); fx.band(f.x, f.y - 4, x2, y2 - 4, f.w * 0.8, f.w * 0.8, HOT, 0.9 * (1 - k * 0.5));
    }
  } else if (f.shape === 'wave') {
    if (warn) { fx.style(ADD); fx.ring(f.x, f.y, 10 + 20 * k, 1, WARN, 0.6 * blink, 0.6); return; }
    const rad = (f.t - f.warn) * f.speed, a = Math.max(0, 1 - rad / f.max);
    fx.style(ADD); fx.ring(f.x, f.y, rad, f.w, E[3], 0.8 * a, 0.6); fx.ring(f.x, f.y, rad, 1, HOT, a, 0.6);
  } else if (f.shape === 'vortex') {
    const a = Math.min(1, f.t / 0.2) * Math.min(1, (f.life - f.t) / 0.2);
    fx.style(ADD);
    for (let i = 0; i < 3; i++) { const rr = ((f.t * 60 + i * 30) % 90); fx.ring(f.x, f.y, 90 - rr, 1, E[3], 0.5 * a * (rr / 90), 0.6); }
    for (let i = 0; i < 6; i++) { const t = -f.t * 5 + (i / 6) * TAU, rr = 30 + (i % 2) * 20; fx.line(f.x + Math.cos(t) * rr, f.y + Math.sin(t) * rr * 0.6, f.x + Math.cos(t + 0.5) * (rr - 10), f.y + Math.sin(t + 0.5) * (rr - 10) * 0.6, 1, E[4], 0.7 * a); }
  }
}

/** 낙인: 찍힌 적 머리 위에서 도는 문양. 쌓인 피해가 많을수록 크고 밝다 */
function brand(fx, g, f) {
  const E = ELEMS[f.elem].ramp;
  for (const e of f.list) {
    if (!e.brand || e.dead) continue;
    const acc = Math.min(1, e.brand.acc / 200), x = e.x, y = e.y - e.r - 12, rr = 4 + acc * 4, end = e.brand.t < 1;
    const blink = end ? 0.5 + 0.5 * Math.sin(g.t * 30) : 1;
    fx.style(ADD); fx.ring(x, y, rr, 1, E[3], 0.9 * blink);
    for (let i = 0; i < 3; i++) { const a = g.t * 3 + (i / 3) * TAU; fx.line(x + Math.cos(a) * rr, y + Math.sin(a) * rr, x + Math.cos(a + 2.1) * rr, y + Math.sin(a + 2.1) * rr, 1, E[4], 0.8 * blink); }
    fx.glow(x, y, rr * 1.6, E[2], (0.3 + acc * 0.4) * blink);
    fx.style(ALPHA); fx.ellipse(e.x, e.y + 1, e.r + 3, (e.r + 3) * 0.45, E[1], 0.35);
  }
}

/** 결계: 바닥에 그은 원과 도는 부적 네 장 */
function ward(fx, g, f) {
  const E = ELEMS[f.elem].ramp, a = Math.min(1, f.t / 0.2) * Math.min(1, (f.life - f.t) / 0.4), R = f.rad;
  fx.style(ALPHA); fx.ellipse(f.x, f.y, R, R * 0.6, E[1], 0.16 * a);
  fx.style(ADD); fx.ring(f.x, f.y, R, 1, E[3], 0.8 * a, 0.6); fx.ring(f.x, f.y, R - 4, 1, E[2], 0.4 * a, 0.6);
  for (let i = 0; i < 4; i++) {
    const t = f.t * 0.8 + (i / 4) * TAU, x = f.x + Math.cos(t) * R, y = f.y + Math.sin(t) * R * 0.6;
    fx.style(ALPHA); fx.rect(Math.round(x) - 1, Math.round(y) - 7, 3, 6, E[4], a); fx.rect(Math.round(x), Math.round(y) - 6, 1, 4, E[1], a);
    fx.style(ADD); fx.glow(x, y - 4, 5, E[3], 0.5 * a);
  }
  const sweep = f.t * 1.7; fx.line(f.x + Math.cos(sweep) * R, f.y + Math.sin(sweep) * R * 0.6, f.x + Math.cos(sweep + Math.PI) * R, f.y + Math.sin(sweep + Math.PI) * R * 0.6, 1, E[3], 0.3 * a);
}

const GOLD = [0x5a4a1e, 0xb09a4a, 0xf0dc8c, 0xfff4c6, 0xffffff];
/** 적에게 붙는 표시 */
function etag(fx, g, e) {
  if (!e || e.dead) return;
  if (e.elite) { // 정예: 금빛 기운 + 변이마다 다른 무늬
    const pulse = 0.5 + 0.5 * Math.sin(g.t * 6 + e.id);
    fx.style(ADD); fx.ring(e.x, e.y, e.r + 4 + pulse, 1, GOLD[2], 0.7, 0.5); fx.glow(e.x, e.y - 6, e.r + 8, GOLD[1], 0.35 + 0.2 * pulse);
    const k = e.elite, y = e.y - e.r - 16;
    if (k === 'huge') fx.rect(Math.round(e.x) - 2, Math.round(y), 5, 3, GOLD[3], 0.9);
    else if (k === 'swift') for (let i = 0; i < 2; i++) fx.tri(e.x - 4 + i * 4, y, e.x - 1 + i * 4, y + 2, e.x - 4 + i * 4, y + 4, GOLD[3], 0.9);
    else if (k === 'volatile') fx.star(e.x, y + 2, 3 + pulse, 0xff8a40, 0.9);
    else if (k === 'regen') { fx.rect(Math.round(e.x) - 2, Math.round(y) + 1, 5, 1, 0x8cf06a, 0.9); fx.rect(Math.round(e.x), Math.round(y) - 1, 1, 5, 0x8cf06a, 0.9); }
  }
  if (e.type === 'shield' && e.stagger <= 0 && e.stun <= 0) { // 방패: 바라보는 쪽에 반달 막
    fx.style(ADD); const a = e.face, R = e.r + 5;
    for (let i = 0; i < 6; i++) { const t0 = a - 1 + (i / 6) * 2, t1 = a - 1 + ((i + 1) / 6) * 2; fx.line(e.x + Math.cos(t0) * R, e.y - 5 + Math.sin(t0) * R * 0.7, e.x + Math.cos(t1) * R, e.y - 5 + Math.sin(t1) * R * 0.7, 1, 0xc0c8d8, 0.75); }
  }
  if (e.type === 'bomber' && e.fuse) { // 심지: 빨라지는 깜빡임
    const on = Math.sin(g.t * (14 + (1 - e.tele / Math.max(0.01, e.teleMax)) * 40)) > 0;
    fx.style(ADD); fx.glow(e.x, e.y - 8, 7, 0xff5a1e, on ? 0.9 : 0.3); fx.star(e.x, e.y - 10, on ? 3 : 1, 0xffe6a0, 1);
  }
  if (e.type === 'stalker' && e.rush > 0.6) { // 추격귀: 빨라질수록 꼬리가 길다
    const a = Math.atan2(g.player.y - e.y, g.player.x - e.x), L = 4 + e.rush * 5; fx.style(ADD); fx.band(e.x, e.y - 4, e.x - Math.cos(a) * L, e.y - 4 - Math.sin(a) * L, 3, 0.5, 0xc09aff, 0.5);
  }
  if (e.buffT > 0) { fx.style(ADD); fx.ring(e.x, e.y - 2, e.r + 2, 1, 0xff8a98, 0.4 + 0.3 * Math.sin(g.t * 10), 0.5); }
}
/** 중간 보스와 호위를 잇는 사슬: 호위가 살아 있으면 보스 둘레에 막 */
function tether(fx, g, boss) {
  if (!boss || !boss.guards) return;
  const alive = boss.guards.filter((x) => !x.dead); if (!alive.length) return;
  fx.style(ADD);
  for (const q of alive) { const n = 8; for (let i = 0; i < n; i++) { if ((i + Math.floor(g.t * 10)) % 2) continue; const t0 = i / n, t1 = (i + 1) / n; fx.line(q.x + (boss.x - q.x) * t0, q.y - 6 + (boss.y - q.y) * t0, q.x + (boss.x - q.x) * t1, q.y - 6 + (boss.y - q.y) * t1, 1, GOLD[2], 0.8); } }
  fx.ring(boss.x, boss.y - 8, boss.r + 8, 1, GOLD[3], 0.6 + 0.2 * Math.sin(g.t * 8)); fx.glow(boss.x, boss.y - 8, boss.r + 12, GOLD[1], 0.25);
}
/** 최후의 결전: 좁아지는 타원 결계. 바깥은 붉게 */
function arena(fx, g, f) {
  const R = f.rad, sq = 1 / 1.6;
  fx.style(ADD); fx.ring(f.x, f.y, R, 2, WARN, 0.75 + 0.2 * Math.sin(g.t * 8), sq); fx.ring(f.x, f.y, R + 6, 1, WARN, 0.35, sq);
  for (let i = 0; i < 16; i++) { const a = g.t * 0.6 + (i / 16) * TAU, x = f.x + Math.cos(a) * R, y = f.y + Math.sin(a) * R * sq; fx.line(x, y, x + Math.cos(a) * 8, y + Math.sin(a) * 8 * sq, 1, WARN, 0.5); }
}
