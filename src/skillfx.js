// skillfx.js — 스킬 그림. 속성마다 모양이 다르다 (색만 바꾼 같은 그림이 아니라):
//   날리는 것   화염 불꽃 초승달 · 빙결 얼음창과 파편 · 뇌전 번개 줄기 · 바람 회오리 · 대지 바위 가시 · 맹독 독 덩어리
//               신성 빛 광선 · 암흑 검은 구체 · 혈기 피의 낫 · 공허 건너뛰는 검기
//   떨어지는 것 운석 · 고드름 · 벼락 · 작은 회오리 · 바위 기둥 · 독액 · 빛기둥 · 그림자 가시 · 피의 가시 · 허공 균열
//   몸 주위     불꽃 고리 · 얼음 가시 원 · 전격 구체 · 회오리 · 충격파 · 독안개 · 빛살 · 소용돌이 · 피의 칼날 · 글리치
// 판정은 sim.js가 하고 여기서는 g.projs / g.fx를 읽어 그리기만 한다. render.js가 부른다.
import { hexToLinear } from '../engine/pixelcore.js';
import { ELEMS } from './data.js?v=mxhompx5';
import { part, trail } from './pfx.js?v=mxhompx5';

const TAU = Math.PI * 2;
const rnd = (s, i) => { const v = Math.sin(s * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
const ADD = { blend: 'add', lit: false, gain: 1.4, z: 0 }, ALPHA = { blend: 'alpha', lit: false, gain: 1, z: 0 };
const light = (r, x, y, c, i, rad) => r.addLight({ x, y, color: hexToLinear(c), intensity: i, radius: rad, kind: 'glow', gi: 0 });
const easeOut = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

export function arcBand(fx, x, y, rad, a0, a1, w, c, alpha, n = 10) {
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, aa = a0 + (a1 - a0) * t0, ab = a0 + (a1 - a0) * t1;
    const w0 = w * Math.sin(Math.PI * t0) + 0.5, w1 = w * Math.sin(Math.PI * t1) + 0.5;
    fx.band(x + Math.cos(aa) * rad, y + Math.sin(aa) * rad, x + Math.cos(ab) * rad, y + Math.sin(ab) * rad, w0, w1, c, alpha);
  }
}
/** 지그재그 번개: (x0,y0) → (x1,y1), 매 프레임 모양이 바뀐다 */
function zig(fx, x0, y0, x1, y1, n, amp, w, c, a, seed) {
  let px = x0, py = y0; const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  for (let i = 1; i <= n; i++) {
    const t = i / n, o = i < n ? (rnd(seed, i) - 0.5) * 2 * amp : 0, x = x0 + dx * t + nx * o, y = y0 + dy * t + ny * o;
    fx.line(px, py, x, y, w, c, a); px = x; py = y;
  }
}
/** 솟는 가시 하나 (바위·피·그림자·얼음): 아래 너비 w, 높이 h, 왼쪽은 그늘 */
function spike(fx, x, y, w, h, lean, cDark, cMid, cHi, a = 1) {
  if (h <= 0.5) return;
  const tx = x + lean, ty = y - h;
  fx.tri(x - w / 2, y, x, y, tx, ty, cDark, a);
  fx.tri(x, y, x + w / 2, y, tx, ty, cMid, a);
  fx.line(tx, ty, x + w / 2, y, 1, cHi, a * 0.9);
}
/** 비검진 대신 도는 것: 속성마다 다른 물건 */
export function orbObj(fx, style, x, y, a, E, t, i = 0) {
  switch (style) {
    case 'fire': fx.style(ADD); fx.glow(x, y, 6, E[2], 0.6); fx.circle(x, y, 2.5 + Math.sin(t * 20 + i) * 0.5, E[3], 1); fx.rect(Math.round(x) - 1, Math.round(y) - 3, 2, 2, E[4], 0.9); break;
    case 'ice': fx.style(ADD); fx.tri(x, y - 5, x - 3, y, x + 3, y, E[3], 0.95); fx.tri(x - 3, y, x + 3, y, x, y + 4, E[2], 0.95); fx.pixel(Math.round(x), Math.round(y - 3), 0xffffff, 1); break;
    case 'thunder': fx.style(ADD); fx.glow(x, y, 6, E[3], 0.7); fx.circle(x, y, 2, E[4], 1); zig(fx, x, y, x + Math.cos(t * 30 + i) * 7, y + Math.sin(t * 27 + i) * 7, 3, 2, 1, E[4], 0.9, Math.floor(t * 30) + i); break;
    case 'wind': fx.style(ADD); arcBand(fx, x, y, 5, a, a + 2.6, 2, E[3], 0.9, 6); arcBand(fx, x, y, 3, a + 3.1, a + 5, 1, E[4], 0.7, 4); break;
    case 'earth': fx.style(ALPHA); fx.rect(Math.round(x) - 2, Math.round(y) - 2, 5, 4, E[1], 1); fx.rect(Math.round(x) - 2, Math.round(y) - 2, 4, 1, E[3], 1); fx.rect(Math.round(x) + 1, Math.round(y), 2, 2, E[2], 1); break;
    case 'poison': fx.style(ADD); fx.ring(x, y, 3 + Math.sin(t * 9 + i) * 0.6, 1, E[3], 0.9); fx.pixel(Math.round(x) - 1, Math.round(y) - 1, 0xffffff, 0.9); fx.glow(x, y, 5, E[2], 0.35); break;
    case 'light': fx.style(ADD); fx.star(x, y, 5 + Math.sin(t * 14 + i), E[4], 1, 1); fx.glow(x, y, 6, E[3], 0.5); break;
    case 'dark': fx.style(ALPHA); fx.circle(x, y, 3.2, 0x0a0614, 0.95); fx.style(ADD); fx.ring(x, y, 3.5, 1, E[3], 0.9); fx.glow(x, y, 7, E[2], 0.35); break;
    case 'blood': fx.style(ALPHA); fx.circle(x, y + 1, 2.4, E[2], 1); fx.tri(x - 1.6, y, x + 1.6, y, x - Math.cos(a) * 5, y - Math.sin(a) * 5, E[2], 1); fx.pixel(Math.round(x), Math.round(y), E[4], 1); break;
    case 'void': { fx.style(ADD); const s = 3, j = rnd(Math.floor(t * 20), i) < 0.3 ? 1 : 0; fx.ring(x + j, y, s, 1, E[3], 0.95, 1); fx.rect(Math.round(x) - 1, Math.round(y) - 1, 2, 2, E[4], 1); if (j) fx.rect(Math.round(x) - 4, Math.round(y) + 2, 6, 1, E[2], 0.8); break; }
    default: fx.style(ADD); fx.band(x, y, x + Math.cos(a + 1.57) * 8, y + Math.sin(a + 1.57) * 8, 2, 0.5, E[4], 0.95); fx.glow(x, y, 5, E[2], 0.5);
  }
}

// ---- 날아가는 것 ------------------------------------------------------------------------------------------------
/** 스킬 투사체를 그렸으면 true */
export function drawSkillProj(r, g, b) {
  const fx = r.fx, E = b.elem != null ? ELEMS[b.elem].ramp : null, key = b.elem != null ? ELEMS[b.elem].key : '';
  const a = Math.atan2(b.vy, b.vx), x = b.x, y = b.y - 6;
  switch (b.kind) {
    case 'crescent': {
      fx.style({ ...ADD, gain: 1.5 });
      const cx = x - Math.cos(a) * b.r * 0.6, cy = y - Math.sin(a) * b.r * 0.6;
      if (key === 'void') {
        // 공허: 앞뒤로 떨리는 잔상 두 겹과 글리치
        arcBand(fx, cx - Math.cos(a) * 6, cy - Math.sin(a) * 6, b.r, a - 1.1, a + 1.1, 2, E[1], 0.5, 6);
        if (Math.random() < 0.6) part(g, b.x + (Math.random() - 0.5) * b.r * 2, b.y + (Math.random() - 0.5) * b.r, { life: 0.25, ramp: E, shape: 'glitch', s: 3 });
      }
      arcBand(fx, cx, cy, b.r, a - 1.2, a + 1.2, 4, E[2], 0.85, 8);
      arcBand(fx, cx, cy, b.r, a - 0.8, a + 0.8, 2, E[4], 0.9, 6);
      if (key === 'fire') for (let i = 0; i < 2; i++) { const t = a + (Math.random() - 0.5) * 2.2; part(g, cx + Math.cos(t) * b.r, cy + 6 + Math.sin(t) * b.r, { vx: -b.vx * 0.15, vy: -30, g: -40, life: 0.35, ramp: E, shape: 'ember', flick: true }); }
      else trail(g, b.elem, b.x, b.y, 2, b.r * 0.6);
      light(r, x, y, E[3], 0.9, 40); return true;
    }
    case 'spear': {
      fx.style({ ...ADD, gain: 1.5 }); const c = Math.cos(a), s = Math.sin(a), px = -s, py = c;
      fx.tri(x + c * 7, y + s * 7, x - c * 6 + px * 2.2, y - s * 6 + py * 2.2, x - c * 6 - px * 2.2, y - s * 6 - py * 2.2, E[3], 0.95);
      fx.line(x - c * 5, y - s * 5, x + c * 6, y + s * 6, 1, E[4], 1);
      fx.line(x - c * 12, y - s * 12, x - c * 6, y - s * 6, 1, E[2], 0.6);
      if (Math.random() < 0.4) part(g, b.x, b.y, { life: 0.3, c: 0xffffff, shape: 'star', s: 2 });
      light(r, x, y, E[3], 0.6, 26); return true;
    }
    case 'shard': fx.style(ADD); { const c = Math.cos(a + g.t * 20), s = Math.sin(a + g.t * 20); fx.tri(x + c * 3, y + s * 3, x - s * 1.5, y + c * 1.5, x + s * 1.5, y - c * 1.5, E[4], 0.95); } return true;
    case 'tornado': {
      // 위로 갈수록 넓어지는 고리를 쌓고, 고리마다 다른 속도로 흔들린다
      fx.style(ALPHA); fx.ellipse(b.x, b.y, b.r * 0.9, b.r * 0.35, 0x06060c, 0.25);
      fx.style(ADD);
      for (let i = 0; i < 6; i++) {
        const rr = b.r * (0.3 + i * 0.16), wob = Math.sin(g.t * 9 + i * 1.3) * (1 + i * 0.6), yy = b.y - 1 - i * 3.2;
        fx.ring(b.x + wob, yy, rr, 1, E[2 + (i % 3)], 0.75, 0.32);
        const t = g.t * 14 + i * 2; fx.pixel(Math.round(b.x + wob + Math.cos(t) * rr), Math.round(yy + Math.sin(t) * rr * 0.32), E[4], 1);
      }
      if (Math.random() < 0.5) { const t = Math.random() * TAU; part(g, b.x + Math.cos(t) * b.r * 2.5, b.y + Math.sin(t) * b.r, { vx: -Math.cos(t) * 60, vy: -Math.sin(t) * 30, curl: 8, life: 0.4, ramp: E, shape: 'streak', drag: 0.95 }); }
      light(r, b.x, b.y - 8, E[3], 0.6, 36); return true;
    }
    case 'glob': {
      const k = 1 - b.life / (b.max || 0.5), h = Math.sin(k * Math.PI) * 20;
      fx.style(ALPHA); fx.ellipse(b.x, b.y, 4 * (1 - h / 40), 1.6, 0x06060c, 0.35);
      fx.style(ADD); fx.glow(b.x, y - h, 7, E[2], 0.5); fx.circle(b.x, y - h, 3.4, E[2], 1); fx.circle(b.x - 1, y - h - 1, 1.4, E[4], 1);
      if (Math.random() < 0.5) part(g, b.x, b.y - h, { vx: 0, vy: 20, g: 200, life: 0.3, ramp: E, shape: 'drop' });
      return true;
    }
    case 'dorb': {
      // 검은 구체: 가운데는 검게 비고, 가장자리로 빛이 빨려 든다
      fx.style(ADD); fx.glow(x, y, b.r * 2.6, E[2], 0.45);
      arcBand(fx, x, y, b.r * 1.6, -g.t * 8, -g.t * 8 + 2.2, 2, E[3], 0.8, 8); arcBand(fx, x, y, b.r * 1.3, -g.t * 8 + 3.1, -g.t * 8 + 5, 1.5, E[4], 0.7, 6);
      fx.style(ALPHA); fx.circle(x, y, b.r, 0x05030c, 0.95);
      fx.style(ADD); fx.ring(x, y, b.r, 1, E[4], 0.9);
      if (Math.random() < 0.7) { const t = Math.random() * TAU, d = b.r * 4; part(g, b.x + Math.cos(t) * d, b.y + Math.sin(t) * d, { vx: -Math.cos(t) * d * 3, vy: -Math.sin(t) * d * 3, drag: 0.95, life: 0.3, ramp: E, shape: 'px' }); }
      light(r, x, y, E[3], 0.7, 40); return true;
    }
    case 'scythe': {
      // 피의 낫: 빙글빙글 돌며 날아갔다 돌아온다
      const t = (b.age ?? 0) * 22; fx.style({ ...ADD, gain: 1.3 });
      for (let k = 0; k < 2; k++) { const s = t + k * Math.PI; arcBand(fx, x, y, b.r, s, s + 2.2, 3, E[2], 0.9, 8); arcBand(fx, x, y, b.r - 1, s + 0.4, s + 2, 1.2, E[4], 0.9, 6); }
      fx.circle(x, y, 1.5, E[4], 1);
      if (Math.random() < 0.6) part(g, b.x, b.y, { vx: (Math.random() - 0.5) * 40, vy: -20, g: 240, life: 0.4, ramp: E, shape: 'drop' });
      light(r, x, y, E[2], 0.6, 30); return true;
    }
    case 'flyblade': {
      orbObj(fx, key, x, y, a, E, g.t);
      fx.style(ADD); fx.line(x, y, x - Math.cos(a) * 9, y - Math.sin(a) * 9, 1, E[3], 0.6);
      if (Math.random() < 0.5) trail(g, b.elem, b.x, b.y, 1, 1);
      light(r, x, y, E[3], 0.5, 22); return true;
    }
  }
  return false;
}

// ---- 떨어지는/솟는 한 방 ------------------------------------------------------------------------------------------
function pillar(r, g, f, E) {
  const fx = r.fx, sx = f.x, gy = f.y, sy = f.y - 6, R = f.rad, d = Math.min(1, f.t / f.hitAt), hit = f.t >= f.hitAt;
  const q = hit ? (f.t - f.hitAt) / (f.life - f.hitAt) : 0, sm = f.small ? 0.7 : 1;
  switch (f.style) {
    case 'fire': // 운석: 오른쪽 위에서 비스듬히 떨어져 터진다
      if (!hit) {
        const mx = sx + 46 * (1 - d), my = sy - 84 * (1 - d);
        fx.style(ADD); fx.ring(sx, gy, R * d, 1, E[1], 0.5, 0.5);
        fx.band(mx, my, mx + 14, my - 26, 5 * sm, 0.5, E[2], 0.6); fx.band(mx, my, mx + 8, my - 15, 3 * sm, 0.5, E[3], 0.8);
        fx.glow(mx, my, 7 * sm, E[3], 0.8); fx.circle(mx, my, 3 * sm, E[3], 1); fx.circle(mx - 0.5, my + 0.5, 1.5 * sm, E[4], 1);
        if (Math.random() < 0.8) part(g, mx, my + 6, { vx: 20, vy: -30, life: 0.3, ramp: E, shape: 'ember', flick: true });
        light(r, mx, my, E[3], 0.8, 30);
      } else {
        fx.style(ADD); fx.glow(sx, sy, R * 1.8 * (1 - q * 0.5), E[2], 0.8 * (1 - q)); fx.ring(sx, gy, R * (0.6 + q * 1.1), 2, E[3], 1 - q, 0.55);
        for (let i = 0; i < 7; i++) { const t = (i / 7) * TAU + f.seed, h = (5 + rnd(f.seed, i) * 9) * sm * (1 - q) * (0.7 + 0.3 * Math.sin(g.t * 30 + i)); const bx = sx + Math.cos(t) * R * 0.55, by = gy + Math.sin(t) * R * 0.3;
          fx.tri(bx - 2, by, bx + 2, by, bx + Math.sin(g.t * 20 + i) * 1.5, by - h, i % 2 ? E[3] : E[2], 0.9 * (1 - q)); }
        light(r, sx, gy, E[3], 1.8 * (1 - q), f.small ? 34 : 56);
      }
      break;
    case 'ice': // 고드름이 떨어져 얼음 결정이 솟는다
      if (!hit) { const ty = sy - 70 * (1 - d); fx.style(ADD); fx.ring(sx, gy, R * d, 1, E[2], 0.5, 0.5); fx.tri(sx - 2.5 * sm, ty - 12 * sm, sx + 2.5 * sm, ty - 12 * sm, sx, ty, E[3], 1); fx.line(sx, ty - 11 * sm, sx, ty - 2, 1, 0xffffff, 0.9); }
      else {
        const h = (f.small ? 9 : 14) * easeOut(q * 5) * (1 - Math.max(0, q - 0.7) / 0.3);
        fx.style(ADD); fx.ellipse(sx, gy, R * 1.1, R * 0.45, E[1], 0.35 * (1 - q));
        for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU + f.seed, ox = Math.cos(t) * R * 0.45, oy = Math.sin(t) * R * 0.25, hh = h * (0.6 + rnd(f.seed, i) * 0.5); spike(fx, sx + ox, gy + oy, 3.5 * sm, hh, ox * 0.5, E[2], E[3], 0xffffff, 0.95); }
        spike(fx, sx, gy, 5 * sm, h * 1.3, 0, E[2], E[3], 0xffffff, 1);
        light(r, sx, gy - 4, E[3], 1.2 * (1 - q), 40);
      }
      break;
    case 'thunder': { // 벼락: 하늘에서 곧바로
      fx.style({ ...ADD, gain: 1.6 }); const a = hit ? 1 - q : 0.4, seed = f.seed + Math.floor(g.t * 40);
      zig(fx, sx + (rnd(f.seed, 9) - 0.5) * 30, sy - 110, sx, sy, 8, 6, 3, E[2], a * 0.6, seed);
      zig(fx, sx + (rnd(f.seed, 9) - 0.5) * 30, sy - 110, sx, sy, 8, 6, 1, E[4], a, seed);
      if (hit && q < 0.5) { zig(fx, sx, sy - 50, sx + (rnd(seed, 3) - 0.5) * 40, sy - 20, 4, 4, 1, E[3], a, seed + 7); fx.glow(sx, gy, R * 2, E[3], 0.8 * a); fx.ring(sx, gy, R * (1 + q * 2), 1, E[4], a, 0.5); }
      if (hit) light(r, sx, gy - 10, E[4], 2.5 * (1 - q), f.small ? 50 : 80);
      break;
    }
    case 'wind': // 작은 회오리가 내려앉는다
      fx.style(ADD);
      { const base = hit ? gy : sy - 50 * (1 - d) + 6, al = hit ? 1 - q : 0.8, rr = R * (hit ? 1 + q * 0.6 : 0.7);
        for (let i = 0; i < 5; i++) fx.ring(sx + Math.sin(g.t * 12 + i) * (1 + i * 0.5), base - 1 - i * 3, rr * (0.35 + i * 0.17), 1, E[2 + (i % 3)], 0.8 * al, 0.32);
        if (hit) arcBand(fx, sx, gy, R * (0.8 + q), g.t * 12, g.t * 12 + 3, 2, E[3], 0.7 * al, 8); }
      break;
    case 'earth': // 땅이 갈라지고 바위 기둥이 솟는다
      if (!hit) { fx.style(ALPHA); for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU + f.seed; fx.line(sx, gy, sx + Math.cos(t) * R * d, gy + Math.sin(t) * R * 0.5 * d, 1, E[0], 0.9); } }
      else {
        const up = easeOut(q * 4), down = Math.max(0, (q - 0.65) / 0.35), h = (f.small ? 12 : 20) * up * (1 - down);
        fx.style(ALPHA); fx.ellipse(sx, gy, R * 0.9, R * 0.35, E[0], 0.6 * (1 - q));
        spike(fx, sx, gy + 1, R * 0.95, h, (rnd(f.seed, 1) - 0.5) * 4, E[1], E[2], E[3], 1);
        if (!f.small) { spike(fx, sx - R * 0.6, gy + 2, R * 0.5, h * 0.55, -2, E[1], E[2], E[3], 1); spike(fx, sx + R * 0.6, gy + 2, R * 0.5, h * 0.6, 2, E[1], E[2], E[3], 1); }
      }
      break;
    case 'poison': // 독액이 떨어져 튄다
      if (!hit) { const ty = sy - 60 * (1 - d); fx.style(ADD); fx.circle(sx, ty, 2.2 * sm, E[2], 1); fx.tri(sx - 1.6, ty, sx + 1.6, ty, sx, ty - 5, E[2], 1); fx.pixel(Math.round(sx) - 1, Math.round(ty) - 1, E[4], 1); fx.style(ALPHA); fx.ellipse(sx, gy, R * 0.6 * d, R * 0.25 * d, 0x06060c, 0.3); }
      else {
        fx.style(ADD); fx.ring(sx, gy, R * (0.4 + q * 1.1), 1, E[3], 1 - q, 0.45);
        for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU + f.seed, dd = R * 0.9 * q, hh = Math.sin(q * Math.PI) * 10 * sm; fx.circle(sx + Math.cos(t) * dd, gy + Math.sin(t) * dd * 0.45 - hh, 1.3, E[3], 1 - q); }
        light(r, sx, gy, E[3], 0.8 * (1 - q), 30);
      }
      break;
    case 'light': // 빛기둥
      fx.style({ ...ADD, gain: 1.5 });
      if (!hit) { fx.band(sx, sy - 110, sx, gy, 1, 1, E[3], 0.3 + d * 0.4); fx.ring(sx, gy, R * (1.4 - d * 0.6), 1, E[3], 0.4 + d * 0.4, 0.45); }
      else {
        const w = R * 1.2 * (1 - q * 0.8) * sm; fx.band(sx, sy - 120, sx, gy, w, w, E[2], 0.55 * (1 - q)); fx.band(sx, sy - 120, sx, gy, w * 0.4, w * 0.4, 0xffffff, 0.9 * (1 - q));
        fx.ellipse(sx, gy, R * 1.3, R * 0.5, E[3], 0.5 * (1 - q)); if (Math.random() < 0.6) part(g, sx + (Math.random() - 0.5) * w * 2, gy + 6 - Math.random() * 60, { vy: -30, life: 0.4, ramp: E, shape: 'star', s: 2 });
        light(r, sx, gy - 10, E[4], 2.2 * (1 - q), f.small ? 40 : 70);
      }
      break;
    case 'dark': // 그림자가 번지고 검은 가시가 솟는다
      if (!hit) { fx.style(ALPHA); fx.ellipse(sx, gy, R * d, R * 0.4 * d, 0x05030c, 0.75); fx.style(ADD); fx.ring(sx, gy, R * d, 1, E[2], 0.6, 0.4); }
      else {
        const h = (f.small ? 11 : 17) * easeOut(q * 5) * (1 - Math.max(0, q - 0.6) / 0.4);
        fx.style(ALPHA); fx.ellipse(sx, gy, R, R * 0.4, 0x05030c, 0.75 * (1 - q));
        for (let i = 0; i < 3; i++) { const ox = (i - 1) * R * 0.5, hh = h * (i === 1 ? 1 : 0.6); spike(fx, sx + ox, gy, R * 0.45, hh, ox * 0.4, 0x05030c, E[0], E[3], 1); }
        fx.style(ADD); fx.glow(sx, gy - 4, R, E[2], 0.4 * (1 - q));
      }
      break;
    case 'darkburst': // 암흑의 두 번째 폭발: 안으로 빨려 들었다가 터진다
      fx.style(ADD);
      if (!hit) { fx.ring(sx, sy, R * (1.6 - d), 1, E[3], 0.8, 0.8); fx.style(ALPHA); fx.circle(sx, sy, 3 * d, 0x05030c, 0.9); }
      else { fx.ring(sx, sy, R * (0.4 + q * 1.2), 2, E[3], 1 - q, 0.8); fx.glow(sx, sy, R * 1.4, E[2], 0.7 * (1 - q)); light(r, sx, sy, E[3], 1.2 * (1 - q), 40); }
      break;
    case 'blood': // 핏물이 고였다가 피의 가시가 솟는다
      if (!hit) { fx.style(ALPHA); fx.ellipse(sx, gy, R * 0.8 * d, R * 0.3 * d, E[1], 0.8); }
      else {
        const h = (f.small ? 12 : 18) * easeOut(q * 5) * (1 - Math.max(0, q - 0.6) / 0.4);
        fx.style(ALPHA); fx.ellipse(sx, gy, R * 0.8, R * 0.3, E[1], 0.8 * (1 - q));
        spike(fx, sx, gy, R * 0.45, h, 1, E[1], E[2], E[4], 1); spike(fx, sx - R * 0.4, gy + 1, R * 0.3, h * 0.6, -2, E[1], E[2], E[4], 1);
      }
      break;
    case 'void': { // 허공이 세로로 찢어지고, X자로 벤다
      fx.style({ ...ADD, gain: 1.5 }); const open = hit ? 1 - q : d;
      fx.ellipse(sx, sy - 2, 1.5 + 2 * open, R * 0.9 * open + 1, E[1], 0.8); fx.ring(sx, sy - 2, R * 0.9 * open + 1, 1, E[3], 0.9, (1.5 + 2 * open) / (R * 0.9 * open + 1));
      if (hit) { const L = R * 1.3 * sm, a = 1 - q; fx.band(sx - L, sy - 2 - L, sx + L, sy - 2 + L, 3 * a + 0.5, 0.5, E[4], a); fx.band(sx + L, sy - 2 - L, sx - L, sy - 2 + L, 3 * a + 0.5, 0.5, 0xffffff, a); light(r, sx, sy, E[3], 1.2 * a, 36); }
      if (Math.random() < 0.3) part(g, sx + (Math.random() - 0.5) * 8, f.y - Math.random() * R, { life: 0.2, ramp: E, shape: 'glitch', s: 3 });
      break;
    }
    default: { // 검: 하늘에서 내리꽂는 기본 검
      fx.style(ADD);
      if (!hit) { const top = sy - 60 * (1 - d); fx.band(sx, top - 14, sx, top, 1, f.small ? 2 : 3, E[4], 0.95); fx.ring(sx, gy, R * d, 1, E[2], 0.5); }
      else { fx.glow(sx, gy, R * 1.4, E[3], 0.8 * (1 - q)); fx.ring(sx, gy, R * (1 + q), 2, E[4], 1 - q); }
    }
  }
}

