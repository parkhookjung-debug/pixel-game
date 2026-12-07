// pfx.js — 픽셀 파티클. 속성마다 모양과 움직임이 다르다:
//   화염 = 위로 피어오르며 색이 식는 불씨 · 빙결 = 돌며 흩어지는 얼음 조각과 반짝임 · 뇌전 = 빠른 전광 줄기
//   바람 = 휘어 도는 바람결 · 대지 = 튀었다 떨어지는 돌 조각과 흙먼지 · 맹독 = 떠오르다 터지는 거품
//   신성 = 십자 반짝임 · 암흑 = 번지는 보랏빛 연기 · 혈기 = 떨어지는 핏방울 · 공허 = 떨리며 빨려드는 사각 글리치
// 파티클은 g.parts에 넣고 render.js의 drawParts가 그린다. 색은 ramp를 따라 밝음 → 어둠으로 식는다.
import { ELEMS } from './data.js?v=mxd7ie8j';

const TAU = Math.PI * 2, R = (a, b) => a + Math.random() * (b - a);
const CAP = 900;

/** 파티클 하나. o: { vx, vy, life, ramp | c, s, shape, g(중력), drag, curl, spin, a, flick } */
export function part(g, x, y, o) {
  if (g.parts.length >= CAP) g.parts.splice(0, 40);
  const life = o.life ?? 0.5;
  g.parts.push({ x, y, vx: 0, vy: 0, s: 1, shape: 'px', g: 0, drag: 0.9, ...o, life, max: life, rot: o.rot ?? Math.random() * TAU });
}

function radial(g, x, y, n, sp, o) {
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = R(sp * 0.4, sp); part(g, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, ...o, life: (o.life ?? 0.5) * R(0.7, 1.2) }); }
}

/** 속성 적중 효과. k = 세기 (1 = 보통 적중) */
export function elemBurst(g, el, x, y, k = 1) {
  const E = ELEMS[el].ramp, n = (m) => Math.max(1, Math.round(m * k));
  switch (ELEMS[el].key) {
    case 'fire':
      for (let i = 0; i < n(7); i++) part(g, x + R(-4, 4), y + R(-3, 3), { vx: R(-25, 25), vy: R(-70, -25), g: -30, drag: 0.94, life: R(0.35, 0.7), ramp: E, shape: i % 3 ? 'px' : 'ember', s: i % 4 ? 1 : 2, flick: true });
      part(g, x, y, { life: 0.18, ramp: E, shape: 'flash', s: 7 * k }); break;
    case 'ice':
      radial(g, x, y, n(6), 90, { life: 0.45, ramp: E, shape: 'shard', s: 3, drag: 0.88, spin: R(-12, 12) });
      for (let i = 0; i < n(3); i++) part(g, x + R(-8, 8), y + R(-8, 8), { life: R(0.3, 0.6), c: 0xffffff, shape: 'star', s: 2 }); break;
    case 'thunder':
      radial(g, x, y, n(6), 220, { life: 0.16, ramp: E, shape: 'streak', drag: 0.8 });
      part(g, x, y, { life: 0.12, ramp: E, shape: 'flash', s: 9 * k }); break;
    case 'wind':
      for (let i = 0; i < n(6); i++) { const a = Math.random() * TAU; part(g, x + Math.cos(a) * 6, y + Math.sin(a) * 6, { vx: Math.cos(a + 1.6) * 110, vy: Math.sin(a + 1.6) * 110, curl: 9, life: 0.35, ramp: E, shape: 'streak', drag: 0.93 }); } break;
    case 'earth':
      for (let i = 0; i < n(6); i++) part(g, x + R(-3, 3), y, { vx: R(-60, 60), vy: R(-110, -50), g: 320, drag: 0.98, life: R(0.45, 0.7), ramp: E, shape: 'rock', s: i % 2 ? 2 : 3 });
      part(g, x, y + 3, { life: 0.35, ramp: E, shape: 'dust', s: 10 * k }); break;
    case 'poison':
      for (let i = 0; i < n(5); i++) part(g, x + R(-6, 6), y + R(-4, 4), { vx: R(-10, 10), vy: R(-30, -12), drag: 0.97, life: R(0.5, 0.9), ramp: E, shape: 'bubble', s: R(1.5, 3), pop: true }); break;
    case 'light':
      for (let i = 0; i < n(6); i++) part(g, x + R(-10, 10), y + R(-10, 6), { vx: 0, vy: R(-30, -10), drag: 0.95, life: R(0.35, 0.7), ramp: E, shape: 'star', s: R(2, 4) });
      part(g, x, y, { life: 0.2, ramp: E, shape: 'flash', s: 8 * k }); break;
    case 'dark':
      for (let i = 0; i < n(5); i++) part(g, x + R(-5, 5), y + R(-5, 5), { vx: R(-20, 20), vy: R(-25, 5), drag: 0.93, life: R(0.5, 0.9), ramp: E, shape: 'smoke', s: R(3, 6) });
      radial(g, x, y, n(4), 60, { life: 0.4, ramp: E, shape: 'px', drag: 0.85 }); break;
    case 'blood':
      for (let i = 0; i < n(7); i++) part(g, x, y - 2, { vx: R(-70, 70), vy: R(-90, -20), g: 280, drag: 0.98, life: R(0.35, 0.6), ramp: E, shape: 'drop' }); break;
    case 'void':
      for (let i = 0; i < n(6); i++) { const a = Math.random() * TAU, d = R(10, 18); part(g, x + Math.cos(a) * d, y + Math.sin(a) * d, { vx: -Math.cos(a) * d * 3, vy: -Math.sin(a) * d * 3, drag: 0.92, life: 0.4, ramp: E, shape: 'glitch', s: R(2, 4) }); }
      part(g, x, y, { life: 0.3, ramp: E, shape: 'implode', s: 16 * k }); break;
  }
}

