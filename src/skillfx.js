// skillfx.js — 준비 → 타격 → 소멸을 sim의 시간에서 계산하는 읽기 전용 연출.
// 수명별 감쇠/크기/색의 분리는 PixiJS particle-emitter의 flameStepped/explosion 예제에서 착안.
// 참고: https://github.com/pixijs-userland/particle-emitter/tree/master/docs/examples
// 외부 코드·텍스처·셰이더 없이 두 렌더러 공통 도형과 기존 팔레트만 사용한다.
import { hexToLinear, Z } from '../engine/pixelcore.js';
import { ELEMS } from './data.js?v=mxhompx5';

const TAU = Math.PI * 2, INK = 0x06060c;
const ADD = { blend: 'add', lit: false, gain: 1.12, z: 0 };
const ALPHA = { blend: 'alpha', lit: false, gain: 1, z: 0 };
const GROUND = { ...ALPHA, z: Z.ACTOR + 0.01 };
const clamp = t => Math.max(0, Math.min(1, t));
const out = t => 1 - (1 - clamp(t)) ** 3;
const fade = (t, life, tail = 0.2) => clamp(t / 0.06) * clamp((life - t) / tail);
const rnd = (s, i) => { const v = Math.sin(s * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
const light = (r, x, y, E, strength = 0.7, rad = 32) => r.addLight({ x, y, color: hexToLinear(E[3]), intensity: strength, radius: rad, kind: 'glow', gi: 0 });

// pixelcore의 veil/plume(3옥타브 밀도), streak(끊긴 빛줄기), caustic(F2-F1)을
// 공통 rect/band로 재구성한다. engine의 GLSL이나 게임 상태는 바꾸지 않는다.
// 참고: github.com/xikhar/pixelcore / skills/pixelcore/assets/engine/gfx/passes/fx.js
const VOLUME_MASKS = new Map();
const hash = (x, y, seed) => rnd(x * 0.71 + seed * 3.17, y * 0.93 + seed);
function noise(x, y, seed) {
  const ix = Math.floor(x), iy = Math.floor(y), sx = x - ix, sy = y - iy;
  const u = sx * sx * (3 - 2 * sx), v = sy * sy * (3 - 2 * sy);
  return (hash(ix, iy, seed) * (1 - u) + hash(ix + 1, iy, seed) * u) * (1 - v)
    + (hash(ix, iy + 1, seed) * (1 - u) + hash(ix + 1, iy + 1, seed) * u) * v;
}
function fbm(x, y, seed) { return noise(x, y, seed) * 0.57 + noise(x * 2.03, y * 2.03, seed + 4) * 0.29 + noise(x * 4.07, y * 4.07, seed + 9) * 0.14; }

/** 선을 겹치는 대신 색의 밀도가 흐르는 픽셀 부피. 캐시는 크기·색과 독립적이다. */
function energyCloud(fx, x, y, rx, ry, time, E, alpha, seed = 0, mode = 'cloud') {
  if (alpha < 0.015 || rx < 1 || ry < 1) return;
  const phase = ((Math.floor(time * 10) % 20) + 20) % 20, pattern = Math.abs(Math.floor(seed)) % 5;
  const id = `${mode}:${phase}:${pattern}`;
  let runs = VOLUME_MASKS.get(id);
  if (!runs) {
    runs = []; const drift = phase / 20 * 4;
    for (let yy = -10; yy <= 10; yy++) {
      let start = -16, last = -1;
      for (let xx = -16; xx <= 17; xx++) {
        let shade = -1;
        if (xx <= 16) {
          const u = xx / 16, v = yy / 10, dist = Math.hypot(u, v);
          const n = fbm(xx / 7 + pattern, yy / 6 + drift, pattern);
          if (mode === 'cells') {
            if (dist < 0.96) {
              const px = xx / 5, py = yy / 5, ix = Math.floor(px), iy = Math.floor(py);
              let f1 = 100, f2 = 100;
              for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
                const ax = ix + i, ay = iy + j, angle = hash(ax, ay, pattern) * TAU + phase * TAU / 20;
                const dx = ax + 0.5 + Math.cos(angle) * 0.25 - px, dy = ay + 0.5 + Math.sin(angle) * 0.25 - py, d = dx * dx + dy * dy;
                if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
              }
              if (f2 - f1 < 0.12 && n > 0.3) shade = f2 - f1 < 0.045 ? 3 : 2;
            }
          } else {
            const bend = mode === 'plume' ? Math.sin(v * 4 + phase * 0.3) * (1 - v) * 0.09 : 0;
            const taper = mode === 'plume' ? 0.35 + (v + 1) * 0.3 : 1;
            const shape = Math.hypot((u + bend) / taper, v);
            const hollow = mode === 'ring' && dist < 0.46;
            const density = (1 - shape) * 1.35 + (n - 0.48) * 0.9;
            const level = Math.floor(density * 4 + ((xx + yy) % 2 ? 0.06 : -0.06));
            if (!hollow && level > 0) shade = Math.min(4, 1 + level);
          }
        }
        if (shade !== last) { if (last >= 0) runs.push([start, yy, xx - start, last]); start = xx; last = shade; }
      }
    }
    if (VOLUME_MASKS.size >= 96) VOLUME_MASKS.delete(VOLUME_MASKS.keys().next().value);
    VOLUME_MASKS.set(id, runs);
  }
  const cw = rx / 16, ch = ry / 10;
  fx.style(mode === 'cells' ? ADD : ALPHA);
  for (const [xx, yy, width, shade] of runs) {
    const x0 = Math.round(x + xx * cw), y0 = Math.round(y + yy * ch), x1 = Math.round(x + (xx + width) * cw), y1 = Math.round(y + (yy + 1) * ch);
    if (x1 > x0 && y1 > y0) fx.rect(x0, y0, x1 - x0, y1 - y0, E[shade], alpha * (mode === 'cells' ? 0.8 : 0.85));
  }
}

/** sparks/embers 프리셋처럼 속도·중력·수명에 따라 식는 발광 조각. */
function sparkStorm(fx, x, y, rad, time, E, alpha, seed = 0, count = 18, inward = false, squash = 0.65) {
  if (alpha < 0.015) return;
  fx.style(ADD);
  for (let i = 0; i < count; i++) {
    const k = ((time * 1.8 + rnd(seed, i)) % 1 + 1) % 1, aa = rnd(seed, i + 41) * TAU;
    const age = inward ? 1 - k : k, d = rad * (0.15 + out(age) * (0.5 + rnd(seed, i + 12) * 0.5));
    const xx = x + Math.cos(aa) * d, yy = y + Math.sin(aa) * d * squash - Math.sin(k * Math.PI) * rad * 0.2;
    const a = alpha * Math.sin(Math.PI * k), len = (2 + rnd(seed, i + 20) * 7) * (1 - k);
    fx.band(xx - Math.cos(aa) * len, yy - Math.sin(aa) * len * squash, xx, yy, 0.2, 1.2 + (1 - k), E[k < 0.4 ? 4 : 3], a);
    if (i % 5 === 0) fx.star(xx, yy, 1.5 + (1 - k) * 2, E[4], a * 0.8);
  }
}

/** 레이어가 흐르는 플룸. 양쪽 끝을 독립된 광원으로 감싸 볼륨과 중심을 분리한다. */
function energyJet(fx, x, y, height, width, time, E, alpha, seed = 0) {
  if (alpha < 0.015) return;
  fx.style(ADD); fx.glow(x, y - height * 0.3, width * 3, E[2], alpha * 0.22);
  energyCloud(fx, x, y - height * 0.48, width, height * 0.56, time, E, alpha, seed, 'plume');
  fx.style(ADD); fx.band(x, y - height * 0.9, x, y, 0.3, width * 0.32, E[4], alpha * 0.75);
}

function radiance(fx, x, y, rad, E, alpha, time = 0) {
  if (alpha < 0.015) return;
  fx.style(ADD); fx.glow(x, y, rad * 1.7, E[2], alpha * 0.28); fx.glow(x, y, rad * 0.65, E[3], alpha * 0.22);
  fx.star(x, y, Math.max(2, rad * 0.22), E[4], alpha * (0.5 + Math.sin(time * 7) * 0.1));
}

function skillSurge(r, x, y, R, q, E, key, seed) {
  const fx = r.fx, a = (1 - clamp(q)) ** 1.4;
  if (a < 0.03) return;
  radiance(fx, x, y - 5, R * 1.6, E, a, q);
  switch (key) {
    case 'fire': energyJet(fx, x, y, R * 2.8, R * 0.9, q, E, a * 0.9, seed); break;
    case 'ice': energyCloud(fx, x, y - 4, R * 1.6, R * 0.75, q, E, a * 0.65, seed); break;
    case 'thunder': energyJet(fx, x, y, R * 4, R * 0.65, q, E, a * 0.75, seed); break;
    case 'wind': energyCloud(fx, x, y - R * 0.5, R * 1.2, R * 1.6, -q, E, a * 0.55, seed, 'plume'); break;
    case 'earth': energyCloud(fx, x, y - 4, R * 1.5, R * 0.9, q, E, a * 0.55, seed); break;
    case 'poison': energyJet(fx, x, y, R * 1.8, R * 1.2, q, E, a * 0.7, seed); break;
    case 'light': energyJet(fx, x, y, R * 5, R * 0.7, q, E, a * 0.85, seed); break;
    case 'dark': energyCloud(fx, x, y - 5, R * 1.7, R * 1.3, -q, E, a * 0.85, seed, 'ring'); break;
    case 'blood': energyJet(fx, x, y, R * 2.3, R * 0.75, q, E, a * 0.8, seed); break;
    case 'void': energyCloud(fx, x, y - R * 0.3, R * 1.4, R * 1.3, q, E, a * 0.85, seed, 'cells'); break;
  }
}

// 큰 검기·검은 실제 1px 가로 구간으로 굽는다. Canvas 삼각형 사이 이음새를 없애고
// HLD처럼 밝은 면과 계단형 외곽이 읽힌다. 색/알파는 재사용하며 캐시는 128장으로 제한한다.
const PIXEL_FORMS = new Map();
function pixelForm(fx, key, x, y, E, a, bounds, sample) {
  let runs = PIXEL_FORMS.get(key);
  if (!runs) {
    runs = [];
    for (let yy = bounds[1]; yy <= bounds[3]; yy++) {
      let start = bounds[0], shade = -1;
      for (let xx = bounds[0]; xx <= bounds[2] + 1; xx++) {
        const next = xx <= bounds[2] ? sample(xx, yy) : -1;
        if (next !== shade) { if (shade >= 0) runs.push([start, yy, xx - start, shade]); start = xx; shade = next; }
      }
    }
    // 위아래로 같은 가로 구간은 큰 사각형 하나로 합쳐 픽셀 수만큼 호출하지 않는다.
    const merged = [], previous = new Map();
    for (const [xx, yy, width, shade] of runs) {
      const id = `${xx}/${width}/${shade}`, last = previous.get(id);
      if (last && last[1] + last[3] === yy) last[3]++;
      else { const rect = [xx, yy, width, 1, shade]; merged.push(rect); previous.set(id, rect); }
    }
    runs = merged;
    if (PIXEL_FORMS.size >= 128) PIXEL_FORMS.delete(PIXEL_FORMS.keys().next().value);
    PIXEL_FORMS.set(key, runs);
  }
  fx.style(ALPHA); x = Math.round(x); y = Math.round(y);
  for (const [xx, yy, width, height, shade] of runs) fx.rect(x + xx, y + yy, width, height, E[shade], a);
}

function pixelCrescent(fx, x, y, rad, angle, E, a, squash = 1) {
  const R = Math.max(2, Math.round(rad)), turn = (Math.round(angle / TAU * 32) % 32 + 32) % 32;
  const sq = Math.round(squash * 10) / 10, c = Math.cos(turn * TAU / 32), s = Math.sin(turn * TAU / 32), h = Math.ceil(R * sq);
  pixelForm(fx, `c:${R}:${turn}:${sq}`, x, y, E, a, [-R, -h, R, h], (xx, yy) => {
    const dy = yy / sq, d = Math.hypot(xx, dy), inner = Math.hypot(xx + c * R * 0.37, dy + s * R * 0.37);
    if (d > R || inner < R * 0.91) return -1;
    return d > R - 1 ? 4 : inner < R * 0.91 + 1 ? 2 : 3;
  });
}

/** 가느다란 꼬리에서 넓은 날로 이어지는 비대칭 검기. squash는 바닥 원근. */
export function arcBand(fx, x, y, rad, a0, a1, w, c, alpha, n = 10, squash = 1) {
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, aa = a0 + (a1 - a0) * t0, ab = a0 + (a1 - a0) * t1;
    const width = t => 0.15 + w * Math.sin(Math.PI * t) * (0.35 + t * 0.85);
    fx.band(x + Math.cos(aa) * rad, y + Math.sin(aa) * rad * squash, x + Math.cos(ab) * rad, y + Math.sin(ab) * rad * squash,
      width(t0), width(t1), c, clamp(alpha * (0.25 + 0.75 * t1)));
  }
}

