// render.js — pixelcore로 그리기: 스테이지 바닥은 굽고(bake), 캐릭터·검기·탄·빛은 매 프레임 G-buffer/fx/빛으로.
// 색은 전부 아래 팔레트 안에서 고른다 (pixelcore는 최종 화면을 팔레트로 스냅한다).
import {
  bakeScene, Z, rampFrom, buildPalette, registerPalette, hexToLinear,
  shapeRect, shapeBlob, formFlat, formRelief, patternOf, paintSurface, font, scaleFont, FONT_BOLD, FONT_UI,
} from '../engine/pixelcore.js';
import { ELEMS, ARCHS } from './data.js?v=mxdef2mb';
import { SPRITES, drawSprite, spritePixels } from './sprites.js?v=mxdef2mb';
import { drawParts, trail, part, elemBurst } from './pfx.js?v=mxdef2mb';
import { W, H, ARENA } from './sim.js?v=mxdef2mb';
import { FORMS, DYES, dyeOf } from './forge.js?v=mxdef2mb';

const TAU = Math.PI * 2;

// ---- 팔레트 -------------------------------------------------------------------------------------------------------
export const RAMP = {
  skin: rampFrom([0x5a2e1e, 0xb0765a, 0xf2c8a0], 4),
  coat: rampFrom([0x10162c, 0x2a3c78, 0x5a7ac8], 4),
  band: rampFrom([0x5a0c10, 0xd02a2a, 0xff7a5a], 4),
  steel: rampFrom([0x3a4250, 0x9aa6b6, 0xf4f8ff], 5),
  hair: rampFrom([0x0c0c14, 0x2a2638], 3),
  grunt: rampFrom([0x2a1016, 0x8a3436, 0xe08a7a], 4),
  archer: rampFrom([0x14261a, 0x3a6a3e, 0x8ac07a], 4),
  brute: rampFrom([0x2a1010, 0x7a2e24, 0xd0725a], 4),
  caster: rampFrom([0x1e1236, 0x5a3c8c, 0xb69ae6], 4),
  dummy: rampFrom([0x3a2a16, 0x8a6a3a, 0xd8b884], 4),
  swarm: rampFrom([0x1a0a1e, 0x5a1e4a, 0xc0508a], 4),
  boss: [
    rampFrom([0x2a1406, 0x8a4a1a, 0xf0a050], 4),
    rampFrom([0x0a2a1a, 0x1e7a4e, 0x7ae0a0], 4),
    rampFrom([0x14243a, 0x4a7ab0, 0xc6e6ff], 4),
    rampFrom([0x3a2a06, 0xb08a1e, 0xffe08a], 4),
    rampFrom([0x2a0610, 0x8a1030, 0xff4a6a], 4),
  ],
  ink: [0x06060c, 0x14141e, 0x2a2a36],
  gold: rampFrom([0x5a3a10, 0xd0a040, 0xffe6a0], 3),
  leather: rampFrom([0x2a1a0c, 0x6a4a2a], 2),
  white: rampFrom([0x60646e, 0xc0c4cc, 0xffffff], 4),
};
/** 스테이지 바닥: 어두움 → 밝음 */
const FLOORS = [
  { ramp: rampFrom([0x22180f, 0x4a3522, 0x6e5538, 0x947a58], 6), edge: rampFrom([0x160e08, 0x3a2614, 0x5e4026], 4), pat: 'courses', cell: [22, 9], deco: 0x4a6a2a },
  { ramp: rampFrom([0x0e2214, 0x24482a, 0x3e6e3c, 0x6a9a5a], 6), edge: rampFrom([0x061008, 0x123018, 0x2a5a2a], 4), pat: 'clumps', cell: [10, 8], deco: 0x8ac04a },
  { ramp: rampFrom([0x3a4a62, 0x7088a8, 0xa8c0d8, 0xe6f0fa], 6), edge: rampFrom([0x1a2438, 0x2e3e5a, 0x50688a], 4), pat: 'cells', cell: [26, 20], deco: 0xffffff },
  { ramp: rampFrom([0x3a2a18, 0x7a5a2a, 0xb08a48, 0xdcc088], 6), edge: rampFrom([0x2a0c0c, 0x5a1a1a, 0x8a2a2a], 4), pat: 'tiles', cell: [16, 16], deco: 0xd0a040 },
  { ramp: rampFrom([0x100a12, 0x2a1a2a, 0x4a2e40, 0x6a4a5a], 6), edge: rampFrom([0x060206, 0x1a0a14, 0x3a0e1e], 4), pat: 'cells', cell: [18, 14], deco: 0xa01e3a },
];
/** 스테이지 조명: 마을 해질녘 · 대숲 · 눈 · 황도 정오 · 마왕성 밤 */
const MOODS = [
  { amb: [0.55, 0.45, 0.4], sun: 0.55, sunC: [1.0, 0.75, 0.5], sky: [0.12, 0.06, 0.04] },
  { amb: [0.38, 0.5, 0.4], sun: 0.45, sunC: [0.8, 1.0, 0.75], sky: [0.02, 0.06, 0.03] },
  { amb: [0.55, 0.6, 0.72], sun: 0.5, sunC: [0.85, 0.92, 1.0], sky: [0.1, 0.12, 0.18] },
  { amb: [0.6, 0.55, 0.45], sun: 0.65, sunC: [1.0, 0.92, 0.7], sky: [0.12, 0.1, 0.05] },
  { amb: [0.3, 0.2, 0.28], sun: 0.25, sunC: [0.9, 0.4, 0.5], sky: [0.06, 0.01, 0.03] },
];
const ramps = [RAMP.skin, RAMP.coat, RAMP.band, RAMP.steel, RAMP.hair, RAMP.grunt, RAMP.archer, RAMP.brute, RAMP.caster, RAMP.dummy, RAMP.swarm, ...RAMP.boss, RAMP.white,
  ...FLOORS.flatMap((f) => [f.ramp, f.edge]), ...ELEMS.map((e) => e.ramp), RAMP.gold, RAMP.leather, [0xffe06a, 0xff5060, 0x9ae6ff, 0xc6f064, 0xc09aff], RAMP.ink];
const SOUL = 0x7ae8ff;
const swordColors = [...FORMS.flatMap((t) => [t.game.blade, t.game.edge, t.game.guard, t.game.trail, t.game.glow, t.game.runes]), ...DYES.flatMap((d) => [d.b, d.e, d.trail])].filter(Boolean);
registerPalette('sword', buildPalette({ ramps, colors: [...FLOORS.map((f) => f.deco), ...swordColors, SOUL] }));

export const ambFor = (stage) => MOODS[(stage - 1) % MOODS.length].amb;

export function envFor(stage) {
  const m = MOODS[(stage - 1) % MOODS.length];
  return {
    palette: 'sword',
    sky: { top: m.sky, bottom: m.sky },
    ambient: { near: m.amb, far: m.amb },
    sun: { dir: [0.35, 0.9], intensity: m.sun, color: m.sunC },
    fog: { near: [0, 0, 0], far: [0, 0, 0], start: 2 },
    bloom: { halo: 0.35 },
    lights: { dither: 0.02 },
  };
}