// ---- 몸 주위 (선풍참·검막의 반격) -----------------------------------------------------------------------------------
function ring(r, g, f, E) {
  const fx = r.fx, k = f.t / f.life, x = f.x, gy = f.y, y = f.y - 6;
  const R = f.nova ? f.rad * (0.3 + 0.7 * easeOut(k * 1.6)) : f.rad, al = f.nova ? 1 - k : 1 - Math.max(0, (f.t - f.life + 0.15) / 0.15);
  switch (f.style) {
    case 'fire':
      fx.style(ADD);
      for (let i = 0; i < 3; i++) { const t = f.nova ? k : (f.t * 2.4 + i / 3) % 1; fx.ring(x, gy, R * (0.3 + t * 0.75), 2, E[2 + (i % 2)], al * (1 - t), 0.55); }
      for (let i = 0; i < 10; i++) { const t = (i / 10) * TAU + f.t * 3, bx = x + Math.cos(t) * R * 0.85, by = gy + Math.sin(t) * R * 0.45, h = 6 + Math.sin(g.t * 25 + i * 2) * 3; fx.tri(bx - 2, by, bx + 2, by, bx, by - h, i % 2 ? E[3] : E[2], 0.85 * al); }
      light(r, x, y, E[3], 1.6 * al, R * 1.8); break;
    case 'ice':
      fx.style(ADD); fx.ellipse(x, gy, R, R * 0.45, E[1], 0.25 * al);
      for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU, ox = Math.cos(t) * R * 0.9, oy = Math.sin(t) * R * 0.42, h = (7 + 4 * Math.abs(Math.sin(f.t * 8 + i))) * al; spike(fx, x + ox, gy + oy, 3.5, h, ox * 0.15, E[2], E[3], 0xffffff, 0.95); }
      light(r, x, y, E[3], 1.1 * al, R * 1.6); break;
    case 'thunder': {
      fx.style({ ...ADD, gain: 1.6 }); const seed = Math.floor(g.t * 30);
      fx.glow(x, y, 10, E[3], 0.8 * al); fx.circle(x, y, 3, E[4], al); fx.ring(x, gy, R, 1, E[3], 0.5 * al * (0.6 + 0.4 * Math.sin(g.t * 40)), 0.55);
      for (let i = 0; i < 4; i++) { const t = rnd(seed, i) * TAU; zig(fx, x, y, x + Math.cos(t) * R, gy + Math.sin(t) * R * 0.55 - 4, 5, 4, 1, E[4], al, seed + i); }
      light(r, x, y, E[4], 1.8 * al, R * 1.8); break;
    }
    case 'wind':
      fx.style(ADD);
      for (let i = 0; i < 3; i++) arcBand(fx, x, y, R * (0.55 + i * 0.22), f.t * 22 + i * 2, f.t * 22 + i * 2 + 2.6, 3, E[2 + (i % 3)], 0.7 * al);
      for (let i = 0; i < 4; i++) fx.ring(x, gy - i * 4, R * (0.3 + i * 0.12), 1, E[3], 0.5 * al, 0.3);
      if (Math.random() < 0.7) { const t = Math.random() * TAU; part(g, x + Math.cos(t) * R * 1.6, gy + Math.sin(t) * R * 0.8, { vx: -Math.cos(t) * 80, vy: -Math.sin(t) * 40, curl: 10, life: 0.35, ramp: E, shape: 'streak', drag: 0.95 }); }
      light(r, x, y, E[3], 1 * al, R * 1.6); break;
    case 'earth':
      fx.style(ALPHA); fx.ellipse(x, gy, R * 0.9, R * 0.4, E[0], 0.35 * al);
      for (let i = 0; i < 7; i++) { const t = (i / 7) * TAU + 0.4, L = R * (0.6 + 0.35 * rnd(i, 3)), mx = x + Math.cos(t) * L * 0.5 + Math.sin(t) * 3, my = gy + Math.sin(t) * L * 0.22;
        fx.line(x, gy, mx, my, 1, E[0], 0.9 * al); fx.line(mx, my, x + Math.cos(t) * L, gy + Math.sin(t) * L * 0.45, 1, E[0], 0.9 * al); }
      { const t = (f.t / 0.32) % 1; fx.ring(x, gy, R * (0.3 + t * 0.8), 3 * (1 - t) + 1, E[1], 0.8 * al * (1 - t), 0.45); fx.style(ADD); fx.ring(x, gy, R * (0.25 + t * 0.8), 1, E[3], 0.6 * al * (1 - t), 0.45); fx.style(ALPHA); }
      for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU + f.t * 5, rr = R * 0.85; fx.rect(Math.round(x + Math.cos(t) * rr) - 1, Math.round(gy + Math.sin(t) * rr * 0.45 - 4 - Math.abs(Math.sin(f.t * 9 + i)) * 5), 3, 3, i % 2 ? E[2] : E[1], al); }
      if (f.nova) { fx.style(ALPHA); fx.ring(x, gy, R, 3, E[1], al, 0.5); }
      break;
    case 'poison':
      fx.style(ALPHA);
      for (let i = 0; i < 9; i++) { const t = (i / 9) * TAU + f.t * 1.5, rr = R * (0.55 + 0.3 * Math.sin(f.t * 3 + i)); fx.circle(x + Math.cos(t) * rr, gy - 3 + Math.sin(t) * rr * 0.5, 6 + Math.sin(g.t * 4 + i) * 1.5, i % 2 ? E[1] : E[2], 0.42 * al); }
      fx.style(ADD); fx.ring(x, gy, R, 1, E[3], 0.4 * al, 0.5);
      if (Math.random() < 0.6) part(g, x + (Math.random() - 0.5) * R * 2, gy + (Math.random() - 0.5) * R, { vy: -14, life: 0.7, ramp: E, shape: 'bubble', s: 1.5, pop: true });
      break;
    case 'light':
      fx.style({ ...ADD, gain: 1.5 });
      for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU + f.t * 1.5; fx.band(x + Math.cos(t) * 5, y + Math.sin(t) * 3, x + Math.cos(t) * R, y + Math.sin(t) * R * 0.6, 2.5, 0.5, i % 2 ? E[3] : E[4], 0.6 * al); }
      fx.ring(x, y - 12, 5, 1, E[4], 0.9 * al, 0.4); fx.glow(x, y, 12, E[4], 0.6 * al);
      light(r, x, y, E[4], 1.8 * al, R * 2); break;
    case 'dark':
      fx.style(ADD); for (let i = 0; i < 3; i++) { const s = -f.t * 14 + i * 2.1; arcBand(fx, x, y, R * (1 - ((f.t * 1.5 + i / 3) % 1) * 0.8), s, s + 2.4, 2.5, E[2 + (i % 2)], 0.75 * al); }
      fx.style(ALPHA); fx.circle(x, y, 5, 0x05030c, 0.8 * al); fx.ellipse(x, gy, R * 0.8, R * 0.32, 0x05030c, 0.35 * al);
      if (Math.random() < 0.8) { const t = Math.random() * TAU; part(g, x + Math.cos(t) * R * 1.4, gy + Math.sin(t) * R * 0.7, { vx: -Math.cos(t) * R * 3, vy: -Math.sin(t) * R * 1.5, drag: 0.96, life: 0.35, ramp: E, shape: 'smoke', s: 2 }); }
      light(r, x, y, E[3], 0.9 * al, R * 1.5); break;
    case 'blood':
      fx.style({ ...ADD, gain: 1.3 }); for (let i = 0; i < 3; i++) { const s = f.t * 30 + (i / 3) * TAU; arcBand(fx, x, y, R * 0.85, s, s + 1.4, 4, E[2], 0.85 * al, 8); arcBand(fx, x, y, R * 0.8, s + 0.2, s + 1.2, 1.5, E[4], 0.9 * al, 6); }
      if (Math.random() < 0.8) { const t = Math.random() * TAU; part(g, x + Math.cos(t) * R * 0.8, gy + Math.sin(t) * R * 0.5, { vx: Math.cos(t + 1.57) * 80, vy: -40, g: 260, life: 0.4, ramp: E, shape: 'drop' }); }
      light(r, x, y, E[2], 1 * al, R * 1.5); break;
    case 'void':
      fx.style(ADD); fx.ring(x, y, R, 1, E[3], 0.5 * al, 0.6);
      for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU + Math.floor(f.t * 12) * 0.4, j = rnd(Math.floor(g.t * 20), i) < 0.3 ? 2 : 0; fx.rect(Math.round(x + Math.cos(t) * R + j), Math.round(y + Math.sin(t) * R * 0.6), 3, 2, i % 2 ? E[4] : E[2], 0.9 * al); }
      light(r, x, y, E[3], 1 * al, R * 1.5); break;
    default:
      fx.style(ADD); for (let i = 0; i < 3; i++) arcBand(fx, x, y, R * (0.6 + i * 0.2), f.t * 26 + i * 2, f.t * 26 + i * 2 + 2.4, 3, E[2 + (i % 3)], 0.75 * al);
  }
}