/** 완전한 원을 겹치지 않고 여백을 남기는 바람결. */
function wisps(fx, x, y, rad, angle, E, a, squash = 0.46, count = 3) {
  fx.style(ADD);
  for (let i = 0; i < count; i++) {
    const start = angle + i * TAU / count;
    arcBand(fx, x, y, rad, start, start + 1.3, 1.1, E[i % 2 ? 3 : 2], a, 6, squash);
  }
}

function sigil(fx, x, y, rad, angle, E, a, squash = 0.46) {
  fx.style(ADD);
  for (let i = 0; i < 4; i++) {
    const t = angle + i * TAU / 4, c = Math.cos(t), s = Math.sin(t) * squash;
    fx.band(x + c * rad * 0.8, y + s * rad * 0.8, x + c * rad, y + s * rad, 1.8, 0.3, E[3], a);
    fx.pixel(Math.round(x + c * rad * 0.65), Math.round(y + s * rad * 0.65), E[4], a * 0.8);
  }
}

/** 네 면의 명암을 가진 결정. */
function crystal(fx, x, y, a, len, w, E, alpha = 1) {
  const c = Math.cos(a), s = Math.sin(a), nx = -s * w, ny = c * w;
  const tx = x + c * len * 0.65, ty = y + s * len * 0.65, bx = x - c * len * 0.35, by = y - s * len * 0.35;
  fx.style(ALPHA);
  fx.tri(tx, ty, x + nx, y + ny, bx, by, E[1], alpha);
  fx.tri(tx, ty, bx, by, x - nx, y - ny, E[2], alpha);
  fx.tri(tx, ty, x - nx, y - ny, x + c * len * 0.12, y + s * len * 0.12, E[3], alpha);
  fx.line(bx, by, tx, ty, 1, E[4], alpha * 0.8);
}

function spike(fx, x, y, w, h, lean, E, a = 1) {
  if (h < 0.5) return;
  fx.style(ALPHA);
  fx.tri(x - w * 0.5, y, x + lean, y - h, x, y - 1, E[1], a);
  fx.tri(x, y - 1, x + lean, y - h, x + w * 0.5, y, E[2], a);
  fx.tri(x + w * 0.16, y - 1, x + lean, y - h, x + w * 0.5, y, E[3], a * 0.7);
  fx.line(x + lean, y - h, x + w * 0.16, y - 2, 1, E[4], a * 0.65);
}

function flame(fx, x, y, w, h, phase, E, a) {
  const bend = Math.sin(phase) * w * 0.5;
  fx.style(ALPHA); fx.tri(x - w, y, x + w * 0.8, y, x + bend, y - h, E[1], a * 0.8);
  fx.style(ADD);
  fx.tri(x - w * 0.6, y - 1, x + w * 0.65, y - 1, x + bend * 0.7, y - h * 0.85, E[2], a * 0.8);
  fx.tri(x - w * 0.2, y, x + w * 0.35, y, x - bend * 0.2, y - h * 0.48, E[4], a * 0.8);
}

/** 번개 두 색층이 12Hz의 동일한 경로를 공유한다. 프레임마다 새 난수를 만들지 않는다. */
function lightning(fx, x0, y0, x1, y1, seed, time, E, a, width = 2, amp = 4, n = 9) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  fx.style(ADD);
  for (let layer = 0; layer < 2; layer++) {
    let px = x0, py = y0;
    for (let i = 1; i <= n; i++) {
      const t = i / n, o = i === n ? 0 : (rnd(seed + Math.floor(time * 12), i) - 0.5) * amp * 2;
      const x = x0 + dx * t + nx * o, y = y0 + dy * t + ny * o;
      fx.line(px, py, x, y, layer ? 1 : width, E[layer ? 4 : 2], a * (layer ? 0.95 : 0.35)); px = x; py = y;
    }
  }
}

/** 정해진 개수의 입자를 시간으로 재구성한다. FPS별 증식이나 sim 쓰기가 없다. */
function motes(fx, x, y, rad, time, E, style, a = 1, count = 6, seed = 0) {
  for (let i = 0; i < count; i++) {
    const k = ((time * (style === 'dark' ? 1.5 : 0.8) + rnd(seed, i)) % 1 + 1) % 1;
    const theta = rnd(seed, i + 31) * TAU, d = rad * (0.3 + rnd(seed, i + 9) * 0.7);
    const inward = style === 'dark' || style === 'void', rr = d * (inward ? 1 - k : 0.6 + k * 0.4);
    const xx = x + Math.cos(theta) * rr, yy = y + Math.sin(theta) * rr * 0.45 - (inward ? 0 : k * (4 + rad * 0.3));
    const al = Math.sin(Math.PI * k) * a, c = E[Math.max(1, 4 - Math.floor(k * 3))];
    fx.style(style === 'earth' || style === 'blood' ? ALPHA : ADD);
    if (style === 'poison') fx.ring(xx, yy, 0.7 + k * 1.3, 0.7, E[3], al * 0.7);
    else if (style === 'ice') crystal(fx, xx, yy, theta + time, 2.5, 0.8, E, al);
    else if (style === 'light') fx.star(xx, yy, 1 + 1.3 * Math.sin(k * Math.PI), E[4], al * 0.7);
    else if (style === 'void') fx.rect(Math.round(xx), Math.round(yy), 2 + i % 3, 1, c, al * 0.8);
    else fx.rect(Math.round(xx), Math.round(yy), 1, style === 'blood' ? 2 : 1, c, al * 0.85);
  }
}

function impact(fx, x, y, rad, k, E, style, seed = 0, count = 7) {
  k = clamp(k); const a = (1 - k) ** 2;
  if (a < 0.01) return;
  // HLD의 덩어리진 참격과 Dead Cells의 순간 타격 실루엣: 짧고 단단한 중심을 먼저 읽힌다.
  radiance(fx, x, y - 2, rad * 0.8, E, a, k);
  sparkStorm(fx, x, y - 2, rad * 1.4, k * 0.7, E, a, seed, count + 3);
  if (k < 0.38) {
    const flash = (1 - k / 0.38) ** 2;
    fx.star(x, y - 3, rad * 0.38 * flash + 1, E[4], flash * 0.8);
  }
  for (let i = 0; i < count; i++) {
    const t = i * TAU / count + rnd(seed, i) * 0.5, d = rad * (0.25 + out(k) * 0.8);
    const xx = x + Math.cos(t) * d, yy = y + Math.sin(t) * d * 0.48, h = Math.sin(k * Math.PI) * rad * 0.25;
    if (style === 'earth' || style === 'ice') crystal(fx, xx, yy - h, t - k, (2 + i % 3) * (1 - k), 1.1, E, a);
    else { fx.style(ADD); fx.band(xx, yy, xx + Math.cos(t) * (2 + i % 3) * a, yy + Math.sin(t) * 3 * a - h, 1.3, 0.2, E[3], a * 0.8); }
  }
}

/** 비검진: 속성마다 다른 실루엣. */
export function orbObj(fx, style, x, y, a, E, t, i = 0) {
  fx.style(ADD); fx.glow(x, y, 7, E[2], 0.28);
  fx.style(ADD);
  switch (style) {
    case 'fire': flame(fx, x, y + 3, 3, 8 + Math.sin(t * 9 + i), t * 7 + i, E, 0.95); break;
    case 'ice': crystal(fx, x, y, a - 0.6, 10, 2.5, E); break;
    case 'thunder': lightning(fx, x - 3, y - 4, x + 3, y + 4, i, t, E, 0.9, 2, 2, 4); fx.glow(x, y, 5, E[2], 0.25); break;
    case 'wind': wisps(fx, x, y, 5, a + t * 3, E, 0.9, 0.65, 2); break;
    case 'earth': crystal(fx, x, y, a + t, 7, 3.5, E); break;
    case 'poison':
      fx.style(ALPHA); fx.circle(x, y, 3.4, E[1], 0.9); fx.style(ADD);
      arcBand(fx, x, y, 3.5, -2.8, -0.3, 1, E[3], 0.9, 5); fx.pixel(Math.round(x - 1), Math.round(y - 1), E[4], 0.8); break;
    case 'light': crystal(fx, x, y, a, 9, 2, E); fx.style(ADD); fx.star(x, y, 4, E[4], 0.7); break;
    case 'dark': fx.style(ALPHA); fx.circle(x, y, 3.7, INK, 1); wisps(fx, x, y, 4.5, -t * 4 + i, E, 0.9, 0.75, 2); break;
    case 'blood':
      arcBand(fx, x, y, 4, a - 1.6, a + 1.1, 2, E[2], 0.9, 6);
      arcBand(fx, x, y, 4.5, a - 0.5, a + 1.1, 0.6, E[4], 0.7, 4); break;
    case 'void': {
      const j = rnd(i, Math.floor(t * 10)) > 0.8 ? 2 : 0;
      fx.style(ALPHA); fx.band(x - 3, y + 4, x + 3, y - 4, 3, 0.2, E[0], 1);
      fx.style(ADD); fx.line(x - 3 + j, y + 4, x + 3 + j, y - 4, 1, E[4], 0.9);
      fx.rect(Math.round(x) - 4, Math.round(y) + 2, 3, 1, E[2], 0.7); break;
    }
    default: crystal(fx, x, y, a, 8, 2, E);
  }
}

/** 이동 벡터에서 잔상을 구성한다. */
function wake(fx, x, y, a, len, w, E, time, style) {
  const c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c;
  fx.style(ADD);
  for (let i = 0; i < 3; i++) {
    const off = (i - 1) * w * 0.7, l = len * (0.6 + i * 0.15), al = i === 1 ? 0.5 : 0.22;
    fx.band(x - c * l + nx * off, y - s * l + ny * off, x + nx * off, y + ny * off, 0.1, w * 0.45, E[i === 1 ? 3 : 2], al);
  }
  for (let i = 0; i < 4; i++) {
    const k = (time * 2 + i / 4) % 1, off = Math.sin(i * 9) * w;
    const xx = x - c * len * k + nx * off, yy = y - s * len * k + ny * off;
    fx.rect(Math.round(xx), Math.round(yy), style === 'void' ? 3 : 1, 1, E[3], (1 - k) * 0.65);
  }
}

/** 비행 연출 전용 칼날. sim의 투사체를 추가하지 않고 기울기와 잔상을 그린다. */
function flightBlade(fx, x, y, angle, len, E, alpha, trailLength = 18) {
  if (alpha < 0.025) return;
  const c = Math.cos(angle), s = Math.sin(angle), nx = -s, ny = c, w = Math.max(1.2, len * 0.1);
  const tx = x + c * len * 0.7, ty = y + s * len * 0.7, bx = x - c * len * 0.3, by = y - s * len * 0.3;
  fx.style(ADD);
  fx.band(x - c * trailLength, y - s * trailLength, x, y, 0.1, w * 1.3, E[2], alpha * 0.45);
  fx.band(x - c * trailLength * 0.6 + nx * 1.5, y - s * trailLength * 0.6 + ny * 1.5, x + nx * 1.5, y + ny * 1.5, 0.1, 0.6, E[3], alpha * 0.35);
  fx.style(ALPHA);
  fx.tri(tx, ty, bx + nx * w, by + ny * w, bx, by, E[2], alpha);
  fx.tri(tx, ty, bx, by, bx - nx * w, by - ny * w, E[3], alpha);
  fx.style(ADD); fx.line(bx, by, tx, ty, 1, E[4], alpha);
  fx.line(bx - nx * w * 1.7, by - ny * w * 1.7, bx + nx * w * 1.7, by + ny * w * 1.7, 1, E[3], alpha * 0.8);
  fx.line(bx, by, bx - c * 3, by - s * 3, 1, E[1], alpha * 0.85);
}

