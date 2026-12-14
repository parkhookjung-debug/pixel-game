// 합(合) — 그리기. 240x135 도트 화면(정수 배율로 키움). 한국어 글자는 DOM(main.js).
// render는 sim의 상태를 읽기만 한다. 한 합의 연출은 play(res)로 시작해 약 1.5초 동안 흐른다.
import { canvas, parts, LOOKS, OUT } from './art.js?v=mxli4hzb';
import { ART } from './data.js?v=mxli4hzb';
const artOf = (a) => (typeof a === 'string' ? ART[a] : a);

export const W = 240, H = 135;
// 결투 장면은 120x68 카메라(지도·제목의 2배 확대)로 그려 무사가 크게 보이게 한다
export const DW = 120, DH = 68, GROUND = 47, PX = 26, EX = 94;
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);

// ── 픽셀 숫자 (3x5) ──
const DIG = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111', '-': '000000111000000', '+': '000010111010000' };
function digits(x, s, cx, cy, col, k = 1) {
  const w = s.length * 4 * k - k; let px = Math.round(cx - w / 2);
  for (const ch of s) { const g = DIG[ch]; if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') { x.fillStyle = OUT; x.fillRect(px + (i % 3) * k - 1, cy + Math.floor(i / 3) * k - 1, k + 2, k + 2); } px += 4 * k; }
  px = Math.round(cx - w / 2);
  for (const ch of s) { const g = DIG[ch]; if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') { x.fillStyle = col; x.fillRect(px + (i % 3) * k, cy + Math.floor(i / 3) * k, k, k); } px += 4 * k; }
}

// 픽셀 선
function line(x, x0, y0, x1, y1, col, th = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy; x.fillStyle = col;
  const o = Math.floor((th - 1) / 2);
  for (let n = 0; n < 400; n++) {
    x.fillRect(x0 - o, y0 - o, th, th);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; }
  }
}

// ── 배경 ──
function noise(x, w, h, cols, n) { for (let i = 0; i < n; i++) { x.fillStyle = cols[i % cols.length]; x.fillRect(Math.random() * w | 0, Math.random() * h | 0, 1, 1); } }
function grad(x, y0, y1, c0, c1, w = W) { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; x.fillRect(0, y0, w, y1 - y0); }
function ridge(x, base, amp, col, seed, step = 3, w = W, h = H) {
  x.fillStyle = col; x.beginPath(); x.moveTo(0, h);
  for (let i = 0; i <= w; i += step) { const y = base - Math.abs(Math.sin(i * 0.031 + seed) * amp) - Math.sin(i * 0.11 + seed * 2) * amp * 0.25 - (Math.sin(i * 0.007 + seed) * amp * 0.6); x.lineTo(i, Math.round(y)); }
  x.lineTo(w, h); x.fill();
}
function bakeDuel(kind) {
  const w = DW, h = DH, G = GROUND, c = canvas(w, h), x = c.getContext('2d');
  const rnd = (n) => Math.random() * n | 0;
  if (kind === 'inn') { // 낙양: 밤의 객잔 앞마당
    grad(x, 0, 30, '#0e0c22', '#2a1e3a', w);
    x.fillStyle = '#f4e8c8'; x.beginPath(); x.arc(98, 9, 6, 0, TAU); x.fill(); x.fillStyle = '#d8c8a0'; x.fillRect(95, 7, 2, 1); x.fillRect(100, 11, 1, 1);
    noise(x, w, 20, ['#4a4470', '#8a84b0'], 14);
    // 처마
    x.fillStyle = '#120e1c'; x.fillRect(0, 16, w, 6);
    x.beginPath(); x.moveTo(-6, 18); x.quadraticCurveTo(w / 2, 6, w + 6, 18); x.lineTo(w + 6, 21); x.lineTo(-6, 21); x.fill();
    x.fillStyle = '#2a1e2a'; for (let i = 0; i < w; i += 3) x.fillRect(i, 19 - Math.round(Math.sin(i / w * Math.PI) * 6), 1, 2);
    // 벽과 기둥
    x.fillStyle = '#3a2418'; x.fillRect(0, 22, w, G - 22);
    for (const px of [6, 38, 82, 114]) { x.fillStyle = '#5a1c14'; x.fillRect(px - 2, 21, 4, G - 21); x.fillStyle = '#7a2a1c'; x.fillRect(px - 2, 21, 1, G - 21); }
    x.fillStyle = '#1a0e08'; x.fillRect(46, 28, 28, G - 28);
    x.fillStyle = '#e8a040'; x.fillRect(48, 30, 11, G - 32); x.fillRect(61, 30, 11, G - 32);
    x.fillStyle = '#c87830'; for (let i = 0; i < 4; i++) { x.fillRect(48, 33 + i * 3, 11, 1); x.fillRect(61, 33 + i * 3, 11, 1); } x.fillRect(53, 30, 1, G - 32); x.fillRect(66, 30, 1, G - 32);
    x.fillStyle = '#1a0e08'; x.fillRect(50, 23, 20, 5); x.fillStyle = '#d8a040'; for (let i = 0; i < 4; i++) x.fillRect(52 + i * 4, 24, 2, 3);
    // 탁자와 술독
    x.fillStyle = '#24140c'; x.fillRect(12, 38, 18, 2); x.fillRect(14, 40, 2, G - 40); x.fillRect(26, 40, 2, G - 40);
    x.fillStyle = '#6a4a2a'; x.fillRect(90, 36, 6, G - 36); x.fillRect(97, 38, 5, G - 38); x.fillStyle = '#8a1c1c'; x.fillRect(91, 36, 4, 2);
    // 바닥
    x.fillStyle = '#6a6070'; x.fillRect(0, G, w, h - G);
    for (let y = G; y < h; y += 4) { x.fillStyle = '#4a4252'; x.fillRect(0, y, w, 1); for (let i = (y / 4 % 2) * 6; i < w; i += 12) x.fillRect(i, y, 1, 4); }
    noise(x, w, h - G, ['#7a7080'], 40);
  } else if (kind === 'bamboo') { // 종남산: 안개 낀 대숲
    grad(x, 0, G, '#a8bca8', '#d8e0c8', w);
    ridge(x, 34, 8, '#8aa090', 3.1, 2, w, h);
    const stalk = (sx, col, hi, sw) => { x.fillStyle = col; x.fillRect(sx, 0, sw, G + 1); x.fillStyle = hi; x.fillRect(sx, 0, 1, G + 1); for (let y = (sx * 7) % 11; y < G; y += 11) { x.fillStyle = OUT; x.fillRect(sx, y, sw, 1); } };
    for (let i = 0; i < 16; i++) stalk((i * 23) % w, '#7a9a78', '#9ab894', 1);
    for (let i = 0; i < 9; i++) stalk((i * 29 + 7) % w, '#3e6a44', '#5a8a5a', 2);
    for (let i = 0; i < 40; i++) { const lx = (i * 37) % w, ly = (i * 13) % 30; x.fillStyle = i % 2 ? '#2e5a34' : '#4a7a48'; x.fillRect(lx, ly, 3, 1); x.fillRect(lx + 1, ly + 1, 2, 1); }
    x.fillStyle = '#e8ece0'; x.globalAlpha = 0.35; x.fillRect(0, 36, w, 6); x.globalAlpha = 1;
    for (const sx of [3, 44, 71, 112]) stalk(sx, '#24442a', '#3a6a3e', 3);
    x.fillStyle = '#7a8a5a'; x.fillRect(0, G, w, h - G);
    for (let i = 0; i < 90; i++) { x.fillStyle = ['#5a6a44', '#8a9a64', '#6a7a4a'][i % 3]; x.fillRect(rnd(w), G + rnd(h - G), 2, 1); }
  } else { // 십만대산: 붉은 달 아래 절벽
    grad(x, 0, G, '#1a0810', '#6a1a1e', w);
    x.fillStyle = '#c8303a'; x.beginPath(); x.arc(84, 16, 12, 0, TAU); x.fill();
    x.fillStyle = '#e8484a'; x.beginPath(); x.arc(82, 14, 9, 0, TAU); x.fill();
    x.fillStyle = '#a82030'; x.fillRect(79, 17, 3, 2); x.fillRect(86, 11, 2, 2);
    ridge(x, 34, 12, '#3a0c18', 0.4, 1, w, h);
    ridge(x, 42, 8, '#22060e', 2.2, 1, w, h);
    x.fillStyle = '#5a3e44'; x.fillRect(0, G, w, h - G);
    for (let i = 0; i < w; i += 7) { x.fillStyle = '#7a5660'; x.fillRect(i, G, 4, 1); }
    for (let i = 0; i < 70; i++) { x.fillStyle = ['#3c2a30', '#6a4c54'][i % 2]; x.fillRect(rnd(w), G + 2 + rnd(h - G - 2), 2, 1); }
  }
  return c;
}
function bakeBg(kind) {
  const c = canvas(W, H), x = c.getContext('2d');
  if (kind === 'map') {
    x.fillStyle = '#d8c49a'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 1400; i++) { x.fillStyle = ['#ccb68a', '#e0d0a8', '#c4ac80'][i % 3]; x.fillRect(Math.random() * W | 0, Math.random() * H | 0, 1 + (i % 2), 1); }
    // 먹으로 그린 산
    x.globalAlpha = 0.18; ridge(x, 50, 22, '#3a2a1c', 1.7, 2); x.globalAlpha = 0.12; ridge(x, 80, 16, '#3a2a1c', 3.3, 2); x.globalAlpha = 1;
    x.strokeStyle = '#7a8ab0'; x.globalAlpha = 0.35; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 120); x.bezierCurveTo(60, 100, 120, 130, 240, 108); x.stroke(); x.globalAlpha = 1;
    x.fillStyle = '#6a4a2a'; x.fillRect(0, 0, W, 2); x.fillRect(0, H - 2, W, 2); x.fillRect(0, 0, 2, H); x.fillRect(W - 2, 0, 2, H);
  } else if (kind === 'title') {
    grad(x, 0, H, '#0c0a14', '#2a1420');
    x.fillStyle = '#e8e0d0'; x.beginPath(); x.arc(176, 44, 26, 0, TAU); x.fill(); x.fillStyle = '#d0c4b0'; x.fillRect(166, 40, 6, 3); x.fillRect(182, 52, 5, 3);
    ridge(x, 92, 30, '#1a1018', 0.9, 2); ridge(x, 112, 18, '#0e080c', 2.5, 2);
    noise(x, W, 60, ['#5a5068'], 50);
  }
  return c;
}

