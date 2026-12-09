// gamefx.js — 게임성(Claude) 쪽에서 새로 만든 규칙의 그림: 보스 위험 지대(hz), 낙인(brand), 결계(ward).
// 판정은 sim.js가 하고 여기서는 g.fx를 읽어 그리기만 한다. render.js의 drawFx가 부른다.
// 모양은 '무엇이 언제 맞는지'를 읽히게 하는 최소한만 그린다 — 더 예쁘게 다듬는 건 디자인(Codex) 몫.
import { ELEMS } from './data.js?v=mxfkftsd';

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
