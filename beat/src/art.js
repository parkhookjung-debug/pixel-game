// 박자 주먹 — 도트 그림: 몸 부위를 자세별로 맞춰 그리고 외곽선·명암을 자동으로 넣는다.

export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k * 0.7; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
}

// ───────── 캐릭터 ─────────
// spec: 몸 비율 + 꾸미기. pal: 부위 색.
export const CHARS = {
  ria: { // 주인공 리아: 분홍 단발, 하늘색 헤드폰, 보라 점퍼, 노란 장갑
    leg: 13, torso: 11, tw: 9, hw: 8, hh: 8, size: 56,
    pal: { skin: '#f4c49c', hair: '#ff4fa3', top: '#7b3cff', top2: '#ffffff', pants: '#232a58', shoe: '#f4f4ff', glove: '#ffd23a', acc: '#3de0ff', eye: '#1a1030' },
    hair(R, hx, hy, hw, hh) {
      R('hair', hx - 1, hy - 1, hw + 2, 3); R('hair', hx - 1, hy, 3, hh); R('hair', hx + hw - 2, hy + 1, 2, 2);
      R('hair', hx - 2, hy + hh - 2, 3, 3); R('top2', hx + 2, hy, 3, 1);
      R('acc', hx, hy - 2, 5, 1); R('acc', hx - 1, hy + 2, 3, 4); R('eye', hx, hy + 3, 1, 2); R('top2', hx - 1, hy + 2, 2, 1);
    },
    torsoX(R, x, y, w, h) {
      R('topB', x + Math.floor(w / 2), y + 2, 1, h - 3); R('top2', x + w - 3, y, 2, 3);
      R('acc', x, y + h - 2, w, 2); R('glove', x + 1, y + 4, 2, 2); R('top2', x + 1, y + h - 1, 2, 1);
    },
  },
  thug: { // 잡음이: 후드, 잡음 무늬 마스크
    leg: 13, torso: 11, tw: 10, hw: 8, hh: 8, size: 56,
    pal: { skin: '#c9d1c4', hair: '#4e6a5a', top: '#4e6a5a', top2: '#8fa898', pants: '#2c2f3a', shoe: '#a03a4a', glove: '#c9d1c4', acc: '#ffffff', eye: '#ff3a5a', noise: '#1a1a22' },
    hair(R, hx, hy, hw, hh) { R('hair', hx - 2, hy - 2, hw + 3, 3); R('hair', hx - 2, hy, 3, hh + 1); R('noise', hx + 3, hy + 4, hw - 3, 2); R('acc', hx + 4, hy + 4, 1, 1); R('acc', hx + 6, hy + 5, 1, 1); },
    torsoX(R, x, y, w, h) { R('top2', x + 2, y + 4, w - 4, 2); },
  },
  off: { // 엇박이: 키 큰 주황 체육복, 검은 안경, 납작 머리
    leg: 15, torso: 11, tw: 8, hw: 7, hh: 8, size: 56,
    pal: { skin: '#e0a070', hair: '#1c1c28', top: '#ff8a2a', top2: '#ffffff', pants: '#ff8a2a', shoe: '#ffffff', glove: '#e0a070', acc: '#0a0a12', eye: '#0a0a12' },
    hair(R, hx, hy, hw, hh) { R('hair', hx - 1, hy - 3, hw + 1, 4); R('acc', hx + 2, hy + 2, hw - 1, 2); },
    torsoX(R, x, y, w, h) { R('top2', x + 1, y, 1, h); },
    legX(R, x, y, w, h) { R('top2', x + 1, y, 1, h); },
  },
  heavy: { // 북치기: 넓은 몸, 배에 북, 머리띠
    leg: 12, torso: 14, tw: 15, hw: 9, hh: 9, size: 56,
    pal: { skin: '#b88060', hair: '#ff3a3a', top: '#3a3a4a', top2: '#d83a3a', pants: '#3a3a4a', shoe: '#1a1a22', glove: '#e8e0c8', acc: '#f4e0a0', eye: '#0a0a12' },
    hair(R, hx, hy, hw, hh) { R('hair', hx - 1, hy + 1, hw + 1, 2); },
    torsoX(R, x, y, w, h) { R('top2', x + w - 6, y + 3, 7, 7); R('acc', x + w - 5, y + 4, 5, 5); R('top2', x + w - 4, y + 5, 3, 3); },
  },
  horn: { // 확성기 형님: 어깨에 노란 확성기
    leg: 15, torso: 17, tw: 18, hw: 10, hh: 10, size: 72,
    pal: { skin: '#d89a70', hair: '#222230', top: '#c83a8a', top2: '#ffd23a', pants: '#222230', shoe: '#ffd23a', glove: '#d89a70', acc: '#ffd23a', eye: '#0a0a12' },
    hair(R, hx, hy, hw, hh) { R('hair', hx - 1, hy - 2, hw + 2, 4); R('hair', hx - 1, hy, 3, 5); },
    torsoX(R, x, y, w, h) { R('acc', x - 2, y - 6, 6, 5); R('acc', x - 5, y - 8, 4, 9); R('top2', x + 3, y + 2, w - 6, 2); },
  },
  twin: { // 쌍북이: 파란 닭벼슬 머리, 양옆에 북 둘
    leg: 15, torso: 16, tw: 17, hw: 9, hh: 9, size: 72,
    pal: { skin: '#9a6a50', hair: '#3a8aff', top: '#2a2a3a', top2: '#3ad0ff', pants: '#2a2a3a', shoe: '#3ad0ff', glove: '#ffffff', acc: '#e8e0c8', eye: '#ffffff' },
    hair(R, hx, hy, hw, hh) { R('hair', hx + 1, hy - 5, 3, 6); R('hair', hx + 2, hy - 7, 2, 3); },
    torsoX(R, x, y, w, h) { R('top2', x + w - 5, y + 4, 8, 8); R('acc', x + w - 4, y + 5, 6, 6); R('top2', x - 3, y + 4, 6, 8); },
  },
  king: { // 소음왕: 스피커 왕관, 긴 망토, 금 사슬
    leg: 18, torso: 18, tw: 17, hw: 10, hh: 10, size: 84,
    pal: { skin: '#8a7aa0', hair: '#1a1a24', top: '#4a1a6a', top2: '#ffd23a', pants: '#1a1a24', shoe: '#ffd23a', glove: '#1a1a24', acc: '#30303c', eye: '#ff3a5a', cape: '#2a0a3a' },
    back(R, x, y, w, h, L) { R('cape', x - 6, y - 1, 7, h + L - 2); },
    hair(R, hx, hy, hw, hh) { R('acc', hx - 1, hy - 5, 4, 5); R('acc', hx + 4, hy - 7, 4, 7); R('top2', hx, hy - 3, 2, 2); R('top2', hx + 5, hy - 5, 2, 2); R('acc', hx + hw - 2, hy - 4, 3, 4); },
    torsoX(R, x, y, w, h) { R('top2', x + 2, y + 2, w - 4, 1); R('top2', x + 3, y + 5, w - 6, 1); },
  },
};