/** 메인 검기와 함께 날아가는 파편. 파편마다 다른 위상으로 벌어졌다 모인다. */
function projectileFlock(fx, x, y, angle, rad, time, E, key, count) {
  const c = Math.cos(angle), s = Math.sin(angle), nx = -s, ny = c;
  // 두 가닥이 검기 뒤에서 교차하는 리본. 밀집 시에는 보조 칼날과 함께 생략한다.
  if (count > 2) {
    fx.style(ADD);
    for (let side = -1; side <= 1; side += 2) {
      let px = x, py = y;
      for (let j = 1; j <= 7; j++) {
        const q = j / 7, d = q * (26 + rad), off = Math.sin(q * 5 - time * 10) * Math.sin(q * Math.PI) * (rad * 0.7 + 3) * side;
        const xx = x - c * d + nx * off, yy = y - s * d + ny * off;
        fx.band(px, py, xx, yy, (1 - q) * 1.3 + 0.15, (1 - q) + 0.1, E[side > 0 ? 3 : 2], (1 - q) * 0.55);
        px = xx; py = yy;
      }
    }
  }
  for (let i = 0; i < count; i++) {
    const q = (time * 1.6 + i / count) % 1, side = i % 2 ? -1 : 1;
    const off = side * (3 + Math.sin(q * Math.PI) * (rad * 0.7 + i % 3 * 2)), lag = 5 + q * (18 + rad);
    const xx = x - c * lag + nx * off, yy = y - s * lag + ny * off;
    const a = angle + Math.cos(q * Math.PI) * side * 0.28, al = Math.sin(q * Math.PI) * 0.8;
    if (key === 'ice' || key === 'earth') { crystal(fx, xx, yy, a, 5 + i % 2 * 3, 1.3, E, al); }
    else if (key === 'poison') {
      fx.style(ADD); fx.band(xx - c * 7, yy - s * 7, xx, yy, 0.2, 1.5, E[3], al * 0.6); fx.circle(xx, yy, 1.5, E[3], al);
    } else flightBlade(fx, xx, yy, a, 6 + i % 3 * 2, E, al, 8 + i % 3 * 3);
  }
}

/** 히든 전용 비검 떼: 준비 때 공전, 발동 때 교차 비행, 결정타 뒤 방사형 사출. */
function hiddenFlights(fx, S, x, y, time, alpha, W, H, phase = 'cross') {
  if (alpha < 0.025) return;
  const count = phase === 'release' ? 22 : phase === 'gather' ? 10 : 16;
  for (let i = 0; i < count; i++) {
    const E = ELEMS[S.elems[i % S.elems.length]].ramp, seed = S.seed % 997, offset = rnd(seed, i);
    let xx, yy, angle, al = alpha, len = 12 + i % 3 * 4;
    if (phase === 'gather') {
      const rad = 43 + (1 - clamp(time / 0.9)) * 47, aa = time * 3.2 + i * TAU / count;
      xx = x + Math.cos(aa) * rad; yy = y - 12 + Math.sin(aa) * rad * 0.55;
      angle = Math.atan2(Math.cos(aa) * 0.55, -Math.sin(aa)); al *= 0.7;
    } else if (phase === 'release') {
      const q = clamp(time), aa = i * TAU / count + offset * 0.25, d = 20 + out(q) * (110 + offset * 110);
      xx = x + Math.cos(aa) * d; yy = y - 18 + Math.sin(aa) * d * 0.65 - Math.sin(q * Math.PI) * 15;
      angle = Math.atan2(Math.sin(aa) * 0.65, Math.cos(aa)); al *= 1 - q; len += 6;
    } else {
      const q = (time * (0.65 + i % 3 * 0.13) + offset) % 1, dir = i % 2 ? -1 : 1;
      const span = W + 70, amp = (offset - 0.5) * 53, base = H * (0.16 + rnd(seed, i + 31) * 0.63);
      xx = dir > 0 ? -35 + q * span : W + 35 - q * span;
      yy = base + Math.sin(q * Math.PI) * amp;
      angle = Math.atan2(Math.cos(q * Math.PI) * Math.PI * amp, dir * span);
      al *= Math.min(1, q * 6, (1 - q) * 6) * 0.85;
    }
    flightBlade(fx, xx, yy, angle, len, E, al, phase === 'release' ? 32 : 25);
    if (i % 4 === 0) { fx.style(ADD); fx.glow(xx, yy, 9, E[2], al * 0.28); }
  }
}

/** 준비의 수축 문양. 밝은 중심과 바깥의 기하학을 분리해 칼날 집결을 예고한다. */
function chargeCrown(fx, x, y, time, E, alpha) {
  const k = clamp(time / 0.9), R = 48 + (1 - out(k)) * 32;
  fx.style(ADD);
  for (let i = 0; i < 8; i++) {
    const aa = i * TAU / 8 + time * 0.65, al = alpha * (0.35 + k * 0.4);
    arcBand(fx, x, y - 15, R, aa, aa + 0.36, 1.3, E[3], al, 3, 0.72);
    const xx = x + Math.cos(aa) * (R + 7), yy = y - 15 + Math.sin(aa) * (R + 7) * 0.72;
    crystal(fx, xx, yy, aa + Math.PI / 2, 5 + k * 3, 1.6, E, al);
    const rise = (time * 0.7 + i / 8) % 1;
    fx.band(xx, yy - rise * 24, xx, yy - rise * 24 - 5, 1.1, 0.1, E[4], Math.sin(rise * Math.PI) * alpha * 0.6);
  }
}

/** 타격 박자마다 다른 방향으로 화면을 가르는 짧은 검흔. 판정·시간은 sim 값 그대로. */
function cinematicCut(fx, x, y, angle, reach, q, E, alpha, seed) {
  if (q < 0 || q >= 1 || alpha < 0.02) return;
  const al = (1 - q) ** 1.6 * alpha, d = reach * out(q * 5), c = Math.cos(angle), s = Math.sin(angle);
  const x0 = x - c * d, y0 = y - s * d, x1 = x + c * d, y1 = y + s * d;
  // 어두운 틈의 가장자리에 유색 날과 가는 밝은 코어를 얹는다.
  fx.style(ALPHA);
  fx.band(x0, y0, x, y, 0.15, 9 * al + 0.2, INK, al * 0.72);
  fx.band(x, y, x1, y1, 9 * al + 0.2, 0.15, INK, al * 0.72);
  fx.style(ADD);
  fx.band(x0, y0, x, y, 0.1, 5.5 * al + 0.2, E[2], al * 0.85);
  fx.band(x, y, x1, y1, 5.5 * al + 0.2, 0.1, E[2], al * 0.85);
  fx.band(x0, y0, x, y, 0.1, 1.4 * al + 0.1, E[4], al);
  fx.band(x, y, x1, y1, 1.4 * al + 0.1, 0.1, E[4], al);
  fx.star(x1, y1, 3 + 5 * al, E[4], al);
  flightBlade(fx, x1, y1, angle, 28, E, al * 0.85, 32);
  for (let i = 0; i < 10; i++) {
    const along = (rnd(seed, i) - 0.5) * d * 1.7, side = i % 2 ? 1 : -1;
    const off = (4 + out(q) * (12 + rnd(seed, i + 13) * 22)) * side;
    const xx = x + c * along - s * off, yy = y + s * along + c * off;
    fx.band(xx, yy, xx - s * 4 * al, yy + c * 4 * al, 1.5 * al + 0.1, 0.1, E[3 + i % 2], al * 0.8);
  }
}

/** 결정타 뒤 중심에서 튀어나와 회전·낙하하는 유색 결정과 검 조각. */
function shatteredCrown(fx, S, x, y, q, alpha) {
  if (q >= 1 || alpha < 0.02) return;
  for (let i = 0; i < 28; i++) {
    const E = ELEMS[S.elems[i % S.elems.length]].ramp, aa = i * TAU / 28 + rnd(S.seed, i) * 0.22;
    const d = 12 + out(q) * (66 + rnd(S.seed, i + 31) * 95), c = Math.cos(aa), s = Math.sin(aa);
    const xx = x + c * d, yy = y - 17 + s * d * 0.65 - Math.sin(q * Math.PI) * (15 + i % 4 * 5) + q * q * 18;
    const al = alpha * (0.55 + i % 3 * 0.15), len = (5 + i % 4 * 3) * (1 - q * 0.6);
    fx.style(ADD); fx.band(xx - c * (5 + 12 * q), yy - s * (5 + 12 * q), xx, yy, 0.1, 1.2, E[2], al * 0.6);
    crystal(fx, xx, yy, aa + q * (i % 2 ? 4 : -4), len, 1.4 + i % 3 * 0.5, E, al);
    if (i % 4 === 0) { fx.style(ADD); fx.star(xx, yy, 2 + al, E[4], al); }
  }
}

export function drawSkillProj(r, g, b) {
  const key = ELEMS[b.elem]?.key, E = ELEMS[b.elem]?.ramp;
  if (!E) return false;
  const fx = r.fx, a = Math.atan2(b.vy, b.vx), x = b.x, y = b.y - 6, R = b.r, t = g.t;
  if (['crescent', 'spear', 'tornado', 'glob', 'dorb', 'scythe', 'flyblade'].includes(b.kind)) {
    radiance(fx, x, y, R * 1.5, E, 0.7, t);
    sparkStorm(fx, x - Math.cos(a) * R, y - Math.sin(a) * R, R * 1.8, t, E, 0.75, b.elem + 7, 8, key === 'dark');
    projectileFlock(fx, x, y, a, R, t, E, key, g.projs.length > 28 ? 2 : 5);
  }
  switch (b.kind) {
    case 'crescent': {
      const cx = x - Math.cos(a) * R * 0.55, cy = y - Math.sin(a) * R * 0.55;
      energyCloud(fx, cx - Math.cos(a) * 4, cy, R * 1.15, R * 0.85, t, E, 0.42, b.elem, 'ring');
      // 실제 도트 면: 밝은 날, 색이 남는 몸체, 계단형 끝의 실루엣.
      pixelCrescent(fx, cx - Math.cos(a) * 4, cy - Math.sin(a) * 4, R, a, E, 0.2);
      pixelCrescent(fx, cx, cy, R, a, E, 0.98);
      fx.style(ADD);
      if (key === 'fire') {
        for (let i = 0; i < 4; i++) { const aa = a - 1 + i * 0.6, xx = cx + Math.cos(aa) * R * 0.85, yy = cy + Math.sin(aa) * R * 0.85;
          fx.band(xx, yy, xx - Math.cos(a) * (4 + i % 2 * 4), yy - Math.sin(a) * 5 - Math.sin(t * 12 + i) * 2, 1.8, 0.1, E[2], 0.6); }
      } else if (key === 'void') {
        const j = rnd(b.x, Math.floor(t * 10)) > 0.6 ? 3 : -2;
        fx.rect(Math.round(x) - 6, Math.round(y + j), 10, 1, E[3], 0.55);
        fx.rect(Math.round(x) - 9, Math.round(y - j), 5, 1, E[4], 0.6);
      }
      motes(fx, cx - Math.cos(a) * 5, cy, R, t, E, key, 0.7, 4, 9); light(r, x, y, E, 0.65, 32); return true;
    }
    case 'spear':
      wake(fx, x, y, a, 23, 2, E, t, key); crystal(fx, x, y, a, R * 3.5, R * 0.5, E);
      fx.style(ADD); fx.star(x + Math.cos(a) * R, y + Math.sin(a) * R, 2, E[4], 0.5); light(r, x, y, E, 0.4, 22); return true;
    case 'shard': crystal(fx, x, y, a + t * 8, 5, 1.5, E, clamp(b.life / 0.08)); return true;
    case 'tornado':
      energyCloud(fx, x, y - 7, R * 1.1, R * 1.5, t, E, 0.45, 3, 'plume');
      fx.style(GROUND); fx.ellipse(x, b.y, R, R * 0.35, E[0], 0.22);
      for (let i = 0; i < 5; i++) { const rr = R * (0.28 + i * 0.18), yy = b.y - i * 3 - 2, xx = x + Math.sin(t * 5 + i * 0.6) * i * 0.45;
        wisps(fx, xx, yy, rr, t * (7 + i * 0.6) + i, E, 0.65, 0.3, 2); }
      motes(fx, x, y, R * 1.2, -t, E, 'wind', 0.7, 5, 3); light(r, x, y, E, 0.45, 28); return true;
    case 'glob': {
      const k = clamp(1 - b.life / (b.max || 0.5)), h = Math.sin(k * Math.PI) * 20;
      fx.style(GROUND); fx.ellipse(x, b.y, 4 * (1 - h / 40), 1.5, E[0], 0.4);
      wake(fx, x, y - h, a, 13, 2, E, t, key);
      fx.style(ALPHA); fx.circle(x, y - h, 4, E[1], 0.95); fx.circle(x + 1, y - h, 2.5, E[2], 0.9);
      fx.style(ADD); arcBand(fx, x, y - h, 3, -2.8, -0.5, 1, E[3], 0.9, 5); fx.pixel(Math.round(x - 1), Math.round(y - h - 1), E[4], 0.9); return true;
    }
    case 'dorb':
      energyCloud(fx, x, y, R * 2.1, R * 1.7, -t, E, 0.7, 7, 'ring');
      fx.style(ADD); fx.glow(x, y, R * 2.2, E[2], 0.18);
      motes(fx, x, y, R * 2.7, t, E, 'dark', 0.9, 7, 7); wisps(fx, x, y, R * 1.5, -t * 5, E, 0.7, 0.65, 2);
      fx.style(ALPHA); fx.circle(x, y, R, INK, 1);
      fx.style(ADD); arcBand(fx, x, y, R + 0.5, t * 3, t * 3 + 4, 1.3, E[3], 0.8, 12, 0.9);
      fx.star(x + R * 0.7, y - R * 0.7, 2.5, E[4], 0.6); light(r, x, y, E, 0.5, 30); return true;
    case 'scythe': {
      const spin = (b.age ?? t) * 18;
      fx.style(ALPHA); arcBand(fx, x, y, R, spin - 0.6, spin + 2.5, 4, E[0], 0.85, 10);
      fx.style(ADD); arcBand(fx, x, y, R, spin, spin + 2.6, 3.2, E[2], 0.85, 10);
      arcBand(fx, x, y, R + 0.5, spin + 0.8, spin + 2.5, 0.8, E[4], 0.8, 6);
      fx.line(x - Math.cos(spin) * R * 0.6, y - Math.sin(spin) * R * 0.6, x + Math.cos(spin) * R * 0.8, y + Math.sin(spin) * R * 0.8, 1, E[1], 0.8);
      motes(fx, x, y, R, t, E, key, 0.7, 4, 8); light(r, x, y, E, 0.45, 26); return true;
    }
    case 'flyblade': wake(fx, x, y, a, 13, 1.8, E, t, key); orbObj(fx, key, x, y, a, E, t); return true;
    default: return false;
  }
}