/** 스테이지 바닥 굽기: 아레나 안은 무늬 있는 바닥, 테두리는 어두운 돌, 군데군데 바위·풀 덩이 */
export function bakeStage(stage, seed = 7) {
  const F = FLOORS[(stage - 1) % FLOORS.length];
  return bakeScene({
    seed: seed + stage * 101, view: [W, H], size: [W, H],
    layers: [{ name: 'floor', z: Z.WALL, parallax: 0.999 }],
    stages: [{ name: 'arena', paint(ctx) {
      const L = ctx.layers.floor, rng = ctx.rng;
      paintSurface(L, shapeRect(0, 0, W, H), formFlat(), { ramp: F.edge, body: 1, pattern: patternOf('courses', { cell: [14, 7], seed: stage }), wear: 0.3, occ: 0 }, { z: Z.WALL });
      const A = ARENA;
      paintSurface(L, shapeRect(A.x0, A.y0, A.x1 - A.x0, A.y1 - A.y0), formFlat(),
        { ramp: F.ramp, body: 3, pattern: patternOf(F.pat, { cell: F.cell, seed: stage * 7 }), wear: 0.25, vary: 0.35, occ: 0 }, { z: Z.WALL - 0.01, ztest: false });
      // 아레나 가장자리 턱
      paintSurface(L, shapeRect(A.x0, A.y0, A.x1 - A.x0, 2), formFlat(), { ramp: F.edge, body: 2, occ: 0 }, { z: Z.WALL - 0.02, ztest: false });
      // 바위·풀 덩이 (같은 모양 반복 없이 시드로 크기·위치가 다 다르다)
      for (let i = 0; i < 16; i++) {
        const x = rng.range(A.x0 + 8, A.x1 - 8), y = rng.range(A.y0 + 8, A.y1 - 8), rx = rng.range(3, 7), ry = rx * rng.range(0.55, 0.8);
        const sh = shapeBlob(Math.round(x), Math.round(y), rx, ry, { seed: i + stage * 31 });
        paintSurface(L, sh, formRelief({ shape: sh, round: 3, depth: 2, seed: i }), { ramp: F.ramp, body: 1 + (i % 2), occ: 0, wear: 0.2 }, { z: Z.WALL - 0.03, ztest: false });
      }
      for (let i = 0; i < 40; i++) {
        const x = Math.round(rng.range(A.x0 + 4, A.x1 - 4)), y = Math.round(rng.range(A.y0 + 4, A.y1 - 4));
        L.brush({ z: Z.WALL - 0.03, occ: 0, ztest: false }).rect(x, y, 2, 1, F.ramp[4 + (i % 2)]);
      }
    } }],
  });
}

// ---- 캐릭터 ----------------------------------------------------------------------------------------------------
const ST_BODY = { z: Z.ACTOR, occ: 0, emis: 0, emisGI: null, outline: 0x06060c, shade: 'round' };
const ST_FLAT = { z: Z.ACTOR - 0.01, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' };
const ST_SPR = { z: Z.ACTOR, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' };
const ST_GLINT = { z: Z.ACTOR - 0.02, occ: 0, emis: 160, emisGI: 0, outline: null, shade: 'flat' };

export function rampForEnemy(e) {
  if (e.boss) return RAMP.boss[(e.stage - 1) % RAMP.boss.length];
  return RAMP[e.type.startsWith('dummy') ? 'dummy' : e.type] ?? RAMP.grunt;
}

function shadow(r, x, y, rx) { r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: Z.ACTOR + 0.01 }); r.fx.ellipse(x, y, rx, rx * 0.4, 0x06060c, 0.45); }

/** 지금 검의 색: 모양(FORMS) 기본색 → 도색(DYES) → 스킬 속성이 깃들면 날·빛·궤적이 그 속성 색 */
function swordLook(g) {
  const sw = g.sword, T = FORMS[sw.form].game, D = dyeOf(sw.dye), inf = g.infuse;
  const look = { T, blade: D.b ?? T.blade, edge: D.e ?? T.edge, glow: T.glow, trail: D.trail ?? T.trail, el: null, n: 0 };
  if (T.rainbow) look.blade = ELEMS[Math.floor(g.t * 6) % 10].ramp[2];
  if (sw.elemSword != null) { const R = ELEMS[sw.elemSword].ramp; look.el = sw.elemSword; look.n = 2; look.core = R[4]; return look; }
  if (inf) { const R = ELEMS[inf.main].ramp; look.el = inf.main; look.n = inf.count; look.edge = R[3]; look.glow = R[2]; look.trail = R[3]; look.core = R[4]; }
  return look;
}
/** 손에 든 검. 모양마다 길이·폭·코등이·빛이 다르고, 고른 스킬의 속성이 날에 깃든다 */
function sword(r, g, hx, hy, a, len, glow, behind = false) {
  const b = r.batch, sw = g.sword, L = swordLook(g), T = L.T;
  len = len * (T.len / 11);
  // 위에서 비스듬히 내려다보는 시점: 위아래로 향한 검은 조금 짧아 보인다
  const ca = Math.cos(a), sa = Math.sin(a) * 0.8, nx = -Math.sin(a), ny = ca;
  const dz = behind ? 0.05 : 0;
  const tx = hx + ca * len, ty = hy + sa * len;
  // 손잡이(뒤로 짧게)
  b.style({ ...ST_FLAT, z: Z.ACTOR - 0.03 + dz });
  b.line(hx, hy, hx - ca * 3, hy - sa * 3, 1, RAMP.leather[1]);
  // 검신 + 날 하이라이트
  // 검신: 칼끝으로 갈수록 가늘어진다 (밑동 굵게 → 중간 → 1px 칼끝), 날 쪽 한 줄은 밝게
  b.style(glow && !behind ? ST_GLINT : { ...ST_FLAT, z: Z.ACTOR - 0.02 + dz });
  const bc = glow && L.el == null ? L.edge : L.blade, mx = hx + ca * len * 0.68, my = hy + sa * len * 0.68, m2x = hx + ca * len * 0.88, m2y = hy + sa * len * 0.88;
  b.line(hx + ca * 2, hy + sa * 2, mx, my, T.w, bc);
  b.line(mx, my, m2x, m2y, Math.max(1, T.w - 1), bc);
  b.line(m2x, m2y, tx, ty, 1, L.edge);
  if (T.w >= 2) b.line(hx + ca * 3 - nx * (T.w >= 3 ? 1 : 0.5), hy + sa * 3 - ny * (T.w >= 3 ? 1 : 0.5), mx - nx * 0.5, my - ny * 0.5, 1, L.edge);
  // 칼날을 따라 흐르는 반짝임
  if (!behind) { const q = ((g.t * 0.7) % 1.6) * len; if (q < len) { r.fx.style({ blend: 'add', lit: false, gain: 1.3, z: 0 }); r.fx.pixel(Math.round(hx + ca * q), Math.round(hy + sa * q), 0xffffff, 0.7); } }
  // 룬·균열 (흑요 대검, 악검)
  if (T.runes && !behind) { r.fx.style({ blend: 'add', lit: false, gain: 1.4, z: 0 }); for (let i = 4; i < len - 2; i += 3) r.fx.pixel(Math.round(hx + ca * i), Math.round(hy + sa * i), T.runes, 0.6 + 0.4 * Math.sin(g.t * 6 + i)); }
  // 코등이
  b.style({ ...ST_FLAT, z: Z.ACTOR - 0.03 + dz });
  const gw = T.gw * 0.7;
  b.line(hx + ca * 1.5 - nx * gw, hy + sa * 1.5 - ny * gw, hx + ca * 1.5 + nx * gw, hy + sa * 1.5 + ny * gw, sw.tier >= 3 ? 2 : 1, T.guard);
  b.line(hx - ca * 3.5, hy - sa * 3.5, hx - ca * 4.5, hy - sa * 4.5, 2, T.guard); // 폼멜
  const at = (q) => [hx + ca * q, hy + sa * q + 6];
  // 빛나는 검 (청강검부터, 또는 속성이 깃들면)
  if (L.glow) {
    r.fx.style({ blend: 'add', lit: false, gain: 1.2, z: 0 });
    r.fx.glow(hx + ca * len * 0.6, hy + sa * len * 0.6, 4 + sw.tier + L.n, L.glow, glow ? 0.45 : 0.2 + 0.05 * L.n + 0.08 * Math.sin(g.t * 4));
  }
  const rnd = Math.random;
  if (sw.form === 4 || sw.form === 5) { if (rnd() < (sw.form === 5 ? 0.35 : 0.15)) { const [x, y] = at(rnd() * len); part(g, x, y, { vx: (rnd() - 0.5) * 10, vy: -14 - rnd() * 10, life: 0.5, c: sw.form === 5 ? 0xffffff : T.glow, shape: sw.form === 5 ? 'star' : 'px' }); } }
  if (sw.form === 7 && rnd() < 0.12) { const [x, y] = at(len * (0.4 + rnd() * 0.6)); part(g, x, y, { vx: 0, vy: 10, g: 220, life: 0.45, c: 0xc01830, shape: 'drop', drag: 1 }); } // 피가 떨어진다
  if (sw.form === 8 && rnd() < 0.3) { const [x, y] = at(rnd() * len); part(g, x, y, { vx: (rnd() - 0.5) * 8, vy: -10 - rnd() * 8, life: 0.7, c: 0x2a0e3a, shape: 'smoke', s: 2 + rnd() * 2, drag: 0.97 }); }   // 검은 불꽃 연기
  // 히든 검 고유 연출
  const hk = FORMS[sw.form].hidden;
  if (hk === 'void' && rnd() < 0.3) { const [x, y] = at(rnd() * len); part(g, x, y, { vx: (rnd() - 0.5) * 20, vy: (rnd() - 0.5) * 20, life: 0.3, ramp: ELEMS[9].ramp, shape: 'glitch', s: 2 }); }
  if (hk === 'blood') { if (rnd() < 0.15) { const [x, y] = at(len * (0.4 + rnd() * 0.6)); part(g, x, y, { vx: 0, vy: 10, g: 220, life: 0.45, c: 0xe62a44, shape: 'drop', drag: 1 }); }
    const p = g.player; if (p.hp < p.maxHp * 0.3) { r.fx.style({ blend: 'add', lit: false, gain: 1.2, z: 0 }); r.fx.ring(p.x, p.y - 6, 10 + Math.sin(g.t * 10) * 1.5, 1, 0xff3048, 0.6); } }
  if (hk === 'first' && rnd() < 0.3) { const [x, y] = at(rnd() * len); part(g, x, y, { vx: (rnd() - 0.5) * 12, vy: -12 - rnd() * 10, life: 0.6, c: rnd() < 0.5 ? 0xffe06a : 0xffffff, shape: 'star', s: 1.5 }); }
  if (hk === 'nameless' && rnd() < 0.12) { const [x, y] = at(rnd() * len); part(g, x, y, { vx: 0, vy: -8, life: 0.8, c: 0xffffff, shape: 'px' }); }
  if (hk === 'manggeom' && rnd() < 0.3) { const [x, y] = at(rnd() * len); trail(g, Math.floor(rnd() * 10), x, y, 1, 1); }
  // 스킬 속성이 깃든 검: 그 속성의 불씨·서리·번개 조각이 날을 따라 피어오른다 (같은 속성 스킬이 많을수록 많이)
  if (L.el != null && rnd() < 0.18 + 0.12 * L.n) { const [x, y] = at(len * (0.3 + rnd() * 0.7)); trail(g, L.el, x, y, 1, 1); }
  if (g.infuse && g.infuse.elems.length > 1 && rnd() < 0.12) { const el = g.infuse.elems[Math.floor(rnd() * g.infuse.elems.length)]; const [x, y] = at(len * rnd()); trail(g, el, x, y, 1, 1); }
}
const trailOf = (g) => swordLook(g).trail;