const LEG = {
  wide: (R, L, side) => side ? (R('pants', 2, -L, 3, L - 2), R('shoe', 2, -2, 5, 2)) : (R('pantsB', -5, -L, 3, L - 2), R('shoeB', -6, -2, 5, 2)),
  stand: (R, L, side) => side ? (R('pants', 0, -L, 3, L - 2), R('shoe', 0, -2, 5, 2)) : (R('pantsB', -3, -L, 3, L - 2), R('shoeB', -4, -2, 5, 2)),
  stepA: (R, L, side) => side ? (R('pants', 3, -L, 3, L - 3), R('shoe', 4, -3, 5, 2)) : (R('pantsB', -5, -L, 3, L - 2), R('shoeB', -7, -2, 5, 2)),
  stepB: (R, L, side) => side ? (R('pants', -1, -L, 3, L - 2), R('shoe', -1, -2, 5, 2)) : (R('pantsB', 1, -L, 3, L - 3), R('shoeB', 1, -3, 5, 2)),
  kick: (R, L) => { R('pants', 2, -L - 1, L + 1, 3); R('shoe', L + 3, -L - 3, 3, 5); },
  high: (R, L) => { R('pants', 2, -L - 3, 5, 3); R('pants', 6, -L - 6, 5, 3); R('shoe', 10, -L - 10, 3, 5); },
  back: (R, L) => { R('pantsB', -L - 2, -L - 1, L + 1, 3); R('shoeB', -L - 5, -L - 3, 3, 5); },
  bent: (R, L, side) => side ? (R('pants', 1, -L + 2, 4, 3), R('pants', 3, -L + 4, 3, L - 6), R('shoe', 3, -2, 5, 2)) : (R('pantsB', -5, -L + 2, 4, 3), R('pantsB', -6, -L + 4, 3, L - 6), R('shoeB', -7, -2, 5, 2)),
};
const ARM = {
  guard: (R, sx, sy) => { R('top', sx, sy, 3, 5); R('glove', sx + 2, sy - 1, 3, 3); },
  jab: (R, sx, sy) => { R('top', sx, sy + 1, 8, 3); R('glove', sx + 8, sy, 4, 4); },
  hook: (R, sx, sy) => { R('top', sx, sy - 1, 6, 3); R('glove', sx + 5, sy - 3, 4, 4); },
  up: (R, sx, sy) => { R('top', sx, sy - 8, 3, 9); R('glove', sx, sy - 12, 4, 4); },
  down: (R, sx, sy) => { R('top', sx, sy, 3, 7); R('glove', sx, sy + 7, 3, 2); },
  back: (R, sx, sy) => { R('top', sx - 5, sy + 1, 6, 3); R('glove', sx - 8, sy, 3, 3); },
  spread: (R, sx, sy) => { R('top', sx, sy, 7, 3); R('glove', sx + 7, sy - 1, 3, 3); },
  raise: (R, sx, sy) => { R('top', sx - 2, sy - 7, 3, 8); R('glove', sx - 3, sy - 11, 5, 5); },
  slam: (R, sx, sy) => { R('top', sx + 1, sy + 1, 7, 4); R('glove', sx + 7, sy + 3, 5, 5); },
};
// 자세: [뒷다리, 앞다리, 뒷팔, 앞팔, 숙임, 낮춤]
export const POSES = {
  idle0: ['wide', 'wide', 'guard', 'guard', 0, 0], idle1: ['wide', 'wide', 'guard', 'guard', 0, 1],
  walk0: ['stepA', 'stepA', 'guard', 'guard', 1, 0], walk1: ['stepB', 'stepB', 'guard', 'guard', 1, 1],
  jab: ['wide', 'wide', 'guard', 'jab', 2, 0], cross: ['stepA', 'stepA', 'back', 'hook', 3, 0], upper: ['wide', 'wide', 'down', 'up', 1, 0],
  kick: ['stand', 'kick', 'guard', 'back', -1, 0], high: ['stand', 'high', 'spread', 'back', -2, 0], spin: ['back', 'kick', 'spread', 'spread', 0, 0],
  dodge: ['bent', 'bent', 'guard', 'guard', -3, 2], parry: ['wide', 'wide', 'guard', 'spread', 1, 0],
  hurt: ['stand', 'stepB', 'back', 'down', -3, 1], stagger: ['bent', 'stepA', 'down', 'down', 2, 2], drop: ['wide', 'wide', 'down', 'up', 0, 0],
  wind: ['wide', 'wide', 'down', 'raise', -2, 0], strike: ['stepA', 'stepA', 'back', 'slam', 3, 1],
};