// ── 무사 그리기 ──
const POSE = {
  idle: { legs: 'stand', lean: 0, cr: 0, hand: [5, 6], wa: -0.7 },
  wind: { legs: 'stand', lean: -1, cr: 0, hand: [-3, 1], wa: -2.2 },
  atk0: { legs: 'lunge', lean: 2, cr: 1, hand: [10, -3], wa: -0.3 },
  atk1: { legs: 'lunge', lean: 2, cr: 1, hand: [10, 2], wa: 0 },
  atk2: { legs: 'lunge', lean: 3, cr: 3, hand: [9, 7], wa: 0.5 },
  def: { legs: 'stand', lean: -1, cr: 1, hand: [6, 1], wa: -1.5 },
  ctr: { legs: 'crouch', lean: -2, cr: 3, hand: [-4, 5], wa: 2.6 },
  qi: { legs: 'stand', lean: 0, cr: 0, hand: [4, 5], wa: -1.6, both: 1 },
  hit: { legs: 'stand', lean: -3, cr: 1, hand: [-3, 4], wa: -1.9 },
  ult: { legs: 'lunge', lean: 0, cr: 0, hand: [3, -11], wa: -1.5 },
  down: { legs: 'crouch', lean: -4, cr: 6, hand: [-4, 9], wa: 3.0 },
};
const WEAP = {
  sword: { len: 13, col: '#e4ecf4', dk: '#8a98a8', guard: '#e0b04a' },
  saber: { len: 12, col: '#d8dce4', dk: '#7a7e88', guard: '#a02a1c', wide: 1 },
  axe: { len: 11, col: '#7a5434', dk: '#4a3018', head: '#a8acb4' },
  staff: { len: 13, back: 8, col: '#a8844c', dk: '#6a5028' },
  dagger: { len: 6, col: '#c8d0d8', dk: '#6a7078', guard: '#3c6a3a' },
  fist: { len: 0 }, palm: { len: 0 },
};

