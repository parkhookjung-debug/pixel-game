// 박자 주먹 — 화면 그리기 (Canvas 2D, 384x216 도트를 정수 배율로 키운다). sim 상태를 읽기만 한다.
import { mk, figure, text, textW, shade, CHARS } from './art.js?v=mxhompx5';
const tall = (n) => { const c = CHARS[n]; return c.leg + c.torso + c.hh; };
import { ARENA, GRADE } from './data.js?v=mxhompx5';
import { inArea } from './sim.js?v=mxhompx5';

export const W = 384, H = 216;
const FLOOR_Y = 130;
const TAU = Math.PI * 2;
const clamp = n => Math.max(0, Math.min(1, n));

function streak(x, ax, ay, bx, by, width, col, alpha = 1) {
  const a = Math.atan2(by - ay, bx - ax), nx = -Math.sin(a) * width, ny = Math.cos(a) * width;
  x.save(); x.globalAlpha = alpha; x.fillStyle = col; x.beginPath();
  x.moveTo(Math.round(ax), Math.round(ay)); x.lineTo(Math.round(bx + nx), Math.round(by + ny)); x.lineTo(Math.round(bx - nx), Math.round(by - ny)); x.closePath(); x.fill(); x.restore();
}
function star(x, cx, cy, R, col, alpha = 1) {
  x.save(); x.globalAlpha = alpha; x.fillStyle = col;
  x.fillRect(Math.round(cx) - 1, Math.round(cy - R), 2, R * 2 + 1); x.fillRect(Math.round(cx - R), Math.round(cy) - 1, R * 2 + 1, 2); x.restore();
}

// 가는 광선·음악 장비·무대 난간은 배경에 구워 시야와 프레임 비용을 지킨다.
function stageDetails(x, T, stage) {
  x.fillStyle = '#090711'; x.fillRect(0, 124, W, 6);
  for (let i = 0; i < 24; i++) { x.fillStyle = i % 3 ? '#31263e' : T.neon[1]; x.fillRect(i * 16, 126, 10, 1); }
  for (const [sx, sy] of [[12, 57], [350, 62]]) {
    x.fillStyle = '#080611'; x.fillRect(sx - 2, sy - 2, 25, 54); x.fillStyle = '#282134'; x.fillRect(sx, sy, 21, 50);
    for (let j = 0; j < 2; j++) {
      const yy = sy + 12 + j * 23; x.fillStyle = '#0c0916'; x.beginPath(); x.arc(sx + 10, yy, 8, 0, TAU); x.fill();
      x.strokeStyle = '#4e3857'; x.stroke(); x.fillStyle = T.neon[stage % 3]; x.fillRect(sx + 8, yy - 2, 4, 4);
    }
  }
  if (stage !== 1) {
    for (let i = 0; i < 11; i++) {
      const xx = 25 + i * 34, yy = 57 + Math.round(Math.sin(i / 3) * 8);
      x.fillStyle = '#49334c'; x.fillRect(xx, yy, 35, 1); x.fillRect(xx + 16, yy, 1, 5);
      x.fillStyle = T.win[i % 3]; x.fillRect(xx + 14, yy + 5, 5, 3);
    }
  } else {
    x.fillStyle = '#111822'; x.fillRect(111, 56, 154, 13); x.fillStyle = T.neon[0]; x.fillRect(115, 59, 3, 7);
    text(x, '02', 125, 61, '#c4ece7');
    for (let i = 0; i < 8; i++) { x.fillStyle = i < 5 ? '#9ad0ff' : '#304a54'; x.fillRect(151 + i * 12, 61, 7, 3); }
  }
  // 메뉴처럼 과하게 빛나지 않는 반사 줄.
  x.globalAlpha = .32;
  T.neon.forEach((c, i) => { x.fillStyle = c; x.fillRect(48 + i * 121, 132, 30, 1); }); x.globalAlpha = 1;
}

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// 무대 색
export const THEMES = [
  { sky: ['#0b0620', '#160a30', '#24104a', '#3a1458'], bld: '#120a24', win: ['#ffcf5a', '#ff7ab0', '#5ae0ff'], neon: ['#ff4fa3', '#3de0ff', '#ffd23a'], floor: ['#1c1230', '#241838'], lit: ['#ff4fa3', '#7b3cff', '#3de0ff', '#ffd23a'], crowd: '#0a0616' },
  { sky: ['#06101c', '#0a1828', '#102238', '#16304a'], bld: '#0a121e', win: ['#9ad0ff', '#ffffff', '#5affc8'], neon: ['#5affc8', '#3a8aff', '#ffffff'], floor: ['#141a24', '#1a2230'], lit: ['#3a8aff', '#5affc8', '#ffffff', '#3ad0ff'], crowd: '#060a12' },
  { sky: ['#14041c', '#260830', '#3c0c3c', '#5a1240'], bld: '#100414', win: ['#ff3a5a', '#ffd23a', '#ff8a2a'], neon: ['#ff3a5a', '#ffd23a', '#c84aff'], floor: ['#1a0a1e', '#240e28'], lit: ['#ff3a5a', '#ffd23a', '#c84aff', '#ff8a2a'], crowd: '#08020c' },
];