/** 스킬 이펙트를 그렸으면 true */
export function drawSkillFx(r, g, f) {
  const fx = r.fx, E = f.elem != null ? ELEMS[f.elem].ramp : null, k = f.t / f.life;
  switch (f.kind) {
    case 'pillar': pillar(r, g, f, E); return true;
    case 'click': fx.style(ADD); fx.ring(f.x, f.y - 6, 3 + k * 7, 1, 0x9ae6ff, 0.8 * (1 - k)); fx.pixel(Math.round(f.x), Math.round(f.y - 6), 0xffffff, 1 - k); return true;
    case 'spin': ring(r, g, f, E); return true;
    case 'zone': {
      const a = Math.min(1, f.t / 0.15) * Math.min(1, (f.life - f.t) / 0.35), key = ELEMS[f.elem].key, R = f.rad;
      if (key === 'fire') {
        fx.style(ADD); fx.ellipse(f.x, f.y, R, R * 0.42, E[1], 0.3 * a);
        for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU + rnd(f.x, i), bx = f.x + Math.cos(t) * R * 0.6 * rnd(f.y, i), by = f.y + Math.sin(t) * R * 0.25, h = (3 + rnd(Math.floor(g.t * 14), i + f.x) * 5) * a; fx.tri(bx - 1.5, by, bx + 1.5, by, bx, by - h, i % 2 ? E[3] : E[2], 0.9 * a); }
        if (Math.random() < 0.15) part(g, f.x + (Math.random() - 0.5) * R, f.y + 4, { vy: -30, g: -20, life: 0.5, ramp: E, shape: 'ember', flick: true });
        light(r, f.x, f.y, E[2], 0.5 * a, R * 2);
      } else if (key === 'poison') {
        fx.style(ALPHA); fx.ellipse(f.x, f.y, R, R * 0.42, E[1], 0.55 * a); fx.ellipse(f.x - R * 0.2, f.y - 1, R * 0.6, R * 0.22, E[2], 0.5 * a);
        if (Math.random() < 0.2) part(g, f.x + (Math.random() - 0.5) * R * 1.4, f.y + 6 + (Math.random() - 0.5) * R * 0.5, { vy: -8, life: 0.6, ramp: E, shape: 'bubble', s: 1.5, pop: true });
      } else if (key === 'ice') {
        fx.style(ADD); fx.ellipse(f.x, f.y, R, R * 0.42, E[2], 0.22 * a); fx.ring(f.x, f.y, R, 1, E[3], 0.5 * a, 0.42);
        for (let i = 0; i < 4; i++) { const t = rnd(f.x, i) * TAU; if (rnd(Math.floor(g.t * 6), i) < 0.5) fx.pixel(Math.round(f.x + Math.cos(t) * R * 0.7), Math.round(f.y + Math.sin(t) * R * 0.3), 0xffffff, a); }
      } else if (key === 'wind') {
        fx.style(ADD); for (let i = 0; i < 3; i++) fx.ring(f.x + Math.sin(g.t * 10 + i) * 1.5, f.y - 1 - i * 3, R * (0.35 + i * 0.15), 1, E[2 + i], 0.6 * a, 0.32);
        arcBand(fx, f.x, f.y, R * 0.9, g.t * 10, g.t * 10 + 2.5, 1.5, E[3], 0.6 * a, 8);
      }
      return true;
    }
    case 'beam': {
      const key = ELEMS[f.elem].key, y0 = f.y - 6, y1 = f.y2 - 6;
      if (key === 'thunder') {
        const a = 1 - k, seed = f.seed + Math.floor(g.t * 40); fx.style({ ...ADD, gain: 1.7 });
        zig(fx, f.x, y0, f.x2, y1, 12, f.w, 4, E[2], a * 0.5, seed); zig(fx, f.x, y0, f.x2, y1, 12, f.w, 1, E[4], a, seed);
        for (let i = 0; i < 2; i++) { const t = 0.3 + rnd(seed, i + 20) * 0.5, bx = f.x + (f.x2 - f.x) * t, by = y0 + (y1 - y0) * t; zig(fx, bx, by, bx + Math.cos(f.a + (i ? 0.8 : -0.8)) * 26, by + Math.sin(f.a + (i ? 0.8 : -0.8)) * 26, 4, 4, 1, E[3], a * 0.8, seed + i); }
        fx.glow(f.x2, y1, 10, E[3], a * 0.8);
        for (let i = 0; i <= 3; i++) light(r, f.x + (f.x2 - f.x) * (i / 3), y0 + (y1 - y0) * (i / 3), E[4], 1.4 * a, 40);
      } else {
        // 신성 광선: 굵은 빛줄기와 흰 심, 끝이 부풀었다 가늘어진다
        const a = Math.min(1, (1 - k) * 2.5), w = f.w * (0.6 + 0.6 * Math.sin(Math.min(1, k * 3) * Math.PI / 2)) * (1 - k * 0.4);
        fx.style({ ...ADD, gain: 1.5 }); fx.band(f.x, y0, f.x2, y1, w * 1.6, w * 1.8, E[2], 0.4 * a); fx.band(f.x, y0, f.x2, y1, w, w * 1.1, E[3], 0.7 * a); fx.band(f.x, y0, f.x2, y1, w * 0.35, w * 0.4, 0xffffff, a);
        fx.glow(f.x, y0, w * 1.5, E[4], 0.8 * a); fx.star(f.x2, y1, 6 + Math.sin(g.t * 40) * 2, 0xffffff, a, 1);
        if (Math.random() < 0.7) { const t = Math.random(); part(g, f.x + (f.x2 - f.x) * t, f.y + (f.y2 - f.y) * t + (Math.random() - 0.5) * w, { vx: Math.cos(f.a) * 40, vy: -10, life: 0.35, ramp: E, shape: 'star', s: 2 }); }
        for (let i = 0; i <= 3; i++) light(r, f.x + (f.x2 - f.x) * (i / 3), y0 + (y1 - y0) * (i / 3), E[4], 1.3 * a, 44);
      }
      return true;
    }
    case 'shock': fx.style(ALPHA); fx.ring(f.x, f.y, f.rad * (0.3 + k * 0.7), 3 * (1 - k) + 1, E[1], 0.8 * (1 - k), 0.5); fx.ring(f.x, f.y, f.rad * (0.2 + k * 0.7), 1, E[3], 0.7 * (1 - k), 0.5);
      if (!f.puffed) { f.puffed = true; for (let i = 0; i < 6; i++) { const t = Math.random() * TAU; part(g, f.x + Math.cos(t) * 4, f.y + 6, { vx: Math.cos(t) * 70, vy: Math.sin(t) * 30 - 40, g: 300, life: 0.45, ramp: E, shape: 'rock', s: 2 }); } }
      return true;
    case 'implode': fx.style({ ...ADD, gain: 1.6 }); fx.ring(f.x, f.y - 6, f.rad * (k < 0.4 ? 1 - k * 2 : (k - 0.4) * 2), 2, E[3], 1 - k, 0.8); fx.glow(f.x, f.y - 6, f.rad * 1.2 * (k < 0.4 ? 0.4 : 1), E[2], 0.8 * (1 - k));
      fx.style(ALPHA); if (k < 0.4) fx.circle(f.x, f.y - 6, f.rad * 0.4 * (1 - k * 2), 0x05030c, 0.9);
      light(r, f.x, f.y - 6, E[3], 2 * (1 - k), f.rad * 2); return true;
    case 'siphon': { // 혈기: 핏기가 플레이어에게 빨려 든다
      const p = g.player; fx.style(ADD);
      for (let i = 0; i < 4; i++) { const t = Math.min(1, k * 1.4 - i * 0.1); if (t <= 0) continue; const bx = f.x + (p.x - f.x) * t + Math.sin(t * 9 + i) * 4, by = f.y - 6 + (p.y - 10 - f.y + 6) * t; fx.circle(bx, by, 1.4, E[3], 1 - k); }
      return true;
    }
    case 'marks': { // 천강검 표식: 표식된 적의 머리 위에 도는 문양과 하늘에서 내려오는 가는 빛
      const urgent = Math.max(0, (f.t - f.life + 1) / 1);
      for (const e of f.list) {
        const hy = e.y - (e.boss ? 34 : 24), s = 5 + Math.sin(g.t * (8 + urgent * 20)) * 1;
        fx.style(ADD); fx.ring(e.x, hy, s, 1, E[3], 0.9, 1);
        for (let i = 0; i < 4; i++) { const t = g.t * 4 + (i / 4) * TAU; fx.rect(Math.round(e.x + Math.cos(t) * (s + 2)) - 1, Math.round(hy + Math.sin(t) * (s + 2)) - 1, 2, 2, E[4], 1); }
        fx.tri(e.x - 2, hy + s + 2, e.x + 2, hy + s + 2, e.x, hy + s + 5, E[4], 0.9);
        fx.band(e.x, hy - 70, e.x, hy - s, 1, 1, E[2], 0.25 + urgent * 0.4); fx.ring(e.x, e.y, e.r + 3, 1, E[3], 0.5 + urgent * 0.4, 0.45);
      }
      return true;
    }
    case 'seal': { // 십자참 검인: 바닥에 새긴 둥근 문양, 터질 때가 가까울수록 빨리 깜빡인다
      const pulse = 0.5 + 0.5 * Math.sin(g.t * (6 + k * 26)), armed = f.t > f.arm, R = 14;
      fx.style(ADD); fx.ring(f.x, f.y, R, 1, E[3], 0.5 + 0.5 * pulse, 0.5); fx.ring(f.x, f.y, R * 0.6, 1, E[2], 0.6, 0.5);
      for (let i = 0; i < 4; i++) { const t = f.a + (i * Math.PI) / 2; fx.line(f.x, f.y, f.x + Math.cos(t) * R * 1.3, f.y + Math.sin(t) * R * 0.65, 1, E[4], armed ? 0.6 + 0.4 * pulse : 0.3); }
      for (let i = 0; i < 6; i++) { const t = f.t * 2 + (i / 6) * TAU; fx.pixel(Math.round(f.x + Math.cos(t) * R * 0.85), Math.round(f.y + Math.sin(t) * R * 0.42), E[4], 0.9); }
      light(r, f.x, f.y, E[3], 0.5 + pulse * 0.5, 30); return true;
    }
    case 'orbit': for (let i = 0; i < f.n; i++) { const a = f.t * 7 + (i / f.n) * TAU, sx = f.x + Math.cos(a) * f.rad, sy = f.y - 6 + Math.sin(a) * f.rad * 0.8; if (Math.random() < 0.5) trail(g, f.elem, sx, sy + 6, 1, 1); orbObj(fx, f.style, sx, sy, a, E, f.t, i); }
      light(r, f.x, f.y - 6, E[3], 0.8, f.rad * 2); return true;
  }
  return false;
}