/** 평타 적중: 흰 불꽃 줄기 + 십자 스파크 */
export function hitSpark(g, x, y, a, big = false) {
  for (let i = 0; i < (big ? 7 : 4); i++) { const d = a + R(-0.9, 0.9), v = R(120, 240); part(g, x, y, { vx: Math.cos(d) * v, vy: Math.sin(d) * v, life: R(0.1, 0.22), c: i % 2 ? 0xffffff : 0xffe06a, shape: 'streak', drag: 0.8 }); }
  part(g, x, y, { life: big ? 0.16 : 0.1, c: 0xffffff, shape: 'cross', s: big ? 9 : 6 });
}

/** 이동 중인 이펙트의 꼬리: 속성 색 픽셀 몇 개 */
export function trail(g, el, x, y, n = 1, spread = 4) {
  const E = ELEMS[el].ramp;
  for (let i = 0; i < n; i++) {
    const key = ELEMS[el].key;
    const shape = key === 'ice' || key === 'light' ? (Math.random() < 0.3 ? 'star' : 'px') : key === 'poison' ? 'bubble' : key === 'dark' ? 'smoke' : key === 'void' ? 'glitch' : 'px';
    part(g, x + R(-spread, spread), y + R(-spread, spread), { vx: R(-12, 12), vy: key === 'fire' ? R(-40, -15) : R(-12, 12), life: R(0.25, 0.5), ramp: E, shape, s: shape === 'smoke' ? R(2, 4) : shape === 'bubble' ? R(1, 2) : 1, drag: 0.93, g: key === 'blood' || key === 'earth' ? 160 : 0 });
  }
}

/** 한 틱 움직이기 (sim의 단순 이동을 대신한다) */
export function stepParts(g, dt) {
  for (const q of g.parts) {
    if (q.curl) { const c = Math.cos(q.curl * dt), s = Math.sin(q.curl * dt), vx = q.vx; q.vx = vx * c - q.vy * s; q.vy = vx * s + q.vy * c; }
    q.vy += (q.g || 0) * dt; q.x += q.vx * dt; q.y += q.vy * dt;
    const d = Math.pow(q.drag ?? 0.9, dt * 60); q.vx *= d; q.vy *= d;
    if (q.spin) q.rot += q.spin * dt;
    q.life -= dt;
    if (q.pop && q.life <= 0) { q.pop = false; for (let i = 0; i < 3; i++) { const a = Math.random() * TAU; g.parts.push({ x: q.x, y: q.y, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30, life: 0.15, max: 0.15, ramp: q.ramp, shape: 'px', s: 1, drag: 0.85, g: 0 }); } }
  }
  g.parts = g.parts.filter((q) => q.life > 0);
}