/** 베기 잔상: 검끝(a1) 쪽이 가장 두껍고 꼬리(a0)로 갈수록 가늘고 흐려지는 초승달. 시점에 맞춰 세로를 0.8로 눌렀다 */
function smear(fx, x, y, rad, a0, a1, w, c, alpha, n = 9) {
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, aa = a0 + (a1 - a0) * t0, ab = a0 + (a1 - a0) * t1;
    const w0 = w * Math.pow(t0, 1.4) + 0.3, w1 = w * Math.pow(t1, 1.4) + 0.3;
    fx.band(x + Math.cos(aa) * rad, y + Math.sin(aa) * rad * 0.8, x + Math.cos(ab) * rad, y + Math.sin(ab) * rad * 0.8, w0, w1, c, alpha * (0.35 + 0.65 * t1));
  }
}
function arcBand(fx, x, y, rad, a0, a1, w, c, alpha, n = 10) {
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, aa = a0 + (a1 - a0) * t0, ab = a0 + (a1 - a0) * t1;
    const w0 = w * Math.sin(Math.PI * t0) + 0.5, w1 = w * Math.sin(Math.PI * t1) + 0.5;
    fx.band(x + Math.cos(aa) * rad, y + Math.sin(aa) * rad, x + Math.cos(ab) * rad, y + Math.sin(ab) * rad, w0, w1, c, alpha);
  }
}

export const PAL_PLAYER = { h: RAMP.hair[1], b: RAMP.band[2], r: RAMP.band[1], s: RAMP.skin[2], e: 0x06060c, w: RAMP.white[3], c: RAMP.coat[2], d: RAMP.coat[1],
  y: RAMP.gold[1], l: RAMP.coat[0], p: RAMP.white[1], k: RAMP.ink[1], m: RAMP.steel[2] };
function spriteOf(e) { return SPRITES[e.type.startsWith('dummy') ? 'dummy' : e.type] ?? (e.boss ? SPRITES.mid : SPRITES.grunt); }
export function palOf(e) {
  if (e._pal) return e._pal;
  const R = e.ramp, t = e.type, evil = e.boss || t === 'brute' || t === 'swarm', dummy = t.startsWith('dummy');
  e._pal = { c: R[2], d: R[1], l: R[0], p: R[0], k: RAMP.ink[1], h: R[1], r: RAMP.band[2], s: dummy ? R[3] : RAMP.skin[2], e: evil ? 0xff5060 : 0x06060c,
    m: RAMP.steel[2], y: RAMP.leather[1], w: RAMP.white[3], t: RAMP.dummy[2] };
  const P = e._pal;
  if (t === 'grunt') P.h = RAMP.hair[1];
  if (t === 'archer') { P.h = R[1]; P.w = RAMP.white[2]; }
  if (t === 'caster') { P.h = R[1]; P.r = R[3]; P.w = RAMP.gold[2]; P.y = RAMP.gold[1]; }
  if (t === 'brute') { P.l = RAMP.ink[2]; P.p = RAMP.leather[0]; }
  if (t === 'swarm') P.m = R[3];
  if (t === 'mid') { P.r = RAMP.band[1]; P.y = RAMP.gold[1]; P.l = R[0]; P.p = RAMP.ink[2]; }
  if (t === 'lord') { P.h = R[0]; P.l = RAMP.ink[2]; P.y = RAMP.gold[1]; P.m = RAMP.steel[1]; P.n = RAMP.white[2]; P.r = RAMP.band[1]; P.p = RAMP.ink[2]; }
  return e._pal;
}
/** 적이 쓰러질 때: 스프라이트가 픽셀 단위로 흩어진다 */
export function disintegrate(g, e) {
  const S = spriteOf(e).idle, sc = 1;
  for (const [x, y, c] of spritePixels(S, e.x, e.y + 1, sc, Math.cos(e.face) < 0, palOf(e))) {
    if (!e.boss && Math.random() < 0.35) continue;
    const a = Math.atan2(y - (e.y - S.h / 2), x - e.x) + (Math.random() - 0.5), v = 20 + Math.random() * (e.boss ? 120 : 70);
    part(g, x, y + 6, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, g: 140, drag: 0.95, life: 0.5 + Math.random() * 0.6, c, shape: 'px', s: sc });
  }
}