/** 모으기 고리와 조준 표시 (플레이어 위) */
export function drawSkillUI(r, g) {
  const p = g.player, fx = r.fx;
  if (p.charging) {
    const E = ELEMS[p.charging.elem].ramp, k = p.charging.k, hx = p.x + Math.cos(p.face) * 4, hy = p.y - 9;
    fx.style({ ...ADD, gain: 1.5 });
    fx.ring(hx, hy, 18 * (1 - k) + 3, 1, E[3], 0.4 + k * 0.5, 1); fx.glow(hx, hy, 4 + k * 8, E[3], 0.5 + k * 0.4);
    if (Math.random() < 0.4 + k * 0.6) { const t = Math.random() * TAU, d = 22; part(g, hx + Math.cos(t) * d, hy + 6 + Math.sin(t) * d, { vx: -Math.cos(t) * d * 4, vy: -Math.sin(t) * d * 4, drag: 0.9, life: 0.22, ramp: E, shape: 'px' }); }
    if (k >= 1) { fx.star(hx, hy, 6 + Math.sin(g.t * 40) * 2, 0xffffff, 1, 1); fx.ring(p.x, p.y, 12 + Math.sin(g.t * 20) * 1.5, 1, E[4], 0.8, 0.45); }
    light(r, hx, hy, E[3], 0.6 + k, 40);
  }
  if (p.aiming) {
    const A = p.aiming, E = ELEMS[A.elem].ramp; fx.style(ADD);
    fx.ring(A.x, A.y, A.rad, 1, E[3], 0.55 + 0.2 * Math.sin(g.t * 12), 0.5); fx.ring(A.x, A.y, A.rad * 0.3, 1, E[4], 0.8, 0.5);
    fx.line(A.x - 5, A.y, A.x + 5, A.y, 1, E[4], 0.9); fx.line(A.x, A.y - 3, A.x, A.y + 3, 1, E[4], 0.9);
    const n = 8; for (let i = 1; i < n; i++) { const t = i / n; if ((i + Math.floor(g.t * 12)) % 2) fx.pixel(Math.round(p.x + (A.x - p.x) * t), Math.round(p.y - 6 + (A.y - p.y + 6) * t), E[3], 0.7); }
  }
}