const bgCache = {};
function bakeBg(stage) {
  if (bgCache[stage]) return bgCache[stage];
  const T = THEMES[stage], c = mk(W, H), x = c.getContext('2d'), r = rng(stage * 99 + 5);
  // 하늘 띠
  T.sky.forEach((col, i) => { x.fillStyle = col; x.fillRect(0, i * 22, W, 22); });
  x.fillStyle = T.sky[3]; x.fillRect(0, 88, W, 50);
  // 별
  for (let i = 0; i < 60; i++) { x.fillStyle = r() < 0.3 ? '#ffffff' : '#8a7ab0'; x.fillRect((r() * W) | 0, (r() * 80) | 0, 1, 1); }
  if (stage === 2) { for (let yy = -7; yy <= 7; yy++) { const w = Math.round(Math.sqrt(49 - yy * yy)); const w2 = Math.round(Math.sqrt(Math.max(0, 36 - (yy + 1) * (yy + 1)))); x.fillStyle = '#ffe8c0'; x.fillRect(296 - w, 24 + yy, w * 2, 1); if (w2) { x.fillStyle = T.sky[1]; x.fillRect(299 - w2, 24 + yy, w2 * 2, 1); } } } // 초승달
  // 먼 건물
  let bx = 0;
  while (bx < W) {
    const bw = 18 + ((r() * 30) | 0), bh = 30 + ((r() * 60) | 0);
    x.fillStyle = shade(T.bld, 0.12); x.fillRect(bx, 128 - bh - 12, bw, bh + 12);
    for (let wy = 128 - bh - 8; wy < 120; wy += 6) for (let wx = bx + 3; wx < bx + bw - 3; wx += 5) if (r() < 0.35) { x.fillStyle = T.win[(r() * 3) | 0]; x.globalAlpha = 0.5; x.fillRect(wx, wy, 2, 3); x.globalAlpha = 1; }
    bx += bw + 2;
  }
  // 가까운 무대 장식
  if (stage === 0) { // 야시장: 포장마차 지붕·줄등
    for (let i = 0; i < 5; i++) {
      const px = 8 + i * 78;
      x.fillStyle = '#2a1430'; x.fillRect(px, 92, 64, 36);
      for (let s = 0; s < 8; s++) { x.fillStyle = s % 2 ? '#ff4fa3' : '#fff0f6'; x.fillRect(px - 2 + s * 8, 86, 8, 7); }
      x.fillStyle = '#ff9a3a'; x.fillRect(px + 6, 104, 52, 3);
      x.fillStyle = '#4a2440'; x.fillRect(px + 4, 112, 56, 16);
      for (let k = 0; k < 6; k++) { x.fillStyle = ['#ffd23a', '#ff7a4a', '#7cff6a'][k % 3]; x.fillRect(px + 8 + k * 9, 108, 5, 4); }
    }
  } else if (stage === 1) { // 승강장: 타일 벽, 기둥, 노란 선
    x.fillStyle = '#1e2a38'; x.fillRect(0, 70, W, 60);
    for (let ty = 70; ty < 130; ty += 6) for (let tx = (ty / 6) % 2 ? 0 : 6; tx < W; tx += 12) { x.fillStyle = '#243444'; x.fillRect(tx, ty, 11, 5); }
    x.fillStyle = '#5affc8'; x.fillRect(0, 74, W, 2);
    for (let i = 0; i < 6; i++) { x.fillStyle = '#121a26'; x.fillRect(20 + i * 70, 60, 12, 70); x.fillStyle = '#2a3a4c'; x.fillRect(20 + i * 70, 60, 3, 70); }
    x.fillStyle = '#0a1018'; x.fillRect(60, 84, 260, 34); // 멈춘 열차 창문 줄
    for (let i = 0; i < 9; i++) { x.fillStyle = '#9ad0ff'; x.globalAlpha = 0.35; x.fillRect(68 + i * 28, 90, 20, 12); x.globalAlpha = 1; }
    x.fillStyle = '#ffd23a'; x.fillRect(0, 128, W, 2);
  } else { // 옥상 클럽: 스피커 더미, 줄 조명
    for (const sx of [6, 330]) for (let k = 0; k < 3; k++) {
      x.fillStyle = '#18101c'; x.fillRect(sx, 64 + k * 22, 46, 21); x.fillStyle = '#2c2030'; x.fillRect(sx + 2, 66 + k * 22, 42, 17);
      x.fillStyle = '#0a060c'; x.fillRect(sx + 6, 68 + k * 22, 13, 13); x.fillRect(sx + 26, 68 + k * 22, 13, 13);
    }
    x.fillStyle = '#2a1430'; x.fillRect(0, 118, W, 12);
    for (let i = 0; i < W; i += 2) { const y = 40 + Math.round(Math.sin(i / 30) * 6); x.fillStyle = '#3a2a40'; x.fillRect(i, y, 2, 1); }
  }
  // 바닥 바탕
  x.fillStyle = T.floor[0]; x.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
  stageDetails(x, T, stage);
  bgCache[stage] = c;
  return c;
}