const cache = new Map();
export function figure(name, pose, flash = false) {
  const key = name + pose + flash;
  let c = cache.get(key);
  if (c) return c;
  const spec = CHARS[name], P = POSES[pose] || POSES.idle0;
  const S = spec.size, ox = S >> 1, oy = S - 2;
  const pal = { ...spec.pal, pantsB: shade(spec.pal.pants, -0.3), shoeB: shade(spec.pal.shoe, -0.3), topB: shade(spec.pal.top, -0.25) };
  c = mk(S, S);
  const x = c.getContext('2d');
  let override = null;
  const R = (key, rx, ry, w, h) => {
    const col = override || pal[key]; if (!col || w <= 0 || h <= 0) return;
    x.fillStyle = col; x.fillRect(ox + rx, oy + ry, w, h);
    if (override || w < 3 || h < 3) return;
    x.fillStyle = shade(col, -0.3); x.fillRect(ox + rx, oy + ry + h - 1, w, 1); x.fillRect(ox + rx + w - 1, oy + ry, 1, h);
    x.fillStyle = shade(col, 0.22); x.fillRect(ox + rx, oy + ry, w - 1, 1);
  };
  const [lb, lf, ab, af, lean, bob] = P;
  const L = spec.leg, T = spec.torso, TW = spec.tw;
  const top = -L - T + 1 + bob;
  const tx = lean - (TW >> 1);
  if (spec.back) spec.back(R, tx, top, TW, T, L);
  // 뒷팔·뒷다리
  const sy = top + 2;
  const Rb = (k, ...a) => R(k === 'top' ? 'topB' : k, ...a);
  ARM[ab](Rb, tx + 1, sy);
  LEG[lb](R, L, 0);
  R('top', tx, top, TW, T);
  if (spec.torsoX) spec.torsoX(R, tx, top, TW, T);
  LEG[lf](R, L, 1);
  if (spec.legX && lf !== 'kick' && lf !== 'high') spec.legX(R, lf === 'wide' ? 2 : 0, -L, 3, L - 2);
  const hw = spec.hw, hh = spec.hh, hx = lean - (hw >> 1) + 1, hy = top - hh + 1;
  R('skin', hx, hy, hw, hh);
  R('eye', hx + hw - 2, hy + 3, 1, 2);
  spec.hair(R, hx, hy, hw, hh);
  ARM[af](R, tx + TW - 3, sy);
  // 옷 솔기·코·장갑 윗면은 자세와 함께 움직이는 1px 디테일이다.
  R('skin', hx + hw - 1, hy + 5, 2, 1);
  if (af === 'jab' || af === 'hook' || af === 'guard') {
    const gx = tx + TW + (af === 'jab' ? 7 : af === 'hook' ? 5 : 0);
    R('top2', gx, sy - (af === 'guard' ? 1 : 0), 2, 1);
  }
  // 외곽선
  const o = mk(S, S), ox2 = o.getContext('2d');
  ox2.drawImage(c, 0, 0); ox2.globalCompositeOperation = 'source-in'; ox2.fillStyle = flash ? '#ffffff' : '#0b0614'; ox2.fillRect(0, 0, S, S);
  const out = mk(S, S), oc = out.getContext('2d');
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) oc.drawImage(o, dx, dy);
  if (flash) { oc.drawImage(o, 0, 0); } else oc.drawImage(c, 0, 0);
  cache.set(key, out);
  return out;
}

// ───────── 3x5 글꼴 (ASCII) ─────────
const G = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100',
  G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101',
  S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110',
  '!': '010010010000010', '+': '000010111010000', '-': '000000111000000', x: '000101010101000', ':': '000010000010000', '.': '000000000000010', '%': '101001010100101', '/': '001001010100100', ' ': '000000000000000',
};
export function text(ctx, str, x, y, col, s = 1, shadow = '#0b0614') {
  str = String(str).toUpperCase();
  const draw = (ox, oy, c) => {
    ctx.fillStyle = c;
    let cx = x + ox;
    for (const ch of str) {
      const g = G[ch] || G[' '];
      for (let i = 0; i < 15; i++) if (g[i] === '1') ctx.fillRect(cx + (i % 3) * s, y + oy + ((i / 3) | 0) * s, s, s);
      cx += 4 * s;
    }
  };
  if (shadow) { draw(s, s, shadow); draw(-s, 0, shadow); draw(0, -s, shadow); draw(s, 0, shadow); }
  draw(0, 0, col);
}
export const textW = (str, s = 1) => String(str).length * 4 * s - s;