// ---- 낙하·솟구침: 적중 시점은 f.hitAt 그대로, 그림만 가속/감쇠한다. ----
function cracks(fx, x, y, R, E, a, seed) {
  fx.style(GROUND);
  for (let i = 0; i < 5; i++) {
    const t = i * TAU / 5 + rnd(seed, i), d = R * (0.65 + rnd(seed, i + 8) * 0.3);
    const mx = x + Math.cos(t + 0.2) * d * 0.55, my = y + Math.sin(t + 0.2) * d * 0.25;
    const ex = x + Math.cos(t) * d, ey = y + Math.sin(t) * d * 0.46;
    fx.line(x, y, mx, my, 1, E[0], a); fx.line(mx, my, ex, ey, 1, E[0], a);
    fx.line(mx, my - 1, ex, ey - 1, 1, E[2], a * 0.45);
  }
}

function pillar(r, g, f, E) {
  const fx = r.fx, x = f.x, y = f.y, R = f.rad, seed = f.seed ?? 0;
  const hit = f.t >= f.hitAt, d = clamp(f.t / Math.max(0.001, f.hitAt));
  const q = hit ? clamp((f.t - f.hitAt) / Math.max(0.001, f.life - f.hitAt)) : 0;
  const a = (1 - q) ** 1.5, sm = f.small ? 0.7 : 1, t = g.t;
  if (!hit) {
    fx.style(GROUND); fx.ellipse(x, y, R, R * 0.42, E[0], 0.12 + d * 0.12);
    sigil(fx, x, y, R, seed, E, 0.3 + d * 0.35);
  } else {
    impact(fx, x, y, R, q * 1.8, E, f.style, seed, f.small ? 4 : 7);
    if (!f.small) skillSurge(r, x, y, R, q, E, f.style, seed);
  }
  switch (f.style) {
    case 'fire':
      if (!hit) {
        const k = d * d, mx = x + 42 * (1 - k), my = y - 6 - 80 * (1 - k);
        fx.style(ADD); fx.band(mx + 18, my - 34, mx, my, 0.2, 7 * sm, E[1], 0.5);
        fx.band(mx + 10, my - 22, mx, my, 0.2, 4 * sm, E[3], 0.75);
        crystal(fx, mx, my, 2.1, 10 * sm, 4 * sm, E); light(r, mx, my, E, 0.6, 28);
      } else {
        fx.style(GROUND); fx.ellipse(x, y, R * 0.8, R * 0.3, E[0], a * 0.5);
        wisps(fx, x, y, R * (0.5 + out(q) * 0.65), seed, E, a * 0.7, 0.42);
        const n = f.small ? 3 : 5;
        for (let i = 0; i < n; i++) { const aa = i * TAU / n + seed, dd = R * 0.55;
          flame(fx, x + Math.cos(aa) * dd, y + Math.sin(aa) * dd * 0.38, (2 + i % 2) * sm,
            (9 + rnd(seed, i) * 10) * sm * (0.7 + out(q * 6) * 0.3) * a, t * 7 + i, E, a); }
        motes(fx, x, y, R, f.t * 2, E, 'fire', a, 6, seed); light(r, x, y - 5, E, a, 40);
      }
      break;
    case 'ice':
      if (!hit) {
        const yy = y - 7 - 64 * (1 - d * d);
        wake(fx, x, yy - 4, Math.PI / 2, 18, 1.5, E, t, 'ice'); crystal(fx, x, yy, Math.PI / 2, 16 * sm, 3 * sm, E);
      } else {
        const h = (f.small ? 12 : 19) * out(q * 8) * clamp((1 - q) / 0.3);
        fx.style(GROUND); fx.ellipse(x, y, R, R * 0.42, E[1], a * 0.2);
        cracks(fx, x, y, R, E, a * 0.5, seed);
        const n = f.small ? 3 : 5;
        for (let i = 0; i < n; i++) { const aa = i * TAU / n + seed, xx = Math.cos(aa) * R * 0.5, yy = Math.sin(aa) * R * 0.2;
          spike(fx, x + xx, y + yy, 4 * sm, h * (0.5 + rnd(seed, i) * 0.4), xx * 0.4, E, a); }
        spike(fx, x, y + 1, 6 * sm, h, -2 * sm, E, a);
        motes(fx, x, y - h * 0.4, R, f.t, E, 'ice', a, 4, seed); light(r, x, y - 5, E, a * 0.65, 32);
      }
      break;
    case 'thunder': {
      const alpha = hit ? a * (0.65 + 0.35 * Math.cos(q * 18) ** 2) : d * 0.25;
      lightning(fx, x - 12 * sm, y - 108 * sm, x, y - 3, seed, t, E, alpha, 3 * sm, 5 * sm, 10);
      if (hit) {
        for (let i = 0; i < 2; i++) lightning(fx, x - 4, y - 48 * sm, x + (i ? 21 : -24) * sm, y - 20 * sm, seed + i + 11, t, E, a * 0.65, 1.5, 3, 4);
        wisps(fx, x, y, R * (0.5 + out(q) * 0.7), seed, E, a * 0.75);
        fx.style(ADD); fx.star(x, y - 3, 6 * (1 - q), E[4], a * 0.75); light(r, x, y - 8, E, a * 1.3, 46);
      }
      break;
    }
    case 'wind': {
      const base = hit ? y : y - 42 * (1 - d * d), rr = R * (hit ? 0.7 + out(q) * 0.4 : 0.6);
      for (let i = 0; i < 5; i++) wisps(fx, x + Math.sin(t * 5 + i) * 1.5, base - i * 3, rr * (0.3 + i * 0.16), t * 8 + i, E, a * 0.65, 0.28, 2);
      if (hit) { wisps(fx, x, y, R * (0.5 + out(q) * 0.6), -t * 5, E, a * 0.65); motes(fx, x, y, R, -f.t, E, 'wind', a, 5, seed); }
      break;
    }
    case 'earth':
      cracks(fx, x, y, R * (hit ? 1 : d), E, hit ? a : 0.8, seed);
      if (hit) {
        const h = (f.small ? 14 : 23) * out(q * 6) * clamp((1 - q) / 0.35);
        if (!f.small) {
          spike(fx, x - R * 0.5, y, R * 0.48, h * 0.65, -3, E, a);
          spike(fx, x + R * 0.45, y + 1, R * 0.55, h * 0.75, 3, E, a);
        }
        spike(fx, x, y + 2, R * 0.65, h, -2, E, a);
        wisps(fx, x, y, R * (0.5 + q * 0.6), seed, E, a * 0.3, 0.4);
      }
      break;
    case 'poison':
      if (!hit) {
        const yy = y - 5 - 55 * (1 - d * d);
        fx.style(ALPHA); fx.circle(x, yy, 3.2 * sm, E[1], 0.95);
        fx.tri(x - 2 * sm, yy, x + 2 * sm, yy, x, yy - 7 * sm, E[2], 0.9);
        fx.style(ADD); fx.pixel(Math.round(x) - 1, Math.round(yy) - 1, E[4], 0.8);
      } else {
        fx.style(GROUND); fx.ellipse(x, y, R * out(q * 5), R * 0.38 * out(q * 5), E[1], a * 0.45);
        wisps(fx, x, y, R * (0.4 + out(q) * 0.6), seed, E, a * 0.6);
        for (let i = 0; i < 6; i++) { const aa = i * TAU / 6 + seed, dd = R * out(q), hh = Math.sin(q * Math.PI) * (7 + i % 3 * 3);
          fx.style(ALPHA); fx.circle(x + Math.cos(aa) * dd, y + Math.sin(aa) * dd * 0.4 - hh, (1.6 - q) * sm, E[2], a);
          fx.style(ADD); fx.pixel(Math.round(x + Math.cos(aa) * dd), Math.round(y + Math.sin(aa) * dd * 0.4 - hh) - 1, E[3], a * 0.8); }
        light(r, x, y, E, a * 0.45, 26);
      }
      break;
    case 'light': {
      const w = hit ? R * 0.55 * a : 0.6, top = y - 104 * sm;
      fx.style(ADD);
      fx.band(x, top, x, y, w * 0.25, w, E[2], hit ? a * 0.35 : d * 0.25);
      fx.band(x, top, x, y - 2, 0.6, hit ? w * 0.32 : 0.6, E[4], hit ? a * 0.85 : d * 0.4);
      if (hit) {
        wisps(fx, x, y, R * (0.65 + q * 0.5), seed, E, a * 0.8);
        fx.style(ADD); fx.ring(x, y - 27 * sm, R * 0.45, 1, E[3], a * 0.55, 0.28);
        fx.ring(x, y - 58 * sm, R * 0.3, 1, E[3], a * 0.4, 0.28);
        fx.star(x, y - 5, R * 0.5 * a, E[4], a * 0.8);
        motes(fx, x, y - 16, R, f.t, E, 'light', a, 5, seed); light(r, x, y - 8, E, a * 1.1, 42);
      }
      break;
    }
    case 'dark':
      fx.style(GROUND); fx.ellipse(x, y, R * (hit ? 1 : d), R * 0.4 * (hit ? 1 : d), INK, hit ? a * 0.7 : d * 0.65);
      if (hit) {
        const h = (f.small ? 14 : 21) * out(q * 7) * clamp((1 - q) / 0.4);
        for (let i = 0; i < 3; i++) spike(fx, x + (i - 1) * R * 0.45, y, R * 0.35, h * (i === 1 ? 1 : 0.6), (i - 1) * 3, E, a);
        wisps(fx, x, y, R * (1.15 - q * 0.5), -t * 4, E, a * 0.7);
        motes(fx, x, y - 4, R * 1.5, f.t, E, 'dark', a, 5, seed);
      }
      break;
    case 'darkburst':
      fx.style(ALPHA); fx.circle(x, y - 6, R * 0.25 * (hit ? a : d), INK, 0.9);
      wisps(fx, x, y - 6, R * (hit ? 0.2 + out(q) : 1.3 - d), -t * 5, E, hit ? a : 0.6, 0.7);
      if (hit) { impact(fx, x, y, R, q, E, 'dark', seed); light(r, x, y, E, a * 0.6, 32); }
      break;
    case 'blood':
      fx.style(GROUND); fx.ellipse(x, y, R * (hit ? 0.8 : d * 0.8), R * (hit ? 0.3 : d * 0.3), E[0], hit ? a * 0.65 : 0.5);
      if (hit) {
        const h = 20 * sm * out(q * 7) * clamp((1 - q) / 0.35);
        spike(fx, x - R * 0.35, y, R * 0.26, h * 0.6, -3, E, a); spike(fx, x + R * 0.15, y, R * 0.3, h, 2, E, a);
        fx.style(ADD); arcBand(fx, x, y - 5, R * 0.8, -2.8 + q, 0.7 + q, 2.2, E[2], a * 0.75, 9, 0.7);
        motes(fx, x, y, R, f.t, E, 'blood', a, 4, seed);
      }
      break;
    case 'void': {
      const open = hit ? a : d, h = R * 1.3 * open, w = 3 * open;
      fx.style(ALPHA); fx.tri(x, y - 7 - h, x - w, y - 7, x, y - 7 + h, INK, 0.95);
      fx.tri(x, y - 7 - h, x + w, y - 7, x, y - 7 + h, E[0], 0.9);
      fx.style(ADD); fx.line(x, y - 7 - h, x - w, y - 7, 1, E[3], open); fx.line(x + w, y - 7, x, y - 7 + h, 1, E[4], open);
      if (hit) {
        const L = R * (0.6 + out(q) * 0.7);
        fx.band(x - L, y - 7 - L * 0.6, x + L, y - 7 + L * 0.6, 0.1, 2 * a, E[3], a);
        fx.band(x + L, y - 7 - L * 0.6, x - L, y - 7 + L * 0.6, 2 * a, 0.1, E[4], a * 0.85);
      }
      motes(fx, x, y - 7, R, f.t, E, 'void', open, 4, seed); break;
    }
    default: break;
  }
}