// 박마다 바닥 타일이 켜진다 (무늬가 마디마다 바뀜)
function drawFloor(x, g, stage, pulse) {
  const T = THEMES[stage], n = Math.max(0, g.beat);
  const pat = Math.floor(n / 4) % 4;
  const tw = 24, th = 9;
  for (let row = 0; row < 9; row++) {
    const y = FLOOR_Y + 2 + row * th;
    const off = (row % 2) * (tw / 2);
    for (let col = -1; col < W / tw + 1; col++) {
      const tx = col * tw + off;
      let on = false;
      if (pat === 0) on = (col + row + n) % 4 === 0;
      else if (pat === 1) on = Math.abs(col - 8) === (n % 4) * 2 || Math.abs(col - 8) === (n % 4) * 2 + 1;
      else if (pat === 2) on = (row + n) % 3 === 0 && col % 2 === 0;
      else on = ((col * 7 + row * 3 + n * 5) % 11) < 2;
      const base = (col + row) % 2 ? T.floor[0] : T.floor[1];
      x.fillStyle = base; x.fillRect(tx, y, tw - 1, th - 1);
      if (on) { x.globalAlpha = 0.12 + 0.3 * pulse; x.fillStyle = T.lit[(col + row + n) & 3]; x.fillRect(tx, y, tw - 1, th - 1); x.globalAlpha = 1; }
    }
  }
  x.fillStyle = '#00000060'; x.fillRect(0, FLOOR_Y, W, 2);
}

function drawCrowd(x, g, stage, pulse) {
  const T = THEMES[stage], r = rng(stage + 3), b = Math.max(0, g.beat);
  for (let i = 0; i < 34; i++) {
    const cx = (i * 12 + r() * 6) | 0, h = 10 + ((r() * 8) | 0), up = ((i + b) % 2) && pulse > 0.3 ? 2 : 0;
    x.fillStyle = T.crowd; x.fillRect(cx, FLOOR_Y - h - up, 8, h + up); x.fillRect(cx + 1, FLOOR_Y - h - 5 - up, 6, 5);
    if (r() < 0.3 && g.tier >= 2) { x.fillRect(cx + (i % 2 ? 7 : -2), FLOOR_Y - h - 9 - up, 2, 6); } // 손 번쩍
  }
}