// ---- 휘두르기 모션 ---------------------------------------------------------------------------------------------
// 한 번 베기 = 예비 동작(살짝 뒤로 젖힘) → 빠른 베기(ease-out) → 지나쳐 멈춤 → 짧은 회수(다시 들고 있는 자세로).
// 손은 어깨를 축으로 호를 그리며 움직이고, 몸은 베는 쪽으로 반 걸음 실린다. 판정은 sim이 하므로 모양만 바뀐다.
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerpA = (a, b, t) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * t; };
const RECOVER = 0.16, WIND = 0.2, OVER = 0.18;
/** 들고 있을 때: 바라보는 쪽 아래로 검끝을 내리고 걸음에 맞춰 흔들린다 */
function idleAngle(p) { const side = Math.cos(p.face) >= 0 ? 1 : -1; return p.face + 0.75 * side + (p.moving ? Math.sin(p.walk * 1.6) * 0.12 : 0); }
function swordPose(g, p) {
  const sh = { x: p.x, y: p.y - 9 }; // 어깨
  if (p.swingT > 0) {
    const k = 1 - p.swingT / p.swingDur, dir = p.swingIdx % 2 ? 1 : -1;
    if (p.thrust) {
      // 찌르기: 손을 당겼다가(0~25%) 한 번에 내지른다
      const pull = k < 0.25 ? k / 0.25 : 1, out = k < 0.25 ? 0 : easeOut((k - 0.25) / 0.75);
      const d = 4 - 3 * pull + 9 * out, a = p.swingAng;
      p._pose = { a, end: a, dir };
      return { a, hx: sh.x + Math.cos(a) * d, hy: sh.y + Math.sin(a) * d * 0.8, len: 12 + out * 3, lean: -1 * pull * (1 - out) + 3 * out, k, dir, fast: out > 0 && out < 0.9 };
    }
    const a0 = p.swingAng - p.swingArc * dir - WIND * dir, a1 = p.swingAng + p.swingArc * dir + OVER * dir;
    let a, fast = false;
    if (k < 0.16) a = lerpA(p.swingAng - p.swingArc * dir, a0, Math.sin((k / 0.16) * Math.PI / 2));   // 예비 동작
    else { const v = easeOut((k - 0.16) / 0.84); a = lerpA(a0, a1, v); fast = v < 0.85; }               // 베기 + 지나침
    p._pose = { a, end: a1, dir };
    const rr = 4 + Math.sin(Math.min(1, k * 1.2) * Math.PI) * 2; // 팔을 뻗는 정도
    return { a, hx: sh.x + Math.cos(a) * rr, hy: sh.y + Math.sin(a) * rr * 0.75, len: 13, lean: Math.sin(k * Math.PI) * 2, k, dir, fast };
  }
  // 회수: 마지막 각도에서 들고 있는 자세로 부드럽게
  if (p._pose && p._endT == null) p._endT = g.t;
  const ia = idleAngle(p);
  let a = ia, len = 11;
  if (p._pose) {
    const t = (g.t - p._endT) / RECOVER;
    if (t >= 1) { p._pose = null; p._endT = null; } else { a = lerpA(p._pose.end, ia, easeInOut(Math.max(0, t))); len = 13 - 2 * t; }
  }
  const hand = 3 + (p.moving ? Math.sin(p.walk * 1.6) * 0.6 : 0);
  return { a, hx: sh.x + Math.cos(p.face) * hand, hy: sh.y + Math.sin(p.face) * 2 + 1, len, lean: 0, k: 0, dir: 1, fast: false, idle: !p._pose };
}

export function drawPlayer(r, g) {
  const p = g.player, blink = p.invuln > 0 && p.hurtT <= 0 && Math.floor(g.t * 30) % 2 === 0 && p.dashT <= 0;
  if (p.swingT > 0) p._endT = null;
  const S = swordPose(g, p), swinging = p.swingT > 0;
  const lx = Math.cos(p.face) * S.lean, ly = Math.sin(p.face) * S.lean * 0.6; // 몸이 베는 쪽으로 실린다
  shadow(r, p.x + lx * 0.5, p.y, 5);
  // 검끝이 화면 위쪽(몸 뒤)을 향하면 몸보다 먼저 그려 뒤에 숨긴다
  const behind = Math.sin(S.a) < -0.35;
  const drawSword = () => sword(r, g, S.hx + lx, S.hy + ly, S.a, S.len, swinging, behind);
  if (behind) drawSword();
  if (!blink) {
    const fr = swinging ? 'atk' : p.dashT > 0 ? 'a' : p.moving ? (Math.floor(p.walk / 2) % 2 ? 'a' : 'b') : 'idle';
    // 대시 잔상
    if (p.dashT > 0) { r.fx.style({ blend: 'add', z: 0 }); for (let i = 1; i <= 3; i++) r.fx.rect(Math.round(p.x - Math.cos(p.dashAng) * i * 7) - 5, Math.round(p.y - Math.sin(p.dashAng) * i * 7) - 16, 10, 16, 0x5a7ac8, 0.25 / i); }
    drawSprite(r, SPRITES.player[fr], p.x + lx, p.y + 1 + ly - (swinging && S.k > 0.15 && S.k < 0.6 ? 1 : 0), 1, Math.cos(p.face) < 0, PAL_PLAYER, p.hurtT > 0, ST_SPR);
  }
  if (!behind) drawSword();
  if (swinging) {
    const hx = S.hx + lx, hy = S.hy + ly, a = S.a, dir = S.dir, k = S.k;
    const reach = S.len * (FORMS[g.sword.form].game.len / 11), LK = swordLook(g);
    const TC = p.buffT > 0 ? 0xffe06a : trailOf(g);
    r.fx.style({ blend: 'add', lit: false, gain: 1.2, z: 0 });
    // 검 궤적: 지나온 각도마다 검신 잔상 (빠르게 움직일 때만, 점점 흐려짐)
    const tr = (p._trail ??= []); tr.push([a, hx, hy]); if (tr.length > 6) tr.shift();
    if (S.fast) for (let i = 0; i < tr.length - 1; i++) { const [t, x0, y0] = tr[i]; r.fx.line(x0 + Math.cos(t) * 4, y0 + Math.sin(t) * 3.2, x0 + Math.cos(t) * reach, y0 + Math.sin(t) * reach * 0.8, 1, TC, 0.12 + i * 0.08); }
    if (S.fast && Math.random() < 0.6) part(g, hx + Math.cos(a) * reach, hy + Math.sin(a) * reach * 0.8 + 6, { vx: Math.cos(a + 1.57 * dir) * 40, vy: Math.sin(a + 1.57 * dir) * 40, life: 0.18, c: g.sword.tier || LK.el != null ? TC : 0xeafcff, shape: 'px', drag: 0.85 });
    if (p.thrust) { if (k > 0.25) r.fx.band(hx, hy, hx + Math.cos(a) * p.swingReach, hy + Math.sin(a) * p.swingReach * 0.8, 4, 0.5, 0xeafcff, 0.7 * (1 - k)); }
    else if (k > 0.16) {
      // 베기 잔상(스미어): 지나온 호 중 최근 부분만, 속도가 빠를수록 길고 진하게
      const from = lerpA(a, p.swingAng - p.swingArc * dir - WIND * dir, Math.min(1, 0.35 + (1 - k)));
      const al = 1 - Math.max(0, (k - 0.55) / 0.45);
      const cx = S.hx + lx - Math.cos(a) * 4, cy = S.hy + ly - Math.sin(a) * 3, R0 = reach + 3;
      if (g.sword.tier >= 2 || LK.el != null) smear(r.fx, cx, cy, R0 + 1, from, a, 3 + g.sword.tier * 0.6 + LK.n * 0.4, TC, 0.45 * al);
      smear(r.fx, cx, cy, R0 - 2, from, a, 4, p.buffT > 0 ? 0xffe06a : LK.core ?? (g.sword.tier < 2 ? 0xeafcff : 0xffffff), 0.7 * al);
    }
  } else p._trail = null;
  if (p.parryWin > 0) { r.fx.style({ blend: 'add', lit: false, gain: 1, z: 0 }); r.fx.ring(p.x, p.y - 6, 14, 1, 0xffffff, p.parryWin / p.parryMax * 0.55); }
  // 플레이어 주변 빛. gi: 0 — GI에 먹이는 빛을 매 프레임 움직이면 저사양 GPU에서 렌더링이 멈춘다
  r.addLight({ x: p.x, y: p.y - 12, color: hexToLinear(0xffe0b0), intensity: 0.55, radius: 60, kind: 'glow', gi: 0 });
}