// ---- 선풍참·검막 반격: 속성별 재질과 중심의 여백 ----
function spin(r, g, f, E) {
  const fx = r.fx, k = clamp(f.t / f.life), x = f.x, y = f.y, t = f.t;
  const R = f.rad * (f.nova ? 0.3 + out(k * 1.4) * 0.7 : 1);
  const a = f.nova ? (1 - k) ** 1.2 : fade(f.t, f.life, 0.16);
  const style = f.style;
  energyCloud(fx, x, y - 2, R * 1.05, R * 0.5, t, E, a * 0.38, f.elem, 'ring');
  sparkStorm(fx, x, y - 4, R * 1.2, t, E, a * 0.85, f.elem, 16, style === 'dark');
  radiance(fx, x, y - 4, R * 0.7, E, a * 0.6, t);
  switch (style) {
    case 'fire':
      pixelCrescent(fx, x, y - 3, R * 0.88, t * 15, E, a * 0.65, 0.5);
      wisps(fx, x, y, R * 0.92, -t * 8, E, a * 0.7);
      for (let i = 0; i < 7; i++) { const aa = i * TAU / 7 + t * 2;
        flame(fx, x + Math.cos(aa) * R * 0.82, y + Math.sin(aa) * R * 0.4, 2, 6 + Math.sin(t * 9 + i) * 2, t * 7 + i, E, a * 0.8); }
      break;
    case 'ice':
      fx.style(GROUND); fx.ellipse(x, y, R, R * 0.43, E[1], a * 0.12);
      for (let i = 0; i < 9; i++) { const aa = i * TAU / 9, xx = Math.cos(aa) * R * 0.9, yy = Math.sin(aa) * R * 0.42;
        spike(fx, x + xx, y + yy, 3.5, (6 + i % 3 * 2) * out(t * 9), xx * 0.08, E, a); }
      wisps(fx, x, y, R * 0.98, 0.5, E, a * 0.35); break;
    case 'thunder':
      wisps(fx, x, y, R * 0.92, t * 4, E, a * 0.65);
      for (let i = 0; i < 3; i++) { const aa = i * TAU / 3 + t * 4;
        const xx = x + Math.cos(aa) * R * 0.85, yy = y + Math.sin(aa) * R * 0.4 - 4;
        lightning(fx, x + Math.cos(aa) * 10, y - 5, xx, yy, i * 17, g.t, E, a * 0.8, 2, 3, 6);
        fx.star(xx, yy, 2.5, E[4], a * 0.7); }
      break;
    case 'wind':
      for (let i = 0; i < 3; i++) wisps(fx, x, y - i * 3, R * (0.65 + i * 0.13), t * (8 + i) + i * 1.7, E, a * (0.65 - i * 0.12), 0.43, 2);
      motes(fx, x, y, R, -t, E, 'wind', a, 6, 31); break;
    case 'earth':
      cracks(fx, x, y, R, E, a * 0.75, 4);
      for (let i = 0; i < 6; i++) { const aa = i * TAU / 6 + 0.4, d = R * 0.84;
        crystal(fx, x + Math.cos(aa) * d, y + Math.sin(aa) * d * 0.42 - Math.abs(Math.sin(t * 4 + i)) * 4, aa, 5, 2.5, E, a); }
      wisps(fx, x, y, R * (0.4 + (t * 2 % 1) * 0.6), 0, E, a * 0.35); break;
    case 'poison':
      for (let i = 0; i < 5; i++) { const aa = i * TAU / 5 + t * 0.6, xx = x + Math.cos(aa) * R * 0.72, yy = y + Math.sin(aa) * R * 0.34;
        fx.style(GROUND); fx.ellipse(xx, yy, 7, 3, E[1], a * 0.25); }
      wisps(fx, x, y, R * 0.9, t * 0.8, E, a * 0.35); motes(fx, x, y, R, t, E, 'poison', a, 8, 5); break;
    case 'light':
      sigil(fx, x, y, R, t, E, a * 0.85);
      for (let i = 0; i < 6; i++) { const aa = i * TAU / 6 + t * 0.8;
        const xx = x + Math.cos(aa) * R * 0.8, yy = y + Math.sin(aa) * R * 0.4;
        crystal(fx, xx, yy - 3, -Math.PI / 2, 6, 1.5, E, a); }
      wisps(fx, x, y, R * 0.72, -t * 1.5, E, a * 0.55); break;
    case 'dark':
      fx.style(GROUND); fx.ellipse(x, y, R * 0.8, R * 0.32, INK, a * 0.25);
      for (let i = 0; i < 3; i++) wisps(fx, x, y - 4, R * (0.45 + i * 0.2), -t * 6 + i * 1.2, E, a * 0.6, 0.5, 2);
      motes(fx, x, y, R, t, E, 'dark', a, 8, 7); break;
    case 'blood':
      pixelCrescent(fx, x, y - 4, R * 0.86, t * 14, E, a * 0.8, 0.6);
      fx.style(ADD); arcBand(fx, x, y - 4, R * 0.94, t * 14 - 0.6, t * 14 + 1.4, 2, E[2], a * 0.45, 10, 0.6);
      break;
    case 'void':
      for (let i = 0; i < 5; i++) { const aa = i * TAU / 5 + Math.floor(t * 6) * 0.3, xx = x + Math.cos(aa) * R * 0.82, yy = y + Math.sin(aa) * R * 0.42;
        const len = 4 + Math.sin(t * 8 + i) * 2;
        fx.style(ALPHA); fx.band(xx - len, yy + 3, xx + len, yy - 3, 2.5, 0.1, E[0], a);
        fx.style(ADD); fx.line(xx - len, yy + 3, xx + len, yy - 3, 1, E[3], a * 0.85);
        fx.rect(Math.round(xx) - 2, Math.round(yy) + 4, 4, 1, E[4], a * 0.55); }
      break;
    default: wisps(fx, x, y, R, t * 9, E, a);
  }
  light(r, x, y - 5, E, a * 0.65, Math.min(55, R * 1.4));
}

function zone(r, g, f, E) {
  const fx = r.fx, x = f.x, y = f.y, R = f.rad, style = ELEMS[f.elem].key, t = f.t;
  const a = fade(t, f.life, 0.4);
  if (style === 'fire' || style === 'poison') energyCloud(fx, x, y - 3, R, R * 0.45, t, E, a * 0.32, x, style === 'fire' ? 'plume' : 'cloud');
  fx.style(GROUND); fx.ellipse(x, y, R, R * 0.42, E[0], a * 0.25);
  switch (style) {
    case 'fire':
      for (let i = 0; i < 5; i++) { const aa = rnd(x, i) * TAU, dd = R * (0.25 + rnd(y, i) * 0.5);
        flame(fx, x + Math.cos(aa) * dd, y + Math.sin(aa) * dd * 0.42, 1.7, 4 + Math.sin(t * 7 + i) * 1.7, t * 8 + i, E, a * 0.75); }
      motes(fx, x, y, R * 0.8, t, E, style, a * 0.7, 4, x); light(r, x, y, E, a * 0.3, R * 1.6); break;
    case 'ice':
      cracks(fx, x, y, R * 0.9, E, a * 0.5, x);
      wisps(fx, x, y, R, 0, E, a * 0.35);
      for (let i = 0; i < 4; i++) { const aa = i * TAU / 4 + x;
        crystal(fx, x + Math.cos(aa) * R * 0.6, y + Math.sin(aa) * R * 0.25, aa - 0.5, 3, 1, E, a * 0.55); }
      break;
    case 'wind':
      for (let i = 0; i < 2; i++) wisps(fx, x, y - i * 3, R * (0.8 - i * 0.24), t * 6 + i * 2, E, a * 0.55, 0.4, 2);
      motes(fx, x, y, R, -t, E, style, a * 0.6, 4, x); break;
    case 'poison':
      fx.style(GROUND);
      for (let i = 0; i < 4; i++) { const aa = i * TAU / 4 + x, dd = R * 0.45;
        fx.ellipse(x + Math.cos(aa) * dd, y + Math.sin(aa) * dd * 0.4, R * 0.5, R * 0.2, E[1], a * 0.3); }
      wisps(fx, x, y, R * 0.85, x, E, a * 0.4); motes(fx, x, y, R * 0.8, t, E, style, a, 6, x); break;
    default: wisps(fx, x, y, R, t, E, a * 0.5);
  }
}

function beam(r, g, f, E) {
  const fx = r.fx, k = clamp(f.t / f.life), a = (1 - k) ** 1.2;
  const x = f.x, y = f.y - 6, xx = f.x2, yy = f.y2 - 6, angle = Math.atan2(yy - y, xx - x);
  const nx = -Math.sin(angle), ny = Math.cos(angle), seed = f.seed ?? 0;
  fx.style(ADD); fx.band(x, y, xx, yy, f.w * 1.4 * a, f.w * 1.8 * a, E[2], a * 0.26);
  radiance(fx, xx, yy, f.w * 2, E, a, g.t);
  sparkStorm(fx, xx, yy, f.w * 2.8, f.t, E, a, seed, 12);
  if (ELEMS[f.elem].key === 'thunder') {
    lightning(fx, x, y, xx, yy, seed, g.t, E, a, 4, f.w * 0.6, 12);
    for (let i = 0; i < 2; i++) { const t = 0.35 + i * 0.3, bx = x + (xx - x) * t, by = y + (yy - y) * t, off = (i ? 1 : -1) * (10 + f.w);
      lightning(fx, bx, by, bx + (xx - x) * 0.12 + nx * off, by + (yy - y) * 0.12 + ny * off, seed + i + 5, g.t, E, a * 0.65, 1.5, 3, 4); }
  } else {
    // 황금빛 외피/얇은 심/양옆의 분리된 잔상. 화면을 흰 직사각형으로 덮지 않는다.
    const w = f.w * (0.45 + out(k * 8) * 0.3) * a;
    fx.style(ADD); fx.band(x, y, xx, yy, w * 0.3, w, E[2], a * 0.3);
    fx.band(x, y, xx, yy, 0.7, Math.max(0.7, w * 0.22), E[4], a * 0.85);
    for (let i = -1; i <= 1; i += 2) {
      const off = f.w * 0.55 * i;
      fx.band(x + nx * off, y + ny * off, xx + nx * off, yy + ny * off, 0.1, 1, E[3], a * 0.35);
    }
    for (let i = 0; i < 4; i++) { const t = (k * 1.6 + i / 4) % 1;
      fx.star(x + (xx - x) * t + nx * 3, y + (yy - y) * t + ny * 3, 1.5, E[3], a * 0.7); }
  }
  fx.style(ADD); fx.star(xx, yy, (3 + f.w * 0.15) * a, E[4], a * 0.75);
  light(r, x + (xx - x) * 0.4, y + (yy - y) * 0.4, E, a * 0.8, 40);
}