function drawNeon(x, g, stage, pulse) {
  const T = THEMES[stage];
  // 추상 네온: 음표, 하트, 번개, 별 (글자 없음)
  const signs = [[40, 40, 'note'], [150, 30, 'heart'], [260, 44, 'bolt'], [330, 22, 'star']];
  signs.forEach(([sx, sy, k], i) => {
    const col = T.neon[i % 3];
    const on = (g.beat + i) % 4 !== 3 || pulse < 0.5;
    x.globalAlpha = on ? 1 : 0.35;
    x.fillStyle = shade(col, -0.6); x.fillRect(sx - 3, sy - 3, 22, 22);
    x.fillStyle = col;
    if (k === 'note') { x.fillRect(sx + 9, sy, 2, 12); x.fillRect(sx + 11, sy, 5, 2); x.fillRect(sx + 4, sy + 10, 6, 5); }
    if (k === 'heart') { x.fillRect(sx + 2, sy + 3, 5, 5); x.fillRect(sx + 9, sy + 3, 5, 5); x.fillRect(sx + 3, sy + 7, 10, 4); x.fillRect(sx + 5, sy + 11, 6, 2); x.fillRect(sx + 7, sy + 13, 2, 2); }
    if (k === 'bolt') { x.fillRect(sx + 9, sy, 4, 6); x.fillRect(sx + 5, sy + 6, 8, 2); x.fillRect(sx + 5, sy + 8, 4, 7); }
    if (k === 'star') { x.fillRect(sx + 7, sy, 2, 16); x.fillRect(sx, sy + 7, 16, 2); x.fillRect(sx + 4, sy + 4, 8, 8); }
    x.globalAlpha = 1;
  });
  // 무대의 VU 미터. 높이는 오디오 상태 대신 읽기 전용 박 시계에서 계산한다.
  for (let i = 0; i < 26; i++) {
    const h = 2 + Math.floor((.5 + .5 * Math.sin(g.t * 3 + i * 1.7)) * (3 + pulse * 7));
    x.globalAlpha = .28 + pulse * .2; x.fillStyle = T.lit[i % 4]; x.fillRect(115 + i * 6, 121 - h, 3, h); x.globalAlpha = 1;
  }
  // 위에서 쏘는 조명 기둥
  if (g.tier >= 1) {
    for (let i = 0; i < 4; i++) {
      const bx = 40 + i * 100 + Math.sin(g.t * 1.3 + i) * 30;
      x.globalAlpha = 0.07 + 0.08 * pulse; x.fillStyle = T.lit[i];
      for (let y = 0; y < FLOOR_Y + 40; y += 4) x.fillRect(bx - y * 0.15, y, 6 + y * 0.3, 4);
      x.globalAlpha = 1;
    }
  }
}

function shadow(x, cx, cy, w) { x.fillStyle = '#00000070'; x.fillRect(cx - w, cy - 1, w * 2, 3); x.fillRect(cx - w + 2, cy - 2, w * 2 - 4, 5); }

function drawFigure(x, name, pose, cx, cy, face, flash, rot = 0) {
  const c = figure(name, pose, flash), S = c.width;
  x.save();
  x.translate(Math.round(cx), Math.round(cy));
  if (rot) x.rotate(rot);
  x.scale(face, 1);
  x.drawImage(c, -(S >> 1), -S + 2);
  x.restore();
}

// 공격 예고: 바닥에 판정 자리를 그리고, 박이 다가올수록 채운다
function drawStrike(x, g, s) {
  if (!s.aimed || (s.resolved && (s.cut || g.t - s.t > 0.12))) return;
  const k = Math.max(0, Math.min(1, 1 - (s.t - g.t) / (g.B * (s.k === 'melee' ? 2 : 1))));
  const hot = g.t >= s.t - 0.06;
  const col = s.parried ? '#4ae0ff' : hot ? '#ffffff' : '#ff3a5a';
  x.globalAlpha = s.resolved ? 0.4 : 0.85;
  if (s.k === 'disc') {
    const R = s.r;
    for (let a = 0; a < 32; a++) { const an = (a / 32) * Math.PI * 2; x.fillStyle = col; x.fillRect(Math.round(s.x + Math.cos(an) * R), Math.round(s.y + Math.sin(an) * R / 2), 2, 1); }
    x.globalAlpha = 0.25 * k + 0.1; x.fillStyle = col; const r2 = R * k;
    for (let yy = -r2 / 2; yy <= r2 / 2; yy++) { const ww = Math.sqrt(Math.max(0, r2 * r2 - yy * yy * 4)); x.fillRect(Math.round(s.x - ww), Math.round(s.y + yy), Math.round(ww * 2), 1); }
    // 날아오는 레코드판
    if (!s.snap) {
      const f = Math.max(0, Math.min(1, 1 - (s.t - g.t) / g.B));
      const px = s.fromX + (s.x - s.fromX) * f, py = s.fromY + (s.y - 10 - s.fromY) * f - Math.sin(f * Math.PI) * 30;
      x.globalAlpha = 1; x.fillStyle = '#0b0614'; x.fillRect(px - 5, py - 2, 10, 5); x.fillStyle = '#ff3a5a'; x.fillRect(px - 1, py, 2, 1);
    }
  } else {
    const x0 = Math.round(s.x - s.w / 2), y0 = Math.round(s.y - s.h / 2), w = Math.round(s.w), h = Math.max(4, Math.round(s.h));
    x.fillStyle = col;
    x.fillRect(x0, y0, w, 1); x.fillRect(x0, y0 + h, w, 1); x.fillRect(x0, y0, 1, h); x.fillRect(x0 + w - 1, y0, 1, h + 1);
    x.globalAlpha = 0.12 + 0.3 * k; x.fillRect(x0, y0, Math.round(w * (s.k === 'wave' ? k : 1)), h);
  }
  x.globalAlpha = 1;
}