export function drawEnemy(r, g, e) {
  const R = e.ramp, s = e.boss ? 1.9 : e.type === 'brute' ? 1.45 : 1;
  shadow(r, e.x, e.y, e.r);
  const fl = e.flash > 0, S = spriteOf(e), sc = 1, top = S.idle.h + 1;
  const fr = e.moving ? (Math.floor(e.t * 8) % 2 ? 'a' : 'b') : e.tele > 0 ? 'a' : 'idle';
  drawSprite(r, S[fr], e.x, e.y + 1, sc, Math.cos(e.face) < 0, palOf(e), fl, ST_SPR);
  const hx = e.x + Math.cos(e.face) * 3 * s, hy = e.y - Math.round(S.idle.h * 0.5) + Math.sin(e.face) * 2 * s;
  const b = r.batch, tele = e.tele > 0, late = tele && e.tele < 0.22;
  // 무기
  b.style(late ? ST_GLINT : { ...ST_FLAT, z: Z.ACTOR - 0.02 });
  if (e.type === 'archer' || e.type === 'dummyArcher') {
    const a = e.face; b.line(hx + Math.cos(a + 1.2) * 4, hy + Math.sin(a + 1.2) * 4, hx + Math.cos(a) * 3, hy + Math.sin(a) * 3, 1, RAMP.grunt[1]);
    b.line(hx + Math.cos(a) * 3, hy + Math.sin(a) * 3, hx + Math.cos(a - 1.2) * 4, hy + Math.sin(a - 1.2) * 4, 1, RAMP.grunt[1]);
  } else if (e.type === 'caster') {
    b.line(hx, hy + 4, hx, hy - 7, 1, RAMP.grunt[1]);
    r.fx.style({ blend: 'add', lit: false, gain: 1.4, z: 0 }); r.fx.glow(hx, hy - 8, 4, R[3], 0.8);
  } else if (e.type === 'swarm') {
    // 떼거리 졸개는 맨몸: 눈만 붉게 빛난다
  } else {
    const raise = tele ? -1.4 * (1 - e.tele / e.teleMax) : 0.5, len = (e.boss ? 12 : e.type === 'brute' ? 10 : 8) * (e.boss ? 1.3 : 1);
    const a = e.face + raise * (Math.cos(e.face) >= 0 ? 1 : -1);
    b.line(hx, hy, hx + Math.cos(a) * len, hy + Math.sin(a) * len, e.boss || e.type === 'brute' ? 2 : 1, late ? 0xffffff : RAMP.steel[2]);
  }
  // 예고: 공격 직전(마지막 0.22초)에 흰 ! — 이때 평타를 누르면 패링/튕겨내기
  if (tele) {
    const k = 1 - e.tele / e.teleMax;
    // 바닥 경고: 곧 올 공격의 범위(부채꼴·돌진 길)를 붉게 깔고, 차오르면 터진다
    const ni = e.plan ? e.plan.findIndex((st) => st && (st.range || st.dist)) : -1, nx = ni >= 0 ? e.plan[ni] : null;
    if (nx) {
      const lunge = e.plan.slice(0, ni).reduce((acc, st) => acc + (st.ldist ?? 0), 0);
      r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: Z.ACTOR + 0.01 });
      const al = 0.1 + k * 0.16, c = late ? 0xffffff : 0xff3048;
      if (nx.range) {
        const arc = Math.min(nx.arc, Math.PI), R0 = nx.range + lunge, n = Math.max(4, Math.round(arc * 6));
        for (let i = 0; i < n; i++) {
          const a0 = e.face - arc + (2 * arc * i) / n, a1 = e.face - arc + (2 * arc * (i + 1)) / n;
          r.fx.tri(e.x, e.y, e.x + Math.cos(a0) * R0, e.y + Math.sin(a0) * R0, e.x + Math.cos(a1) * R0, e.y + Math.sin(a1) * R0, 0xff3048, al);
          r.fx.tri(e.x, e.y, e.x + Math.cos(a0) * R0 * k, e.y + Math.sin(a0) * R0 * k, e.x + Math.cos(a1) * R0 * k, e.y + Math.sin(a1) * R0 * k, c, al * 0.9);
        }
      } else {
        const L = nx.dist, ca = Math.cos(e.face), sa = Math.sin(e.face);
        r.fx.band(e.x, e.y, e.x + ca * L, e.y + sa * L, e.r * 2, e.r * 2, 0xff3048, al);
        r.fx.band(e.x, e.y, e.x + ca * L * k, e.y + sa * L * k, e.r * 2, e.r * 2, c, al);
      }
    }
    r.fx.style({ blend: 'add', lit: false, gain: 1, z: 0 });
    r.fx.ring(e.x, e.y - 6 * s, e.r + 4 + (1 - k) * 8, 1, late ? 0xffffff : 0xff5060, 0.35 + k * 0.4);
    if (late) { r.fx.star(e.x, e.y - top - 4, 5, 0xffffff, 1, 1); r.addLight({ x: e.x, y: e.y - top, color: hexToLinear(0xffffff), intensity: 0.8, radius: 30, kind: 'glow', gi: 0 }); }
  }
  if (e.stagger > 0 || e.stun > 0) { r.fx.style({ blend: 'add', lit: false, gain: 1, z: 0 }); for (let i = 0; i < 3; i++) { const a = g.t * 6 + (i / 3) * TAU; r.fx.star(e.x + Math.cos(a) * 6 * s, e.y - top - 2 + Math.sin(a) * 2, 2, 0xffe06a, 0.9, 1); } }
  if (e.groggy > 0) { r.fx.style({ blend: 'add', lit: false, gain: 1, z: 0 }); r.fx.ring(e.x, e.y - 8 * s, e.r + 6, 1, 0xffe06a, 0.6); }
  if (e.burn > 0 && Math.random() < 0.4) g.parts.push({ x: e.x + (Math.random() - 0.5) * 8, y: e.y - 8 * s, vx: 0, vy: -20, life: 0.4, max: 0.4, c: ELEMS[0].ramp[3], s: 1 });
  if (e.poison > 0 && Math.random() < 0.25) g.parts.push({ x: e.x + (Math.random() - 0.5) * 8, y: e.y - 6 * s, vx: 0, vy: -12, life: 0.5, max: 0.5, c: ELEMS[5].ramp[3], s: 1 });
  if (e.slow > 0) { r.fx.style({ blend: 'add', lit: false, gain: 1, z: 0 }); r.fx.ring(e.x, e.y, e.r + 1, 1, ELEMS[1].ramp[3], 0.5, 0.4); }
  // 작은 체력바 (보스는 화면 위 HUD)
  if (!e.boss && e.hp < e.maxHp && !e.type.startsWith('dummy')) {
    r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: 0 });
    r.fx.rect(e.x - 6, e.y - top - 3, 12, 2, 0x06060c, 0.8); r.fx.rect(e.x - 6, e.y - top - 3, 12 * Math.max(0, e.hp / e.maxHp), 2, 0xff5060, 0.95);
  }
}