/** render.js의 기존 kind도 여기서 받아 한 가지 연출 문법으로 그린다. */
export function drawSkillFx(r, g, f) {
  const fx = r.fx, E = ELEMS[f.elem]?.ramp, k = clamp(f.t / f.life);
  if (f.kind === 'click') {
    fx.style(ADD); fx.ring(f.x, f.y - 6, 3 + out(k) * 6, 1, 0x9ae6ff, (1 - k) * 0.7);
    fx.star(f.x, f.y - 6, 2 * (1 - k), 0x9ae6ff, 1 - k); return true;
  }
  if (!E) return false;
  if (f.t < 0) return true;
  const x = f.x, y = f.y, style = ELEMS[f.elem].key, a = fade(f.t, f.life), R = f.rad;
  switch (f.kind) {
    case 'brand':
      for (const e of f.list) {
        if (!e.brand || e.dead) continue;
        const n = clamp(e.brand.acc / 200), hy = e.y - e.r - 12;
        radiance(fx, e.x, hy, 6 + n * 5, E, 0.6 + n * 0.3, g.t);
        crystal(fx, e.x, hy, g.t * 0.4, 8 + n * 5, 2 + n, E, 0.95);
        sparkStorm(fx, e.x, hy, 12 + n * 10, g.t, E, 0.7, e.id ?? 0, 8, true);
        sigil(fx, e.x, hy, 7 + n * 4, -g.t, E, 0.8, 1);
      }
      return true;
    case 'ward':
      energyCloud(fx, x, y, R, R * 0.6, f.t * 0.5, E, a * 0.7, f.elem, 'cells');
      fx.style(ADD); fx.ring(x, y, R, 1.2, E[3], a * 0.85, 0.6);
      fx.glow(x, y, R * 1.2, E[2], a * 0.2);
      for (let i = 0; i < 4; i++) {
        const aa = f.t * 0.8 + i * TAU / 4, xx = x + Math.cos(aa) * R, yy = y + Math.sin(aa) * R * 0.6;
        phantomBlade(fx, xx, yy, -Math.PI / 2, 12, 2, E, a); radiance(fx, xx, yy - 5, 6, E, a * 0.7, f.t);
      }
      sparkStorm(fx, x, y, R, f.t * 0.4, E, a * 0.6, f.elem, 12); return true;
    case 'pillar': pillar(r, g, f, E); return true;
    case 'spin': spin(r, g, f, E); return true;
    case 'zone': zone(r, g, f, E); return true;
    case 'beam': beam(r, g, f, E); return true;
    case 'shock':
      cracks(fx, x, y, R * out(k), E, 1 - k, x);
      wisps(fx, x, y, R * (0.2 + out(k) * 0.8), x, E, (1 - k) * 0.65);
      impact(fx, x, y, R, k, E, 'earth', x); return true;
    case 'implode': {
      const collapse = k < 0.4, q = collapse ? k / 0.4 : (k - 0.4) / 0.6, rr = R * (collapse ? 1 - out(q) * 0.85 : 0.15 + out(q) * 0.85);
      fx.style(ALPHA); fx.circle(x, y - 6, collapse ? R * 0.25 * (1 - q) : 2 * (1 - q), INK, 0.85);
      wisps(fx, x, y - 6, rr, -g.t * 6, E, 1 - k, 0.7);
      if (!collapse) impact(fx, x, y - 6, R, q, E, 'dark', x);
      light(r, x, y - 6, E, (1 - k) * 0.7, 36); return true;
    }
    case 'siphon': {
      for (let i = 0; i < 5; i++) {
        const q = clamp(k * 1.5 - i * 0.08), prev = clamp(q - 0.12), p = g.player;
        const at = v => [x + (p.x - x) * v + Math.sin(v * Math.PI) * (i % 2 ? -6 : 6), y - 6 + (p.y - y - 3) * v - Math.sin(v * Math.PI) * 8];
        const [xx, yy] = at(q), [px, py] = at(prev);
        fx.style(ADD); fx.band(px, py, xx, yy, 0.1, 1.5, E[2], (1 - k) * 0.7); fx.pixel(Math.round(xx), Math.round(yy), E[4], 1 - k);
      }
      return true;
    }
    case 'marks':
      for (const e of f.list) {
        const hy = e.y - (e.boss ? 34 : 24), urgent = clamp(1 - (f.life - f.t)), rr = 5 + Math.sin(g.t * 4) * 0.4;
        fx.style(ADD); arcBand(fx, e.x, hy, rr, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.05, k), 0.7, E[3], 0.8, 12);
        sigil(fx, e.x, hy, rr + 3, Math.PI / 4, E, 0.6 + urgent * 0.2, 1);
        crystal(fx, e.x, hy, Math.PI / 2, 6, 1.4, E, 0.9);
        wisps(fx, e.x, e.y, e.r + 3, -g.t, E, 0.35 + urgent * 0.25, 0.4, 2);
      }
      return true;
    case 'seal': {
      const armed = f.t >= f.arm, aa = armed ? a : a * 0.4, pulse = 0.7 + 0.15 * Math.sin(f.t * (4 + k * 6)), rad = 14;
      fx.style(GROUND); fx.ellipse(x, y, rad, rad * 0.46, E[0], aa * 0.25);
      wisps(fx, x, y, rad, f.a, E, aa * 0.75); wisps(fx, x, y, rad * 0.65, -f.t * 0.6, E, aa * 0.45, 0.46, 2);
      sigil(fx, x, y, rad * 1.05, f.a, E, aa * pulse);
      for (let i = 0; i < 4; i++) { const t = f.a + i * TAU / 4, c = Math.cos(t), s = Math.sin(t) * 0.46;
        fx.style(ADD); fx.band(x + c * 3, y + s * 3, x + c * 10, y + s * 10, 1.5, 0.2, E[3], aa * 0.75); }
      light(r, x, y, E, aa * 0.4, 24); return true;
    }
    case 'orbit':
      energyCloud(fx, x, y - 3, R, R * 0.7, f.t, E, a * 0.35, f.elem, 'cells');
      // 실제 세 비검 사이를 작은 칼날 여섯 자루가 반대 방향으로 지나간다.
      for (let i = 0; i < 6; i++) {
        const aa = -f.t * 4 + i * TAU / 6, rr = R * (i % 2 ? 1.2 : 0.75);
        const xx = x + Math.cos(aa) * rr, yy = y - 6 + Math.sin(aa) * rr * 0.8;
        flightBlade(fx, xx, yy, Math.atan2(-Math.cos(aa) * 0.8, Math.sin(aa)), 8 + i % 2 * 3, E, a * 0.65, 13);
      }
      fx.style(GROUND); fx.ring(x, y, R, 0.6, E[1], a * 0.25, 0.8);
      for (let i = 0; i < f.n; i++) {
        const aa = f.t * 7 + i * TAU / f.n, xx = x + Math.cos(aa) * R, yy = y - 6 + Math.sin(aa) * R * 0.8;
        fx.style(ADD); arcBand(fx, x, y - 6, R, aa - 0.65, aa, 1.3, E[2], a * 0.5, 6, 0.8);
        orbObj(fx, f.style, xx, yy, aa + Math.PI / 2, E, f.t, i);
      }
      light(r, x, y - 6, E, a * 0.45, 32); return true;
    case 'shield':
      radiance(fx, x, y - 5, 18, E, a * 0.6, f.t);
      energyCloud(fx, x, y - 7, 17, 14, f.t, E, a * 0.5, f.elem, 'ring');
      // 회전하는 갑주 조각과 윗쪽의 얇은 돔. 몸통은 비워 둔다.
      for (let i = 0; i < 5; i++) { const aa = f.t * 1.5 + i * TAU / 5, xx = x + Math.cos(aa) * 14, yy = y - 7 + Math.sin(aa) * 9;
        crystal(fx, xx, yy, aa + Math.PI / 2, 5, 1.6, E, a * 0.7); }
      wisps(fx, x, y - 6, 15, -f.t, E, a * 0.45, 0.85, 2); return true;
    case 'aura':
      energyJet(fx, x, y, 28, 11, f.t, E, a * 0.4, f.elem);
      wisps(fx, x, y, 12, -f.t * 1.5, E, a * 0.6);
      motes(fx, x, y - 3, 10, f.t, E, style, a * 0.75, 5, f.elem); light(r, x, y - 7, E, a * 0.4, 25); return true;
    case 'line':
    case 'chain': {
      const pts = f.kind === 'chain' ? f.pts : [[x, y], [f.x2, f.y2]];
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        const angle = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0);
        cleave(fx, (x0 + x1) / 2, (y0 + y1) / 2 - 6, angle, len, (f.w ?? 5) * 0.65 * (1 - k), E, (1 - k) * 0.8);
        fx.style(ADD); fx.star(x1, y1 - 6, 3 * (1 - k), E[3], 1 - k);
      }
      return true;
    }
    case 'bolt': lightning(fx, x, y - 6, f.x2, f.y2 - 6, x + y, g.t, E, 1 - k, 2, 3, 6); return true;
    default: return false;
  }
}

/** 모으기는 수렴하는 입자/진행 호, 조준은 정확한 범위와 이동 경로. */
export function drawSkillUI(r, g) {
  const p = g.player, fx = r.fx;
  if (p.charging) {
    const E = ELEMS[p.charging.elem].ramp, k = clamp(p.charging.k), hx = p.x + Math.cos(p.face) * 4, hy = p.y - 9;
    const rad = 15 - out(k) * 10;
    fx.style(ADD); fx.glow(hx, hy, 6, E[2], 0.12 + k * 0.1);
    arcBand(fx, hx, hy, rad, -g.t * 2, -g.t * 2 + Math.PI * 1.3, 1.2, E[3], 0.5 + k * 0.25, 10);
    for (let i = 0; i < 5; i++) {
      const q = (g.t * 1.1 + i / 5) % 1, aa = i * TAU / 5 + g.t * 0.5, d = 4 + (1 - q) * 14;
      fx.band(hx + Math.cos(aa) * (d + 2), hy + Math.sin(aa) * (d + 2), hx + Math.cos(aa) * d, hy + Math.sin(aa) * d, 0.1, 1, E[3], Math.sin(q * Math.PI) * 0.65);
    }
    fx.style(ALPHA);
    for (let i = 0; i < 5; i++) fx.rect(Math.round(p.x) - 7 + i * 3, Math.round(p.y) + 3, 2, 1, k >= (i + 1) / 5 ? E[4] : E[1], 0.9);
    if (k >= 1) {
      sigil(fx, hx, hy, 7, Math.PI / 4, E, 0.85, 1); fx.style(ADD); fx.star(hx, hy, 3.5, E[4], 0.8);
      wisps(fx, p.x, p.y, 11, -g.t, E, 0.6);
    }
    light(r, hx, hy, E, 0.3 + k * 0.3, 28);
  }
  if (p.aiming) {
    const A = p.aiming, E = ELEMS[A.elem].ramp;
    fx.style(GROUND); fx.ellipse(A.x, A.y, A.rad, A.rad * 0.46, E[0], 0.12);
    fx.style(ADD); fx.ring(A.x, A.y, A.rad, 0.8, E[3], 0.55, 0.46);
    sigil(fx, A.x, A.y, A.rad, 0, E, 0.85);
    crystal(fx, A.x, A.y - 2, Math.PI / 2, 5, 1.5, E, 0.85);
    for (let i = 1; i < 9; i++) {
      const k = i / 9, pulse = 0.35 + 0.3 * Math.sin(g.t * 5 - i);
      fx.style(ADD); fx.pixel(Math.round(p.x + (A.x - p.x) * k), Math.round(p.y - 6 + (A.y - p.y + 6) * k), E[3], pulse);
    }
  }
}

// ---- 히든 스킬: 면을 가진 검/폭발/파편으로 구성한 화면 전체 필살기 ----
// 참고 화면: Hyper Light Drifter의 단단한 초승달, Dead Cells의 큰 타격 실루엣.
// 시간은 updateHidden의 0.9초 준비와 10회 타격에 맞추되 상태·피해·지속시간은 쓰지 않는다.
function phantomBlade(fx, x, y, angle, len, width, E, a = 1) {
  const L = Math.max(10, Math.round(len)), w = Math.max(1, Math.round(width)), turn = (Math.round(angle / TAU * 32) % 32 + 32) % 32;
  const c = Math.cos(turn * TAU / 32), s = Math.sin(turn * TAU / 32), padX = Math.abs(s) * w * 2 + 2, padY = Math.abs(c) * w * 2 + 2;
  const bounds = [Math.floor(Math.min(-c * 8, c * L) - padX), Math.floor(Math.min(-s * 8, s * L) - padY), Math.ceil(Math.max(-c * 8, c * L) + padX), Math.ceil(Math.max(-s * 8, s * L) + padY)];
  pixelForm(fx, `b:${L}:${w}:${turn}`, x, y, E, a, bounds, (xx, yy) => {
    const v = xx * c + yy * s, u = -xx * s + yy * c;
    if (v >= -8 && v <= -5 && Math.abs(u) <= Math.max(1, w * 0.4)) return 3;
    if (v > -5 && v < 4 && Math.abs(u) <= Math.max(0.6, w * 0.22)) return 1;
    if (v >= 4 && v <= 6 && Math.abs(u) <= w * 1.7) return u < 0 ? 2 : 3;
    const reach = v < L * 0.7 ? (v - 6) / Math.max(1, L * 0.7 - 6) : (L - v) / (L * 0.3);
    if (v <= 6 || v > L || Math.abs(u) > w * reach) return -1;
    return Math.abs(u) <= 0.6 ? 4 : u < 0 ? 1 : u < w * reach * 0.5 ? 3 : 2;
  });
}

/** 양끝이 뾰족한 한 장의 참격. */
function cleave(fx, x, y, angle, len, width, E, a = 1) {
  const c = Math.cos(angle), s = Math.sin(angle), nx = -s, ny = c;
  const ax = x - c * len * 0.5, ay = y - s * len * 0.5, bx = x + c * len * 0.5, by = y + s * len * 0.5;
  fx.style(ALPHA);
  fx.tri(ax, ay, x + nx * width, y + ny * width, bx, by, E[1], a * 0.85);
  fx.tri(ax, ay, bx, by, x - nx * width * 0.55, y - ny * width * 0.55, E[3], a);
  fx.style(ADD); fx.band(ax, ay, bx, by, 0.2, 0.5, E[4], a * 0.85);
}