function drawPlayer(x, g) {
  const p = g.p, beatF = g.t / g.B - Math.floor(g.t / g.B);
  let pose = p.pose;
  if (pose === 'idle') pose = p.moving ? (Math.floor(p.walk) % 2 ? 'walk1' : 'walk0') : (beatF < 0.25 ? 'idle1' : 'idle0');
  const flash = g.t - p.hurtT < 0.08;
  const blink = p.inv > 0 && Math.floor(g.t * 30) % 2;
  shadow(x, p.x, p.y, 7);
  const age = g.t - p.poseT;
  if (age >= 0 && age < .2 && ['jab', 'cross', 'kick', 'high', 'spin', 'upper', 'drop'].includes(pose)) {
    for (let i = 2; i >= 1; i--) {
      x.globalAlpha = (1 - age / .2) * (.16 - i * .025);
      drawFigure(x, 'ria', pose, p.x - p.face * i * 5, p.y + i, p.face);
    }
    x.globalAlpha = 1;
    const xx = p.x + p.face * 14, yy = p.y - (pose === 'kick' ? 14 : 24);
    streak(x, xx - p.face * 17, yy + 4, xx + p.face * 10, yy, 2.4, '#3de0ff', (1 - age / .2) * .7);
  }
  if (pose === 'dodge') { x.globalAlpha = 0.3; drawFigure(x, 'ria', 'dodge', p.x - p.dashDir * 8, p.y, p.face); x.globalAlpha = 1; }
  if (!blink) drawFigure(x, 'ria', pose, p.x, p.y, p.face, flash);
}

function drawEnemy(x, g, e) {
  const beatF = g.t / g.B - Math.floor(g.t / g.B);
  const name = e.kind === 'boss' ? e.boss : e.kind;
  const s = e.busy ? g.strikes.find((s) => s.id === e.busy) : g.strikes.find((s) => s.owner === e.id && !s.resolved && s.t - g.t < g.B);
  let pose = e.pose === 'strike' ? 'strike' : s && !s.snap ? 'wind' : e.moving ? (Math.floor(e.walk) % 2 ? 'walk1' : 'walk0') : beatF < 0.25 ? 'idle1' : 'idle0';
  let rot = 0;
  const hurt = g.t - e.hurtT < 0.18;
  if (hurt && pose !== 'strike') pose = 'hurt';
  if (g.t < e.airUntil) { pose = 'hurt'; rot = -0.5 * e.face; }
  if (g.t < e.downUntil || e.dead) { rot = -1.5 * e.face; pose = 'hurt'; }
  const S = e.kind === 'boss' ? 12 : 7;
  shadow(x, e.x, e.y, S);
  if (e.dead && Math.floor(g.t * 16) % 2) return;
  drawFigure(x, name, pose, e.x, e.y - e.z + (rot && !e.z ? -4 : 0), e.face, g.t - e.hurtT < 0.06, rot);
  // 기절 별
  if (g.t < e.stunUntil && !e.dead) for (let i = 0; i < 3; i++) { const a = g.t * 6 + i * 2.1; x.fillStyle = '#ffd23a'; x.fillRect(Math.round(e.x + Math.cos(a) * 7), Math.round(e.y - tall(name) - 6 - e.z + Math.sin(a) * 2), 2, 2); }
  // 예고 링: 박 수만큼 점
  if (s && !s.snap && e.kind !== 'boss') {
    const left = (s.t - g.t) / g.B;
    const hy = e.y - tall(name) - 10 - e.z;
    for (let i = 0; i < Math.ceil(left); i++) { x.fillStyle = i === 0 && left < 1 ? '#ffffff' : '#ff3a5a'; x.fillRect(Math.round(e.x - 4 + i * 4), hy, 3, 3); }
  }
  // 작은 체력 막대
  if (e.kind !== 'boss' && !e.dead && e.hp < e.hpMax) { x.fillStyle = '#0b0614'; x.fillRect(Math.round(e.x - 8), Math.round(e.y + 3), 16, 3); x.fillStyle = '#ff3a5a'; x.fillRect(Math.round(e.x - 7), Math.round(e.y + 4), Math.round(14 * e.hp / e.hpMax), 1); }
}