export function drawFighter(x, f, bx, by, dir, pose, o = {}) {
  const P = parts(f.look), L = P.L, ps = POSE[pose] || POSE.idle;
  const legs = P.legs[ps.legs], tor = P.torso, head = P.head;
  const flip = dir < 0;
  const blit = (sp, lx, ly, white) => {
    const img = white ? (flip ? sp.whf : sp.wh) : (flip ? sp.f : sp.c);
    const sx = flip ? Math.round(bx - lx - sp.w) : Math.round(bx + lx);
    x.drawImage(img, sx, Math.round(ly));
  };
  const lean = ps.lean + (o.lean || 0), cr = ps.cr;
  const bob = pose === 'idle' ? Math.round(Math.sin((o.t || 0) * 3 + (dir > 0 ? 0 : 1.5)) * 0.6) : 0;
  const ly = by - legs.h + 1;
  const ty = by - legs.h - tor.h + 3 + cr + bob;
  const hy = ty - head.h + 3;
  const tx = -tor.w / 2 + lean, hx = -head.w / 2 + 1 + lean + (L.head === 'ronin' ? 0 : 0);
  // 그림자
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(Math.round(bx - 9), by, 18, 2);
  // 오라
  if (o.aura) {
    const a = o.aura, t = o.t || 0;
    x.globalAlpha = 0.35; x.fillStyle = a;
    for (let i = 0; i < 6; i++) { const ax = bx + Math.sin(t * 5 + i * 2) * 8, ay = by - 6 - ((t * 30 + i * 9) % 30); x.fillRect(Math.round(ax), Math.round(ay), 2, 3); }
    x.globalAlpha = 0.18; x.beginPath(); x.ellipse(bx, by - 14, 13, 18, 0, 0, TAU); x.fill(); x.globalAlpha = 1;
  }
  const S = (lx, lyy) => [bx + (flip ? -lx : lx), lyy];
  // 뒷팔
  const sh = [tx + tor.w / 2 + 1, ty + 4];
  const back = ps.both ? [ps.hand[0] - 1, ps.hand[1]] : [-3, 7];
  { const [ax, ay] = S(sh[0] - 1, sh[1]); const [hx2, hy2] = S(sh[0] - 1 + back[0], sh[1] + back[1]); line(x, ax, ay, hx2, hy2, OUT, 3); line(x, ax, ay, hx2, hy2, shade(L.arm), 1); }
  // 머리띠·머리카락 자락: 뒤로 나부낀다
  if (L.ribbon && !o.flash) {
    const t = o.t || 0, len = o.dash ? 6 : 4;
    for (let i = 0; i < len; i++) {
      const lx = hx + 1 - i - 1, lyy = hy + 4 + Math.sin(t * 9 - i * 0.9) * (0.6 + i * 0.25) + i * (o.dash ? 0.1 : 0.45);
      const [px2, py2] = S(lx, lyy);
      x.fillStyle = OUT; x.fillRect(Math.round(px2) - 1, Math.round(py2) - 1, 3, 3);
    }
    for (let i = 0; i < len; i++) {
      const lx = hx + 1 - i - 1, lyy = hy + 4 + Math.sin(t * 9 - i * 0.9) * (0.6 + i * 0.25) + i * (o.dash ? 0.1 : 0.45);
      const [px2, py2] = S(lx, lyy);
      x.fillStyle = i % 3 === 2 ? shade(L.trim) : L.trim; x.fillRect(Math.round(px2), Math.round(py2), 1, 1);
    }
  }
  blit(legs, -legs.w / 2 + (ps.legs === 'lunge' ? 1 : 0), ly, o.flash);
  blit(tor, tx, ty, o.flash);
  blit(head, hx, hy, o.flash);
  if (o.flash) return null;
  // 무기와 앞팔
  const wp = WEAP[f.w] || WEAP.sword;
  const [sx, sy] = S(sh[0], sh[1]);
  const hand = [sh[0] + ps.hand[0], sh[1] + ps.hand[1]];
  const [hx3, hy3] = S(hand[0], hand[1]);
  const ang = ps.wa, ca = Math.cos(ang) * (flip ? -1 : 1), sa = Math.sin(ang);
  const drawWeapon = () => {
    if (!wp.len) { // 맨손: 공격·절초 때 손이 빛난다
      if (o.glow) { x.globalAlpha = 0.6; x.fillStyle = o.glow; x.fillRect(Math.round(hx3) - 3, Math.round(hy3) - 3, 7, 7); x.globalAlpha = 1; }
      return;
    }
    const back = wp.back || 2;
    const tx2 = hx3 + ca * wp.len, ty2 = hy3 + sa * wp.len, bx2 = hx3 - ca * back, by2 = hy3 - sa * back;
    line(x, bx2, by2, tx2, ty2, OUT, wp.wide ? 4 : 3);
    line(x, bx2, by2, tx2, ty2, wp.dk, wp.wide ? 2 : 1);
    line(x, hx3 + ca * 2, hy3 + sa * 2, tx2, ty2, wp.col, 1);
    if (wp.head) { x.fillStyle = OUT; x.fillRect(Math.round(tx2) - 3, Math.round(ty2) - 3, 6, 6); x.fillStyle = wp.head; x.fillRect(Math.round(tx2) - 2, Math.round(ty2) - 2, 4, 4); }
    if (wp.guard) { const gx = -sa * (flip ? -1 : 1), gy = ca * (flip ? -1 : 1); line(x, hx3 + ca * 1.5 - gx * 2 * (flip ? -1 : 1), hy3 + sa * 1.5 - gy * 2, hx3 + ca * 1.5 + gx * 2 * (flip ? -1 : 1), hy3 + sa * 1.5 + gy * 2, wp.guard, 1); }
    if (o.glow) { x.globalAlpha = 0.5; line(x, hx3 + ca * 3, hy3 + sa * 3, tx2, ty2, o.glow, 3); x.globalAlpha = 1; }
  };
  line(x, sx, sy, hx3, hy3, OUT, 4); line(x, sx, sy, hx3, hy3, L.arm, 2);
  drawWeapon();
  x.fillStyle = OUT; x.fillRect(Math.round(hx3) - 2, Math.round(hy3) - 2, 4, 4);
  x.fillStyle = L.pal.s; x.fillRect(Math.round(hx3) - 1, Math.round(hy3) - 1, 2, 2);
  return [hx3 + ca * (wp.len || 4), hy3 + sa * (wp.len || 4)];
}
// 덧칠하는 빛
function glow(x, px, py, r, col, a = 0.5) {
  const g = x.createRadialGradient(px, py, 0, px, py, r);
  g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = a; x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); x.restore();
}
function vignette(w, h) {
  const c = canvas(w, h), x = c.getContext('2d');
  const g = x.createRadialGradient(w / 2, h * 0.55, h * 0.35, w / 2, h * 0.55, w * 0.65);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(5,2,8,0.55)');
  x.fillStyle = g; x.fillRect(0, 0, w, h); return c;
}
function shade(h) { const n = parseInt(h.slice(1), 16), r = (n >> 16) * 0.7, g = ((n >> 8) & 255) * 0.7, b = (n & 255) * 0.7; return `rgb(${r | 0},${g | 0},${b | 0})`; }