/** 채워진 결정 조각의 결계. 프레임별 꼭짓점 배열을 만들지 않는다. */
function plate(fx, x, y, angle, size, E, a) {
  fx.style(ALPHA);
  for (let i = 0; i < 6; i++) {
    const aa = angle + i * TAU / 6, ab = angle + (i + 1) * TAU / 6;
    fx.tri(x, y, x + Math.cos(aa) * size, y + Math.sin(aa) * size * 1.3,
      x + Math.cos(ab) * size, y + Math.sin(ab) * size * 1.3, E[i % 2 ? 2 : 1], a * 0.65);
  }
  phantomBlade(fx, x, y + size * 0.55, -Math.PI / 2, size * 1.2, size * 0.18, E, a);
}

/** 들쭉날쭉한 외곽을 가진 두꺼운 충격파 면. */
function shockfront(fx, x, y, radius, width, E, alpha, seed = 0, squash = 0.58) {
  fx.style(ALPHA);
  const n = 24;
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n, b = (i + 1) * TAU / n;
    const ra = radius * (0.94 + rnd(seed, i % n) * 0.06), rb = radius * (0.94 + rnd(seed, (i + 1) % n) * 0.06);
    const ia = Math.max(0, ra - width), ib = Math.max(0, rb - width);
    const ax = x + Math.cos(a) * ra, ay = y + Math.sin(a) * ra * squash, bx = x + Math.cos(b) * rb, by = y + Math.sin(b) * rb * squash;
    const cx = x + Math.cos(a) * ia, cy = y + Math.sin(a) * ia * squash, dx = x + Math.cos(b) * ib, dy = y + Math.sin(b) * ib * squash;
    fx.tri(ax, ay, bx, by, cx, cy, E[i % 3 ? 2 : 3], alpha);
    fx.tri(bx, by, dx, dy, cx, cy, E[2], alpha * 0.8);
  }
}

function hiddenCrown(r, x, y, E, key, q, seed, strength = 1) {
  const fx = r.fx, a = (1 - clamp(q)) ** 1.3, radius = (24 + out(q) * 66) * strength;
  shockfront(fx, x, y, radius, (1 - q) * 8 + 1, E, a * 0.7, seed);
  impact(fx, x, y, radius * 0.8, q, E, key, seed, 10);
  switch (key) {
    case 'fire':
      for (let i = 0; i < 9; i++) { const t = i * TAU / 9 + seed;
        flame(fx, x + Math.cos(t) * radius * 0.64, y + Math.sin(t) * radius * 0.3, 4 * strength,
          (18 + rnd(seed, i) * 16) * a * strength, q * 9 + i, E, a); }
      break;
    case 'ice':
    case 'earth':
      for (let i = 0; i < 7; i++) { const t = i * TAU / 7 + seed, ox = Math.cos(t) * radius * 0.7;
        spike(fx, x + ox, y + Math.sin(t) * radius * 0.32, (key === 'ice' ? 7 : 14) * strength,
          (20 + rnd(seed, i) * 20) * out(q * 8) * a * strength, ox * 0.16, E, a); }
      break;
    case 'thunder':
      for (let i = 0; i < 4; i++) { const xx = x + (i - 1.5) * 28 * strength;
        lightning(fx, xx - 8, y - 110, xx, y + Math.sin(i * 2) * 14, seed + i, q, E, a, 4, 5, 8); }
      break;
    case 'wind':
      for (let i = 0; i < 3; i++) { fx.style(ADD); arcBand(fx, x, y - i * 6, radius * (0.65 + i * 0.14), q * 10 + i * 2, q * 10 + i * 2 + 3.4, 5, E[3], a * 0.7, 14, 0.5); }
      break;
    case 'poison':
      for (let i = 0; i < 7; i++) { const t = i * TAU / 7 + seed, xx = x + Math.cos(t) * radius * 0.65, yy = y + Math.sin(t) * radius * 0.3 - out(q) * 12;
        fx.style(ALPHA); fx.ellipse(xx, yy, 11 * strength, 8 * strength, E[1 + i % 2], a * 0.45);
        fx.style(ADD); arcBand(fx, xx, yy, 8, -2.5, 0, 1.5, E[3], a * 0.7, 5); }
      break;
    case 'light':
      for (let i = 0; i < 6; i++) { const aa = -Math.PI + i * Math.PI / 5, xx = x + Math.cos(aa) * radius * 0.7, yy = y + Math.sin(aa) * radius * 0.5;
        phantomBlade(fx, xx, yy + 16, -Math.PI / 2, 30 * a + 10, 3, E, a * 0.8); }
      fx.style(ADD); fx.star(x, y - 20, 22 * a, E[4], a * 0.7); break;
    case 'dark':
      fx.style(ALPHA); fx.ellipse(x, y - 20, 25 * out(q * 6) * a + 3, 32 * out(q * 6) * a + 3, INK, a * 0.95);
      fx.style(ADD); arcBand(fx, x, y - 20, 28 * a + 5, q * -6, q * -6 + 5, 4, E[3], a, 18, 1.15);
      motes(fx, x, y - 20, radius, q * 2, E, 'dark', a, 12, seed); break;
    case 'blood':
      for (let i = 0; i < 3; i++) { fx.style(ALPHA); arcBand(fx, x, y - 8, radius * 0.85, q * 8 + i * 2.1, q * 8 + i * 2.1 + 2.8, 12 * a + 1, E[2], a, 14, 0.6); }
      break;
    case 'void':
      fx.style(ALPHA); fx.ellipse(x, y - 18, 14 * a + 2, 40 * out(q * 7) * a + 3, INK, a * 0.95);
      for (let i = 0; i < 3; i++) cleave(fx, x, y - 14 + (i - 1) * 18, (i % 2 ? -1 : 1) * 0.5, radius * 2, 5 * a, E, a);
      break;
  }
}

/** 조합의 각 검술은 자기 물체/운동을 갖고, 제한된 개수로 순차 등장한다. */
function hiddenLayer(r, g, L, time, alpha, seed, cx, cy, W, H) {
  if (time < 0 || alpha <= 0) return;
  const fx = r.fx, E = ELEMS[L.elem].ramp, key = ELEMS[L.elem].key, s = seed % 997 + L.arch * 13;
  const count = Math.min(5, Math.max(2, Math.round(L.n * 0.4))), speed = 0.8 + L.speed * 0.25;
  const cycle = (time * speed) % 0.7, a = alpha * (1 - cycle / 0.7), rot = L.rot;
  switch (L.key) {
    case 'wave':
      for (let i = 0; i < 2; i++) {
        const q = (time * speed * 0.8 + i * 0.5) % 1, x = -50 + q * (W + 100), y = cy + (i ? 27 : -25);
        pixelCrescent(fx, x - 7, y, 32 + L.p1 * 16, 0, E, alpha * 0.16);
        pixelCrescent(fx, x, y, 32 + L.p1 * 16, 0, E, alpha);
        motes(fx, x - 12, y, 26, time, E, key, alpha, 4, s + i);
      }
      break;
    case 'spin':
      for (let i = 0; i < 3; i++) {
        const rad = 36 + i * 24, aa = time * (4 + i) * rot + i * 1.8;
        pixelCrescent(fx, cx, cy - 4, rad, aa, E, alpha * (0.68 - i * 0.15), 0.7);
      }
      break;
    case 'dash':
    case 'cross': {
      const period = Math.floor(time / 0.27), q = time % 0.27 / 0.27;
      const x = W * (0.2 + rnd(s, period) * 0.6), y = H * (0.3 + rnd(s, period + 10) * 0.4);
      cleave(fx, x, y, L.angle + (period % 2 ? 0.6 : -0.6), W * (0.65 + out(q) * 0.3), 13 * (1 - q), E, alpha * (1 - q));
      if (L.key === 'cross') cleave(fx, x, y, L.angle + Math.PI / 2, H * 0.9, 9 * (1 - q), E, alpha * (1 - q));
      impact(fx, x, y, 26, q, E, key, s); break;
    }
    case 'strike':
      for (let i = 0; i < 3; i++) {
        const q = (time * 1.5 + i / 3) % 1, x = 45 + rnd(s, i) * (W - 90), y = 80 + rnd(s, i + 8) * (H - 110);
        pillar(r, g, { x, y, rad: 21, t: q * 0.6, hitAt: 0.15, life: 0.6, seed: s + i, style: key }, E);
      }
      break;
    case 'rain':
      for (let i = 0; i < count + 3; i++) {
        const q = (time * 1.4 + rnd(s, i)) % 1, x = 25 + rnd(s, i + 8) * (W - 50), ground = 105 + rnd(s, i + 17) * 75;
        phantomBlade(fx, x + (1 - q) * 24, ground - (1 - q) * 180, Math.PI / 2 + 0.1, 21 + i % 3 * 6, 2.5, E, alpha * 0.85);
        if (q > 0.7) impact(fx, x, ground, 16, (q - 0.7) / 0.3, E, key, s + i, 4);
      }
      break;
    case 'shield':
      for (let i = 0; i < 5; i++) { const aa = i * TAU / 5 + time * rot * 0.8, xx = cx + Math.cos(aa) * 65, yy = cy + Math.sin(aa) * 35;
        plate(fx, xx, yy - 10, aa * 0.2, 12 + L.p1 * 5, E, alpha * 0.7); }
      shockfront(fx, cx, cy, 38 + cycle * 115, 4, E, a * 0.5, s); break;
    case 'orbit':
      for (let i = 0; i < count; i++) {
        const aa = time * 2 * rot + i * TAU / count, rad = 60 + L.p1 * 20, xx = cx + Math.cos(aa) * rad, yy = cy + Math.sin(aa) * rad * 0.5;
        phantomBlade(fx, xx, yy, aa - Math.PI / 2, 25 + L.p2 * 15, 3.5, E, alpha * 0.9);
        fx.style(ADD); arcBand(fx, cx, cy, rad, aa - 0.5, aa, 2.5, E[2], alpha * 0.5, 6, 0.5);
      }
      break;
    case 'chain': {
      const frame = Math.floor(time / 0.16), q = time % 0.16 / 0.16;
      for (let i = 0; i < 3; i++) { const n = Math.max(0, frame - i), xx = 35 + rnd(s, n) * (W - 70), yy = 65 + rnd(s, n + 21) * (H - 95), aa = rnd(s, n + 31) * Math.PI;
        cleave(fx, xx, yy, aa, 45 + out(q) * 35, 9 * (1 - q), E, alpha * (1 - i * 0.25) * (1 - q * 0.7));
        phantomBlade(fx, xx, yy + 6, aa, 22, 2.5, E, alpha * (0.7 - i * 0.2)); }
      break;
    }
    case 'buff':
      phantomBlade(fx, cx, cy + 12, -Math.PI / 2, 72, 8, E, alpha * 0.9);
      for (let i = 0; i < 5; i++) { const aa = i * TAU / 5 + time * 0.3;
        crystal(fx, cx + Math.cos(aa) * 46, cy - 10 + Math.sin(aa) * 33, aa, 14, 3.5, E, alpha * 0.75); }
      break;
  }
}