function drawFx(x, g) {
  for (const f of g.fx) {
    const a = (g.t - f.t) / 0.3;
    if (a < 0 || a > 1) continue;
    if (f.k === 'spark') {
      const col = GRADE[f.gr]?.col || '#ffffff', n = f.big ? 10 : 6, R = (f.big ? 16 : 10) * (0.3 + a);
      x.fillStyle = col;
      for (let i = 0; i < n; i++) { const an = (i / n) * Math.PI * 2; x.fillRect(Math.round(f.x + Math.cos(an) * R), Math.round(f.y + Math.sin(an) * R * 0.7), 2, 2); }
      if (a < 0.3) { x.fillStyle = '#ffffff'; x.fillRect(f.x - 3, f.y - 3, 6, 6); }
      // 굵은 방사형 날, 흰 중심, 반대색의 얇은 충격 고리.
      for (let i = 0; i < n; i++) {
        const an = i * TAU / n + .25, d = R * (1 + a * .7), len = (f.big ? 15 : 9) * (1 - a);
        const xx = f.x + Math.cos(an) * d, yy = f.y + Math.sin(an) * d * .7;
        streak(x, xx, yy, xx + Math.cos(an) * len, yy + Math.sin(an) * len * .7, 1.8 * (1 - a) + .1, col, 1 - a);
      }
      x.globalAlpha = (1 - a) * .65; x.strokeStyle = '#ff4fa3'; x.lineWidth = 1;
      x.beginPath(); x.ellipse(f.x, f.y, R * 1.2, R * .78, -.3, 0, TAU); x.stroke(); x.globalAlpha = 1;
      star(x, f.x, f.y, (f.big ? 9 : 5) * (1 - a), '#ffffff', (1 - a) ** 2);
    } else if (f.k === 'parry') {
      x.fillStyle = '#4ae0ff'; const R = 6 + a * 18;
      for (let i = 0; i < 12; i++) { const an = (i / 12) * Math.PI * 2; x.fillRect(Math.round(f.x + Math.cos(an) * R), Math.round(f.y + Math.sin(an) * R), 2, 2); }
      x.save(); x.globalAlpha = 1 - a; x.strokeStyle = '#4ae0ff'; x.lineWidth = 2;
      x.beginPath(); x.arc(f.x, f.y, R * .8, -.9, 1.1); x.stroke(); x.restore();
      for (let i = 0; i < 8; i++) { const an = i * TAU / 8 + .4, d = 4 + a * 31;
        streak(x, f.x + Math.cos(an) * d, f.y + Math.sin(an) * d, f.x + Math.cos(an) * (d + 6), f.y + Math.sin(an) * (d + 6), 1.3, i % 2 ? '#3de0ff' : '#ffffff', 1 - a); }
      star(x, f.x, f.y, 10 * (1 - a), '#ffffff', (1 - a) ** 2);
    } else if (f.k === 'wave') {
      x.globalAlpha = 1 - a; x.fillStyle = '#ff3a5a'; x.fillRect(ARENA.x0 - 20, Math.round(f.y - 2), ARENA.x1 - ARENA.x0 + 40, 4); x.fillStyle = '#ffffff'; x.fillRect(ARENA.x0 - 20, Math.round(f.y), ARENA.x1 - ARENA.x0 + 40, 1); x.globalAlpha = 1;
    } else if (f.k === 'disc') {
      x.fillStyle = '#ffffff'; const R = f.r * (0.6 + a);
      for (let i = 0; i < 16; i++) { const an = (i / 16) * Math.PI * 2; x.fillRect(Math.round(f.x + Math.cos(an) * R), Math.round(f.y + Math.sin(an) * R / 2), 2, 1); }
    } else if (f.k === 'hurt') {
      x.globalAlpha = 1 - a; x.fillStyle = '#ff3a5a'; x.fillRect(f.x - 8, f.y - 8, 16, 16); x.globalAlpha = 1;
    }
  }
}

