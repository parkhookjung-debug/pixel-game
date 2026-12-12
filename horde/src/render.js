// 천 번 베기 — 그리기. 480x270 낮은 해상도에 그리고, 빛 버퍼를 곱한 뒤 빛나는 것(베기·눈·보석·불꽃)을 따로 얹고 번짐(bloom)을 더한다.
// sim의 g를 읽기만 한다. g.ev는 main이 넘겨 주고 여기서 파티클로 바뀐다.
import { canvas, heroFrames, SCARF, enemyFrames, pickArt, propArt, npcArt } from './art.js?v=mxk3zksr';
import { AFFIX } from './data.js?v=mxk3zksr';
import { makePost } from './post.js?v=mxk3zksr';

export const W = 480, H = 270;
const TAU = Math.PI * 2;
const R = Math.random;
const AMBIENT = '#2a3156';
const clamp = n => Math.max(0, Math.min(1, n));

function shard(ctx, x, y, angle, len, width, col, alpha = 1) {
  const c = Math.cos(angle), s = Math.sin(angle), nx = -s * width, ny = c * width;
  ctx.save(); ctx.globalAlpha = clamp(alpha); ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(Math.round(x + c * len), Math.round(y + s * len));
  ctx.lineTo(Math.round(x + nx), Math.round(y + ny)); ctx.lineTo(Math.round(x - c * len * .4), Math.round(y - s * len * .4));
  ctx.lineTo(Math.round(x - nx), Math.round(y - ny)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#effaff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(Math.round(x), Math.round(y)); ctx.lineTo(Math.round(x + c * len), Math.round(y + s * len)); ctx.stroke(); ctx.restore();
}

// 결정 파편과 갈라진 충격 전선: 수명으로 위치를 다시 계산하므로 적 수만큼 쌓이지 않는다.
function impactCrown(ctx, x, y, radius, q, col, ice = false) {
  const a = (1 - clamp(q)) ** 1.4;
  if (a < .03) return;
  const n = ice ? 12 : 14, Rr = radius * (.2 + (1 - (1 - clamp(q)) ** 3) * .95);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const aa = i * TAU / n + (ice ? .1 : .32), c = Math.cos(aa), s = Math.sin(aa), xx = x + c * Rr, yy = y + s * Rr * .65;
    const h = Math.sin(clamp(q) * Math.PI) * (ice ? 13 : 8);
    shard(ctx, xx, yy - h, ice ? -Math.PI / 2 + c * .45 : aa + q, (ice ? 10 : 5) * (1 - q * .65), ice ? 2.3 : 1.4, col, a * .85);
    ctx.globalAlpha = a * .5; ctx.strokeStyle = col; ctx.lineWidth = ice ? 1 : 2;
    ctx.beginPath(); ctx.ellipse(x, y, Rr, Rr * .65, 0, aa + .03, aa + TAU / n * .65); ctx.stroke();
  }
  ctx.restore();
}

// ── 빛: 계단진 원(디더링) 스프라이트를 색·크기별로 구워 둔다 ──
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16);
const lightCache = new Map();
const BUCKETS = [8, 12, 18, 26, 36, 50, 70, 96, 130];
function lightSprite(col, r) {
  let b = BUCKETS[BUCKETS.length - 1];
  for (const v of BUCKETS) if (v >= r) { b = v; break; }
  const key = col + b;
  let c = lightCache.get(key);
  if (c) return c;
  c = canvas(b * 2, b * 2);
  const x = c.getContext('2d'), d = x.createImageData(b * 2, b * 2);
  const rgb = [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16));
  for (let j = 0; j < b * 2; j++) for (let i = 0; i < b * 2; i++) {
    const dist = Math.hypot(i - b + 0.5, j - b + 0.5) / b; if (dist >= 1) continue;
    let k = (1 - dist) ** 1.5 * 5; const base = Math.floor(k), frac = k - base;
    k = (base + (frac > BAYER[(j & 3) * 4 + (i & 3)] ? 1 : 0)) / 5;
    const o = (j * b * 2 + i) * 4; d.data[o] = rgb[0]; d.data[o + 1] = rgb[1]; d.data[o + 2] = rgb[2]; d.data[o + 3] = Math.min(255, k * 255);
  }
  x.putImageData(d, 0, 0);
  lightCache.set(key, c);
  return c;
}

// ── 3x5 숫자 글꼴 ──
const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
function digits(ctx, str, x, y, col, out) {
  const w = str.length * 4 - 1; x = Math.round(x - w / 2); y = Math.round(y);
  for (const pass of [0, 1]) {
    ctx.fillStyle = pass ? col : out;
    for (let n = 0; n < str.length; n++) {
      const g = DIG[str.charCodeAt(n) - 48]; if (!g) continue;
      for (let i = 0; i < 15; i++) if (g[i] === '1') {
        const px = x + n * 4 + (i % 3), py = y + Math.floor(i / 3);
        if (pass) ctx.fillRect(px, py, 1, 1); else ctx.fillRect(px - 1, py - 1, 3, 3);
      }
    }
  }
}

function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