/** 파티클 그리기 (r.fx). 색은 수명에 따라 ramp의 밝은 끝에서 어두운 끝으로 */
export function drawParts(fx, g) {
  for (const q of g.parts) {
    const k = 1 - q.life / q.max, a = Math.min(1, (q.life / q.max) * 1.6);
    let c = q.c ?? 0xffffff;
    if (q.ramp) { const i = Math.min(q.ramp.length - 1, Math.floor(k * q.ramp.length)); c = q.ramp[q.ramp.length - 1 - i]; }
    if (q.flick && Math.random() < 0.25) continue;
    const x = Math.round(q.x), y = Math.round(q.y - 6);
    switch (q.shape) {
      case 'px': fx.style({ blend: 'add', z: 0 }); fx.rect(x, y, q.s, q.s, c, a); break;
      case 'ember': fx.style({ blend: 'add', z: 0 }); fx.rect(x, y, 2, 2, c, a); fx.rect(x, y - 1, 1, 1, q.ramp ? q.ramp[4] : c, a); break;
      case 'streak': fx.style({ blend: 'add', z: 0 }); fx.line(x, y, x - q.vx * 0.03, y - q.vy * 0.03, 1, c, a); break;
      case 'star': fx.style({ blend: 'add', z: 0 }); fx.star(x, y, q.s * (1 - k * 0.5), c, a, 1); break;
      case 'shard': { fx.style({ blend: 'add', z: 0 }); const s = q.s, cr = Math.cos(q.rot), sr = Math.sin(q.rot);
        fx.tri(x + cr * s, y + sr * s, x - sr * s * 0.4, y + cr * s * 0.4, x + sr * s * 0.4, y - cr * s * 0.4, c, a); break; }
      case 'rock': fx.style({ blend: 'alpha', z: 0 }); fx.rect(x, y, q.s, q.s, c, 1); fx.rect(x, y, q.s - 1, 1, q.ramp ? q.ramp[4] : c, 0.8); break;
      case 'dust': fx.style({ blend: 'alpha', z: 0 }); fx.ring(x, y, q.s * (0.4 + k), 2, c, 0.5 * (1 - k), 0.4); break;
      case 'bubble': fx.style({ blend: 'add', z: 0 }); fx.ring(x, y, q.s, 1, c, a); fx.pixel(x - 1, y - 1, 0xffffff, a * 0.8); break;
      case 'smoke': fx.style({ blend: 'alpha', z: 0 }); fx.circle(x, y, q.s * (0.6 + k * 0.8), q.ramp ? q.ramp[1] : c, 0.55 * (1 - k)); break;
      case 'drop': fx.style({ blend: 'alpha', z: 0 }); fx.rect(x, y, 1, 2, c, 1); break;
      case 'glitch': { fx.style({ blend: 'add', z: 0 }); const j = Math.random() < 0.5 ? 1 : -1; fx.rect(x + j, y, q.s, 1, c, a); fx.rect(x - j, y + 1, q.s, 1, q.ramp ? q.ramp[4] : c, a * 0.7); break; }
      case 'flash': fx.style({ blend: 'add', z: 0 }); fx.glow(x, y, q.s * (1 + k), c, 0.9 * (1 - k)); break;
      case 'implode': fx.style({ blend: 'add', z: 0 }); fx.ring(x, y, q.s * (1 - k) + 1, 1, c, 1 - k); fx.ring(x, y, q.s * (1 - k) * 0.5 + 1, 1, q.ramp ? q.ramp[4] : c, 1 - k); break;
      case 'cross': fx.style({ blend: 'add', z: 0 }); { const s = q.s * (0.5 + k); fx.rect(x - s, y, s * 2 + 1, 1, c, 1 - k); fx.rect(x, y - s, 1, s * 2 + 1, c, 1 - k); fx.rect(x - 1, y - 1, 3, 3, c, 1 - k); } break;
    }
  }
}