// ── HUD ──
function bar(x, bx, by, w, h, v, col, back = '#0b0614') {
  x.fillStyle = back; x.fillRect(bx - 1, by - 1, w + 2, h + 2);
  x.fillStyle = '#2a2038'; x.fillRect(bx, by, w, h);
  x.fillStyle = col; x.fillRect(bx, by, Math.round(w * Math.max(0, Math.min(1, v))), h);
  x.fillStyle = '#ffffff40'; x.fillRect(bx, by, Math.round(w * Math.max(0, Math.min(1, v))), 1);
}

// 박자 줄: 양쪽에서 박이 가운데 심장으로 모인다. 빨간 마름모 = 적의 공격 박.
function drawLane(x, g, pulse) {
  const cx = W / 2, y = 205, span = 150, look = 4;
  x.fillStyle = '#0b0614c0'; x.fillRect(cx - span - 8, y - 7, span * 2 + 16, 14);
  x.fillStyle = '#443452'; x.fillRect(cx - span - 8, y - 8, span * 2 + 16, 1);
  x.fillStyle = '#3de0ff'; x.globalAlpha = .3; x.fillRect(cx - span, y, span - 10, 1);
  x.fillStyle = '#ff4fa3'; x.fillRect(cx + 10, y, span - 10, 1); x.globalAlpha = 1;
  for (let i = 0; i < 4; i++) {
    x.fillStyle = ((Math.max(0, g.beat) % 4) === i) ? '#ffe14a' : '#4e3c61';
    x.fillRect(cx - 15 + i * 8, y - 13, 5, 2);
  }
  const b0 = Math.floor(g.t / g.B);
  for (let n = b0; n <= b0 + look + 1; n++) {
    const d = (n * g.B - g.t) / g.B;
    if (d < -0.05 || d > look) continue;
    const off = Math.round((d / look) * span);
    const bar1 = n % 4 === 0;
    x.globalAlpha = 1 - d / look * 0.6;
    x.fillStyle = g.drop && n >= g.drop.start && n < g.drop.end ? '#ffd23a' : bar1 ? '#ffffff' : '#a88ad8';
    for (const sx of [cx - off, cx + off]) x.fillRect(Math.round(sx) - 1, y - (bar1 ? 5 : 3), 2, bar1 ? 10 : 6);
    x.globalAlpha = 1;
  }
  for (const s of g.strikes) {
    if (s.resolved || s.parried) continue;
    const d = (s.t - g.t) / g.B;
    if (d < -0.1 || d > look) continue;
    const off = Math.round((d / look) * span);
    const col = s.k === 'wave' ? '#ffd23a' : s.k === 'disc' ? '#c84aff' : '#ff3a5a';
    for (const sx of [cx - off, cx + off]) { x.fillStyle = col; x.fillRect(sx - 1, y - 4, 3, 1); x.fillRect(sx - 2, y - 3, 5, 1); x.fillRect(sx - 3, y - 2, 7, 5); x.fillRect(sx - 2, y + 3, 5, 1); x.fillRect(sx - 1, y + 4, 3, 1); }
  }
  // 심장
  const s = 1 + Math.round(pulse * 2);
  x.fillStyle = g.p.groove >= 100 ? '#ffd23a' : '#ff4fa3';
  x.fillRect(cx - 4 - s, y - 3 - s, 4 + s, 4 + s); x.fillRect(cx, y - 3 - s, 4 + s, 4 + s); x.fillRect(cx - 3 - s, y, 6 + s * 2, 3 + s); x.fillRect(cx - 1, y + 3 + s, 2, 2);
}