// ---- 탄, 스킬 이펙트 --------------------------------------------------------------------------------------------
export function drawProjs(r, g) {
  const fx = r.fx;
  for (const b of g.projs) {
    const a = Math.atan2(b.vy, b.vx);
    if (b.kind === 'crescent') {
      const E = ELEMS[b.elem].ramp;
      fx.style({ blend: 'add', lit: false, gain: 1.5, z: 0 });
      arcBand(fx, b.x - Math.cos(a) * b.r * 0.6, b.y - 6 - Math.sin(a) * b.r * 0.6, b.r, a - 1.2, a + 1.2, 4, E[2], 0.85, 8);
      arcBand(fx, b.x - Math.cos(a) * b.r * 0.6, b.y - 6 - Math.sin(a) * b.r * 0.6, b.r, a - 0.8, a + 0.8, 2, E[4], 0.9, 6);
      r.addLight({ x: b.x, y: b.y - 6, color: hexToLinear(E[3]), intensity: 0.9, radius: 40, kind: 'glow', gi: 0 });
      trail(g, b.elem, b.x, b.y, 2, b.r * 0.6);
    } else if (b.kind === 'swave') {
      // 강화한 검이 날리는 검기: 검 색 초승달
      const c = b.elem != null ? ELEMS[b.elem].ramp[3] : trailOf(g), k = Math.max(0, b.life / 0.42);
      fx.style({ blend: 'add', lit: false, gain: 1.5, z: 0 });
      arcBand(fx, b.x - Math.cos(a) * b.r * 0.6, b.y - 6 - Math.sin(a) * b.r * 0.6, b.r, a - 1.1, a + 1.1, 3, c, 0.8 * Math.min(1, k * 2), 7);
      arcBand(fx, b.x - Math.cos(a) * b.r * 0.6, b.y - 6 - Math.sin(a) * b.r * 0.6, b.r, a - 0.7, a + 0.7, 1.5, 0xffffff, 0.9 * Math.min(1, k * 2), 5);
      if (Math.random() < 0.5) part(g, b.x, b.y, { vx: -b.vx * 0.1, vy: -b.vy * 0.1, life: 0.2, c, shape: 'px' });
      r.addLight({ x: b.x, y: b.y - 6, color: hexToLinear(c), intensity: 0.7, radius: 30, kind: 'glow', gi: 0 });
    } else if (b.kind === 'arrow') {
      const c = b.reflected ? 0x9ae6ff : RAMP.steel[3];
      fx.style({ blend: 'alpha', lit: false, gain: 1, z: 0 });
      fx.line(b.x - Math.cos(a) * 5, b.y - 6 - Math.sin(a) * 5, b.x, b.y - 6, 1, RAMP.grunt[2], 1);
      fx.style({ blend: 'add', lit: false, gain: 1.3, z: 0 });
      fx.pixel(Math.round(b.x), Math.round(b.y - 6), c, 1); fx.glow(b.x, b.y - 6, 3, c, 0.5);
    } else {
      const c = b.reflected ? 0x9ae6ff : b.ramp ? b.ramp[3] : 0xff5060;
      fx.style({ blend: 'add', lit: false, gain: 1.4, z: 0 });
      fx.glow(b.x, b.y - 6, b.r + 3, c, 0.7); fx.circle(b.x, b.y - 6, b.r - 0.5, b.reflected ? 0xffffff : c, 1);
      if (g.projs.length < 40) r.addLight({ x: b.x, y: b.y - 6, color: hexToLinear(c), intensity: 0.5, radius: 22, kind: 'glow', gi: 0 });
    }
  }
}

/** 스테이지 날씨: 1 마을 반딧불 · 2 대숲 댓잎 · 3 눈 · 4 황금 먼지 · 5 마왕성 불티 */
function weather(g) {
  if (g.state !== 'play' || g.hidden || g.lab) return;
  const st = g.stage, rnd = Math.random, X = rnd() * W;
  if (st === 1 && rnd() < 0.12) part(g, X, ARENA.y0 + rnd() * (ARENA.y1 - ARENA.y0), { vx: (rnd() - 0.5) * 8, vy: -4 - rnd() * 6, curl: (rnd() - 0.5) * 2, life: 2.5, c: 0xffe06a, shape: 'px', drag: 1, flick: true });
  if (st === 2 && rnd() < 0.18) part(g, X, -4, { vx: 14 + rnd() * 10, vy: 22 + rnd() * 10, curl: (rnd() - 0.5) * 1.5, spin: 3, s: 3, life: 6, c: 0x8ac04a, shape: 'shard', drag: 1 });
  if (st === 3 && rnd() < 0.6) part(g, X - 20, -4, { vx: 10 + rnd() * 6, vy: 18 + rnd() * 16, life: 8, c: rnd() < 0.3 ? 0xffffff : 0xc6e6ff, shape: 'px', s: rnd() < 0.2 ? 2 : 1, drag: 1 });
  if (st === 4 && rnd() < 0.15) part(g, X, ARENA.y0 + rnd() * (ARENA.y1 - ARENA.y0), { vx: 6 + rnd() * 6, vy: -3 - rnd() * 4, life: 3, c: 0xffe08a, shape: rnd() < 0.3 ? 'star' : 'px', s: 1, drag: 1, flick: true });
  if (st === 5 && rnd() < 0.35) part(g, X, H + 4, { vx: (rnd() - 0.5) * 10, vy: -16 - rnd() * 20, curl: (rnd() - 0.5) * 1.2, life: 6, c: rnd() < 0.5 ? 0xff4a6a : 0xff7a5a, shape: rnd() < 0.3 ? 'ember' : 'px', drag: 1 });
}