/** 주 속성이 화면의 풍경 자체를 바꾼다. 작은 스킬을 확대하는 것과 별도로 설계한다. */
function hiddenWorld(r, S, x, y, time, alpha, W, H, finale = false) {
  if (alpha < 0.02) return;
  const fx = r.fx, E = ELEMS[S.domE].ramp, key = ELEMS[S.domE].key, seed = S.seed;
  const pulse = 0.75 + 0.25 * Math.sin(time * 9) ** 2, a = alpha * pulse;
  const R = finale ? 135 : 100, sky = y - 47;
  // 두꺼운 볼륨 뒤의 발광장과 바닥 셀 무늬: 그림자·밝은 심·빛 번짐을 분리한다.
  fx.style(ADD); fx.glow(x, y - 24, R * 1.7, E[2], alpha * 0.38);
  fx.glow(x, sky, R * 0.9, E[3], alpha * 0.22);
  energyCloud(fx, x, y + 9, R * 1.25, R * 0.55, time * 0.7, E, alpha * 0.7, seed, 'cells');
  switch (key) {
    case 'fire':
      // 불꽃 날개처럼 양쪽에서 휘어 오르는 연결된 화염 기둥.
      for (let i = 0; i < 3; i++) {
        const off = (i - 1) * 43, h = i === 1 ? 104 : 78 + Math.sin(time * 4 + i) * 9;
        energyJet(fx, x + off, y + Math.abs(off) * 0.13, h, i === 1 ? 24 : 18, time + i * 0.3, E, a * (i === 1 ? 0.8 : 0.65), seed + i);
      }
      for (let i = 0; i < 6; i++) { const aa = i * Math.PI / 5, xx = x - Math.cos(aa) * R * 0.84;
        flame(fx, xx, y + Math.sin(aa) * 20, 5, 16 + Math.sin(time * 7 + i) * 5, time * 6 + i, E, a); }
      break;
    case 'ice':
      energyCloud(fx, x, sky, 78, 49, time * 0.6, E, a * 0.5, seed);
      for (let i = 0; i < 10; i++) { const aa = i * TAU / 10 + time * 0.12, rr = 45 + i % 2 * 15;
        crystal(fx, x + Math.cos(aa) * rr, sky + Math.sin(aa) * rr * 0.72, aa, 24 + i % 3 * 8, 5, E, a * 0.95); }
      for (let i = 0; i < 5; i++) { const xx = x + (i - 2) * 30;
        spike(fx, xx, y + 14 + Math.sin(i * 2) * 8, 8, 20 + Math.sin(time * 4 + i) * 7, (i - 2) * 3, E, a); }
      break;
    case 'thunder':
      energyCloud(fx, x, sky - 23, 107, 23, time * 0.6, E, a * 0.45, seed);
      for (let i = 0; i < 5; i++) {
        const xx = x + (i - 2) * 37, ground = y + Math.sin(i * 2.3) * 17, on = 0.55 + 0.45 * Math.sin(time * 8 - i * 1.2) ** 2;
        lightning(fx, xx - 12, 9, xx, ground, seed + i, time, E, a * on, 6, 6, 11);
        radiance(fx, xx, ground, 17, E, a * on, time);
        if (i === 2) energyJet(fx, xx, ground, 116, 14, time, E, a * 0.75, seed);
      }
      break;
    case 'wind':
      energyCloud(fx, x, y - 37, 49, 68, -time, E, a * 0.65, seed, 'plume');
      for (let i = 0; i < 5; i++) {
        const yy = y - i * 17, rr = 38 + i * 11, aa = time * (5 + i * 0.6) + i;
        fx.style(ADD); arcBand(fx, x + Math.sin(time * 3 + i) * 4, yy, rr, aa, aa + 4.4, 5 - i * 0.5, E[3], a * 0.8, 16, 0.32);
      }
      break;
    case 'earth':
      energyCloud(fx, x, y, 115, 42, time * 0.7, E, a * 0.55, seed);
      for (let i = 0; i < 7; i++) {
        const aa = i * TAU / 7 + 0.7, xx = x + Math.cos(aa) * 72, yy = y + Math.sin(aa) * 30;
        spike(fx, xx, yy, 17, 28 + Math.sin(time * 3 + i) * 7, Math.cos(aa) * 9, E, a * 0.9);
        crystal(fx, xx + Math.sin(time * 2 + i) * 8, yy - 32 - Math.abs(Math.sin(time * 2 + i)) * 13, time + i, 13, 5, E, a);
      }
      break;
    case 'poison':
      energyCloud(fx, x - 28, sky + 14, 63, 43, time, E, a * 0.65, seed);
      energyCloud(fx, x + 34, y - 13, 69, 38, time + 0.5, E, a * 0.55, seed + 1);
      for (let i = 0; i < 8; i++) {
        const k = (time * 0.35 + i / 8) % 1, xx = x + (rnd(seed, i) - 0.5) * 175, yy = y + 12 - k * 93, rr = 3 + k * 5;
        fx.style(ALPHA); fx.circle(xx, yy, rr, E[1], a * 0.65);
        fx.style(ADD); arcBand(fx, xx, yy, rr, -2.8, -0.4, 1.2, E[3], a * 0.9, 6); fx.star(xx - 1, yy - 1, 2, E[4], a * 0.7);
      }
      break;
    case 'light':
      energyJet(fx, x, y + 6, 138, 27, time, E, a * 0.75, seed);
      for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 4; i++) {
        const xx = x + side * (24 + i * 18), yy = y - 31 - Math.sin(i / 3 * Math.PI) * 27;
        crystal(fx, xx, yy, -Math.PI / 2 + side * (0.4 + i * 0.2), 30 + i * 5, 6 - i * 0.6, E, a * 0.9);
      }
      fx.style(ADD); fx.ring(x, sky - 24, 25, 2, E[3], a * 0.75, 0.35); fx.star(x, sky, 18, E[4], a * 0.8); break;
    case 'dark':
      energyCloud(fx, x, sky + 8, 77, 61, -time, E, a * 0.9, seed, 'ring');
      fx.style(ALPHA); fx.ellipse(x, sky + 8, 35, 32, INK, a * 0.95);
      fx.style(ADD); fx.glow(x + 32, sky - 9, 24, E[3], a * 0.6);
      for (let i = 0; i < 3; i++) {
        const aa = -time * (3 + i) + i * 2;
        arcBand(fx, x, sky + 8, 38 + i * 13, aa, aa + 4, 4 - i, E[3], a * (0.9 - i * 0.2), 16, 0.78);
      }
      sparkStorm(fx, x, sky + 8, 135, time * 1.2, E, a, seed, 30, true); break;
    case 'blood':
      energyCloud(fx, x, sky - 4, 56, 53, time, E, a * 0.85, seed);
      fx.style(ALPHA); fx.circle(x, sky - 4, 28, E[1], a * 0.7);
      fx.style(ADD); fx.glow(x, sky - 4, 47, E[2], a * 0.4);
      for (let i = 0; i < 3; i++) {
        const aa = time * 5 + i * TAU / 3;
        arcBand(fx, x, y - 14, 62 + i * 12, aa, aa + 2.9, 8, E[3], a * 0.85, 14, 0.6);
      }
      break;
    case 'void':
      energyCloud(fx, x, sky + 14, 96, 65, time, E, a * 0.8, seed, 'cells');
      for (let i = 0; i < 5; i++) {
        const xx = x + (i - 2) * 31, yy = sky + Math.sin(time * 2 + i) * 17;
        cleave(fx, xx, yy, -1.15 + i * 0.13, 72, 7, E, a * 0.85);
        fx.style(ADD);
        for (let j = 0; j < 3; j++) fx.rect(Math.round(xx + Math.sin(time * 4 + j) * 9) - 7, Math.round(yy + (j - 1) * 13), 8 + j * 4, 2, E[3 + j % 2], a * 0.7);
      }
      break;
  }
  sparkStorm(fx, x, y - 17, R * 1.3, time, E, alpha * 0.9, seed + 31, finale ? 48 : 34);
  for (let i = 0; i < Math.min(3, S.elems.length); i++) {
    const P = ELEMS[S.elems[i]].ramp, aa = time * 0.6 + i * TAU / 3;
    const xx = x + Math.cos(aa) * 68, yy = y - 13 + Math.sin(aa) * 25;
    radiance(fx, xx, yy, 23, P, alpha * 0.55, time); light(r, xx, yy, P, alpha * 0.8, 88);
  }
}

export function drawHiddenSkill(r, g, W, H) {
  const h = g.hidden; if (!h) return;
  const S = h.spec, t = h.t, D = S.duration, fx = r.fx, E = ELEMS[S.domE].ramp, key = ELEMS[S.domE].key;
  const cx = Math.max(75, Math.min(W - 75, g.player.x)), cy = Math.max(85, Math.min(H - 45, g.player.y - 2));
  const intro = out(t / 0.3), outro = clamp((D - t) / 0.4), finishAt = 0.9 + 0.9 * Math.max(0.1, D - 1.3);
  const body = out((t - 0.8) / 0.25) * clamp((finishAt + 0.2 - t) / 0.4);
  fx.style(ALPHA); fx.rect(0, 0, W, H, INK, (t < 0.9 ? 0.57 : 0.32) * intro * outro);
  // 시네마스코프 프레임: HUD를 덮지 않고 화면 위아래의 긴장감만 만든다.
  fx.rect(0, 0, W, 11 * intro * outro, INK, 0.9); fx.rect(0, H - 11 * intro * outro, W, 11 * intro * outro, INK, 0.9);
  if (t < 1) {
    const k = clamp(t / 0.9), rad = 22 + (1 - out(k)) * 60;
    for (let i = 0; i < 5; i++) { const el = S.elems[i % S.elems.length], P = ELEMS[el].ramp, aa = i * TAU / 5 - t * 1.5;
      phantomBlade(fx, cx + Math.cos(aa) * rad, cy + Math.sin(aa) * rad * 0.45, aa + Math.PI, 17 + k * 7, 2.8, P, intro * 0.85);
    }
    energyCloud(fx, cx, cy - 18, 40 + (1 - k) * 18, 39, -t, E, intro * 0.7, S.seed, 'ring');
    energyCloud(fx, cx, cy + 3, 63, 30, t * 0.5, E, intro * 0.6, S.seed, 'cells');
    sparkStorm(fx, cx, cy - 14, 88 * (1 - k) + 26, t, E, intro, S.seed, 30, true);
    radiance(fx, cx, cy - 14, 28 + k * 15, E, intro, t);
    hiddenFlights(fx, S, cx, cy, t, intro, W, H, 'gather');
    chargeCrown(fx, cx, cy, t, E, intro * clamp((1 - t) / 0.25));
    phantomBlade(fx, cx, cy + 13, -Math.PI / 2, 32 + out(k) * 35, 5 + k * 2, E, intro * 0.9);
    sigil(fx, cx, cy, 30 + k * 9, -t * 0.8, E, intro * 0.65);
    light(r, cx, cy - 18, E, intro * 0.7, 95);
  }
  if (t >= 0.9 && t < finishAt + 0.2) {
    const active = t - 0.9;
    hiddenWorld(r, S, cx, cy, active, body, W, H);
    // 첫 타격은 단단한 속성 폭발, 조합별 운동은 그 뒤 시차를 두고 붙는다.
    const first = (t - 0.9) / 0.5;
    if (first < 1) hiddenCrown(r, cx, cy, E, key, first, S.seed, 0.8);
    const layerCount = Math.min(5, S.layers.length);
    for (let i = 0; i < layerCount; i++) {
      const L = S.layers[i], u = t - 0.9 - i * 0.11;
      hiddenLayer(r, g, L, u, body * (i === 0 ? 0.82 : 0.5), S.seed, cx, cy, W, H);
    }
    // 무작위 백색 노이즈 대신 적중 박자에 동기화된 결정 파편.
    const beat = ((t - 0.9) / Math.max(0.1, D - 1.3) * 10) % 1;
    fx.style(ADD); fx.glow(cx, cy - 12, 49, E[3], (1 - beat) ** 3 * body * 0.34);
    hiddenFlights(fx, S, cx, cy, active, body, W, H);
    const interval = Math.max(0.1, D - 1.3) / 10, tick = Math.floor(active / interval);
    // 마지막 두 검흔만 재구성한다. 프레임별 누적이나 백색 점멸은 없다.
    for (let n = Math.max(0, tick - 1); n <= Math.min(9, tick); n++) {
      const q = (active - n * interval) / (interval * 1.65), P = ELEMS[S.elems[n % S.elems.length]].ramp;
      const aa = (n % 2 ? -0.42 : 0.42) + (rnd(S.seed, n + 91) - 0.5) * 0.38;
      cinematicCut(fx, cx + (rnd(S.seed, n + 44) - 0.5) * 65, cy - 13 + (rnd(S.seed, n + 63) - 0.5) * 55, aa, W * 0.56, q, P, body * 0.85, S.seed + n);
    }
  }
  if (t >= finishAt) {
    const q = clamp((t - finishAt) / Math.max(0.1, D - finishAt)), al = (1 - q) ** 1.2;
    hiddenWorld(r, S, cx, cy, t, al * 0.8, W, H, true);
    hiddenCrown(r, cx, cy, E, key, q, S.seed, S.rank === '극의' ? 1.35 : 1.2);
    for (let i = 0; i < 3; i++) {
      const u = clamp(q - i * 0.12), reach = 25 + out(u * 1.5) * W * (0.58 + i * 0.08);
      shockfront(fx, cx, cy, reach, 9 * (1 - u) + 1, ELEMS[S.elems[i % S.elems.length]].ramp, al * (0.7 - i * 0.15), S.seed + i);
    }
    // 결정타: 실물 형태의 거대 검이 꽂힌 뒤, 여운 속으로 부서진다.
    energyJet(fx, cx, cy + 2, H * 0.85, 30 * al + 10, t, E, al * 0.9, S.seed);
    phantomBlade(fx, cx, cy - 118 - (1 - out(q * 8)) * 45, Math.PI / 2, 123, 13, E, al);
    radiance(fx, cx, cy - 8, 75, E, al, t);
    hiddenFlights(fx, S, cx, cy, q, al, W, H, 'release');
    shatteredCrown(fx, S, cx, cy, q, al);
    cinematicCut(fx, cx, cy - 12, -0.32, W * 0.75, q, E, al, S.seed);
    if (q < 0.24) { fx.style(ADD); fx.rect(0, 0, W, H, E[4], 0.25 * (1 - q / 0.24)); }
    light(r, cx, cy - 15, E, al * 1.65, 150);
  }
}