// ── 바닥: 이음새 없는 256x256 돌바닥 ──
function bakeGround() {
  const S = 256, c = canvas(S, S), x = c.getContext('2d'), d = x.createImageData(S, S);
  const slab = ['#3d4560', '#394059', '#414a66', '#363d55', '#3b435d'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const noise = (i, j, s) => { // 감싸는 값 노이즈
    const gi = Math.floor(i / s), gj = Math.floor(j / s), fi = i / s - gi, fj = j / s - gj, n = S / s;
    const v = (a, b) => hash(((a % n) + n) % n + s * 7, ((b % n) + n) % n + s * 13);
    const sm = (t) => t * t * (3 - 2 * t);
    const a = v(gi, gj) + (v(gi + 1, gj) - v(gi, gj)) * sm(fi), b = v(gi, gj + 1) + (v(gi + 1, gj + 1) - v(gi, gj + 1)) * sm(fi);
    return a + (b - a) * sm(fj);
  };
  // 줄마다 길이가 다른 돌: 줄 높이 16, 돌 길이 12~30 (합이 256이 되게)
  const RH = 16, rows = [];
  for (let r = 0; r < S / RH; r++) {
    const cuts = []; let x0 = Math.floor(hash(r, 77) * 20);
    while (x0 < S + Math.floor(hash(r, 77) * 20)) { cuts.push(x0); x0 += 12 + Math.floor(hash(r, cuts.length + 3) * 19); }
    rows.push(cuts.map((v) => v % S).sort((a, b) => a - b));
  }
  const stoneOf = (i, r) => { const cs = rows[r]; let k = cs.length - 1; for (let n = 0; n < cs.length; n++) if (cs[n] <= i) k = n; const st = cs[k], en = k + 1 < cs.length ? cs[k + 1] : cs[0] + S; return { k, lx: (i - st + S) % S, len: (en - st + S) % S || S }; };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const r = Math.floor(j / RH), ly = j % RH, sto = stoneOf(i, r), lx = sto.lx;
    const id = hash(sto.k + r * 31, r + 90), base = slab[Math.floor(id * slab.length)];
    let k = 0.9 + noise(i, j, 8) * 0.14 + (hash(i, j) - 0.5) * 0.035;
    let col3 = base.map((v) => v * k);
    const broken = hash(sto.k * 7 + 1, r * 5 + 2) < 0.07;
    if (broken) col3 = [40, 36, 46].map((v) => v * (0.85 + hash(i * 2, j * 3) * 0.3));
    if (lx === 0 || ly === 0) col3 = [22, 22, 34];
    else if (!broken && (lx === 1 || ly === 1)) col3 = col3.map((v) => v * 1.2);
    else if (!broken && (lx === sto.len - 1 || ly === RH - 1)) col3 = col3.map((v) => v * 0.72);
    const moss = noise(i + 31, j + 17, 64) * 0.6 + noise(i, j, 16) * 0.3 + noise(i, j, 4) * 0.1;
    if (moss > 0.6) { const m = Math.min(1, (moss - 0.6) * 5); col3 = col3.map((v, n) => v + ([44, 70, 58][n] - v) * m * 0.75); }
    const o = (j * S + i) * 4; d.data[o] = col3[0]; d.data[o + 1] = col3[1]; d.data[o + 2] = col3[2]; d.data[o + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  // 금
  x.strokeStyle = '#1e2232'; x.lineWidth = 1;
  for (let n = 0; n < 14; n++) {
    let px = Math.floor(hash(n, 3) * S), py = Math.floor(hash(n, 9) * S);
    x.fillStyle = '#20243a';
    for (let s = 0; s < 10; s++) { px += Math.round(hash(n, s) * 2 - 1); py += 1; x.fillRect((px + S) % S, py % S, 1, 1); if (hash(s, n) > 0.6) px += 1; }
  }
  // 닳은 봉인 문양은 바닥 질감과 같은 명도에 묻는다. 위험 표시는 그 위에서 따로 읽힌다.
  x.globalAlpha = .24; x.strokeStyle = '#8a91a6'; x.lineWidth = 1;
  for (const rad of [42, 49]) { x.beginPath(); x.arc(128, 128, rad, 0, TAU); x.stroke(); }
  for (let i = 0; i < 8; i++) {
    const aa = i * TAU / 8, cx = 128 + Math.cos(aa) * 45, cy = 128 + Math.sin(aa) * 45;
    x.beginPath(); x.moveTo(cx, cy - 3); x.lineTo(cx + 2, cy); x.lineTo(cx, cy + 3); x.lineTo(cx - 2, cy); x.closePath(); x.stroke();
  }
  x.globalAlpha = .16; x.beginPath(); x.moveTo(128, 94); x.lineTo(154, 150); x.lineTo(102, 150); x.closePath(); x.stroke(); x.globalAlpha = 1;
  return c;
}

const PROP_TABLE = [[0.07, 'grass'], [0.12, 'grass2'], [0.145, 'bones'], [0.155, 'skull'], [0.175, 'rubble'], [0.186, 'grave'], [0.192, 'pillar'], [0.199, 'candle'], [0.2015, 'brazier']];
function propAt(cx, cy) {
  const h = hash(cx * 7 + 11, cy * 13 + 5);
  for (const [p, k] of PROP_TABLE) if (h < p) return { k, x: cx * 40 + Math.floor(hash(cx, cy * 3) * 30), y: cy * 40 + Math.floor(hash(cx * 5, cy) * 30) };
  return null;
}

export function makeRenderer(view, char) {
  // WebGL 후처리(post.js)가 되면 그쪽으로, 안 되면 예전처럼 Canvas 2D로 화면에 그린다
  const post = makePost(view, W, H);
  const scr = post ? null : view.getContext('2d');
  if (!post) view.__ctx2d = true;
  const scene = canvas(W, H), sx = scene.getContext('2d');
  // 덮개(숫자·막대·화면 밖 표시): 후처리에서는 색 보정을 받지 않게 따로 그린다
  const uiC = post ? canvas(W, H) : scene, ux = uiC.getContext('2d');
  const light = canvas(W, H), lx = light.getContext('2d');
  const emi = canvas(W, H), ex = emi.getContext('2d');
  const small = canvas(W / 4, H / 4), smx = small.getContext('2d');
  for (const c of [sx, lx, ex, scr, ux]) if (c) c.imageSmoothingEnabled = false;
  const ground = bakeGround(), gpat = sx.createPattern(ground, 'repeat');
  const hero = heroFrames(char), scarfCol = SCARF[char];
  const vign = canvas(W, H); {
    const v = vign.getContext('2d'), gr = v.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(4,2,12,0.75)'); v.fillStyle = gr; v.fillRect(0, 0, W, H);
  }
  const tintCache = new Map();
  const tint = (spr, col, flip) => {
    const key = spr.wh.width + ':' + spr.wh.height + col + flip + (spr.id || (spr.id = Math.random()));
    let c = tintCache.get(key); if (c) return c;
    c = canvas(spr.w, spr.h); const x = c.getContext('2d'); x.drawImage(flip ? spr.whf : spr.wh, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, spr.w, spr.h);
    tintCache.set(key, c); return c;
  };

  // 테두리 빛: 빛(주인공) 쪽을 향한 가장자리 픽셀만 골라 둔 그림. 프레임·방향(8)·뒤집기마다 한 번 굽는다
  const rimCache = new Map();
  const RIM_DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const rimOf = (spr, flip, d) => {
    const id = spr.id || (spr.id = Math.random()), key = id + ':' + flip + ':' + d;
    let c = rimCache.get(key); if (c) return c;
    const src = flip ? spr.whf : spr.wh, w = spr.w, h = spr.h;
    const a = src.getContext('2d').getImageData(0, 0, w, h).data;
    c = canvas(w, h); const x = c.getContext('2d'), o = x.createImageData(w, h);
    const [ddx, ddy] = RIM_DIRS[d], on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && a[(j * w + i) * 4 + 3] > 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (!on(i, j) || on(i + ddx, j + ddy)) continue;
      const k = (j * w + i) * 4; o.data[k] = o.data[k + 1] = o.data[k + 2] = 255; o.data[k + 3] = 255;
    }
    x.putImageData(o, 0, 0); rimCache.set(key, c); return c;
  };
  // 낮게 깔리는 안개: 이음새 없는 노이즈 두 겹을 다른 속도로 흘린다
  const fog = (() => {
    const S = 256, c = canvas(S, S), x = c.getContext('2d'), d = x.createImageData(S, S);
    const vn = (i, j, s, seed) => {
      const n = S / s, gi = Math.floor(i / s), gj = Math.floor(j / s), fi = i / s - gi, fj = j / s - gj;
      const v = (p, q) => hash(((p % n) + n) % n + seed, ((q % n) + n) % n + seed * 3);
      const sm = (t) => t * t * (3 - 2 * t);
      const t0 = v(gi, gj) + (v(gi + 1, gj) - v(gi, gj)) * sm(fi), t1 = v(gi, gj + 1) + (v(gi + 1, gj + 1) - v(gi, gj + 1)) * sm(fi);
      return t0 + (t1 - t0) * sm(fj);
    };
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      let v = vn(i, j, 64, 5) * 0.55 + vn(i, j, 32, 9) * 0.3 + vn(i, j, 16, 2) * 0.15;
      v = Math.max(0, (v - 0.45) / 0.55);
      // 4단 계단 + 베이어 디더링으로 도트 느낌을 지킨다
      let k = v * 4; const b = Math.floor(k); k = (b + (k - b > BAYER[(j & 3) * 4 + (i & 3)] ? 1 : 0)) / 4;
      const o = (j * S + i) * 4; d.data[o] = 150; d.data[o + 1] = 165; d.data[o + 2] = 210; d.data[o + 3] = k * 70;
    }
    x.putImageData(d, 0, 0);
    return c;
  })();
  const fogPat = sx.createPattern(fog, 'repeat');

  const st = { cam: { x: 0, y: 0 }, parts: [], eparts: [], nums: [], ghosts: [], scarf: [], anim: 0, motes: [], shake: 0, flash: 0, hurt: 0, lvlFx: 0, t: 0 };
  for (let i = 0; i < 8; i++) st.scarf.push({ x: 0, y: 0, px: 0, py: 0 });
  for (let i = 0; i < 40; i++) st.motes.push({ x: R() * W, y: R() * H, ph: R() * TAU, s: 4 + R() * 8 });

  function part(o) { (o.emis ? st.eparts : st.parts).push(o); }
  function dissolve(type, x, y, dx, dy, face, elite, boss) {
    const fr = enemyFrames(type)[0], sc = boss ? 2 : elite ? 1.4 : 1, step = st.parts.length > 1800 ? 3 : fr.px.length > 120 ? 2 : 1;
    for (let i = 0; i < fr.px.length; i += step) {
      const [px, py, col] = fr.px[i];
      const ox = (face < 0 ? fr.w - px : px) - fr.w / 2, oy = py - fr.h;
      const a = Math.atan2(oy + fr.h / 2, ox) , sp = 10 + R() * 40;
      part({ x: x + ox * sc, y: y, z: -oy * sc, vx: Math.cos(a) * sp * 0.6 + dx * 60 * R(), vy: Math.sin(a) * sp * 0.3 + dy * 60 * R(), vz: 10 + R() * 40, g: -20 - R() * 30, life: 0.35 + R() * 0.5, col, s: 1, drag: 3 });
    }
    for (let i = 0; i < 6; i++) part({ emis: true, x, y, z: 6, vx: (R() - 0.5) * 80 + dx * 60, vy: (R() - 0.5) * 60 + dy * 40, vz: 20 + R() * 50, g: 60, life: 0.3 + R() * 0.4, col: R() < 0.5 ? '#ffb060' : '#ffe8b0', s: 1, drag: 2 });
  }

  function consume(g) {
    let hits = 0;
    for (const e of g.ev) {
      switch (e.k) {
        case 'hit':
          if (hits++ > 40) break;
          st.shake = Math.max(st.shake, e.crit ? 2.5 : 1.2);
          for (let i = 0; i < (e.crit ? 6 : 3); i++) {
            const a = Math.atan2(e.dy, e.dx) + (R() - 0.5) * 1.6, sp = 60 + R() * 120;
            part({ emis: true, x: e.x, y: e.y, z: 5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, vz: R() * 30, g: 0, life: 0.12 + R() * 0.12, col: e.crit ? '#ffe070' : '#ffffff', s: 1, drag: 8, streak: true });
          }
          if (e.type !== 'lamp') part({ x: e.x, y: e.y, z: 5, vx: e.dx * 40 + (R() - 0.5) * 30, vy: e.dy * 40, vz: 20 + R() * 20, g: 80, life: 0.5, col: e.type === 'ghoul' ? '#4a6a3a' : e.type === 'bloat' ? '#6a2a7a' : '#2a1e3a', s: 1, drag: 2, stain: true });
          break;
        case 'num':
          if (st.nums.length < 70) st.nums.push({ x: e.x + (R() - 0.5) * 6, y: e.y, v: String(e.v), crit: e.crit, t: 0 });
          break;
        case 'die': dissolve(e.type, e.x, e.y, e.dx, e.dy, e.face, e.elite, e.big > 14); if (e.elite) st.flash = Math.max(st.flash, 0.15); break;
        case 'bossdie':
          st.flash = 0.6;
          st.shake = 10;
          for (let i = 0; i < 120; i++) { const a = R() * TAU, sp = 40 + R() * 220; part({ emis: true, x: e.x, y: e.y, z: 14, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz: R() * 80, g: 40, life: 0.6 + R() * 1, col: ['#ffffff', '#9fe8ff', '#ffe070', '#ff9a50'][i % 4], s: 1 + (i % 3 === 0), drag: 1.5 }); }
          break;
        case 'hurt': st.hurt = 0.3; st.shake = 4; break;
        case 'dash': for (let i = 0; i < 8; i++) part({ x: e.x + (R() - 0.5) * 6, y: e.y, z: 0, vx: (R() - 0.5) * 40, vy: (R() - 0.5) * 20, vz: 10 + R() * 20, g: 60, life: 0.3 + R() * 0.2, col: '#8a90a8', s: 1, drag: 4 }); break;
        case 'level': st.lvlFx = 1; break;
        case 'boom': case 'slam':
          st.shake = Math.max(st.shake, e.k === 'slam' ? 7 : 3);
          for (let i = 0; i < 30; i++) { const a = R() * TAU, sp = 40 + R() * 120; part({ emis: e.k === 'boom', x: e.x, y: e.y, z: 3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz: R() * 60, g: 120, life: 0.3 + R() * 0.4, col: e.k === 'boom' ? ['#a6ff5a', '#fff27a', '#ff9a50'][i % 3] : '#7a7488', s: 1 + (i % 4 === 0), drag: 3 }); }
          break;
        case 'pick':
          for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; part({ emis: true, x: e.x, y: e.y, z: 4, vx: Math.cos(a) * 60, vy: Math.sin(a) * 40, vz: 20, g: 0, life: 0.35, col: e.what === 'chest' ? '#ffe070' : '#ffffff', s: 1, drag: 5 }); }
          break;
        case 'revive': st.flash = 0.8; break;
        case 'ult': st.flash = 0.5; break;
        case 'execute': for (let i = 0; i < 6; i++) part({ emis: true, x: e.x, y: e.y, z: 6, vx: (R() - 0.5) * 120, vy: (R() - 0.5) * 80, vz: 30, g: 60, life: 0.3, col: '#ff3040', s: 1, drag: 4 }); break;
        case 'shieldbreak': for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; part({ emis: true, x: e.x, y: e.y, z: 8, vx: Math.cos(a) * 70, vy: Math.sin(a) * 50, vz: 20, g: 40, life: 0.4, col: '#c0d8ff', s: 1, drag: 3 }); } break;
        case 'shrine': case 'trialdone': st.flash = 0.25; for (let i = 0; i < 40; i++) { const a = R() * TAU, sp = 30 + R() * 90; part({ emis: true, x: e.x, y: e.y, z: 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz: 30 + R() * 60, g: 30, life: 0.6 + R() * 0.5, col: e.what === 'spring' ? '#60f0ff' : '#ff8090', s: 1, drag: 2 }); } break;
      }
    }
  }

  // 화면 밖이면 그리지 않는다
  const onScreen = (x, y, m = 24) => x > st.cam.x - W / 2 - m && x < st.cam.x + W / 2 + m && y > st.cam.y - H / 2 - m && y < st.cam.y + H / 2 + m + 20;

  function drawSword(ctx, x, y, a, len, col, hilt) {
    // 픽셀 선으로 검: 날 2줄 + 손잡이
    const cx = Math.cos(a), cy = Math.sin(a);
    for (let i = -3; i <= len; i++) {
      const px = Math.round(x + cx * i), py = Math.round(y + cy * i);
      if (i < 0) { ctx.fillStyle = '#5a3a22'; ctx.fillRect(px, py, 1, 1); }
      else if (i === 0) { ctx.fillStyle = hilt; ctx.fillRect(Math.round(px - cy * 2), Math.round(py + cx * 2), 1, 1); ctx.fillRect(Math.round(px + cy * 2), Math.round(py - cx * 2), 1, 1); ctx.fillRect(px, py, 1, 1); }
      else { ctx.fillStyle = col; ctx.fillRect(px, py, 1, 1); ctx.fillStyle = '#7d88a6'; ctx.fillRect(Math.round(px - cy), Math.round(py + cx), 1, 1); }
    }
  }

  function slashShape(ctx, f, cx, cy, opacity = 1) {
    const p = f.t / f.life, head = Math.min(1, p * 1.9), tail = Math.max(0, (p - 0.25) * 1.6);
    if (tail >= head) return;
    const a0 = f.spin ? f.ang : f.ang - (f.dir * f.arc) / 2, span = f.spin ? TAU * f.dir : f.dir * f.arc;
    const thick = (f.heavy || f.evo ? 11 : 8) * (f.rad / 48);
    const N = f.spin ? 40 : 18, pts = [], inn = [];
    for (let i = 0; i <= N; i++) {
      const k = tail + ((head - tail) * i) / N, a = a0 + span * k, s = Math.sin((i / N) * Math.PI * 0.5) ** 0.7;
      const ro = f.rad, ri = f.rad - thick * s;
      pts.push([cx + Math.cos(a) * ro, cy + Math.sin(a) * ro * 0.8]); inn.push([cx + Math.cos(a) * ri, cy + Math.sin(a) * ri * 0.8]);
    }
    const fade = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1;
    const layers = f.ult ? [['#ff3a4a', 1], ['#ffd0d0', 0.5], ['#ffffff', 0.25]] : f.ice ? [['#60e0ff', 1], ['#d8faff', 0.55], ['#ffffff', 0.25]] : f.evo ? [['#7aa0ff', 1], ['#dfe8ff', 0.55], ['#ffffff', 0.25]] : f.heavy ? [['#ff7a4a', 1], ['#ffe0b0', 0.55], ['#ffffff', 0.25]] : [['#6ac8ff', 1], ['#d8f4ff', 0.55], ['#ffffff', 0.22]];
    for (const [col, w] of layers) {
      ctx.globalAlpha = fade * (w === 1 ? 0.75 : 1) * opacity;
      ctx.fillStyle = col; ctx.beginPath();
      for (let i = 0; i <= N; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      for (let i = N; i >= 0; i--) { const o = pts[i], n = inn[i]; ctx.lineTo(o[0] + (n[0] - o[0]) * w, o[1] + (n[1] - o[1]) * w); }
      ctx.fill();
    }
    // 검날 뒤로 흩어지는 각진 불꽃. 검기의 외곽에는 여백을 남긴다.
    if (opacity > .5) for (let i = 0; i < 7; i++) {
      const k = tail + (head - tail) * i / 7, aa = a0 + span * k, rr = f.rad + 2 + p * (7 + i % 3 * 4);
      shard(ctx, cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr * .8, aa + f.dir * 1.3, 2 + i % 2 * 2, .8, layers[0][0], fade * .65);
    }
    ctx.globalAlpha = 1;
  }

  function draw(g, simDt, realDt, opt = {}) {
    st.t += realDt;
    consume(g);
    const p = g.p, cam = st.cam;
    // 카메라: 부드럽게 따라가며 조준 쪽을 조금 더 보여 준다
    const lookX = Math.cos(g.aim) * 18, lookY = Math.sin(g.aim) * 10;
    if (opt.snap) { cam.x = p.x; cam.y = p.y; }
    const k = 1 - Math.exp(-6 * realDt);
    cam.x += (p.x + lookX - cam.x) * k; cam.y += (p.y + lookY - cam.y) * k;
    // 흔들림도 renderer 소유다. sim이 가진 수치나 입력 상태는 수정하지 않는다.
    const sh = st.shake; st.shake = Math.max(0, st.shake - realDt * 30);
    const ox = Math.round(cam.x - W / 2 + (R() - 0.5) * sh * 2), oy = Math.round(cam.y - H / 2 + (R() - 0.5) * sh * 2);
    const X = (x) => Math.round(x - ox), Y = (y) => Math.round(y - oy);

    // ── 1. 장면 (빛 받는 것) ──
    sx.globalCompositeOperation = 'source-over';
    sx.save(); sx.translate(-((ox % 256) + 256) % 256, -((oy % 256) + 256) % 256);
    sx.fillStyle = gpat; sx.fillRect(0, 0, W + 256, H + 256); sx.restore();

    const lights = [];
    const L = (x, y, r, col, a = 1) => lights.push([x, y, r, col, a]);
    L(p.x, p.y - 6, 130, '#ffcf98', 1); L(p.x, p.y - 6, 50, '#ffffff', 0.45);

    // 소품
    const c0 = Math.floor((ox - 40) / 40), c1 = Math.floor((ox + W + 10) / 40), r0 = Math.floor((oy - 40) / 40), r1 = Math.floor((oy + H + 30) / 40);
    const props = [];
    for (let cx = c0; cx <= c1; cx++) for (let cy = r0; cy <= r1; cy++) { const q = propAt(cx, cy); if (q) props.push(q); }
    for (const q of props) {
      const a = propArt(q.k);
      if (q.k === 'pillar' || q.k === 'grave' || q.k === 'brazier') { sx.fillStyle = 'rgba(8,6,16,0.35)'; sx.fillRect(X(q.x) - a.w / 2 + 1, Y(q.y) - 1, a.w, 3); }
      sx.drawImage(a.c, X(q.x) - Math.floor(a.w / 2), Y(q.y) - a.h + 1);
      if (q.k === 'candle') L(q.x, q.y - 4, 26 + Math.sin(st.t * 9 + q.x) * 2, '#ffb060', 0.8);
      if (q.k === 'brazier') L(q.x, q.y - 6, 70 + Math.sin(st.t * 7 + q.y) * 5, '#ff9a40', 1);
    }

    // 바닥 얼룩·잿더미 (조명 받는 파티클)
    for (const q of st.parts) {
      if (!q.stain || q.z > 0) continue;
      sx.globalAlpha = clamp((q.life + 4) / 4) * 0.55; sx.fillStyle = q.col; sx.fillRect(X(q.x), Y(q.y), 1, 1);
    }
    sx.globalAlpha = 1;

    // 그림자
    // 안개 (바닥에 깔림, 뒤에서 빛을 받는다)
    for (const [sp, a, sc] of [[6, 1, 0.9], [-4, 0.7, 1.1]]) {
      sx.save(); sx.globalAlpha = a;
      const fx = ((-(ox * sc) + st.t * sp) % 256 + 256) % 256 - 256, fy = ((-(oy * sc) + st.t * sp * 0.4) % 256 + 256) % 256 - 256;
      sx.translate(Math.round(fx), Math.round(fy)); sx.fillStyle = fogPat; sx.fillRect(0, 0, W + 256, H + 256); sx.restore();
    }
    // 그림자: 발밑 + 주인공 빛 반대쪽으로 늘어지는 그림자
    const shadow = (x, y, w) => { sx.beginPath(); sx.ellipse(X(x), Y(y), w, w * 0.4, 0, 0, TAU); sx.fill(); };
    sx.fillStyle = 'rgba(6,4,14,0.28)';
    for (const e of g.en) {
      if (!onScreen(e.x, e.y)) continue;
      const vx = e.x - p.x, vy = e.y - (p.y - 6), dist = Math.hypot(vx, vy);
      if (dist < 6 || dist > 150) continue;
      const len = Math.min(1, dist / 60) * e.r * (e.boss ? 2.2 : 1.6) * (1 - Math.max(0, dist - 110) / 40), a = Math.atan2(vy, vx);
      sx.beginPath(); sx.ellipse(X(e.x + Math.cos(a) * len * 0.6), Y(e.y + Math.sin(a) * len * 0.35), len * 0.75 + e.r * 0.5, e.r * 0.45, Math.atan2(Math.sin(a) * 0.6, Math.cos(a)), 0, TAU); sx.fill();
    }
    sx.fillStyle = 'rgba(6,4,14,0.45)';
    shadow(p.x, p.y, 5);
    for (const e of g.en) if (onScreen(e.x, e.y)) shadow(e.x, e.y, e.r * (e.boss ? 1.1 : 0.9));

    // 줍는 것
    for (const q of g.picks) {
      if (!onScreen(q.x, q.y)) continue;
      const a = pickArt(q.k), bob = q.k === 'chest' ? 0 : Math.round(Math.sin(st.t * 4 + q.x) * 1.5);
      sx.drawImage(a.c, X(q.x) - Math.floor(a.w / 2), Y(q.y) - a.h + 1 + bob);
      L(q.x, q.y - 4, q.k === 'chest' ? 34 : 20, q.k === 'chest' ? '#ffd070' : '#c0e8ff', 0.8);
    }

    // 성소·상인
    for (const sh of g.shrines) {
      if (!onScreen(sh.x, sh.y, 30)) continue;
      const a = npcArt(sh.k);
      sx.fillStyle = 'rgba(6,4,14,0.45)'; sx.beginPath(); sx.ellipse(X(sh.x), Y(sh.y), 8, 3, 0, 0, TAU); sx.fill();
      sx.drawImage(a.c, X(sh.x) - Math.floor(a.w / 2), Y(sh.y) - a.h + 1);
      L(sh.x, sh.y - 8, sh.active ? 70 : 44, sh.k === 'spring' ? '#60f0ff' : '#ff4050', 0.7 + 0.2 * Math.sin(st.t * 3));
    }
    if (g.merchant) {
      const m = g.merchant, a = npcArt('merchant'), bob = Math.sin(st.t * 2) > 0.7 ? -1 : 0;
      sx.fillStyle = 'rgba(6,4,14,0.45)'; sx.beginPath(); sx.ellipse(X(m.x), Y(m.y), 7, 3, 0, 0, TAU); sx.fill();
      sx.drawImage(a.c, X(m.x) - Math.floor(a.w / 2), Y(m.y) - a.h + 1 + bob);
      L(m.x + 3, m.y - 4, 58 + Math.sin(st.t * 8) * 3, '#ffc870', 1);
    }

    // 사람·적 (y 정렬)
    const list = [];
    for (const e of g.en) if (onScreen(e.x, e.y, 40)) list.push(e);
    list.push(p);
    list.sort((a, b) => a.y - b.y);
    const emisDraw = [];
    for (const e of list) {
      if (e === p) { drawHero(g, X, Y, L, emisDraw, realDt, simDt); continue; }
      const fr = enemyFrames(e.type), f = fr[Math.floor(st.t * (e.type === 'bat' ? 10 : 5) + e.id) % fr.length];
      const flip = e.face < 0;
      let sc = e.boss ? 2 : e.elite ? 1.4 : 1;
      if (e.type === 'bloat' && e.fuse > 0) sc *= 1 + Math.sin(st.t * 40) * 0.08 + 0.15;
      const w = Math.round(f.w * sc), h = Math.round(f.h * sc);
      const dx = X(e.x) - Math.floor(w / 2), dy = Y(e.y) - h + 1 - Math.round(e.z || 0);
      if (e.type === 'shade') sx.globalAlpha = 0.88;
      sx.drawImage(flip ? f.cf : f.c, dx, dy, w, h);
      // 테두리 빛: 주인공 쪽 가장자리가 따뜻하게 빛을 받는다
      { const vx = p.x - e.x, vy = p.y - 6 - (e.y - h / 2), dist = Math.hypot(vx, vy);
        if (dist < 120) {
          const d8 = ((Math.round(Math.atan2(vy, vx) / (TAU / 8)) % 8) + 8) % 8;
          sx.globalAlpha = (e.type === 'shade' ? 0.5 : 0.75) * Math.min(1, (120 - dist) / 50);
          sx.drawImage(tint({ w: f.w, h: f.h, wh: rimOf(f, false, d8), whf: rimOf(f, true, d8), id: (f.id || (f.id = Math.random())) + 'r' + d8 }, '#ffd9a8', flip), dx, dy, w, h);
        } }
      sx.globalAlpha = 1;
      emisDraw.push({ f, flip, dx, dy, w, h, e });
      if (e.type === 'caster') L(e.x + (flip ? -5 : 5), e.y - 3, 30, '#ffa040', 0.9);
      else if (e.type === 'lamp') L(e.x, e.y - 10, 56 + Math.sin(st.t * 8 + e.id) * 4, '#ffc060', 1);
      else if (e.type === 'bloat') L(e.x, e.y - 6, 22, '#a6ff5a', 0.5);
      else if (e.type === 'bell') L(e.x, e.y - 14, 60, '#7affe0', 0.6);
      else if (e.type === 'queen') L(e.x, e.y - 14, 80, '#b0c8ff', 0.8);
      if (e.elite) L(e.x, e.y - 6, 32, e.affix ? AFFIX[e.affix].col : '#ffd060', 0.6);
    }

    // 조명 받는 파티클
    for (const q of st.parts) {
      if (q.stain && q.z <= 0) continue;
      sx.globalAlpha = clamp(q.life * 3); sx.fillStyle = q.col; sx.fillRect(X(q.x), Y(q.y - q.z), q.s, q.s);
    }
    sx.globalAlpha = 1;

    // ── 2. 빛 ──
    lx.globalCompositeOperation = 'source-over'; lx.fillStyle = AMBIENT; lx.fillRect(0, 0, W, H);
    lx.globalCompositeOperation = 'lighter';
    // 효과의 빛
    for (const f of g.fx) {
      const a = 1 - f.t / f.life;
      if (f.k === 'slash') L(f.x + Math.cos(f.ang) * f.rad * 0.6, f.y + Math.sin(f.ang) * f.rad * 0.5, 50, f.heavy ? '#ffb080' : '#a0d8ff', a * 0.8);
      else if (f.k === 'bolt') L(f.pts[0].x, f.pts[0].y, 90, '#fff0a0', a);
      else if (f.k === 'nova') L(f.x, f.y, f.r * 1.4, '#80d8ff', a * 0.9);
      else if (f.k === 'boom') L(f.x, f.y, f.r * 2, f.moon ? '#a0b8ff' : '#ffb060', a);
      else if (f.k === 'scorch') L(f.x, f.y, f.r, '#ff7a30', 0.3 * a);
      else if (f.k === 'mark' || f.k === 'line') L(f.x, f.y, 30, '#ff3040', 0.5);
      else if (f.k === 'wave') L(f.x, f.y, Math.min(130, f.r + 20), '#40ffd0', 0.25);
    }
    if (p.aura) L(p.x, p.y, p.aura * 1.5, p.auraEvo ? '#ffb040' : '#c05020', 0.45 + Math.sin(st.t * 10) * 0.05);
    for (const b of g.shots) L(b.x, b.y, b.k === 'knife' ? 14 : 30, b.k === 'scythe' ? '#c090ff' : '#a0e0ff', 0.7);
    for (const b of g.eshots) L(b.x, b.y, 16, b.moon ? '#90b0ff' : '#ff4060', 0.8);
    if (g.gems.length < 260) for (const q of g.gems) if (onScreen(q.x, q.y)) L(q.x, q.y, 9, q.v >= 25 ? '#ff6070' : q.v >= 5 ? '#60ff90' : '#60c8ff', 0.6);
    for (const [x, y, r, col, a] of lights) {
      if (!onScreen(x, y, r)) continue;
      const s = lightSprite(col, r); lx.globalAlpha = Math.max(0, Math.min(1, a));
      lx.drawImage(s, X(x) - s.width / 2, Y(y) - s.height / 2);
    }
    lx.globalAlpha = 1;
    sx.globalCompositeOperation = 'multiply'; sx.drawImage(light, 0, 0); sx.globalCompositeOperation = 'source-over';

    // ── 3. 빛나는 것 ──
    ex.clearRect(0, 0, W, H);
    // 반딧불
    for (const m of st.motes) {
      m.y -= realDt * m.s * 0.4; m.x += Math.sin(st.t + m.ph) * realDt * 4;
      const mx = ((m.x - ox * 0.6) % W + W) % W, my = ((m.y - oy * 0.6) % H + H) % H;
      ex.globalAlpha = 0.25 + 0.25 * Math.sin(st.t * 2 + m.ph); ex.fillStyle = '#8affd8'; ex.fillRect(Math.round(mx), Math.round(my), 1, 1);
    }
    ex.globalAlpha = 1;
    // 바닥 표시: 위험 지대
    for (const f of g.fx) {
      const k2 = f.t / f.life;
      if (f.k === 'mark') {
        ex.strokeStyle = f.moon ? '#9ab0ff' : '#ff3a4a'; ex.globalAlpha = 0.5 + 0.5 * Math.sin(st.t * 20);
        ex.beginPath(); ex.ellipse(X(f.x), Y(f.y), f.r, f.r * 0.6, 0, 0, TAU); ex.stroke();
        ex.globalAlpha = 0.25; ex.fillStyle = ex.strokeStyle; ex.beginPath(); ex.ellipse(X(f.x), Y(f.y), f.r * k2, f.r * 0.6 * k2, 0, 0, TAU); ex.fill();
      } else if (f.k === 'line') {
        ex.save(); ex.translate(X(f.x), Y(f.y)); ex.rotate(f.ang); ex.globalAlpha = 0.25 + 0.3 * k2; ex.fillStyle = '#ff3a4a'; ex.fillRect(0, -6, f.len, 12); ex.globalAlpha = 0.8; ex.fillRect(0, -6, f.len * k2, 1); ex.fillRect(0, 5, f.len * k2, 1); ex.restore();
      } else if (f.k === 'wave' && f.r > 0) {
        ex.lineWidth = f.w * 0.7; ex.strokeStyle = '#5affd0'; ex.globalAlpha = 0.85;
        const gw = f.gw;
        for (let i = 0; i < 3; i++) {
          const a0 = f.gaps[i] + gw, a1 = f.gaps[(i + 1) % 3] + (i === 2 ? TAU : 0) - gw;
          ex.beginPath(); ex.ellipse(X(f.x), Y(f.y), f.r, f.r * 0.75, 0, a0, a1); ex.stroke();
        }
        ex.lineWidth = 1; ex.strokeStyle = '#ffffff';
        for (let i = 0; i < 3; i++) { const a0 = f.gaps[i] + gw, a1 = f.gaps[(i + 1) % 3] + (i === 2 ? TAU : 0) - gw; ex.beginPath(); ex.ellipse(X(f.x), Y(f.y), f.r, f.r * 0.75, 0, a0, a1); ex.stroke(); }
      } else if (f.k === 'scorch') {
        ex.globalAlpha = (1 - k2) * 0.1; ex.fillStyle = '#ff6a20'; ex.beginPath(); ex.ellipse(X(f.x), Y(f.y), f.r, f.r * 0.6, 0, 0, TAU); ex.fill();
        ex.globalAlpha = (1 - k2) * 0.6; ex.strokeStyle = '#ffb040'; ex.setLineDash([2, 3]); ex.beginPath(); ex.ellipse(X(f.x), Y(f.y), f.r * (0.9 + 0.1 * Math.sin(st.t * 12)), f.r * 0.6, 0, 0, TAU); ex.stroke(); ex.setLineDash([]);
        if (simDt > 0 && R() < 0.5) part({ emis: true, x: f.x + (R() - 0.5) * f.r * 2, y: f.y + (R() - 0.5) * f.r, z: 0, vx: 0, vy: 0, vz: 20 + R() * 20, g: 0, life: 0.4, col: '#ffb040', s: 1, drag: 1 });
      }
      ex.globalAlpha = 1; ex.lineWidth = 1;
    }
    // 잿불 고리
    if (p.aura) {
      const Rr = p.aura;
      ex.globalAlpha = 0.07; ex.fillStyle = p.auraEvo ? '#ffc040' : '#ff6020'; ex.beginPath(); ex.ellipse(X(p.x), Y(p.y - 3), Rr, Rr * 0.7, 0, 0, TAU); ex.fill();
      ex.globalAlpha = 0.28 + 0.1 * Math.sin(st.t * 8); ex.setLineDash([3, 4]); ex.lineDashOffset = -st.t * 20; ex.strokeStyle = p.auraEvo ? '#ffe080' : '#ff8a40'; ex.beginPath(); ex.ellipse(X(p.x), Y(p.y - 3), Rr, Rr * 0.7, 0, 0, TAU); ex.stroke(); ex.setLineDash([]);
      ex.globalAlpha = 1;
      for (let i = 0; i < (p.auraEvo ? 16 : 10); i++) {
        const aa = i * TAU / (p.auraEvo ? 16 : 10) + st.t * .28, rr = Rr * (.88 + Math.sin(st.t * 5 + i) * .05);
        const xx = X(p.x) + Math.cos(aa) * rr, yy = Y(p.y - 3) + Math.sin(aa) * rr * .7;
        shard(ex, xx, yy, -Math.PI / 2 + Math.sin(st.t * 8 + i) * .2, 3 + (1 + Math.sin(st.t * 9 + i)) * (p.auraEvo ? 3 : 1.5), 1.1, p.auraEvo ? '#ffd060' : '#ff8a40', .55);
      }
      if (simDt > 0) for (let i = 0; i < 2; i++) { const a = R() * TAU; part({ emis: true, x: p.x + Math.cos(a) * Rr * Math.sqrt(R()), y: p.y - 3 + Math.sin(a) * Rr * 0.7 * R(), z: 0, vx: 0, vy: 0, vz: 15 + R() * 25, g: 0, life: 0.3 + R() * 0.3, col: R() < 0.5 ? '#ff7a2a' : '#ffd060', s: 1, drag: 1 }); }
    }
    // 보석
    for (const q of g.gems) {
      if (!onScreen(q.x, q.y)) continue;
      const big = q.v >= 25, mid = q.v >= 5, col = big ? '#ff5a6a' : mid ? '#5aff8a' : '#5ad0ff', hi = big ? '#ffd0d8' : mid ? '#d8ffe0' : '#e0f6ff';
      const x = X(q.x), y = Y(q.y) - 2 - Math.round(Math.sin(st.t * 3 + q.x * 0.1) * 1);
      ex.fillStyle = col;
      if (big) { ex.fillRect(x - 1, y - 3, 3, 7); ex.fillRect(x - 2, y - 2, 5, 5); ex.fillRect(x - 3, y, 7, 1); }
      else if (mid) { ex.fillRect(x - 1, y - 2, 3, 5); ex.fillRect(x - 2, y - 1, 5, 3); }
      else { ex.fillRect(x, y - 2, 1, 5); ex.fillRect(x - 1, y - 1, 3, 3); }
      ex.fillStyle = hi; ex.fillRect(x, y - 1, 1, 1);
    }
    for (const sh of g.shrines) {
      if (!onScreen(sh.x, sh.y, 30)) continue;
      const a = npcArt(sh.k), col = sh.k === 'spring' ? '#60f0ff' : '#ff4050';
      if (a.e) ex.drawImage(a.e, X(sh.x) - Math.floor(a.w / 2), Y(sh.y) - a.h + 1);
      if (!sh.active) {
        ex.globalAlpha = 0.35 + 0.2 * Math.sin(st.t * 4); ex.strokeStyle = col; ex.setLineDash([2, 2]);
        ex.beginPath(); ex.ellipse(X(sh.x), Y(sh.y), 20, 12, 0, 0, TAU); ex.stroke(); ex.setLineDash([]);
        if (sh.prog > 0) { ex.globalAlpha = 1; ex.lineWidth = 2; ex.beginPath(); ex.ellipse(X(sh.x), Y(sh.y), 20, 12, 0, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, sh.prog / 1.6)); ex.stroke(); ex.lineWidth = 1; }
      } else if (sh.k === 'trial' && !sh.done) { ex.globalAlpha = 0.5 + 0.3 * Math.sin(st.t * 10); ex.strokeStyle = col; ex.beginPath(); ex.ellipse(X(sh.x), Y(sh.y), 14, 8, 0, 0, TAU); ex.stroke(); }
      ex.globalAlpha = 1;
    }
    if (g.merchant) { const m = g.merchant, a = npcArt('merchant'); if (a.e) ex.drawImage(a.e, X(m.x) - Math.floor(a.w / 2), Y(m.y) - a.h + 1 + (Math.sin(st.t * 2) > 0.7 ? -1 : 0)); }
    // 눈·등불·정예 테두리·피격 번쩍임·얼음
    for (const o of emisDraw) {
      const { f, flip, dx, dy, w, h, e } = o;
      if (e.elite) { ex.globalAlpha = 0.55 + 0.2 * Math.sin(st.t * 6); const tc = tint(f, e.affix ? AFFIX[e.affix].col : '#ffc040', flip); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ex.drawImage(tc, dx + a, dy + b, w, h); ex.globalAlpha = 1; ex.drawImage(flip ? f.cf : f.c, dx, dy, w, h); }
      if (f.e) ex.drawImage(flip ? f.ef : f.e, dx, dy, w, h);
      if (e.frz > 0) { ex.globalAlpha = 0.55; ex.drawImage(tint(f, '#9fe8ff', flip), dx, dy, w, h); }
      if (e.flash > 0) { ex.globalAlpha = Math.min(1, e.flash * 12); ex.drawImage(flip ? f.whf : f.wh, dx, dy, w, h); }
      if ((e.wind > 0 || e.tele > 0 || e.pending) && Math.sin(st.t * 30) > 0) { ex.globalAlpha = 0.6; ex.drawImage(tint(f, '#ff3040', flip), dx, dy, w, h); }
      if (e.fuse > 0 && Math.sin(st.t * 40) > 0) { ex.globalAlpha = 0.8; ex.drawImage(flip ? f.whf : f.wh, dx, dy, w, h); }
      ex.globalAlpha = 1;
    }
    // 주인공 빛나는 부분 (잔상·피격)
    for (const d of st.ghosts) { ex.globalAlpha = d.a * 0.5; ex.drawImage(tint(d.f, scarfCol[0], d.flip), X(d.x) - Math.floor(d.f.w / 2), Y(d.y) - d.f.h + 1); }
    ex.globalAlpha = 1;
    if (st.heroE && (g.ultT > 0 || g.buffT > 0)) { const o = st.heroE; ex.globalAlpha = 0.35 + 0.15 * Math.sin(st.t * 12); const tc = tint(o.f, g.ultT > 0 ? '#ff3040' : '#60f0ff', o.flip); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ex.drawImage(tc, o.dx + a, o.dy + b); ex.globalAlpha = 1; ex.drawImage(o.flip ? o.f.cf : o.f.c, o.dx, o.dy); }
    if (st.heroE) { const o = st.heroE; if (o.f.e) ex.drawImage(o.flip ? o.f.ef : o.f.e, o.dx, o.dy); if (p.hurtT > 0) { ex.globalAlpha = Math.min(1, p.hurtT * 5); ex.drawImage(tint(o.f, '#ff4050', o.flip), o.dx, o.dy); ex.globalAlpha = 1; } }
    // 회전검
    if (p.orbit) {
      const o = p.orbit;
      for (let i = 0; i < o.n; i++) {
        const a = o.ang + (i / o.n) * TAU, bx = p.x + Math.cos(a) * o.R, by = p.y - 4 + Math.sin(a) * o.R * 0.75;
        ex.globalAlpha = 0.35; ex.strokeStyle = o.evo ? '#a0b0ff' : '#80d0ff'; ex.lineWidth = 2;
        ex.beginPath(); ex.ellipse(X(p.x), Y(p.y - 4), o.R, o.R * 0.75, 0, a - 0.6, a); ex.stroke(); ex.globalAlpha = 1; ex.lineWidth = 1;
        drawSword(ex, X(bx) - Math.cos(a + Math.PI / 2) * 4, Y(by) - Math.sin(a + Math.PI / 2) * 3, a + Math.PI / 2, Math.round(7 * o.br / 6), o.evo ? '#e0e8ff' : '#d8f4ff', '#ffd060');
      }
    }
    // 베기
    for (const f of g.fx) if (f.k === 'slash') slashShape(ex, f, X(f.x), Y(f.y) - 5);
    // 투사체
    for (const b of g.shots) {
      const x = X(b.x), y = Y(b.y) - 5;
      if (b.k === 'knife') {
        ex.save(); ex.globalAlpha = .3; ex.strokeStyle = b.evo ? '#ffc070' : '#80d0ff'; ex.lineWidth = 2;
        ex.beginPath(); ex.moveTo(x - Math.cos(b.ang) * 20, y - Math.sin(b.ang) * 20); ex.lineTo(x, y); ex.stroke(); ex.restore();
        drawSword(ex, x - Math.cos(b.ang) * 3, y - Math.sin(b.ang) * 3, b.ang, 5, b.evo ? '#ffe8a0' : '#e8f4ff', '#c8a060');
        if (simDt > 0 && R() < 0.5) part({ emis: true, x: b.x, y: b.y, z: 5, vx: 0, vy: 0, vz: 0, g: 0, life: 0.12, col: '#a0d8ff', s: 1, drag: 0 });
      }
      else if (b.k === 'shard') { ex.fillStyle = '#d8faff'; ex.fillRect(x, y, 1, 1); ex.fillStyle = '#60e0ff'; ex.fillRect(Math.round(x - Math.cos(b.ang) * 2), Math.round(y - Math.sin(b.ang) * 2), 1, 1); ex.fillRect(Math.round(x - Math.cos(b.ang) * 3), Math.round(y - Math.sin(b.ang) * 3), 1, 1); }
      else if (b.k === 'crescent') slashShape(ex, { t: 0.09, life: 0.2, ang: b.ang, dir: 1, arc: 2.2, rad: b.r, spin: false, heavy: false, evo: true, ice: b.ice }, x - Math.cos(b.ang) * b.r * 0.6, y - Math.sin(b.ang) * b.r * 0.5);
      else if (b.k === 'scythe') {
        const rr = b.r, a = b.spin;
        ex.save(); ex.strokeStyle = '#9560d8'; ex.globalAlpha = .25; ex.lineWidth = 3;
        ex.beginPath(); ex.arc(x, y, rr + 3, a - 1.1, a + 2.1); ex.stroke(); ex.restore();
        ex.fillStyle = b.evo ? '#d0a0ff' : '#a070f0'; ex.globalAlpha = 0.9;
        ex.beginPath(); ex.arc(x, y, rr, a, a + 3.6); ex.arc(x + Math.cos(a + 1.8) * rr * 0.35, y + Math.sin(a + 1.8) * rr * 0.35, rr * 0.8, a + 3.6, a, true); ex.fill();
        ex.fillStyle = '#f0e8ff'; ex.beginPath(); ex.arc(x, y, rr, a + 2.4, a + 3.6); ex.arc(x, y, rr - 2, a + 3.6, a + 2.4, true); ex.fill();
        ex.globalAlpha = 1;
      }
    }
    for (const b of g.eshots) {
      const x = X(b.x), y = Y(b.y) - 5, pulse = Math.sin(st.t * 20) > 0 ? 1 : 0;
      ex.fillStyle = b.moon ? '#7a90ff' : '#ff3050'; ex.fillRect(x - 2 - pulse, y - 1, 5 + pulse * 2, 3); ex.fillRect(x - 1, y - 2 - pulse, 3, 5 + pulse * 2);
      ex.fillStyle = '#ffffff'; ex.fillRect(x - 1, y - 1, 2, 2);
    }
    // 벼락·서리·폭발
    for (const f of g.fx) {
      const k2 = f.t / f.life;
      if (f.k === 'bolt') {
        const flick = k2 < 0.5 || Math.sin(st.t * 60) > 0;
        if (!flick) continue;
        let prev = { x: f.pts[0].x + 20 * (f.seed - 0.5), y: f.pts[0].y - 150 };
        for (const q of f.pts) {
          const seg = 7; let px = prev.x, py = prev.y;
          for (let s = 1; s <= seg; s++) {
            const nx = prev.x + ((q.x - prev.x) * s) / seg + (s < seg ? (hash(s, Math.floor(st.t * 30)) - 0.5) * 14 : 0), ny = prev.y + ((q.y - prev.y) * s) / seg;
            for (const [col, w] of [[f.evo ? '#b0a0ff' : '#ffe060', 3], ['#ffffff', 1]]) { ex.strokeStyle = col; ex.lineWidth = w; ex.beginPath(); ex.moveTo(X(px), Y(py)); ex.lineTo(X(nx), Y(ny)); ex.stroke(); }
            px = nx; py = ny;
          }
          ex.globalAlpha = 1 - k2; ex.fillStyle = '#fff8c0'; ex.beginPath(); ex.ellipse(X(q.x), Y(q.y), f.r * (1 - k2 * 0.5), f.r * 0.6 * (1 - k2 * 0.5), 0, 0, TAU); ex.fill(); ex.globalAlpha = 1;
          prev = q;
        }
        ex.lineWidth = 1;
        if (simDt > 0 && f.t < 0.02) for (let i = 0; i < 10; i++) { const a = R() * TAU; part({ emis: true, x: f.pts[0].x, y: f.pts[0].y, z: 2, vx: Math.cos(a) * 90, vy: Math.sin(a) * 50, vz: 40 * R(), g: 100, life: 0.3, col: '#fff0a0', s: 1, drag: 3 }); }
      } else if (f.k === 'arc') {
        for (let i = 1; i < f.pts.length; i++) {
          const a = f.pts[i - 1], b = f.pts[i]; let px = a.x, py = a.y;
          for (let s2 = 1; s2 <= 4; s2++) {
            const nx = a.x + ((b.x - a.x) * s2) / 4 + (s2 < 4 ? (hash(s2 + i, Math.floor(st.t * 40)) - 0.5) * 8 : 0), ny = a.y + ((b.y - a.y) * s2) / 4 + (s2 < 4 ? (hash(i, s2 + Math.floor(st.t * 40)) - 0.5) * 8 : 0);
            ex.strokeStyle = '#fff3a0'; ex.beginPath(); ex.moveTo(X(px), Y(py) - 4); ex.lineTo(X(nx), Y(ny) - 4); ex.stroke(); px = nx; py = ny;
          }
        }
      } else if (f.k === 'nova') {
        const r2 = f.r * Math.min(1, k2 * 2.5);
        ex.globalAlpha = (1 - k2) * 0.25; ex.fillStyle = '#9fe8ff'; ex.beginPath(); ex.ellipse(X(f.x), Y(f.y), r2, r2 * 0.7, 0, 0, TAU); ex.fill();
        ex.globalAlpha = 1 - k2; ex.strokeStyle = '#e8faff'; ex.lineWidth = 2; ex.beginPath(); ex.ellipse(X(f.x), Y(f.y), r2, r2 * 0.7, 0, 0, TAU); ex.stroke(); ex.lineWidth = 1;
        if (onScreen(f.x, f.y, f.r)) impactCrown(ex, X(f.x), Y(f.y), f.r, k2, '#9fe8ff', true);
        if (simDt > 0 && f.t < 0.02) for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; part({ emis: true, x: f.x + Math.cos(a) * f.r * 0.9, y: f.y + Math.sin(a) * f.r * 0.63, z: 2, vx: Math.cos(a) * 10, vy: Math.sin(a) * 6, vz: 10 + R() * 30, g: 30, life: 0.5 + R() * 0.4, col: i % 2 ? '#ffffff' : '#9fe8ff', s: 1, drag: 2 }); }
        ex.globalAlpha = 1;
      } else if (f.k === 'boom') {
        const r2 = f.r * (0.4 + k2 * 0.8);
        ex.globalAlpha = (1 - k2) * 0.6; ex.fillStyle = f.moon ? '#b0c0ff' : f.dust ? '#c0b8d0' : f.spark ? '#ffe8a0' : '#ffd070'; ex.beginPath(); ex.ellipse(X(f.x), Y(f.y), r2, r2 * 0.65, 0, 0, TAU); ex.fill();
        ex.globalAlpha = 1 - k2; ex.strokeStyle = '#ffffff'; ex.beginPath(); ex.ellipse(X(f.x), Y(f.y), r2, r2 * 0.65, 0, 0, TAU); ex.stroke(); ex.globalAlpha = 1;
        if (onScreen(f.x, f.y, f.r)) impactCrown(ex, X(f.x), Y(f.y), f.r, k2, f.moon ? '#b0c0ff' : '#ffd070');
      }
    }
    // 빛나는 파티클
    for (const q of st.eparts) {
      ex.globalAlpha = Math.min(1, q.life * 4); ex.fillStyle = q.col;
      const x = X(q.x), y = Y(q.y - q.z);
      if (q.streak) { ex.fillRect(x, y, 1, 1); ex.fillRect(Math.round(x - q.vx * 0.015), Math.round(y - q.vy * 0.015), 1, 1); ex.fillRect(Math.round(x - q.vx * 0.03), Math.round(y - q.vy * 0.03), 1, 1); }
      else ex.fillRect(x, y, q.s, q.s);
    }
    ex.globalAlpha = 1;

    sx.drawImage(emi, 0, 0);
    // 번짐
    if (!post) {
      smx.clearRect(0, 0, W / 4, H / 4); smx.imageSmoothingEnabled = true; smx.drawImage(emi, 0, 0, W / 4, H / 4);
      sx.globalCompositeOperation = 'lighter'; sx.imageSmoothingEnabled = true; sx.globalAlpha = 0.6;
      sx.drawImage(small, 0, 0, W, H); sx.drawImage(small, -2, -2, W + 4, H + 4);
      sx.globalAlpha = 1; sx.imageSmoothingEnabled = false; sx.globalCompositeOperation = 'source-over';
    }

    // ── 4. 덮개: 체력 막대·숫자·비네트 ──
    if (post) ux.clearRect(0, 0, W, H);
    if (!post) ux.drawImage(vign, 0, 0);
    // 궁극기: 화면이 먹빛으로 가라앉고 붉은 테
    if (g.ultT > 0) { sx.globalAlpha = Math.min(0.45, g.ultT); sx.fillStyle = '#12000a'; sx.fillRect(0, 0, W, H); sx.globalAlpha = 1; sx.drawImage(emi, 0, 0); sx.fillStyle = '#ff3040'; sx.fillRect(0, 0, W, 2); sx.fillRect(0, H - 2, W, 2); }
    // 화면 밖 표시: 보스·상자·성소·상인
    const marks = [];
    for (const b of g.bosses) marks.push([b.x, b.y, '#ff4050', 3]);
    for (const q of g.picks) if (q.k === 'chest') marks.push([q.x, q.y, '#ffd060', 2]);
    for (const sh of g.shrines) if (!sh.active) marks.push([sh.x, sh.y, sh.k === 'spring' ? '#60f0ff' : '#ff7080', 2]);
    if (g.merchant) marks.push([g.merchant.x, g.merchant.y, '#ffc870', 2]);
    for (const [mx, my, col, sz] of marks) {
      const vx = mx - cam.x, vy = my - cam.y;
      if (Math.abs(vx) < W / 2 - 6 && Math.abs(vy) < H / 2 - 6) continue;
      const k3 = Math.min((W / 2 - 10) / Math.abs(vx || 1e-6), (H / 2 - 10) / Math.abs(vy || 1e-6)), ax = W / 2 + vx * k3, ay = H / 2 + vy * k3, a = Math.atan2(vy, vx);
      ux.save(); ux.translate(Math.round(ax), Math.round(ay)); ux.rotate(a);
      ux.globalAlpha = 0.6 + 0.4 * Math.sin(st.t * 6); ux.fillStyle = '#0b0812';
      ux.beginPath(); ux.moveTo(5 + sz, 0); ux.lineTo(-4, -4 - sz); ux.lineTo(-4, 4 + sz); ux.fill();
      ux.fillStyle = col; ux.beginPath(); ux.moveTo(4 + sz, 0); ux.lineTo(-3, -3 - sz); ux.lineTo(-3, 3 + sz); ux.fill();
      ux.restore(); ux.globalAlpha = 1;
    }
    if (!g.over) {
      const bw = 16, hpk = Math.max(0, p.hp / g.P.maxHp), bx = X(p.x) - bw / 2, by = Y(p.y) + 4;
      ux.fillStyle = '#0b0812'; ux.fillRect(bx - 1, by - 1, bw + 2, 4);
      ux.fillStyle = '#4a1020'; ux.fillRect(bx, by, bw, 2);
      ux.fillStyle = hpk < 0.3 && Math.sin(st.t * 12) > 0 ? '#ffffff' : '#ff3a4a'; ux.fillRect(bx, by, Math.ceil(bw * hpk), 2);
      if (p.dashCd > 0) { ux.fillStyle = '#5a6a90'; ux.fillRect(bx, by + 3, Math.ceil(bw * (1 - p.dashCd / 0.9)), 1); }
    }
    for (const e of g.en) if (e.elite && onScreen(e.x, e.y)) { const bw = 18, bx = X(e.x) - 9, by = Y(e.y) - e.r * 2.4 - 6; ux.fillStyle = '#0b0812'; ux.fillRect(bx - 1, by - 1, bw + 2, 3); ux.fillStyle = e.affix ? AFFIX[e.affix].col : '#ffc040'; ux.fillRect(bx, by, Math.ceil((bw * Math.max(0, e.hp)) / e.max), 1); if (e.shield > 0) { ux.fillStyle = '#c0d8ff'; ux.fillRect(bx, by - 2, Math.ceil((bw * e.shield) / (e.max * 0.7)), 1); } }
    for (const n of st.nums) {
      const a = n.t < 0.5 ? 1 : 1 - (n.t - 0.5) / 0.3; if (a <= 0) continue;
      ux.globalAlpha = a; digits(ux, n.v, X(n.x), Y(n.y) - n.t * 14 - (n.crit ? 2 : 0), n.crit ? '#ffe040' : '#ffffff', n.crit ? '#a01020' : '#14101e');
    }
    ux.globalAlpha = 1;
    if (st.hurt > 0) { ux.globalAlpha = st.hurt * 1.2; ux.fillStyle = '#ff1030'; ux.fillRect(0, 0, W, 2); ux.fillRect(0, H - 2, W, 2); ux.fillRect(0, 0, 2, H); ux.fillRect(W - 2, 0, 2, H); ux.globalAlpha = 1; }
    for (const f of g.fx) if (f.k === 'flash') st.flash = Math.max(st.flash, 0.5 * (1 - f.t / f.life));
    if (st.flash > 0) { ux.globalAlpha = Math.min(1, st.flash); ux.fillStyle = '#fff8ec'; ux.fillRect(0, 0, W, H); ux.globalAlpha = 1; }
    if (st.lvlFx > 0) { ux.globalAlpha = st.lvlFx * 0.35; ux.fillStyle = '#ffe070'; ux.fillRect(0, 0, W, H); ux.globalAlpha = 1; }

    // ── 5. 화면으로 ──
    if (post) post.draw(scene, emi, uiC, { t: st.t, hurt: st.hurt });
    else { scr.imageSmoothingEnabled = false; scr.drawImage(scene, 0, 0, view.width, view.height); }

    // 시간 흐르기
    const dt = simDt;
    st.hurt = Math.max(0, st.hurt - realDt); st.flash = Math.max(0, st.flash - realDt * 2); st.lvlFx = Math.max(0, st.lvlFx - realDt * 3);
    for (const arr of [st.parts, st.eparts]) {
      for (const q of arr) {
        q.life -= dt; const d = Math.exp(-q.drag * dt);
        q.vx *= d; q.vy *= d; q.x += q.vx * dt; q.y += q.vy * dt;
        q.vz -= q.g * dt; q.z += q.vz * dt;
        if (q.z < 0) { q.z = 0; q.vz = 0; if (q.stain) { q.vx = q.vy = 0; q.life = Math.max(q.life, 0); } }
      }
    }
    st.parts = st.parts.filter((q) => q.life > -(q.stain ? 4 : 0) && !(q.stain && q.life < -3.9)).slice(-2600);
    st.eparts = st.eparts.filter((q) => q.life > 0).slice(-1400);
    for (const n of st.nums) n.t += realDt;
    st.nums = st.nums.filter((n) => n.t < 0.8);
    for (const d of st.ghosts) d.a -= realDt * 4;
    st.ghosts = st.ghosts.filter((d) => d.a > 0);
  }

  function drawHero(g, X, Y, L, emisDraw, realDt, simDt) {
    const p = g.p;
    const sp = Math.hypot(p.vx, p.vy);
    st.anim += simDt * (sp > 10 ? sp / 9 : 2);
    const key = sp > 12 ? ['a', 'b', 'c', 'b'][Math.floor(st.anim) % 4] : 'idle';
    const f = hero[key];
    let face = p.face < 0;
    const bob = key === 'b' ? -1 : key === 'idle' && Math.sin(st.t * 3) > 0.6 ? -1 : 0;
    let w = f.w, h = f.h;
    if (p.dash > 0) { w = Math.round(f.w * 1.25); h = Math.round(f.h * 0.85); if (simDt > 0) st.ghosts.push({ f, flip: face, x: p.x, y: p.y, a: 1 }); }
    const dx = X(p.x) - Math.floor(w / 2), dy = Y(p.y) - h + 1 + bob;
    // 목도리: 뒤로 흩날린다
    const nx = p.x - (face ? -1 : 1) * 1, ny = p.y - 9 + bob;
    const sc = st.scarf;
    if (!sc.init) { for (const s of sc) { s.x = s.px = nx; s.y = s.py = ny; } sc.init = true; }
    sc[0].x = nx; sc[0].y = ny;
    if (simDt > 0) {
      for (let i = 1; i < sc.length; i++) {
        const s = sc[i], vx = (s.x - s.px) * 0.86, vy = (s.y - s.py) * 0.86;
        s.px = s.x; s.py = s.y;
        s.x += vx + (face ? 1 : -1) * 0.12 + Math.sin(st.t * 7 + i) * 0.08; s.y += vy + 0.05 + Math.sin(st.t * 5 + i * 1.3) * 0.06;
      }
      for (let it = 0; it < 3; it++) for (let i = 1; i < sc.length; i++) {
        const a = sc[i - 1], b = sc[i], ddx = b.x - a.x, ddy = b.y - a.y, d = Math.hypot(ddx, ddy) || 1, rest = 2.1;
        b.x = a.x + (ddx / d) * rest; b.y = a.y + (ddy / d) * rest;
      }
    }
    const drawScarf = () => {
      for (let i = 1; i < sc.length; i++) {
        const a = sc[i - 1], b = sc[i];
        sx.strokeStyle = i % 3 === 0 ? scarfCol[1] : scarfCol[0]; sx.lineWidth = i < 4 ? 2 : 1;
        sx.beginPath(); sx.moveTo(X(a.x) + 0.5, Y(a.y) + 0.5); sx.lineTo(X(b.x) + 0.5, Y(b.y) + 0.5); sx.stroke();
      }
      sx.lineWidth = 1;
    };
    // 검: 베는 중이면 베는 각, 아니면 등 뒤로 비스듬히
    const sw = p.swing;
    let sa, behind;
    if (sw) {
      const k = Math.min(1, (sw.t / sw.life) * 1.9);
      sa = sw.spin ? sw.ang + TAU * sw.dir * k : sw.ang - (sw.dir * sw.arc) / 2 + sw.dir * sw.arc * k;
      behind = Math.sin(sa) < -0.2;
      face = Math.cos(sw.ang) < 0;
    } else { sa = face ? -2.4 : -0.75; behind = true; }
    const hx = X(p.x) + (face ? -3 : 3), hy = Y(p.y) - 7 + bob;
    const sword = () => drawSword(sx, hx, hy, sa, sw ? 12 : 10, '#dfe6f4', '#e8b64a');
    drawScarf();
    if (behind) sword();
    if (p.inv > 0 && p.hurtT <= 0 && p.dash <= 0 && Math.sin(st.t * 40) > 0) sx.globalAlpha = 0.5;
    sx.drawImage(face ? f.cf : f.c, dx, dy, w, h);
    sx.globalAlpha = 1;
    if (!behind) sword();
    st.heroE = { f, flip: face, dx, dy };
  }

  return { draw, st, post, toggleCrt: () => (post ? post.toggleCrt() : null), snap: (g) => { st.cam.x = g.p.x; st.cam.y = g.p.y; } };
}