export function drawFx(r, g) {
  const fx = r.fx;
  weather(g);
  for (const f of g.fx) {
    if (f.t < 0) continue;
    const k = f.t / f.life, E = f.elem != null ? ELEMS[f.elem].ramp : RAMP.white;
    fx.style({ blend: 'add', lit: false, gain: 1.4, z: 0 });
    switch (f.kind) {
      case 'eslash': { const c = f.ramp ? f.ramp[3] : 0xff5060; arcBand(fx, f.x, f.y - 6, f.range * 0.8, f.a - f.arc, f.a + f.arc, 3, c, 0.6 * (1 - k)); break; }
      case 'parry': fx.star(f.x, f.y - 6, 6 + k * 14, 0xffffff, 1 - k, 1); fx.ring(f.x, f.y - 6, 4 + k * 20, 2, 0xffe06a, 1 - k);
        r.addLight({ x: f.x, y: f.y - 6, color: hexToLinear(0xfff4c6), intensity: 2 * (1 - k), radius: 90, kind: 'glow', gi: 0 }); break;
      case 'deflect': fx.ring(f.x, f.y - 6, 3 + k * 12, 1, 0x9ae6ff, 1 - k); break;
      case 'spawn': fx.ring(f.x, f.y, (f.big ? 16 : 8) * (1 - k) + 2, 1, 0xff5060, 0.8); fx.glow(f.x, f.y, f.big ? 14 : 8, 0xa01e3a, 0.5 * (1 - k)); break;
      case 'spin': for (let i = 0; i < 2; i++) { const a = f.t * 26 + i * 3.1 + 2.4; trail(g, f.elem, f.x + Math.cos(a) * f.rad, f.y + Math.sin(a) * f.rad, 1, 2); }
        for (let i = 0; i < 3; i++) arcBand(fx, f.x, f.y - 6, f.rad * (0.6 + i * 0.2), f.t * 26 + i * 2, f.t * 26 + i * 2 + 2.4, 3, E[2 + (i % 3)], 0.75 * (1 - k * 0.5));
        r.addLight({ x: f.x, y: f.y - 6, color: hexToLinear(E[3]), intensity: 1.4, radius: f.rad * 1.6, kind: 'glow', gi: 0 }); break;
      case 'line': fx.band(f.x, f.y - 6, f.x2, f.y2 - 6, f.w * (1 - k) + 1, f.w * (1 - k) + 1, E[3], 0.9 * (1 - k)); fx.band(f.x, f.y - 6, f.x2, f.y2 - 6, 1, 1, E[4], 1 - k); break;
      case 'pillar': {
        const drop = Math.min(1, f.t / f.hitAt), sx = f.x, sy = f.y - 6;
        if (drop < 1) { const top = sy - 60 * (1 - drop); if (Math.random() < 0.6) trail(g, f.elem, sx, top + 6, 1, 1); fx.band(sx, top - 14, sx, top, 1, f.small ? 2 : 3, E[4], 0.95); fx.ring(sx, f.y, f.rad * drop, 1, E[2], 0.5); }
        else { const q = (f.t - f.hitAt) / (f.life - f.hitAt); fx.glow(sx, f.y, f.rad * 1.4, E[3], 0.8 * (1 - q)); fx.ring(sx, f.y, f.rad * (1 + q), 2, E[4], 1 - q); fx.band(sx, sy - 12, sx, f.y, 3, 1, E[4], 1 - q);
          r.addLight({ x: sx, y: f.y, color: hexToLinear(E[3]), intensity: 1.6 * (1 - q), radius: f.small ? 30 : 50, kind: 'glow', gi: 0 }); }
        break;
      }
      case 'shield': { const a = 1 - Math.max(0, k - 0.85) / 0.15; if (Math.random() < 0.4) { const t = Math.random() * TAU; trail(g, f.elem, f.x + Math.cos(t) * 13, f.y + Math.sin(t) * 9, 1, 1); } for (let i = 0; i < 6; i++) { const t = f.t * 3 + (i / 6) * TAU; fx.band(f.x + Math.cos(t) * 13, f.y - 6 + Math.sin(t) * 9, f.x + Math.cos(t + 0.9) * 13, f.y - 6 + Math.sin(t + 0.9) * 9, 2, 2, E[3], 0.7 * a); }
        r.addLight({ x: f.x, y: f.y - 6, color: hexToLinear(E[3]), intensity: 0.8, radius: 40, kind: 'glow', gi: 0 }); break; }
      case 'orbit': for (let i = 0; i < f.n; i++) { const a = f.t * 7 + (i / f.n) * TAU, sx = f.x + Math.cos(a) * f.rad, sy = f.y - 6 + Math.sin(a) * f.rad * 0.8; if (Math.random() < 0.5) trail(g, f.elem, sx, sy + 6, 1, 1);
        fx.band(sx, sy, sx + Math.cos(a + 1.57) * 8, sy + Math.sin(a + 1.57) * 8, 2, 0.5, E[4], 0.95); fx.glow(sx, sy, 5, E[2], 0.5); }
        r.addLight({ x: f.x, y: f.y - 6, color: hexToLinear(E[3]), intensity: 0.8, radius: f.rad * 2, kind: 'glow', gi: 0 }); break;
      case 'chain': for (let i = 1; i < f.pts.length; i++) { const [x0, y0] = f.pts[i - 1], [x1, y1] = f.pts[i]; fx.band(x0, y0 - 6, x1, y1 - 6, 3 * (1 - k) + 1, 1, E[3], 1 - k); } break;
      case 'aura': fx.ring(f.x, f.y - 6, 9 + Math.sin(f.t * 12) * 1.5, 1, E[3], 0.6); if (Math.random() < 0.5) trail(g, f.elem, f.x, f.y - 2, 1, 6); break;
      case 'bolt': { let x = f.x, y = f.y - 6; const n = 5; for (let i = 1; i <= n; i++) { const t = i / n, nx = f.x + (f.x2 - f.x) * t + (i < n ? (Math.random() - 0.5) * 8 : 0), ny = f.y - 6 + (f.y2 - f.y) * t + (i < n ? (Math.random() - 0.5) * 8 : 0); fx.line(x, y, nx, ny, 1, E[4], 1 - k); x = nx; y = ny; } break; }
      case 'shadow': { const c = trailOf(g); fx.band(f.x, f.y - 6, f.x2, f.y2 - 6, 3 * (1 - k) + 0.5, 0.5, c, 0.9 * (1 - k)); fx.band(f.x2 - (f.y2 - f.y) * 0.15, f.y2 - 10, f.x2 + (f.y2 - f.y) * 0.15, f.y2 - 2, 2, 2, 0xffffff, 1 - k); break; }
      case 'ruin': { if (!f.puffed) { f.puffed = true; for (let i = 0; i < 10; i++) { const a = Math.random() * TAU; part(g, f.x, f.y, { vx: Math.cos(a) * 50, vy: Math.sin(a) * 50 - 10, life: 0.6, c: 0x2a0e3a, shape: 'smoke', s: 3, drag: 0.92 }); } }
        fx.ring(f.x, f.y - 6, 6 + k * 30, 2 * (1 - k) + 1, 0xc040ff, 1 - k); fx.glow(f.x, f.y - 6, 10 * (1 - k) + 4, 0xa040ff, 0.6 * (1 - k));
        r.addLight({ x: f.x, y: f.y - 6, color: hexToLinear(0xa040ff), intensity: 1.2 * (1 - k), radius: 50, kind: 'glow', gi: 0 }); break; }
      case 'counter': { const c = swordLook(g).glow || 0xffffff; fx.ring(f.x, f.y - 6, 10 + k * 36, 3 * (1 - k) + 1, c, 1 - k); arcBand(fx, f.x, f.y - 6, 20 + k * 22, f.t * 20, f.t * 20 + 4, 3, 0xffffff, 0.8 * (1 - k));
        r.addLight({ x: f.x, y: f.y - 6, color: hexToLinear(c), intensity: 1.6 * (1 - k), radius: 70, kind: 'glow', gi: 0 }); break; }
      case 'bossdie': fx.ring(f.x, f.y - 10, k * 140, 3, f.ramp ? f.ramp[3] : 0xffffff, 1 - k); fx.star(f.x, f.y - 10, 20 * (1 - k), 0xffffff, 1 - k, 1);
        r.addLight({ x: f.x, y: f.y - 10, color: hexToLinear(0xffffff), intensity: 3 * (1 - k), radius: 160, kind: 'glow', gi: 0 }); break;
    }
  }
  // 검혼: 하늘색 불씨가 플레이어에게 빨려 든다
  fx.style({ blend: 'add', lit: false, gain: 1.5, z: 0 });
  for (const s of g.souls) {
    const y = s.y - 2 + Math.sin(s.t * 12) * 1;
    fx.glow(s.x, y, 4, SOUL, 0.6); fx.pixel(Math.round(s.x), Math.round(y), 0xffffff, 1);
    if (Math.random() < 0.5) part(g, s.x, y + 6, { vx: -s.vx * 0.05, vy: -s.vy * 0.05 - 6, life: 0.3, c: SOUL, shape: 'px' });
  }
  if (g.souls.length) r.addLight({ x: g.souls[0].x, y: g.souls[0].y, color: hexToLinear(SOUL), intensity: 0.6, radius: 30, kind: 'glow', gi: 0 });
  // 파편
  drawParts(fx, g);
  // 패링·히든 마무리 섬광: 화면 전체가 하얗게 번쩍
  if (g.flash > 0) { fx.style({ blend: 'add', z: 0 }); fx.rect(0, 0, W, H, 0xffffff, Math.min(0.55, g.flash * 6)); }
}

// ---- 히든 스킬: 화면 전체 --------------------------------------------------------------------------------------
const fr = (i, s) => { const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); };

export function drawHidden(r, g) {
  const h = g.hidden; if (!h) return;
  const S = h.spec, t = h.t, D = S.duration, fx = r.fx;
  const inA = Math.min(1, t / 0.4), outA = t > D - 0.35 ? Math.max(0, (D - t) / 0.35) : 1, act = Math.max(0, Math.min(1, (t - 0.6) / 0.5)) * outA;
  // 1) 화면을 어둡게, 지배 속성 색으로 물들임
  fx.style({ blend: 'alpha', lit: false, gain: 1, z: 0 });
  fx.rect(0, 0, W, H, 0x06060c, 0.72 * inA * Math.max(outA, 0.3));
  fx.rect(0, 0, W, H, ELEMS[S.domE].ramp[0], 0.35 * inA * outA);
  // 2) 검술마다 화면 가득 한 겹씩
  fx.style({ blend: 'add', lit: false, gain: 1.6, z: 0 });
  const T = Math.max(0, t - 0.6);
  for (const L of S.layers) drawLayer(fx, L, T, act, S.seed);
  if (act > 0.2) for (let i = 0; i < 5; i++) { const el = S.elems[i % S.elems.length]; trail(g, el, Math.random() * W, Math.random() * H + 6, 1, 0); }
  if (act > 0.2 && Math.random() < 0.25) { const el = S.elems[Math.floor(Math.random() * S.elems.length)]; elemBurst(g, el, Math.random() * W, Math.random() * H + 6, 1.5); }
  // 3) 마지막 일격의 섬광
  if (t > D - 0.5) { const q = (t - (D - 0.5)) / 0.5; fx.style({ blend: 'add', lit: false, gain: 2, z: 0 }); fx.rect(0, 0, W, H, ELEMS[S.domE].ramp[4], Math.sin(q * Math.PI) * 0.8); }
  // 큰 빛 몇 개
  for (let i = 0; i < Math.min(4, S.elems.length); i++) {
    const a = t * 0.8 + i * 1.7;
    r.addLight({ x: W / 2 + Math.cos(a) * 110, y: H / 2 + Math.sin(a) * 50, color: hexToLinear(ELEMS[S.elems[i]].ramp[3]), intensity: 2.5 * act, radius: 200, kind: 'glow', gi: 0 });
  }
}