export function render(ctx, g, opts = {}) {
  const x = ctx, stage = g.stage;
  const bf = g.t / g.B - Math.floor(g.t / g.B);
  const pulse = g.t < 0 ? 0 : Math.max(0, 1 - bf * 3);
  x.save();
  if (g.shake > 0) x.translate(Math.round(Math.sin(g.t * 151) * g.shake * .5), Math.round(Math.sin(g.t * 193) * g.shake * .5));
  x.drawImage(bakeBg(stage), 0, 0);
  drawNeon(x, g, stage, pulse);
  drawCrowd(x, g, stage, pulse);
  drawFloor(x, g, stage, pulse);
  for (const s of g.strikes) drawStrike(x, g, s);
  const list = [...g.es.map((e) => ({ y: e.y, e })), { y: g.p.y, p: true }].sort((a, b) => a.y - b.y);
  for (const o of list) o.p ? drawPlayer(x, g) : drawEnemy(x, g, o.e);
  drawFx(x, g);
  for (const q of g.pops) {
    const a = (g.t - q.t) / 0.8, sc = q.big ? 2 : 1;
    x.globalAlpha = a > 0.7 ? (1 - a) / 0.3 : 1;
    text(x, q.text, Math.round(q.x - textW(q.text, sc) / 2), Math.round(q.y - a * 10), q.col, sc);
    x.globalAlpha = 1;
  }
  // 드롭: 화면 가장자리 번쩍
  if (g.drop && g.beat >= g.drop.start - 1) {
    x.globalAlpha = 0.18 + 0.35 * pulse; x.fillStyle = '#ffd23a';
    x.fillRect(0, 0, W, 2); x.fillRect(0, H - 2, W, 2); x.fillRect(0, 0, 2, H); x.fillRect(W - 2, 0, 2, H); x.globalAlpha = 1;
    for (let i = 0; i < 14; i++) { const aa = i * TAU / 14 + g.t * .2;
      const dx = Math.cos(aa), dy = Math.sin(aa), d = 50 + (1 - pulse) * 50;
      streak(x, g.p.x + dx * d, g.p.y - 20 + dy * d * .6, g.p.x + dx * (d + 12), g.p.y - 20 + dy * (d + 12) * .6, 1.4, i % 2 ? '#ff4fa3' : '#ffd23a', pulse * .65); }
  }
  x.restore();

  // HUD
  const p = g.p;
  x.fillStyle = '#100b1cdd'; x.fillRect(3, 3, 109, 21); x.fillRect(W - 64, 3, 61, 38);
  x.fillStyle = '#ff4fa3'; x.fillRect(3, 3, 1, 21); x.fillStyle = '#3de0ff'; x.fillRect(W - 4, 3, 1, 38);
  text(x, 'HP', 6, 6, '#ffffff'); bar(x, 18, 6, 90, 5, p.hp / p.hpMax, p.hp / p.hpMax < 0.3 ? '#ff3a5a' : '#ff6a8a');
  const gr = p.groove;
  text(x, 'GROOVE', 6, 15, gr >= 100 ? '#ffd23a' : '#c8b4ff'); bar(x, 32, 15, 76, 5, gr / 100, gr >= 100 ? (Math.floor(g.t * 8) % 2 ? '#ffd23a' : '#ff8a2a') : '#7b3cff');
  if (gr >= 100 && !g.drop) text(x, 'SPACE: DROP!', 6, 24, Math.floor(g.t * 6) % 2 ? '#ffd23a' : '#ffffff');
  const sc = String(Math.floor(g.score)).padStart(7, '0');
  text(x, sc, W - textW(sc, 1) - 6, 6, '#ffffff');
  if (p.combo >= 2) { const cs = String(p.combo); text(x, cs, W - textW(cs, 3) - 6, 15, p.combo >= 20 ? '#ffd23a' : '#ffffff', 3); text(x, 'COMBO', W - textW('COMBO') - 6, 33, '#c8b4ff'); }
  // 보스 체력
  const boss = g.boss;
  if (boss && !boss.dead) {
    bar(x, 112, 30, 160, 4, boss.hp / boss.hpMax, '#ff3a5a');
    const rest = boss.restFrom && g.t >= boss.restFrom && g.t < boss.restFrom + 4 * g.B;
    if (rest) text(x, 'CHANCE x1.5', W / 2 - textW('CHANCE x1.5') / 2, 37, Math.floor(g.t * 6) % 2 ? '#ffd23a' : '#ffffff');
  }
  drawLane(x, g, pulse);
  if (opts.offset !== undefined && opts.showOffset) text(x, 'OFFSET ' + Math.round(opts.offset * 1000) + 'MS', 6, H - 9, '#8a7ab0');
}