// ── 렌더러 ──
export function makeRenderer(view) {
  const buf = canvas(W, H), bx = buf.getContext('2d'), dbuf = canvas(DW, DH), dx = dbuf.getContext('2d');
  let x = bx;
  const vx = view.getContext('2d');
  const bgs = {};
  const bg = (k) => (bgs[k] ||= (k === 'map' || k === 'title' ? bakeBg(k) : bakeDuel(k)));
  const vig = vignette(DW, DH);
  const R = { t: 0, stop: 0, wipe: 0, trail: [], tips: { P: [], E: [] }, anim: null, parts: [], arcs: [], rings: [], nums: [], shake: 0, flash: 0, flashCol: '#fff', ghosts: [], petals: [], scene: 'title', B: null, bgKind: 'inn', ambient: [] };

  const spark = (px, py, n, cols, sp = 60, g = 120, life = 0.5) => { for (let i = 0; i < n; i++) { const a = rand(0, TAU), v = rand(sp * 0.3, sp); R.parts.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, g, life: rand(life * 0.5, life), max: life, col: cols[i % cols.length], s: Math.random() < 0.3 ? 2 : 1, glow: i % 4 === 0 }); } };
  const num = (px, py, n, col) => R.nums.push({ x: px, y: py, s: String(n), col, life: 1.1 });
  const lineY = (l) => GROUND - [22, 14, 5][l ?? 1];

  // 한 합 연출 시작
  R.play = (res, B) => {
    R.anim = { res, t: 0, dur: 1.55, hit: false, B };
  };
  R.busy = () => !!R.anim;

  function poseAt(side, a, t) {
    const res = a.res, art = artOf(side === 'P' ? res.pid : res.eid), t0 = art.t;
    const mine = side === 'P' ? res.ra : res.rb;
    const won = (res.win === 'A') === (side === 'P') && res.win !== 'draw';
    const dir = side === 'P' ? 1 : -1;
    let pose = 'idle', dx = 0, glow = null, aura = null, lean = 0;
    const dash = (t1, t2, d) => { if (t < t1) return 0; if (t < t2) return d * (t - t1) / (t2 - t1); if (t < 0.85) return d; if (t < 1.2) return d * (1 - (t - 0.85) / 0.35); return 0; };
    if (t0 === 'atk') {
      const ln = art.ln[Math.floor(t * 8) % art.ln.length];
      pose = t < 0.25 ? 'wind' : t < 0.85 ? 'atk' + ln : 'idle';
      dx = dash(0.25, 0.42, 20); if (t > 0.3 && t < 0.8) glow = '#ffffff';
    } else if (t0 === 'ult') {
      pose = t < 0.3 ? 'ult' : t < 0.85 ? 'atk1' : 'idle'; dx = dash(0.3, 0.42, 22); aura = '#c880ff'; glow = '#f0d0ff';
    } else if (t0 === 'def') {
      pose = t < 1.1 ? 'def' : 'idle';
      if (art.tag?.evade && t > 0.38 && t < 1.1) dx = -12;
    } else if (t0 === 'ctr') {
      pose = t < 0.42 ? 'ctr' : (won && t < 0.85) ? 'atk1' : t < 1.0 ? 'ctr' : 'idle';
      if (won) dx = dash(0.42, 0.5, 12);
    } else if (t0 === 'qi') {
      pose = t < 1.2 ? 'qi' : 'idle'; if (!mine.lost) aura = '#7ae08a';
    }
    if (mine.taken > 0 && t > 0.45 && t < 0.85) { pose = 'hit'; lean = 0; dx -= 5 * (1 - (t - 0.45) / 0.4); }
    return { pose, dx: dx * dir, glow, aura, flash: mine.taken > 0 && t > 0.45 && t < 0.52 };
  }

  function impact(a) {
    const res = a.res, B = a.B, fx = res.fx;
    const pa = artOf(res.pid), ea = artOf(res.eid);
    const mid = ((R.pos?.P ?? PX) + (R.pos?.E ?? EX)) / 2;
    // 맞부딪힘
    if (fx.includes('clash')) { spark(mid, GROUND - 16, 18, ['#fff', '#ffe08a', '#ffb040'], 90); R.shake = Math.max(R.shake, 3); }
    const cur = R.pos || { P: PX, E: EX };
    for (const [side, r, art, oart] of [['P', res.ra, pa, ea], ['E', res.rb, ea, pa]]) {
      const cx = cur[side], dir = side === 'P' ? 1 : -1;
      if (r.taken > 0) {
        const l = oart.ln ? oart.ln[0] : 1, hy = lineY(oart.t === 'ult' ? 1 : l);
        spark(cx, hy, 10 + Math.min(20, r.taken), ['#e02a3a', '#a01020', '#ff6a5a'], 70, 160, 0.7);
        num(cx, GROUND - 32, r.taken, r.taken >= 20 ? '#ffd040' : '#ffffff');
        R.shake = Math.max(R.shake, Math.min(7, 2 + r.taken / 6));
        R.arcs.push({ x: cx, y: hy, r: 9, a0: -1.2, a1: 1.2, dir: -dir, col: oart.t === 'ult' ? '#e0a0ff' : '#ffffff', life: 0.25, max: 0.25 });
      }
      if (r.qi > 0 && art.t !== 'atk') R.nums.push({ x: cx, y: GROUND - 30, s: '+' + Math.round(r.qi), col: '#7ac0ff', life: 1 });
    }
    // 수비가 받았다
    for (const [side, art, r] of [['P', pa, res.ra], ['E', ea, res.rb]]) {
      const cx = cur[side], dir = side === 'P' ? 1 : -1;
      if (art.t === 'def' && fx.includes('block')) { R.rings.push({ x: cx + dir * 10, y: GROUND - 16, r: 4, col: '#6ab0ff', life: 0.4, max: 0.4, hex: 1 }); spark(cx + dir * 10, GROUND - 16, 12, ['#bfe0ff', '#6ab0ff'], 50, 40); }
      if (art.t === 'def' && fx.includes('evade')) { R.ghosts.push({ side, x: cx, life: 0.5, max: 0.5 }); }
      if (art.t === 'ctr' && fx.includes('counter')) { R.rings.push({ x: cx, y: GROUND - 16, r: 6, col: '#ffd040', life: 0.45, max: 0.45 }); R.flash = 0.12; R.flashCol = '#ffe08a'; spark(cx + dir * 8, GROUND - 16, 22, ['#ffe08a', '#fff'], 90); }
      if (art.t === 'ctr' && fx.includes('whiff')) spark(cx, GROUND - 2, 8, ['#8a8090', '#5a5060'], 30, 20, 0.6);
      if (art.t === 'qi' && fx.includes('scatter') && r.lost) spark(cx, GROUND - 16, 20, ['#7ae08a', '#c0ffc8'], 70, 0, 0.6);
    }
    if (fx.includes('stare')) for (let i = 0; i < 6; i++) R.parts.push({ x: rand(-10, 20), y: rand(12, 44), vx: rand(80, 140), vy: rand(-5, 5), g: 0, life: 1.2, max: 1.2, col: '#d8d0c0', s: 1, streak: 1 });
    // 연환초식: 금빛 고리
    for (const [side, art] of [['P', pa], ['E', ea]]) if (art.comboN) { const cx = cur[side]; R.rings.push({ x: cx, y: GROUND - 14, r: 3, col: '#ffd040', life: 0.5, max: 0.5 }); R.rings.push({ x: cx, y: GROUND - 14, r: 8, col: '#fff0a0', life: 0.35, max: 0.35 }); spark(cx, GROUND - 14, 16, ['#ffd040', '#fff0a0'], 70, 30, 0.6); R.flash = Math.max(R.flash, 0.08); R.flashCol = '#ffe08a'; }
    // 절초
    for (const [side, art] of [['P', pa], ['E', ea]]) if (art.t === 'ult') ultFx(side, side === 'P' ? B.P.look : B.E.look, art);
  }
  function ultFx(side, look, art) {
    const tx = side === 'P' ? EX : PX;
    R.flash = 0.3; R.flashCol = '#ffffff'; R.shake = 8;
    if (look === 'hwa') for (let i = 0; i < 70; i++) R.parts.push({ x: rand(0, DW), y: rand(-30, 10), vx: rand(-20, 40), vy: rand(25, 55), g: 0, life: rand(1, 1.8), max: 1.8, col: ['#ff8ab0', '#ffc0d4', '#e04a6a'][i % 3], s: 2, petal: 1 });
    else if (look === 'so') R.rings.push({ x: tx, y: GROUND - 20, r: 2, col: '#ffd040', life: 0.9, max: 0.9, palm: 1 });
    else if (look === 'gae') R.rings.push({ x: tx, y: GROUND, r: 0, col: '#ffd060', life: 1.0, max: 1.0, dragon: 1, side });
    else { R.arcs.push({ x: tx, y: GROUND - 16, r: 18, a0: -2.4, a1: 0.8, dir: 1, col: '#ff3040', life: 0.5, max: 0.5, th: 3 }); R.arcs.push({ x: tx, y: GROUND - 16, r: 18, a0: 0.8, a1: 3.9, dir: 1, col: '#1a0010', life: 0.5, max: 0.5, th: 3 }); R.flashCol = '#ff3040'; }
    spark(tx, GROUND - 16, 40, ['#fff', '#e0a0ff', '#ffd0ff'], 120, 60, 0.9);
  }

  function drawDuel(dt) {
    const B = R.B; if (!B) return;
    x.drawImage(bg(R.bgKind), 0, 0);
    fog(dt, false);
    ambientFx(dt);
    const a = R.anim;
    let ps = { pose: 'idle', dx: 0 }, es = { pose: 'idle', dx: 0 };
    if (a) {
      if (R.stop > 0) R.stop -= dt; else a.t += dt;
      if (!a.hit && a.t >= 0.45) { a.hit = true; impact(a); R.onImpact?.(a.res); const big = Math.max(a.res.ra.taken, a.res.rb.taken); R.stop = a.res.fx.includes('ult') ? 0.24 : a.res.fx.includes('counter') ? 0.14 : big > 0 ? 0.05 + Math.min(0.1, big / 250) : 0; }
      ps = poseAt('P', a, a.t); es = poseAt('E', a, a.t);
      if (a.t >= a.dur) { R.anim = null; R.onDone?.(a.res); }
    } else {
      if (B.over) { if (B.won) es.pose = 'down'; else ps.pose = 'down'; }
    }
    for (const g of R.ghosts) { g.life -= dt; const f = g.side === 'P' ? B.P : B.E; x.globalAlpha = g.life / g.max * 0.5; drawFighter(x, f, g.x, GROUND, g.side === 'P' ? 1 : -1, 'def', { t: R.t }); x.globalAlpha = 1; }
    R.ghosts = R.ghosts.filter((g) => g.life > 0);
    // 잔상: 돌진하는 동안 흰 실루엣을 남긴다
    for (const [side, st] of [['P', ps], ['E', es]]) {
      const bx0 = (side === 'P' ? PX : EX) + st.dx, prev = R.pos?.[side];
      if (prev != null && Math.abs(bx0 - prev) > 0.6 && R.stop <= 0) R.trail.push({ side, x: bx0, pose: st.pose, life: 0.16, max: 0.16 });
    }
    for (const g of R.trail) { g.life -= dt; const f = g.side === 'P' ? B.P : B.E; x.globalAlpha = g.life / g.max * 0.35; drawFighter(x, f, g.x, GROUND, g.side === 'P' ? 1 : -1, g.pose, { t: R.t, flash: true }); }
    x.globalAlpha = 1; R.trail = R.trail.filter((g) => g.life > 0);
    const dead = (f, s) => B.over && !a && s.pose === 'down';
    R.pos = { P: PX + ps.dx, E: EX + es.dx };
    const chainAura = (f, side) => (f.chain >= 3 ? '#ffd040' : null);
    x.globalAlpha = dead(B.E, es) ? 0.6 : 1;
    const te = drawFighter(x, B.E, EX + es.dx, GROUND, -1, es.pose, { t: R.t, glow: es.glow, aura: es.aura || (B.E.mo >= 100 ? '#ff4050' : chainAura(B.E)), flash: es.flash, dash: Math.abs(es.dx) > 4 });
    x.globalAlpha = dead(B.P, ps) ? 0.6 : 1;
    const tp = drawFighter(x, B.P, PX + ps.dx, GROUND, 1, ps.pose, { t: R.t, glow: ps.glow, aura: ps.aura || (B.P.mo >= 100 ? '#c880ff' : chainAura(B.P)), flash: ps.flash, dash: Math.abs(ps.dx) > 4 });
    x.globalAlpha = 1;
    // 칼끝 궤적
    for (const [side, tip, st] of [['P', tp, ps], ['E', te, es]]) {
      const h = R.tips[side];
      if (tip && /atk|ult|wind/.test(st.pose)) h.push([tip[0], tip[1], 0.12]); 
      for (const q of h) q[2] -= dt;
      R.tips[side] = h.filter((q) => q[2] > 0).slice(-8);
      const hh = R.tips[side];
      for (let i = 1; i < hh.length; i++) { x.globalAlpha = Math.min(1, hh[i][2] * 8) * 0.8; line(x, hh[i - 1][0], hh[i - 1][1], hh[i][0], hh[i][1], i > hh.length - 3 ? '#ffffff' : '#a8d8ff', 2); }
      x.globalAlpha = 1;
      if (tip && st.glow) glow(x, tip[0], tip[1], 6, st.glow === '#ffffff' ? '#bfe0ff' : st.glow, 0.45);
    }
    // 가까운 안개
    fog(dt, true);
    // 출혈 표시
    for (const [f, cx] of [[B.P, PX], [B.E, EX]]) if (f.bleed.length && Math.random() < 0.08) R.parts.push({ x: cx + rand(-4, 4), y: GROUND - 18, vx: 0, vy: 10, g: 80, life: 0.6, max: 0.6, col: '#a01020', s: 1 });
    fxLayer(dt);
  }
  function fog(dt, near) {
    const k = R.bgKind, col = k === 'bamboo' ? '#e8f0e0' : k === 'peak' ? '#ff6a5a' : '#8a7ab0';
    const a = (k === 'bamboo' ? 0.16 : k === 'peak' ? 0.08 : 0.05) * (near ? 0.6 : 1);
    x.fillStyle = col;
    for (let i = 0; i < 3; i++) {
      const y = (near ? 50 : 30) + i * 5, ox = ((R.t * (near ? 6 : 3) * (i + 1)) % DW);
      x.globalAlpha = a * (1 - i * 0.25);
      for (let j = -1; j < 2; j++) { const bx0 = ox + j * DW; x.beginPath(); x.ellipse(bx0 + 30, y, 40, 3 + i, 0, 0, TAU); x.ellipse(bx0 + 90, y + 2, 34, 2 + i, 0, 0, TAU); x.fill(); }
    }
    x.globalAlpha = 1;
  }
  function ambientFx(dt) {
    const k = R.bgKind;
    if (k === 'inn') { // 등불
      for (const lx of [22, 98]) { const f = 0.8 + Math.sin(R.t * 7 + lx) * 0.1, ly = 26; glow(x, lx, ly + 4, 16, '#ff9a40', 0.35 * f); x.fillStyle = OUT; x.fillRect(lx - 3, ly, 7, 9); x.fillStyle = '#e83a2a'; x.fillRect(lx - 2, ly + 1, 5, 7); x.fillStyle = '#ffb040'; x.fillRect(lx - 1, ly + 3, 3, 3); x.fillStyle = OUT; x.fillRect(lx, ly - 5, 1, 5); }
    }
    if (Math.random() < dt * (k === 'peak' ? 8 : k === 'bamboo' ? 3 : 1.5)) {
      if (k === 'peak') R.ambient.push({ x: rand(0, DW), y: DH, vx: rand(-5, 5), vy: rand(-20, -10), life: 4, col: Math.random() < 0.5 ? '#ff6a3a' : '#ffb040' });
      else if (k === 'bamboo') R.ambient.push({ x: -2, y: rand(0, 40), vx: rand(20, 40), vy: rand(5, 15), life: 9, col: '#5a8a4a', leaf: 1 });
      else R.ambient.push({ x: rand(0, DW), y: -2, vx: 0, vy: rand(4, 8), life: 12, col: '#c8c0d8' });
    }
    for (const p of R.ambient) { p.x += p.vx * dt + (p.leaf ? Math.sin(R.t * 3 + p.y) * 0.3 : 0); p.y += p.vy * dt; p.life -= dt; x.fillStyle = p.col; x.fillRect(Math.round(p.x), Math.round(p.y), p.leaf ? 2 : 1, 1); }
    R.ambient = R.ambient.filter((p) => p.life > 0 && p.x < DW + 4 && p.y < DH + 2);
  }
  function fxLayer(dt) {
    for (const p of R.parts) {
      p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.petal) p.x += Math.sin(R.t * 4 + p.y * 0.1) * 0.6;
      x.globalAlpha = Math.min(1, p.life / p.max * 2); x.fillStyle = p.col;
      if (p.streak) x.fillRect(Math.round(p.x), Math.round(p.y), 8, 1); else x.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
      if (p.glow && p.life > p.max * 0.4) glow(x, p.x, p.y, 4, p.col, 0.35);
    }
    x.globalAlpha = 1;
    R.parts = R.parts.filter((p) => p.life > 0);
    for (const r of R.arcs) {
      r.life -= dt; const k = 1 - r.life / r.max;
      x.globalAlpha = r.life / r.max; x.fillStyle = r.col;
      const a0 = r.a0, a1 = a0 + (r.a1 - r.a0) * Math.min(1, k * 2.5);
      for (let a = a0; a < a1; a += 0.08) { const px = r.x + Math.cos(a) * r.r * r.dir, py = r.y + Math.sin(a) * r.r; x.fillRect(Math.round(px), Math.round(py), r.th || 2, r.th || 2); }
    }
    x.globalAlpha = 1;
    R.arcs = R.arcs.filter((r) => r.life > 0);
    for (const r of R.rings) {
      r.life -= dt; const k = 1 - r.life / r.max;
      x.globalAlpha = Math.max(0, r.life / r.max);
      if (r.palm) { // 여래신장: 거대한 금빛 손바닥이 내려온다
        const py = -30 + k * 72, px = r.x;
        x.fillStyle = '#ffd040'; x.globalAlpha = 0.7 * (1 - k * 0.5);
        x.fillRect(px - 14, py - 10, 28, 26); for (let i = 0; i < 4; i++) x.fillRect(px - 13 + i * 7, py - 26, 5, 18); x.fillRect(px + 14, py - 2, 8, 6);
        x.fillStyle = '#fff4c0'; x.fillRect(px - 10, py - 6, 20, 2);
      } else if (r.dragon) { // 비룡재천: 금빛 용이 솟구친다
        x.fillStyle = '#ffd060';
        for (let i = 0; i < 40; i++) { const u = k * 1.6 - i * 0.02; if (u < 0 || u > 1) continue; const px = r.x + Math.sin(u * 10) * 10, py = GROUND - u * 64; x.fillRect(Math.round(px) - 2, Math.round(py) - 2, i < 3 ? 6 : 4, i < 3 ? 6 : 4); }
      } else {
        const rr = r.r + k * 18; x.fillStyle = r.col;
        const n = r.hex ? 6 : 24;
        for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * TAU; x.fillRect(Math.round(r.x + Math.cos(a) * rr * (r.hex ? 0.5 : 1)), Math.round(r.y + Math.sin(a) * rr), 1, 1); }
      }
    }
    x.globalAlpha = 1;
    R.rings = R.rings.filter((r) => r.life > 0);
    for (const n of R.nums) { n.life -= dt; n.y -= dt * 14; x.globalAlpha = Math.min(1, n.life * 2); digits(x, n.s, n.x, Math.round(n.y), n.col, 1); }
    x.globalAlpha = 1;
    R.nums = R.nums.filter((n) => n.life > 0);
  }

  // ── 지도 ──
  const MAPX = (c) => 56 + c * 52, MAPY = (r) => 122 - r * 17;
  R.mapPos = (n) => [MAPX(n.c), MAPY(n.r)];
  function drawMap(run, hover) {
    x.drawImage(bg('map'), 0, 0);
    const rows = run.map.rows;
    for (const row of rows) for (const n of row) {
      const nx = n.r === 5 ? [rows[6][0]] : n.r < 6 ? rows[n.r + 1].filter((m) => Math.abs(m.c - n.c) <= 1) : [];
      for (const m of nx) {
        const [x0, y0] = R.mapPos(n), [x1, y1] = R.mapPos(m);
        const walked = n.id === run.at && false;
        x.fillStyle = '#5a4630';
        const steps = Math.hypot(x1 - x0, y1 - y0) / 3;
        for (let i = 1; i < steps - 1; i++) { if (i % 2) continue; x.fillRect(Math.round(x0 + (x1 - x0) * i / steps), Math.round(y0 + (y1 - y0) * i / steps), 1, 1); }
      }
    }
    const nexts = new Set(nextIds(run));
    for (const row of rows) for (const n of row) {
      const [cx, cy] = R.mapPos(n), big = n.t === 'boss';
      const rr = big ? 7 : 5;
      const can = nexts.has(n.id);
      x.fillStyle = OUT; x.beginPath(); x.arc(cx, cy, rr + 1, 0, TAU); x.fill();
      x.fillStyle = n.done ? '#8a7a60' : big ? '#8a1c24' : can ? '#f4e8c8' : '#c8b490'; x.beginPath(); x.arc(cx, cy, rr, 0, TAU); x.fill();
      if (can) { const p = 1 + Math.sin(R.t * 5) * 0.5; x.strokeStyle = hover === n.id ? '#e8483d' : '#a02a1c'; x.lineWidth = 1; x.beginPath(); x.arc(cx, cy, rr + 2 + p, 0, TAU); x.stroke(); }
    }
    // 현재 위치
    if (run.at) { const n = rows.flat().find((m) => m.id === run.at); const [cx, cy] = R.mapPos(n); const hd = parts(LOOKSofRun(run)).head; x.drawImage(hd.c, cx - hd.w / 2 + 9, cy - hd.h - 1 + Math.round(Math.sin(R.t * 4))); }
  }
  function nextIds(run) {
    const rows = run.map.rows;
    if (!run.at) return rows[0].map((n) => n.id);
    const [r, c] = run.at.split('-').map(Number);
    if (r === 5) return ['6-1']; if (r === 6) return [];
    return rows[r + 1].filter((n) => Math.abs(n.c - c) <= 1).map((n) => n.id);
  }
  const LOOKSofRun = (run) => ({ hwa: 'hwa', so: 'so', gae: 'gae' })[run.school];

  function drawTitle() {
    x.drawImage(bg('title'), 0, 0);
    for (const p of R.ambient) { p.x += p.vx * 0.016; p.y += p.vy * 0.016; p.life -= 0.016; x.fillStyle = p.col; x.fillRect(Math.round(p.x), Math.round(p.y), 2, 1); }
    if (Math.random() < 0.15) R.ambient.push({ x: rand(-20, W), y: -2, vx: rand(8, 20), vy: rand(14, 24), life: 10, col: ['#ff8ab0', '#ffc0d4'][Math.random() * 2 | 0] });
    R.ambient = R.ambient.filter((p) => p.life > 0 && p.y < H);
    // 달 아래 마주 선 두 무사
    drawFighter(x, { look: 'hwa', w: 'sword' }, 150, 106, 1, 'idle', { t: R.t });
    drawFighter(x, { look: 'heavenly', w: 'sword' }, 196, 106, -1, 'idle', { t: R.t });
  }

  R.frame = (dt, st) => {
    R.t += dt;
    const duel = R.scene === 'duel';
    x = duel ? dx : bx;
    const w = duel ? DW : W, h = duel ? DH : H;
    if (duel) { drawDuel(dt); x.drawImage(vig, 0, 0); }
    else if (R.scene === 'map') drawMap(st.run, st.hover);
    else if (R.scene === 'title') drawTitle();
    else x.drawImage(bg('map'), 0, 0);
    if (R.flash > 0) { x.globalAlpha = Math.min(0.7, R.flash * 3); x.fillStyle = R.flashCol; x.fillRect(0, 0, w, h); x.globalAlpha = 1; R.flash -= dt; }
    // 화면 전환: 먹물이 걷히듯 열린다
    if (R.wipe > 0) {
      const k = R.wipe / 0.5, rr = (1 - k) * Math.hypot(w, h) * 0.6;
      x.fillStyle = '#0a0608'; x.beginPath(); x.rect(0, 0, w, h);
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, wob = 1 + Math.sin(i * 2.3 + R.t * 3) * 0.08; if (i === 0) x.moveTo(w / 2 + Math.cos(a) * rr * wob, h / 2 + Math.sin(a) * rr * wob); else x.lineTo(w / 2 + Math.cos(a) * rr * wob, h / 2 + Math.sin(a) * rr * wob); }
      x.closePath(); x.fill('evenodd'); R.wipe -= dt;
    }
    let sx = 0, sy = 0; if (R.shake > 0) { sx = Math.round(rand(-R.shake, R.shake) * 0.6); sy = Math.round(rand(-R.shake, R.shake) * 0.4); R.shake = Math.max(0, R.shake - dt * 30); }
    vx.imageSmoothingEnabled = false;
    vx.fillStyle = '#000'; vx.fillRect(0, 0, view.width, view.height);
    const k = view.width / w;
    vx.drawImage(duel ? dbuf : buf, sx * k, sy * k, w * k, h * k);
  };
  R.transition = () => { R.wipe = 0.5; };
  R.potion = (id) => { const c = { geumchang: '#ff6a6a', daehwan: '#6ab0ff', bunno: '#ffb040', tusi: '#e0e0ff', cheolpi: '#c0c0a0', dokdan: '#7ae08a' }[id] || '#fff'; spark(R.pos?.P ?? PX, GROUND - 14, 24, [c, '#fff'], 40, -30, 0.9); };
  R.clearFx = () => { R.trail = []; R.tips = { P: [], E: [] }; R.stop = 0; R.parts = []; R.arcs = []; R.rings = []; R.nums = []; R.ghosts = []; R.anim = null; };
  R.portrait = (look, w, pose = 'idle') => { // 문파 고르기 카드용 작은 그림
    const c = canvas(40, 40), cx = c.getContext('2d'); drawFighter(cx, { look, w }, 20, 36, 1, pose, { t: 0 }); return c;
  };
  return R;
}