function drawLayer(fx, L, T, A, seed) {
  if (A <= 0) return;
  const E = ELEMS[L.elem].ramp, c1 = E[2], c2 = E[3], c3 = E[4], s = seed % 997 + L.arch * 13, n = L.n, sp = L.speed, rot = L.rot, cx = W / 2, cy = H / 2;
  switch (L.key) {
    case 'wave': for (let i = 0; i < n; i++) { const y = H * (i + 0.5) / n, dir = i % 2 ? 1 : -1, x = ((T * 260 * sp * dir + fr(i, s) * W) % (W + 120) + W + 120) % (W + 120) - 60;
      arcBand(fx, x, y, 26 + 10 * L.p1, dir > 0 ? -1.2 : Math.PI - 1.2, dir > 0 ? 1.2 : Math.PI + 1.2, 6, i % 2 ? c1 : c2, 0.8 * A, 10); } break;
    case 'spin': for (let i = 0; i < n; i++) { const rad = 18 + i * (150 / n), a = T * (2 + L.p1 * 4) * rot * (1 + i * 0.15) + i; arcBand(fx, cx, cy, rad, a, a + 1.6 + L.p2, 4, i % 2 ? c2 : c1, 0.75 * A, 12); } break;
    case 'dash': for (let i = 0; i < n; i++) { const born = (i / n) * 1.6, q = T - born; if (q < 0 || q > 0.6) continue; const a = L.angle + i * 2.39996, ox = (fr(i, s) - 0.5) * W * 0.6, oy = (fr(i + 9, s) - 0.5) * H * 0.6, len = 480, w = 10 * (1 - q / 0.6);
      fx.band(cx + ox - Math.cos(a) * len / 2, cy + oy - Math.sin(a) * len / 2, cx + ox + Math.cos(a) * len / 2, cy + oy + Math.sin(a) * len / 2, w * 0.3, w, c3, A); fx.band(cx + ox - Math.cos(a) * len / 2, cy + oy - Math.sin(a) * len / 2, cx + ox + Math.cos(a) * len / 2, cy + oy + Math.sin(a) * len / 2, w * 0.8, w * 2, c1, 0.5 * A); } break;
    case 'strike': for (let i = 0; i < n; i++) { const x = W * (i + 0.5) / n + Math.sin(T * 3 + i) * 6, on = Math.sin(T * 18 * sp + i * L.p1 * 9) > -0.2; if (!on) continue; let px = x, py = 0;
      for (let j = 1; j <= 8; j++) { const nx = x + (fr(i * 31 + j + Math.floor(T * 12), s) - 0.5) * 18, ny = (H * j) / 8; fx.line(px, py, nx, ny, 2, c3, A); fx.line(px, py, nx, ny, 5, c1, 0.4 * A); px = nx; py = ny; } } break;
    case 'shield': for (let i = 0; i < n; i++) { const rad = ((T * 140 * sp + i * (320 / n)) % 320), a0 = L.angle + T * rot; const pts = [];
      for (let k = 0; k <= 6; k++) { const a = a0 + (k / 6) * TAU; pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.7]); }
      for (let k = 0; k < 6; k++) fx.line(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], 2, i % 2 ? c2 : c3, A * (1 - rad / 320)); } break;
    case 'orbit': { const R0 = 60 + L.p1 * 40; for (let i = 0; i < n; i++) { const a = T * 2.4 * rot * sp + (i / n) * TAU, sx = cx + Math.cos(a) * R0 * 1.6, sy = cy + Math.sin(a) * R0 * 0.8;
      fx.band(sx - Math.cos(a) * 30, sy - Math.sin(a) * 15, sx + Math.cos(a) * 30, sy + Math.sin(a) * 15, 6, 1, c3, A); fx.glow(sx, sy, 14, c1, 0.6 * A); } break; }
    case 'cross': for (let i = 0; i < n; i++) { const x = ((i / n) * W + T * 90 * rot * sp) % W, y = ((i / n) * H + T * 60 * rot * sp) % H;
      fx.band((x + W) % W, 0, (x + W) % W, H, 3, 3, c2, 0.55 * A); fx.band(0, (y + H) % H, W, (y + H) % H, 3, 3, c1, 0.55 * A); } break;
    case 'rain': for (let i = 0; i < 26 + n * 4; i++) { const x = fr(i, s) * W, y = ((T * (260 + fr(i + 3, s) * 200) * sp + fr(i + 7, s) * (H + 60)) % (H + 60)) - 30;
      fx.band(x, y - 16, x, y, 1, 3, c3, 0.9 * A); fx.glow(x, y, 4, c1, 0.4 * A); } break;
    case 'chain': { const m = 6 + n, pts = []; for (let i = 0; i < m; i++) pts.push([fr(i, s + Math.floor(T * 6)) * W, fr(i + 50, s + Math.floor(T * 6)) * H]);
      for (let i = 1; i < m; i++) { fx.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 2, c3, 0.9 * A); fx.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 5, c1, 0.3 * A); fx.star(pts[i][0], pts[i][1], 4, c3, A, 1); } break; }
    case 'buff': for (let i = 0; i < n * 2; i++) { const a = L.angle + T * 0.6 * rot + (i / (n * 2)) * TAU; fx.tri(cx, cy, cx + Math.cos(a - 0.06) * 420, cy + Math.sin(a - 0.06) * 420, cx + Math.cos(a + 0.06) * 420, cy + Math.sin(a + 0.06) * 420, i % 2 ? c1 : c2, 0.3 * A); }
      fx.glow(cx, cy, 40, c3, 0.7 * A); break;
  }
}

// ---- 화면 위 글자 (ASCII 비트맵 폰트: 숫자와 영문 알림만, 한국어는 HUD가 그린다) ----------------------------------------
const BIG = scaleFont(FONT_BOLD, 2);
export function drawWorldText(ui, g) {
  for (const f of g.floats) {
    const a = 1 - Math.max(0, f.t / f.life - 0.6) / 0.4;
    font.draw(ui, f.text, Math.round(f.x), Math.round(f.y), { font: f.text.length > 4 && !/^\d+$/.test(f.text) ? FONT_BOLD : FONT_UI, color: f.c, align: 'center', outline: 0x06060c });
    void a;
  }
  const p = g.player;
  if (p.combo >= 3) {
    font.draw(ui, `${p.combo}`, W - 14, 30, { font: BIG, color: p.combo >= 100 ? 0xffe06a : 0xffffff, align: 'right', outline: 0x06060c });
    font.draw(ui, 'HIT', W - 14, 48, { font: FONT_BOLD, color: 0xff5060, align: 'right', outline: 0x06060c });
  }
}
/** 예비(Canvas 2D) 렌더러용: 같은 내용을 canvas 글꼴로 */
export function drawWorldText2d(ui, g) {
  for (const f of g.floats) ui.text(f.text, Math.round(f.x), Math.round(f.y), f.c, f.text.length > 4 && !/^\d+$/.test(f.text) ? 8 : 7);
  const p = g.player;
  if (p.combo >= 3) { ui.text(`${p.combo}`, W - 14, 26, p.combo >= 100 ? 0xffe06a : 0xffffff, 18, 'right'); ui.text('HIT', W - 14, 46, 0xff5060, 9, 'right'); }
}
export { ARCHS };
