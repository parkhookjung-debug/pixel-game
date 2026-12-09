// sim.js — 전투와 스테이지 진행. 그리기와 DOM은 모른다: render.js가 이 상태를 읽어 그리고, hud.js가 메뉴를 띄운다.
// 1/60초 고정 틱으로만 움직인다 (pixelcore의 app 루프가 update(dt)를 부른다).
import { elemBurst, hitSpark, stepParts } from './pfx.js?v=mxfmhiz4';
import { SKILLS, ELEMS, ARCHS, RELICS, genHidden } from './data.js?v=mxfmhiz4';
import { swordStats } from './forge.js?v=mxfmhiz4';

export const W = 384, H = 216;
export const ARENA = { x0: 12, y0: 22, x1: W - 12, y1: H - 10 };
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hyp = Math.hypot;
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return Math.abs(d); };

export const STAGES = [
  { name: '변방 마을', mid: '산적 두목 곰발', boss: '변방 군벌 철수염', mobs: ['grunt', 'grunt', 'archer', 'bomber'] },
  { name: '청죽림', mid: '죽림 자객 연', boss: '청죽 검귀', mobs: ['grunt', 'archer', 'brute', 'shield', 'bomber'] },
  { name: '설령', mid: '빙곰 장군', boss: '설령의 마녀', mobs: ['grunt', 'archer', 'caster', 'shield', 'shaman', 'nest'] },
  { name: '황도', mid: '근위대장 철벽', boss: '황도의 폭군', mobs: ['archer', 'brute', 'caster', 'shield', 'shaman', 'bloater', 'stalker'] },
  { name: '마왕성', mid: '사천왕 흑익', boss: '검마(劍魔)', mobs: ['brute', 'caster', 'shield', 'shaman', 'nest', 'bloater', 'stalker', 'bomber'] },
  // 갈림길에서만 가는 땅 (데드셀처럼 더 위험한 대신 검혼 +50%·장 끝에 비급 하나 더). 그림은 비슷한 땅을 빌린다 (look)
  { name: '폐광', mid: '광산 두목 쇠망치', boss: '광맥의 거신', mobs: ['grunt', 'bomber', 'bomber', 'brute', 'nest', 'shield'], look: 1, sig: [0, 0], danger: true },
  { name: '독늪', mid: '늪지기 두꺼비', boss: '늪의 마녀', mobs: ['bloater', 'nest', 'shaman', 'stalker', 'archer', 'caster'], look: 2, sig: [4, 2], danger: true },
];
/** 땅마다 바닥 기믹 (전투 방에서): 청죽림 죽창 · 설령 빙판(미끄러짐) · 황도 화살 함정 · 마왕성 용암 · 폐광 낙석(적도 맞는다) · 독늪 독 웅덩이 */
const HAZARD = ['', 'bamboo', 'ice', 'arrows', 'lava', 'rocks', 'bog'];
/** 갈림길: 각 장에서 고를 수 있는 땅 (1장 변방 마을, 5장 마왕성은 정해져 있다) */
const ROUTE = { 2: [2, 6], 3: [3, 7], 4: [4] };
/** 장 하나의 길: 첫 전투 방 → 문 고르기 둘 → 중간 보스 → 문 고르기 둘 → 최종 보스 */
const PLAN = ['fight', 'pick', 'pick', 'mid', 'pick', 'pick', 'boss'];
/** 문: 스컬처럼 문에 보상이 그려져 있고, 골라 들어간 방을 정리하면 그 보상을 받는다 */
export const DOORS = {
  skill: { name: '검술의 문', tag: '전투', desc: '방을 정리하면 스킬 보상', w: 3 },
  souls: { name: '검혼의 문', tag: '전투', desc: '방을 정리하면 검혼 한 무더기', w: 3 },
  relic: { name: '비급의 문', tag: '전투 · 정예 하나', desc: '방을 정리하면 비급 셋 중 하나', w: 1 },
  cursed: { name: '저주의 문', tag: '전투 · 정예 가득', desc: '대부분 정예. 정리하면 비급 + 스킬 + 검혼 2배', w: 1 },
  trial: { name: '시련의 문', tag: '전투 · 처치 목표', desc: '제한 시간 안에 목표만큼 베면 비급, 못 하면 검혼 조금', w: 1 },
  shop: { name: '상점', tag: '싸움 없음', desc: '검혼으로 회복·비급·스킬을 산다', w: 1.5 },
  rest: { name: '쉼터', tag: '싸움 없음', desc: '체력 40% 회복', w: 1 },
};
/** 슬롯 해금 시점: 시작 1칸, 1장 중간보스 2칸, 1장 최종보스 3칸, 2장 중간보스 4칸, 2장 최종보스 5칸 */
const UNLOCK = { '1-mid': 2, '1-boss': 3, '2-mid': 4, '2-boss': 5 }; // 키는 몇 번째 장(깊이)

// ---- 적의 행동: 계획(plan)은 단계(step)의 줄. 패링당하면 줄 전체가 끊긴다 ----------------------------------------
const S = {
  wait: (d) => ({ d }),
  chase: (d, range) => ({ d, tick(e, g, dt) {
    const p = g.player, a = Math.atan2(p.y - e.y, p.x - e.x); e.face = a;
    if (hyp(p.x - e.x, p.y - e.y) > range) { e.x += Math.cos(a) * e.spd * dt; e.y += Math.sin(a) * e.spd * dt; e.moving = true; } else this.d = 0;
  } }),
  keep: (d, lo, hi) => ({ d, start(e) { this.side = Math.random() < 0.5 ? -1 : 1; }, tick(e, g, dt) {
    const p = g.player, a = Math.atan2(p.y - e.y, p.x - e.x), dd = hyp(p.x - e.x, p.y - e.y); e.face = a;
    let m = dd < lo ? -1 : dd > hi ? 1 : 0, sa = a + (Math.PI / 2) * this.side;
    e.x += (Math.cos(a) * m + Math.cos(sa) * 0.5) * e.spd * dt; e.y += (Math.sin(a) * m + Math.sin(sa) * 0.5) * e.spd * dt; e.moving = true;
  } }),
  windup: (d) => ({ d, start(e, g) { e.tele = d; e.teleMax = d; aim(e, g); }, tick(e, g, dt) { e.tele -= dt; if (e.tele > 0.25) aim(e, g, 0.08); }, end(e) { e.tele = 0; } }),
  melee: (range, arc, dmg, stag = 1) => ({ d: 0.12, range, arc, start(e, g) { g.enemyMelee(e, range, arc, dmg, stag); } }),
  lunge: (dist, dur) => ({ d: dur, ldist: dist, start(e) { this.a = e.face; }, tick(e, g, dt) { e.x += (Math.cos(this.a) * dist / dur) * dt; e.y += (Math.sin(this.a) * dist / dur) * dt; } }),
  charge: (dist, dur, dmg) => ({ d: dur, dist, start(e) { this.a = e.face; this.hit = false; e.charging = true; }, tick(e, g, dt) {
    e.x += (Math.cos(this.a) * dist / dur) * dt; e.y += (Math.sin(this.a) * dist / dur) * dt;
    const p = g.player;
    if (!this.hit && hyp(p.x - e.x, p.y - e.y) < e.r + p.r + 6) { this.hit = true; g.enemyMelee(e, e.r + 14, Math.PI, dmg, 1.6); }
  }, end(e) { e.charging = false; } }),
  shoot: (n, spread, speed, dmg, kind) => ({ d: 0.05, start(e, g) {
    for (let i = 0; i < n; i++) { const a = e.face + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0); g.bullet(e, a, speed, dmg, kind); }
    g.emit('shoot', e);
  } }),
  ring: (n, speed, dmg, off = 0) => ({ d: 0.05, start(e, g) { for (let i = 0; i < n; i++) g.bullet(e, off + (i / n) * TAU, speed, dmg, 'orb'); g.emit('shoot', e); } }),
  spiral: (d, rate, speed, dmg) => ({ d, start() { this.acc = 0; this.a = Math.random() * TAU; }, tick(e, g, dt) {
    this.acc += rate * dt;
    while (this.acc >= 1) { this.acc--; this.a += 0.42; g.bullet(e, this.a, speed, dmg, 'orb'); g.bullet(e, this.a + Math.PI, speed, dmg, 'orb'); }
  } }),
  summon: (n, type) => ({ d: 0.1, start(e, g) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.spawnAt(type, e.x + Math.cos(a) * 30, e.y + Math.sin(a) * 30); } } }),
  // ---- 보스 전용: 패링으로 끊을 수 없는 바닥 위험 지대. 경고를 보고 피하거나 대시(무적)로 넘긴다 ----
  /** 내려찍기: mode 'line' 플레이어 쪽 일렬 · 'ring' 보스 둘레 · 'player' 플레이어 자리(+흩뿌림) · 'rain' 무작위 */
  slam: (mode, n, rad, warn, dmg) => ({ d: 0.05, start(e, g) {
    const p = g.player, a = Math.atan2(p.y - e.y, p.x - e.x);
    for (let i = 0; i < n; i++) {
      let x, y, w = warn;
      if (mode === 'line') { x = e.x + Math.cos(a) * (22 + i * rad * 1.7); y = e.y + Math.sin(a) * (22 + i * rad * 1.7); w += i * 0.08; }
      else if (mode === 'ring') { const b = (i / n) * TAU + e.t; x = e.x + Math.cos(b) * rad * 2.4; y = e.y + Math.sin(b) * rad * 2.4; }
      else if (mode === 'rain') { x = R(ARENA.x0 + 16, ARENA.x1 - 16); y = R(ARENA.y0 + 16, ARENA.y1 - 16); if (i === 0) { x = p.x; y = p.y; } w += i * 0.05; }
      else { x = p.x + (i ? R(-34, 34) : 0); y = p.y + (i ? R(-26, 26) : 0); }
      g.hazard({ shape: 'circle', x, y, rad, warn: w, life: w + 0.25, dmg, ramp: e.ramp });
    }
    g.emit('shoot', e);
  } }),
  /** 검선: 보스에서 뻗는 직선. offs = 플레이어 방향 기준 각도들, sweep = 터진 뒤 도는 속도(rad/s) */
  laser: (offs, warn, dmg, sweep = 0) => ({ d: warn, start(e, g) {
    const p = g.player, a = Math.atan2(p.y - e.y, p.x - e.x); e.tele = warn; e.teleMax = warn;
    for (const o of offs) g.hazard({ shape: 'line', x: e.x, y: e.y, a: a + o, len: 420, w: 5, warn, life: warn + (sweep ? 1.0 : 0.3), dmg, sweep, ramp: e.ramp });
  }, end(e) { e.tele = 0; } }),
  /** 충격파: 보스에서 퍼지는 고리 n겹 (대시로 넘는다) */
  shock: (n, gap, speed, dmg) => ({ d: Math.max(0.05, (n - 1) * gap + 0.05), start() { this.k = 0; this.acc = 0; }, tick(e, g, dt) {
    this.acc -= dt;
    while (this.k < n && this.acc <= 0) { this.k++; this.acc += gap || 1; g.hazard({ shape: 'wave', x: e.x, y: e.y, warn: 0.3, speed, max: 300, w: 4, life: 0.3 + 300 / speed, dmg, ramp: e.ramp }); g.shake = Math.max(g.shake, 2); }
  } }),
  /** 끌어당김: d초 동안 플레이어를 보스 쪽으로 (걸어서 버틸 수 있다) */
  vortex: (d, pull) => ({ d, start(e, g) { e.tele = d; e.teleMax = d; g.hazard({ shape: 'vortex', owner: e, x: e.x, y: e.y, warn: 99, life: d, dmg: 0, ramp: e.ramp }); }, tick(e, g, dt) {
    const p = g.player; if (p.dashT > 0 || g.hidden) return;
    const dx = e.x - p.x, dy = e.y - p.y, dd = hyp(dx, dy) || 1; if (dd > 160 || dd < e.r + 10) return;
    p.x += (dx / dd) * pull * dt; p.y += (dy / dd) * pull * dt;
  }, end(e) { e.tele = 0; } }),
  /** 추적탄: 잠시 플레이어를 따라오는 구슬 (클릭으로 튕겨낼 수 있다) */
  homing: (n, speed, dmg) => ({ d: 0.05, start(e, g) {
    for (let i = 0; i < n; i++) { const a = e.face + (n > 1 ? (i / (n - 1) - 0.5) * 2.2 : 0); g.bullet(e, a, speed, dmg, 'orb'); const b = g.projs[g.projs.length - 1]; b.homeP = 1.6; b.turn = 2.6; b.life = 3.2; }
    g.emit('shoot', e);
  } }),
  // ---- 새 잡몹의 행동 ----
  /** 폭탄귀: 멈춰 서서 심지에 불을 붙인다. d초 뒤 그 자리가 터진다 (그 전에 베어도 폭발은 남는다) */
  fuse: (d, rad) => ({ d, start(e, g) { e.tele = d; e.teleMax = d; e.fuse = true; g.hazard({ shape: 'circle', x: e.x, y: e.y, rad, warn: d, life: d + 0.25, dmg: e.dmg, foes: e.dmg * 2, ramp: e.ramp }); },
    end(e, g) { e.tele = 0; if (g && !e.dead) { e.hp = 0; e.selfKill = true; g.killEnemy(e); } } }),
  /** 무당: 주변 적을 치유하고 4초간 강하게 (빠르기 ×1.35, 공격력 ×1.25) */
  bless: (rad) => ({ d: 0.1, start(e, g) {
    for (const f of g.enemies) {
      if (f === e || f.dead || hyp(f.x - e.x, f.y - e.y) > rad) continue;
      f.hp = Math.min(f.maxHp, f.hp + f.maxHp * (f.boss ? 0.03 : 0.25)); f.buffT = 4;
      g.fx.push({ kind: 'link', x: e.x, y: e.y, x2: f.x, y2: f.y, t: 0, life: 0.35, ramp: e.ramp });
    }
    g.emit('shoot', e);
  } }),
  /** 광폭화: 체력 절반에서 한 번. 포효와 함께 충격파 */
  roar: () => ({ d: 0.9, start(e, g) { e.tele = 0.9; e.teleMax = 0.9; g.emit('enrage', e); g.shake = Math.max(g.shake, 5); g.burst(e.x, e.y, e.ramp ? e.ramp[3] : 0xff5060, 30, 160); },
    end(e, g) {
      e.tele = 0; if (!g) return;
      g.hazard({ shape: 'wave', x: e.x, y: e.y, warn: 0, speed: 150, max: 300, w: 5, life: 2, dmg: e.dmg * 0.8, ramp: e.ramp });
      // 중간 보스: 호위 무당 둘을 부른다. 호위가 살아 있는 동안 보스는 받는 피해 ×0.3 (호위부터 베라)
      if (e.boss === 1) {
        e.guards = [-1, 1].map((k) => g.spawnNow('shaman', e.x + k * 60, e.y + 30, { hpMul: 1.6, guard: e }));
        g.fx.push({ kind: 'tether', owner: e, x: e.x, y: e.y, t: 0, life: 999, ramp: e.ramp });
      }
    } }),
  /** 최후의 결전(최종 보스 체력 25%): 싸울 수 있는 땅이 줄어든다. 밖에 서 있으면 계속 아프다 */
  lastStand: () => ({ d: 1.0, start(e, g) { e.tele = 1; e.teleMax = 1; g.emit('lastStand', e); g.shake = Math.max(g.shake, 6);
    g.fx.push({ kind: 'arena', owner: e, x: (ARENA.x0 + ARENA.x1) / 2, y: (ARENA.y0 + ARENA.y1) / 2 + 4, r0: 230, r1: 96, rad: 230, t: 0, life: 999, next: 0, dmg: e.dmg * 0.35 }); },
    end(e) { e.tele = 0; } }),
  blink: () => ({ d: 0.12, start(e, g) {
    const p = g.player; g.burst(e.x, e.y, e.ramp[3], 14);
    e.x = clamp(p.x - Math.cos(p.face) * 34, ARENA.x0 + 10, ARENA.x1 - 10); e.y = clamp(p.y - Math.sin(p.face) * 34, ARENA.y0 + 10, ARENA.y1 - 10);
    g.burst(e.x, e.y, e.ramp[3], 14); aim(e, g);
  } }),
};
/** 보스마다 고유 패턴 (장마다 하나씩). d = 공격력, k = 템포(광폭화하면 빨라진다) */
const PI = Math.PI;
const SIG = {
  mid: [
    // 1장 산적 두목 곰발: 땅 내려찍기 — 앞으로 바위가 줄지어 터진다
    (e, d, k) => e.plan.push(S.chase(1.2, 70), S.windup(0.6 * k), S.slam('line', 6, 13, 0.45, d * 1.2), ...(e.enraged ? [S.windup(0.35), S.slam('line', 6, 13, 0.4, d * 1.2)] : []), S.wait(0.7)),
    // 2장 죽림 자객 연: 순간이동 베기 → 추적 비수
    (e, d, k) => { for (let i = 0; i < (e.enraged ? 3 : 2); i++) e.plan.push(S.blink(), S.windup(0.4 * k), S.melee(30, 1.2, d, 1)); e.plan.push(S.windup(0.4 * k), S.homing(e.enraged ? 5 : 3, 90, d * 0.7), S.wait(0.7)); },
    // 3장 빙곰 장군: 충격파 + 둘레 얼음 기둥
    (e, d, k) => e.plan.push(S.chase(1.2, 40), S.windup(0.7 * k), S.shock(e.enraged ? 2 : 1, 0.6, 110, d), S.slam('ring', 6, 14, 0.6, d * 1.1), S.wait(0.8)),
    // 4장 근위대장 철벽: 창끝 검선 세 줄기 → 그 길로 돌진
    (e, d, k) => e.plan.push(S.keep(0.8, 60, 120), S.laser(e.enraged ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.35, 0, 0.35], 0.7 * k, d * 1.2), S.windup(0.3), S.charge(150, 0.45, d * 1.3), S.wait(0.8)),
    // 5장 사천왕 흑익: 끌어당김 → 회전 베기 → 깃털 추적탄
    (e, d, k) => e.plan.push(S.vortex(1.4, 55), S.melee(52, PI, d * 1.4, 1.3), S.wait(0.3), S.homing(e.enraged ? 7 : 5, 85, d * 0.6), S.wait(0.8)),
  ],
  lord: [
    // 1장 군벌 철수염: 따라오는 내려찍기 세 번 → 충격파
    (e, d, k) => { for (let i = 0; i < 3; i++) e.plan.push(S.windup(0.35 * k), S.slam('player', e.enraged ? 3 : 1, 18, 0.55, d * 1.3)); e.plan.push(S.windup(0.5 * k), S.shock(e.enraged ? 2 : 1, 0.5, 120, d), S.wait(0.8)); },
    // 2장 청죽 검귀: 십자 검선 → 엇갈린 X (광폭화하면 도는 검선)
    (e, d, k) => e.plan.push(S.blink(), S.laser([0, PI / 2, PI, -PI / 2], 0.75 * k, d * 1.3), S.laser([PI / 4, (3 * PI) / 4, -PI / 4, (-3 * PI) / 4], 0.6 * k, d * 1.3), ...(e.enraged ? [S.laser([0, PI / 2, PI, -PI / 2], 0.6, d * 1.3, 1.1)] : []), S.wait(0.7)),
    // 3장 설령의 마녀: 고드름 비 + 추적 구슬
    (e, d, k) => e.plan.push(S.keep(0.6, 90, 140), S.windup(0.5 * k), S.slam('rain', e.enraged ? 14 : 9, 14, 0.8, d * 1.1), S.homing(4, 80, d * 0.6), S.wait(0.9)),
    // 4장 황도의 폭군: 충격파 세 겹 → 부채꼴 검선
    (e, d, k) => e.plan.push(S.windup(0.6 * k), S.shock(e.enraged ? 4 : 3, 0.55, 100, d), S.laser([-0.6, -0.3, 0, 0.3, 0.6], 0.7 * k, d * 1.2), S.wait(0.8)),
    // 5장 검마: 도는 검선 → 끌어당김 → 회전 베기 → 검의 비
    (e, d, k) => e.plan.push(S.windup(0.5 * k), S.laser([0, 2.09, 4.19], 0.7 * k, d * 1.3, e.enraged ? 1.4 : 0.9), S.vortex(1.1, 60), S.melee(54, PI, d * 1.5, 1.3), S.slam('rain', e.enraged ? 12 : 8, 15, 0.7, d * 1.2), S.wait(0.7)),
  ],
};
/** 보스 공통: 체력 절반에서 광폭화(한 번), 그 뒤로는 고유 패턴이 잦아지고 빨라진다 */
function bossThink(e, g, which) {
  if (!e.enraged && e.hp < e.maxHp / 2) { e.enraged = true; e.plan.push(S.roar()); return true; }
  if (which === 'lord' && !e.last && e.hp < e.maxHp / 4) { e.last = true; e.plan.push(S.lastStand()); return true; }
  if (Math.random() < (e.enraged ? 0.6 : 0.42)) { const L = STAGES[e.stage - 1], k = L?.sig ? L.sig[which === 'mid' ? 0 : 1] : (e.stage - 1) % 5; SIG[which][k](e, e.dmg, e.enraged ? 0.78 : 1); return true; }
  return false;
}
function aim(e, g, k = 1) { const p = g.player, a = Math.atan2(p.y - e.y, p.x - e.x); let d = a - e.face; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; e.face += d * k; }
const R = (a, b) => a + Math.random() * (b - a);

/** 적 종류: 수치 + 행동 고르기. 단계(stage)마다 체력 ×(1 + 0.55(s-1)), 공격력 ×(1 + 0.18(s-1)) */
export const ETYPES = {
  grunt: { r: 5, hp: 34, spd: 44, dmg: 8, think(e) { e.plan.push(S.chase(3, 18), S.windup(0.55), S.lunge(9, 0.08), S.melee(22, 1.0, e.dmg, 1.4), S.wait(R(0.5, 0.9))); } },
  archer: { r: 5, hp: 24, spd: 38, dmg: 7, think(e) { e.plan.push(S.keep(R(1.2, 1.8), 70, 120), S.windup(0.5), S.shoot(1, 0, 112, e.dmg, 'arrow'), S.wait(0.6)); } },
  brute: { r: 8, hp: 90, spd: 30, dmg: 16, think(e) { e.plan.push(S.chase(4, 24), S.windup(0.85), S.lunge(14, 0.1), S.melee(30, 1.2, e.dmg, 1.8), S.wait(1)); } },
  caster: { r: 5, hp: 36, spd: 34, dmg: 7, think(e) { e.plan.push(S.keep(1.2, 90, 140), S.windup(0.7), S.shoot(5, 0.9, 82, e.dmg, 'orb'), S.wait(1)); } },
  // 떼거리 졸개: 약하지만 무리 지어 쉬지 않고 몸으로 부딪혀 온다 (닿으면 피해)
  swarm: { r: 4, hp: 12, spd: 54, dmg: 5, contact: true, think(e) { e.plan.push(S.chase(1.5, 0)); } },
  // ---- 새 잡몹 (생김새는 있는 그림을 빌리고 tint 속성 색으로 물든다: look/tint) ----
  // 폭탄귀: 다가와 멈춰 심지를 태우고 터진다. 터지는 원은 다른 적도 휩쓴다 (몰아서 터뜨려라)
  bomber: { r: 4, hp: 20, spd: 60, dmg: 15, look: 'swarm', tint: 0, think(e) { e.plan.push(S.chase(4, 18), S.fuse(0.9, 26)); } },
  // 방패병: 앞에서 오는 평타는 85% 막는다. 뒤·옆을 치거나, 패링으로 무너뜨리거나, 스킬로
  shield: { r: 6, hp: 70, spd: 34, dmg: 10, look: 'brute', tint: 4, guard: 1.05, think(e) { e.plan.push(S.chase(3, 22), S.windup(0.6), S.lunge(10, 0.08), S.melee(26, 1.1, e.dmg, 1.6), S.wait(R(0.6, 1))); } },
  // 무당: 멀리서 주변 적을 치유하고 강하게 만든다 — 먼저 잡아야 한다
  shaman: { r: 5, hp: 40, spd: 32, dmg: 6, look: 'caster', tint: 8, think(e) { e.plan.push(S.keep(1.3, 100, 150), S.windup(0.6), S.bless(130), S.wait(R(1.4, 2))); } },
  // 독 둥지: 움직이지 않고 4초마다 떼거리 셋을 깐다
  nest: { r: 7, hp: 60, spd: 0, dmg: 4, look: 'dummy', tint: 5, think(e) { e.plan.push(S.windup(3.6), S.summon(3, 'swarm'), S.wait(0.6)); } },
  // 부풀이: 느리게 다가와 부딪히고, 죽으면 독 구슬 8발이 사방으로 터진다 (클릭으로 튕겨낼 수 있다)
  bloater: { r: 7, hp: 50, spd: 26, dmg: 9, look: 'brute', tint: 5, contact: true, onDeath: 'ring', think(e) { e.plan.push(S.chase(1.5, 0)); } },
  // 추격귀: 쫓는 동안 점점 빨라진다 (평타에 맞으면 다시 느려진다)
  stalker: { r: 4, hp: 28, spd: 30, dmg: 7, look: 'swarm', tint: 7, contact: true, accel: 0.4, think(e) { e.plan.push(S.chase(1.5, 0)); } },
  dummy: { r: 6, hp: 99999, spd: 0, dmg: 6, think(e) { e.plan.push(S.wait(R(0.6, 1.4)), S.windup(0.8), S.melee(26, 1.2, e.dmg, 1.2), S.wait(0.6)); } },
  dummyArcher: { r: 5, hp: 99999, spd: 0, dmg: 5, think(e) { e.plan.push(S.wait(R(0.8, 1.6)), S.windup(0.6), S.shoot(1, 0, 100, e.dmg, 'arrow'), S.wait(0.4)); } },
  mid: { r: 10, hp: 900, spd: 50, dmg: 12, boss: 1, think(e, g) {
    if (bossThink(e, g, 'mid')) return;
    const d = e.dmg, k = e.enraged ? 0.8 : 1, p = Math.floor(Math.random() * 4);
    if (p === 0) e.plan.push(S.chase(2, 26), S.windup(0.6 * k), S.lunge(12, 0.08), S.melee(32, 1.1, d, 1), S.windup(0.38 * k), S.lunge(12, 0.08), S.melee(32, 1.1, d, 1), S.windup(0.55 * k), S.lunge(16, 0.1), S.melee(36, 1.3, d * 1.4, 1.2), S.wait(0.8));
    else if (p === 1) e.plan.push(S.keep(1, 80, 130), S.windup(0.6 * k), S.shoot(7, 1.2, 118, d * 0.7, 'arrow'), S.wait(0.35), S.shoot(6, 1.0, 118, d * 0.7, 'arrow'), S.wait(0.8));
    else if (p === 2) e.plan.push(S.chase(2, 40), S.windup(1.0 * k), S.melee(50, Math.PI, d * 1.5, 1.4), S.wait(1));
    else e.plan.push(S.windup(0.7 * k), S.charge(150, 0.5, d * 1.3), S.wait(0.9));
  } },
  lord: { r: 11, hp: 1700, spd: 62, dmg: 14, boss: 2, think(e, g) {
    if (bossThink(e, g, 'lord')) return;
    const d = e.dmg, k = e.enraged ? 0.78 : 1, p = Math.floor(Math.random() * 5);
    if (p === 0) { e.plan.push(S.chase(2, 26)); for (let i = 0; i < 5; i++) e.plan.push(S.windup((i === 0 ? 0.55 : i === 4 ? 0.6 : 0.32) * k), S.lunge(10, 0.07), S.melee(34, 1.15, i === 4 ? d * 1.6 : d, 1)); e.plan.push(S.wait(0.7)); }
    else if (p === 1) e.plan.push(S.windup(0.5 * k), S.spiral(2.2, 14, 78, d * 0.6), S.wait(0.6));
    else if (p === 2) e.plan.push(S.windup(0.6 * k), S.summon(3, 'grunt'), S.wait(0.6));
    else if (p === 3) e.plan.push(S.blink(), S.windup(0.45 * k), S.melee(34, 1.2, d * 1.5, 1.2), S.wait(0.6));
    else e.plan.push(S.windup(0.7 * k), S.ring(16, 86, d * 0.6), S.wait(0.5), S.ring(16, 86, d * 0.6, Math.PI / 16), S.wait(0.8));
  } },
};

/** 정예 변이: 잡몹이 금빛 기운을 두르고 강해진다. 쓰러뜨리면 검혼 5배·게이지 +8 */
export const ELITES = {
  huge: { name: '거대', apply(e) { e.r = Math.round(e.r * 1.4); e.maxHp *= 4; e.dmg = Math.round(e.dmg * 1.3); e.heavy = true; } },
  swift: { name: '신속', apply(e) { e.maxHp *= 2.5; e.baseSpd *= 1.6; } },
  volatile: { name: '폭발', apply(e) { e.maxHp *= 2.5; } },
  regen: { name: '재생', apply(e) { e.maxHp *= 3; } },
};
function applyElite(e, key) { e.elite = key; ELITES[key].apply(e); e.maxHp = Math.round(e.maxHp); e.hp = e.maxHp; }
const ELITE_KEYS = Object.keys(ELITES);

let UID = 1;
export class Enemy {
  constructor(type, x, y, stage, o = {}) {
    const T = ETYPES[type], s = stage - 1;
    this.id = UID++; this.type = type; this.x = x; this.y = y; this.r = T.r;
    this.maxHp = this.hp = Math.round(T.hp * (1 + 0.55 * s) * (o.hpMul ?? 1));
    this.spd = T.spd * (1 + 0.06 * s); this.dmg = Math.round(T.dmg * (1 + 0.18 * s));
    this.boss = T.boss ?? 0; this.name = o.name ?? ''; this.stage = o.land ?? stage; // stage = 땅 (고유 기술·색), 세기는 깊이(생성자 인자)로
    this.plan = []; this.step = null; this.stepT = 0; this.tele = 0; this.teleMax = 1;
    this.stagger = 0; this.groggy = 0; this.posture = 0; this.stun = 0; this.slow = 0;
    this.burn = 0; this.burnDps = 0; this.poison = 0; this.poisonT = 0; this.dotAcc = 0;
    this.flash = 0; this.dead = false; this.face = 0; this.kx = 0; this.ky = 0; this.moving = false; this.t = Math.random() * 10;
    this.ramp = null; // render.js가 종류와 스테이지로 정한다
    this.look = T.look; this.tint = T.tint; this.baseSpd = this.spd; this.rush = 0; this.buffT = 0;
    if (o.dmgMul) this.dmg = Math.round(this.dmg * o.dmgMul);
    if (o.guard) this.guardOf = o.guard;
    if (o.elite) applyElite(this, o.elite);
  }
  update(dt, g) {
    this.t += dt; this.flash = Math.max(0, this.flash - dt); this.moving = false;
    this.buffT = Math.max(0, this.buffT - dt);
    const T = ETYPES[this.type];
    if (T.accel) this.rush = Math.min(2.5, this.rush + T.accel * dt);
    this.spd = this.baseSpd * (1 + this.rush) * (this.buffT > 0 ? 1.35 : 1);
    // 정예 '재생': 1.5초 동안 맞지 않으면 초당 4% 회복
    if (this.elite === 'regen' && this.t - (this.lastHit ?? -9) > 1.5) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.04 * dt);
    // 상태 이상 (0.5초마다 한 번씩 피해)
    if (this.burn > 0 || this.poison > 0) {
      this.burn = Math.max(0, this.burn - dt); this.poisonT = Math.max(0, this.poisonT - dt); if (this.poisonT <= 0) this.poison = 0;
      this.dotAcc += dt;
      if (this.dotAcc >= 0.5) { this.dotAcc -= 0.5; const dmg = (this.burn > 0 ? this.burnDps * 0.5 : 0) + this.poison * 1.2; if (dmg > 0) g.hitEnemy(this, dmg, { dot: true }); if (this.dead) return; }
    }
    this.slow = Math.max(0, this.slow - dt);
    this.groggy = Math.max(0, this.groggy - dt); this.posture = Math.max(0, this.posture - dt * 0.25);
    if (Math.abs(this.kx) + Math.abs(this.ky) > 0.1) { this.x += this.kx * dt; this.y += this.ky * dt; this.kx *= 0.86; this.ky *= 0.86; }
    this.x = clamp(this.x, ARENA.x0 + this.r, ARENA.x1 - this.r); this.y = clamp(this.y, ARENA.y0 + this.r, ARENA.y1 - this.r);
    if (this.stagger > 0 || this.stun > 0) { this.stagger = Math.max(0, this.stagger - dt); this.stun = Math.max(0, this.stun - dt); return; }
    const d2 = dt * (this.slow > 0 ? 0.5 : 1);
    if (!this.step) {
      if (!this.plan.length) ETYPES[this.type].think(this, g);
      this.step = this.plan.shift(); this.stepT = 0; this.step.start?.(this, g);
      if (!this.step) return;
    }
    const st = this.step;
    this.stepT += d2; st.tick?.(this, g, d2);
    if (this.step === st && this.stepT >= st.d) { st.end?.(this, g); if (this.step === st) this.step = null; }
  }
  /** 패링당함: 하던 공격(연속기 전부)이 끊긴다 */
  interrupt(t) { this.step?.end?.(this, null); this.plan = []; this.step = null; this.tele = 0; this.charging = false; this.stagger = Math.max(this.stagger, t); }
}

export class Player {
  constructor() {
    Object.assign(this, { x: W / 2, y: H / 2 + 20, r: 5, hp: 100, maxHp: 100, face: 0, swingT: 0, swingDur: 0.17, swingIdx: 0, swingAng: 0, swingArc: 1.25, swingReach: 26,
      swingHit: null, thrust: false, queued: false, combo: 0, comboT: 0, maxCombo: 0, parryWin: 0, parryMax: 0.14, lastWin: -9, dashT: 0, dashCd: 0, dashAng: 0, invuln: 0, recoil: 0,
      buffT: 0, shieldT: 0, skills: [null, null, null, null, null], slots: 1, cds: [0, 0, 0, 0, 0], sk: [{}, {}, {}, {}, {}], gauge: 0, hurtT: 0, walk: 0, vx: 0, vy: 0, moving: false });
  }
}

/** 게임 한 판 */
export function createSim(hooks = {}) {
  const g = {
    t: 0, state: 'idle', player: new Player(), enemies: [], projs: [], fx: [], parts: [], floats: [],
    stage: 1, phase: 'intro', spawnQ: 0, spawnT: 0, hitstop: 0, shake: 0, kills: 0, lab: false,
    hidden: null, hiddenSpec: null, timers: [], boss: null, flash: 0, slowmo: 0,
    sword: swordStats(0), souls: [], runSouls: 0,
    emit(name, data) { hooks.event?.(name, data); },
  };
  const P = () => g.player;
  g.after = (sec, fn) => g.timers.push({ t: sec, fn });
  /** 강화 수치를 검에 반영 (main이 대장간 상태로 부른다) */
  g.setSword = (lv, path, dye, hidden, variant) => { g.sword = swordStats(lv, path, dye, hidden, variant); };

  // ---- 입력 → 플레이어 -----------------------------------------------------------------------------------------
  function updatePlayer(dt, I) {
    const p = P();
    if (I.aim) p.face = Math.atan2(I.aim[1] - p.y, I.aim[0] - p.x);
    p.aim = I.aim ? [I.aim[0], I.aim[1]] : null; // 마우스가 가리키는 곳 (스킬이 겨냥한다)
    // 마우스 클릭 자리: 0.12초 동안 그 자리를 지나는 적 탄을 되돌려 보낸다 (튕겨내기는 정확히 클릭해야 한다)
    p.clickT = Math.max(0, (p.clickT ?? 0) - dt);
    if (I.click) { p.click = [I.click[0], I.click[1]]; p.clickT = 0.12; g.fx.push({ kind: 'click', x: I.click[0], y: I.click[1] + 6, t: 0, life: 0.2 }); }
    const hadShield = p.shieldT > 0;
    for (const k of ['parryWin', 'dashCd', 'invuln', 'recoil', 'buffT', 'shieldT', 'hurtT', 'wardT']) p[k] = Math.max(0, (p[k] ?? 0) - dt);
    if (hadShield && p.shieldT <= 0) shieldBurst();
    for (let i = 0; i < 5; i++) p.cds[i] = Math.max(0, p.cds[i] - dt);
    let mx = (I.right ? 1 : 0) - (I.left ? 1 : 0), my = (I.down ? 1 : 0) - (I.up ? 1 : 0);
    const l = hyp(mx, my); if (l) { mx /= l; my /= l; }
    if (!I.aim && l) p.face = Math.atan2(my, mx);
    if (p.dashT > 0) {
      p.dashT -= dt; p.x += Math.cos(p.dashAng) * 300 * dt; p.y += Math.sin(p.dashAng) * 300 * dt;
      if (Math.random() < 0.7) g.parts.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.25, max: 0.25, c: 0x9ab4ff, s: 2 });
    } else {
      const sp = 96 * (p.recoil > 0 ? 0.35 : 1) * (p.swingT > 0 ? 0.7 : 1) * (p.spinning ? 0.6 : p.charging || p.aiming ? 0.75 : 1);
      if (g.chapter && HAZARD[g.stage - 1] === 'ice') { // 설령의 빙판: 미끄러진다 (천천히 붙고 천천히 멈춘다)
        const k = Math.min(1, dt * 3.2); p.vx += (mx * sp * 1.1 - p.vx) * k; p.vy += (my * sp * 1.1 - p.vy) * k; p.x += p.vx * dt; p.y += p.vy * dt;
      } else { p.vx = mx * sp; p.vy = my * sp; p.x += mx * sp * dt; p.y += my * sp * dt; }
      p.moving = l > 0; if (l) p.walk += dt * 10;
    }
    p.x = clamp(p.x, ARENA.x0 + p.r, ARENA.x1 - p.r); p.y = clamp(p.y, ARENA.y0 + p.r, ARENA.y1 - p.r);
    if (I.dashPressed && p.dashCd <= 0 && p.dashT <= 0) {
      p.dashT = 0.13; p.dashCd = 0.55 * (has('wind') ? 0.7 : 1); p.invuln = Math.max(p.invuln, 0.2); p.dashAng = l ? Math.atan2(my, mx) : p.face; g.emit('dash');
      if (has('blink')) { g.fx.push({ kind: 'counter', x: p.x, y: p.y, t: 0, life: 0.25, form: g.sword.form }); for (const e of g.enemies) if (!e.dead && hyp(e.x - p.x, e.y - p.y) < 30 + e.r) g.hitEnemy(e, 12, {}); }
    }
    // 평타: 누를 때마다 패링 창(0.14초)이 열린다. 꾹 누르면 연타는 계속되지만 패링 창은 새로 누를 때만.
    if (I.attackPressed) { if (g.t - p.lastWin >= 0.26) { p.parryWin = p.parryMax = g.sword.parryWin * (has('mirror') ? 1.4 : 1); p.lastWin = g.t; } p.queued = true; }
    if (I.attackHeld) p.queued = true;
    if (p.swingT <= 0 && p.queued && p.recoil <= 0 && p.dashT <= 0) startSwing(p);
    if (p.swingT > 0) { p.swingT -= dt; swingHits(p); }
    p.comboT -= dt; if (p.comboT <= 0) p.combo = 0;
    skillInput(dt, I);
    if (I.hiddenPressed) castHidden();
  }
  function startSwing(p) {
    const spd = (1 + Math.min(p.combo, g.sword.speedCap) / 300 + (p.buffT > 0 ? 0.6 : 0)) * (has('swift') ? 1.15 : 1);
    p.swingDur = 0.17 / spd; p.swingT = p.swingDur; p.swingIdx++; p.swingAng = p.face; p.swingHit = new Set(); p.queued = false;
    const sw = g.sword;
    p.thrust = p.swingIdx % 4 === 0; p.swingArc = p.thrust ? 0.45 : 1.25; p.swingReach = (p.thrust ? 36 : 26) + sw.reach * (p.thrust ? 1.3 : 1);
    // 강철 장검(+3)부터 4타째 찌르기가, 천검(+15)은 모든 평타가 검기를 날린다
    if (sw.heaven || (sw.wave && p.thrust)) {
      const a = p.face, sp = p.thrust ? 280 : 240;
      g.projs.push({ x: p.x + Math.cos(a) * 10, y: p.y + Math.sin(a) * 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: p.thrust ? 8 : 6, dmg: 9 * sw.dmg * (p.thrust ? 1.6 : 1),
        hostile: false, pierce: true, life: p.thrust ? 0.42 : 0.3, kind: 'swave', form: sw.form, elem: g.infuse?.main, a });
    }
    g.emit('swing', p.thrust);
  }
  function swingHits(p) {
    for (const e of g.enemies) {
      if (e.dead || p.swingHit.has(e)) continue;
      const d = hyp(e.x - p.x, e.y - p.y);
      if (d > p.swingReach + e.r) continue;
      if (d > e.r + 4 && angDiff(p.swingAng, Math.atan2(e.y - p.y, e.x - p.x)) > p.swingArc) continue;
      p.swingHit.add(e);
      const sw = g.sword, crit = sw.crit > 0 && Math.random() < sw.crit;
      const dmg = 7 * sw.dmg * (1 + Math.min(p.combo, sw.comboCap) / (has('chain') ? 100 : 150)) * (p.buffT > 0 ? 1.5 : 1) * (p.thrust ? 1.8 : 1) * (crit ? 2 : 1) * (sw.berserk && p.hp < p.maxHp * 0.3 ? 2 : 1) * (p.wardT > 0 ? 1.3 : 1);
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      g.hitEnemy(e, dmg, { kx: Math.cos(a) * (p.thrust ? 120 : 50), ky: Math.sin(a) * (p.thrust ? 120 : 50), melee: true, crit });
      // 용린검(+12): 근처 다른 적에게 검영이 이어 벤다
      if (sw.shadow && Math.random() < 0.35) {
        const f = nearest(e.x, e.y, new Set([e])); 
        if (f && hyp(f.x - e.x, f.y - e.y) < 70) { g.fx.push({ kind: 'shadow', x: e.x, y: e.y, x2: f.x, y2: f.y, t: 0, life: 0.22, form: sw.form }); g.hitEnemy(f, dmg * 0.6, { kx: 0, ky: 0 }); }
      }
      // 혈귀도(마도 +12): 벨 때마다 피를 빤다
      if (sw.leech) p.hp = Math.min(p.maxHp, p.hp + sw.leech);
      // 악검 멸천: 빈사의 일반 적은 처형
      if (sw.ruin && !e.dead && !e.boss && e.hp > 0 && e.hp < e.maxHp * 0.2 && !e.type.startsWith('dummy')) { e.hp = 0; g.floatText(e.x, e.y - 16, 'RUIN', 0xc040ff, 0.7); kill(e); }
      // 스킬 속성이 깃든 검: 평타에도 그 속성 효과가 가끔 터진다 (같은 속성 스킬이 많을수록 자주)
      // 속성검: 매 타격 그 속성 효과
      if (sw.elemSword === 8 && !e.dead) g.hitEnemy(e, dmg * 0.25, { quiet: true }); // 혈월검: 피해 +25%
      if (sw.elemSword === 9) for (let k = 0; k < 5; k++) p.cds[k] = Math.max(0, p.cds[k] - 0.15); // 허공검: 스킬 재사용 단축
      if (sw.elemSword != null && !e.dead) { applyElem(e, sw.elemSword, dmg * 0.5, {}); if (Math.random() < 0.5) elemBurst(g, sw.elemSword, e.x, e.y - 4, 0.4); }
      const inf = sw.elemSword != null ? null : g.infuse;
      if (inf && !e.dead && Math.random() < 0.12 + 0.08 * inf.count + (sw.allElem ? 0.2 : 0)) { const el = sw.allElem ? inf.elems[Math.floor(Math.random() * inf.elems.length)] : inf.main; applyElem(e, el, dmg * 0.5, {}); elemBurst(g, el, e.x, e.y - 4, 0.45); }
      // 검심: 평타 네 번째마다 그 속성의 한 방이 함께 터진다
      if (p.buffT > 0 && p.buffEl != null && ++p.buffN % 4 === 0) drop(p.buffEl, e.x, e.y, 14 * p.buffM, 12, { small: true });
      p.combo++; p.comboT = 1.6; p.maxCombo = Math.max(p.maxCombo, p.combo); gain(0.6);
    }
  }
  const gain = (n) => { const p = P(); if (p.skills.every(Boolean)) p.gauge = Math.min(100, p.gauge + n * g.sword.gaugeMul * (has('soul') ? 1.3 : 1)); };

  // ---- 피격·패링·반사 ------------------------------------------------------------------------------------------
  g.canParry = (sx, sy) => {
    const p = P(); if (p.shieldT > 0) return true;
    return p.parryWin > 0 && angDiff(p.face, Math.atan2(sy - p.y, sx - p.x)) < 1.45;
  };
  g.enemyMelee = (e, range, arc, dmg, stag) => {
    const p = P(); if (e.buffT > 0) dmg *= 1.25;
    g.fx.push({ kind: 'eslash', x: e.x, y: e.y, a: e.face, range, arc: Math.min(arc, Math.PI), t: 0, life: 0.16, ramp: e.ramp });
    const d = hyp(p.x - e.x, p.y - e.y), a = Math.atan2(p.y - e.y, p.x - e.x);
    if (d > range + p.r) return;
    if (arc < Math.PI && angDiff(e.face, a) > arc) return;
    if (g.canParry(e.x, e.y)) {
      if (p.shieldT > 0) p.shieldN = (p.shieldN ?? 0) + 1;
      // 패링: 적의 공격(연속기 전체)이 끊긴다. 보스는 자세가 3번 무너지면 그로기(받는 피해 2배).
      let st = e.boss ? 0.55 * stag : 1.3 * stag;
      if (e.boss) { e.posture += 1; if (e.posture >= 3) { e.posture = 0; st = 2.4; e.groggy = 2.4; g.floatText(e.x, e.y - 22, 'GROGGY', 0xffe06a, 1.2); g.emit('groggy'); } }
      e.interrupt(st);
      g.hitEnemy(e, (14 + Math.min(p.combo, 200) * 0.1) * g.sword.parryMul, { parry: true });
      const mx = (p.x + e.x) / 2, my = (p.y + e.y) / 2;
      g.fx.push({ kind: 'parry', x: mx, y: my, t: 0, life: 0.35 });
      g.burst(mx, my, 0xffffff, 16, 140); g.burst(mx, my, 0xffe06a, 10, 100);
      g.floatText(mx, my - 10, 'PARRY!', 0xffffff, 0.8);
      g.hitstop = Math.max(g.hitstop, 0.09); g.shake = Math.max(g.shake, 3); g.flash = 0.06;
      p.combo += 3; p.comboT = 1.6; gain(12); g.emit('parry');
      // 흑요 대검(+9): 패링하는 순간 주변을 한 번 베어 낸다
      if (g.sword.counter) {
        g.fx.push({ kind: 'counter', x: p.x, y: p.y, t: 0, life: 0.3, form: g.sword.form });
        if (g.sword.holy) { p.hp = Math.min(p.maxHp, p.hp + 4); g.floatText(p.x, p.y - 20, '+4', 0xfff4c6, 0.6); }
        for (const f of g.enemies) if (!f.dead && f !== e && hyp(f.x - p.x, f.y - p.y) < 44 + f.r) g.hitEnemy(f, 16 * g.sword.dmg, { kx: (f.x - p.x) * 3, ky: (f.y - p.y) * 3 });
      }
      return;
    }
    if (p.dashT > 0 || p.invuln > 0) return;
    hurt(dmg);
  };
  function hurt(dmg) {
    const p = P(); if (g.hidden || p.invuln > 0) return;
    if (g.sword.ruin) dmg *= 1.15;
    if (has('diamond')) dmg *= 0.88;
    if (has('thorn')) for (const e of g.enemies) if (!e.dead && hyp(e.x - p.x, e.y - p.y) < 34 + e.r) g.hitEnemy(e, 20, { kx: (e.x - p.x) * 4, ky: (e.y - p.y) * 4 });
    p.hp -= dmg; p.invuln = 0.6; p.hurtT = 0.2; p.combo = 0; g.shake = Math.max(g.shake, 4); g.hitstop = Math.max(g.hitstop, 0.05);
    g.floatText(p.x, p.y - 14, `-${Math.round(dmg)}`, 0xff5060, 0.7); g.burst(p.x, p.y, 0xff3048, 10, 90); g.emit('hurt');
    if (g.lab) p.hp = Math.max(p.hp, 30);
    if (p.hp <= 0) { p.hp = 0; g.state = 'dead'; g.emit('dead'); }
  }
  /** 보스 위험 지대 (그림은 gamefx.js) */
  g.hazard = (o) => g.fx.push({ kind: 'hz', t: 0, hit: false, ...o });
  function hzHits(f, p) {
    if (f.shape === 'circle') return hyp(p.x - f.x, p.y - f.y) < f.rad + p.r;
    if (f.shape === 'line') { const a = f.a + (f.sweep ?? 0) * (f.t - f.warn); return segDist(p.x, p.y, f.x, f.y, f.x + Math.cos(a) * f.len, f.y + Math.sin(a) * f.len) < f.w + p.r; }
    if (f.shape === 'wave') { const r = (f.t - f.warn) * f.speed; return r < f.max && Math.abs(hyp(p.x - f.x, p.y - f.y) - r) < f.w + p.r; }
    return false;
  }
  g.bullet = (e, a, speed, dmg, kind) => {
    if (e.buffT > 0) dmg *= 1.25;
    g.projs.push({ x: e.x + Math.cos(a) * (e.r + 3), y: e.y + Math.sin(a) * (e.r + 3), vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: kind === 'orb' ? 3 : 2,
      dmg, hostile: true, life: 4, kind, owner: e, ramp: e.ramp });
  };
  function updateProjs(dt) {
    const p = P();
    for (const b of g.projs) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; if (b.spin) b.a = (b.a ?? 0) + dt * 14;
      if (b.skill) projSkill(b, dt);
      if (b.homeP > 0 && b.hostile) { // 보스 추적탄: 잠시 플레이어 쪽으로 휜다
        b.homeP -= dt; const sp = hyp(b.vx, b.vy), cur = Math.atan2(b.vy, b.vx); let d = Math.atan2(p.y - b.y, p.x - b.x) - cur;
        while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; const na = cur + clamp(d, -b.turn * dt, b.turn * dt);
        b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
      }
      if (b.x < ARENA.x0 - 20 || b.x > ARENA.x1 + 20 || b.y < ARENA.y0 - 20 || b.y > ARENA.y1 + 20) b.life = 0;
      if (b.life <= 0) { if (!b.hostile && !b.ended) { b.ended = true; projEnd(b); } continue; }
      if (b.hostile) {
        const d = hyp(b.x - p.x, b.y - p.y);
        const clicked = p.clickT > 0 && d < 110 && hyp(b.x - p.click[0], b.y - (p.click[1] + 6)) < b.r + 8;
        if ((p.shieldT > 0 && d < p.r + b.r + 22) || clicked) {
          // 튕겨내기: 원거리 공격은 되돌려 보내지만 내 평타(연타)는 끊긴다 (검막 중에는 안 끊김)
          let tgt = b.owner && !b.owner.dead ? b.owner : nearest(b.x, b.y);
          const sp = hyp(b.vx, b.vy) * 1.7, a = tgt ? Math.atan2(tgt.y - b.y, tgt.x - b.x) : Math.atan2(-b.vy, -b.vx);
          b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.hostile = false; b.dmg = (b.dmg * 3 + 10) * (has('rebound') ? 2 : 1); b.reflected = true; b.life = 2; b.hit = new Set();
          g.burst(b.x, b.y, 0x9ae6ff, 8, 110); g.fx.push({ kind: 'deflect', x: b.x, y: b.y, t: 0, life: 0.25 });
          gain(6); g.emit('deflect'); if (p.shieldT > 0) p.shieldN = (p.shieldN ?? 0) + 1;
          if (p.shieldT <= 0 && !g._brokeThisTick) {
            g._brokeThisTick = true;
            p.combo = 0; p.swingT = 0; p.queued = false; p.recoil = 0.3;
            g.floatText(p.x, p.y - 16, 'DEFLECT! COMBO BREAK', 0x9ae6ff, 0.8);
          }
          continue;
        }
        if (d < p.r + b.r && p.invuln <= 0 && p.dashT <= 0) { b.life = 0; hurt(b.dmg); }
      } else {
        for (const e of g.enemies) {
          if (e.dead || (b.hit && b.hit.has(e))) continue;
          if (hyp(e.x - b.x, e.y - b.y) < e.r + b.r) {
            if (b.multi) { b.cool ??= new Map(); if (g.t - (b.cool.get(e) ?? -9) < b.multi) continue; b.cool.set(e, g.t); }
            g.hitEnemy(e, b.dmg, { elem: b.elem, kx: b.vx * 0.3, ky: b.vy * 0.3 });
            if (b.heal) healP(b.heal);
            if (b.multi) continue;
            if (b.pierce) { b.hit = b.hit ?? new Set(); b.hit.add(e); } else { b.life = 0; b.ended = true; projEnd(b); break; }
          }
        }
      }
    }
    g._brokeThisTick = false;
    g.projs = g.projs.filter((b) => b.life > 0);
  }
  function nearest(x, y, skip) {
    let best = null, bd = 1e9;
    for (const e of g.enemies) { if (e.dead || (skip && skip.has(e))) continue; const d = hyp(e.x - x, e.y - y); if (d < bd) { bd = d; best = e; } }
    return best;
  }
  g.nearest = nearest;

  // ---- 적에게 피해 --------------------------------------------------------------------------------------------
  g.hitEnemy = (e, dmg, o = {}) => {
    if (e.dead) return;
    let m = 1; if (e.groggy > 0) m *= 2; if (o.elem === 7 && e.boss) m *= 1.4;
    const T = ETYPES[e.type], p0 = g.player;
    if (has('fury') && p0.hp < p0.maxHp * 0.4) m *= 1.3; if (has('focus') && e.boss) m *= 1.15;
    // 방패병: 정면에서 오는 평타는 막힌다 (휘청이거나 기절했으면 못 막는다)
    if (T.guard && o.melee && e.stagger <= 0 && e.stun <= 0 && angDiff(e.face, Math.atan2(p0.y - e.y, p0.x - e.x)) < T.guard) {
      m *= 0.15; if (g.t - (e.blockT ?? -9) > 0.3) { e.blockT = g.t; g.floatText(e.x, e.y - e.r - 10, 'BLOCK', 0xc0c8d8, 0.5); g.burst(e.x, e.y - 4, 0xffffff, 5, 80); g.emit('deflect'); }
    }
    // 호위가 살아 있는 중간 보스
    if (e.guards && e.guards.some((x) => !x.dead)) { m *= 0.3; if (g.t - (e.blockT ?? -9) > 0.6) { e.blockT = g.t; g.floatText(e.x, e.y - 26, 'GUARDED', 0xffe06a, 0.5); } }
    e.lastHit = g.t; if (o.melee) e.rush = 0;
    dmg *= m; e.hp -= dmg; if (!o.dot) e.flash = 0.08;
    if (e.brand) e.brand.acc += dmg;
    if (o.quiet) e._quiet = (e._quiet ?? 0) + dmg;
    else g.floatText(e.x + R(-4, 4), e.y - e.r - 6, String(Math.round(dmg + (e._quiet ?? 0))), o.dot ? 0xc6f064 : o.crit ? 0xffd040 : o.parry ? 0xffffff : o.elem != null ? ELEMS[o.elem].ramp[3] : 0xffe6c0, 0.5, o.dot);
    if (!o.dot) {
      const p = g.player, ha = Math.atan2(e.y - p.y, e.x - p.x);
      if (o.elem != null) elemBurst(g, o.elem, e.x, e.y - 4, o.chained ? 0.5 : 1);
      else hitSpark(g, e.x - Math.cos(ha) * e.r * 0.6, e.y - 4 - Math.sin(ha) * e.r * 0.6, ha, o.parry || p.thrust);
      g.emit('hit', o);
    }
    if (o.kx && !e.boss && !e.heavy) { e.kx += o.kx; e.ky += o.ky; }
    if (o.elem != null && !o.dot) applyElem(e, o.elem, dmg, o);
    if (e.type.startsWith('dummy')) { e.hp = e.maxHp; return; }
    if (e.hp <= 0) kill(e);
  };
  function applyElem(e, el, dmg, o) {
    const p = P();
    switch (ELEMS[el].key) {
      case 'fire': e.burn = 3; e.burnDps = Math.max(e.burnDps, dmg * 0.3); break;
      case 'ice': e.slow = 2; break;
      case 'thunder': if (!o.chained) {
        let n = 0; for (const f of g.enemies) {
          if (f === e || f.dead || n >= 2 || hyp(f.x - e.x, f.y - e.y) > 70) continue; n++;
          g.fx.push({ kind: 'bolt', x: e.x, y: e.y, x2: f.x, y2: f.y, t: 0, life: 0.18, elem: el });
          g.hitEnemy(f, dmg * 0.5, { elem: el, chained: true });
        } } break;
      case 'wind': if (!e.boss) { const a = Math.atan2(e.y - p.y, e.x - p.x); e.kx += Math.cos(a) * 140; e.ky += Math.sin(a) * 140; } break;
      case 'earth': e.stun = Math.max(e.stun, e.boss ? 0.15 : 0.6); break;
      case 'poison': e.poison = Math.min(10, e.poison + 1); e.poisonT = 4; break;
      case 'light': p.hp = Math.min(p.maxHp, p.hp + 1.5); break;
      case 'dark': if (!e.boss && e.hp > 0 && e.hp < e.maxHp * 0.15) { e.hp = 0; g.floatText(e.x, e.y - 16, 'EXECUTE', 0xc09aff, 0.7); } break;
    }
  }
  g.killEnemy = (e) => kill(e);
  function kill(e) {
    e.dead = true; g.kills++; if (e.brand) popBrand(e);
    const T = ETYPES[e.type];
    // 죽을 때 남기는 것: 부풀이·정예 폭발은 탄을 터뜨리고, 폭탄귀는 (심지를 태우기 전에 베였으면) 작게 터진다
    if (T.onDeath === 'ring' || e.elite === 'volatile') { const n = e.elite === 'volatile' ? 10 : 8; for (let i = 0; i < n; i++) g.bullet(e, (i / n) * TAU + e.t, 70, e.dmg * 0.6, 'orb'); }
    if (e.elite === 'volatile') g.hazard({ shape: 'circle', x: e.x, y: e.y, rad: 30, warn: 0.5, life: 0.75, dmg: e.dmg * 1.3, ramp: e.ramp });
    if (e.type === 'bomber' && !e.fuse) g.hazard({ shape: 'circle', x: e.x, y: e.y, rad: 18, warn: 0.35, life: 0.6, dmg: e.dmg * 0.6, foes: e.dmg * 1.5, ramp: e.ramp });
    if (e.elite) { gain(8); g.emit('eliteKill', e); if (has('harvest')) { healP(10); gain(10); } }
    if (has('leech') && !e.selfKill) healP(e.type === 'swarm' ? 0.3 : 1); g.burst(e.x, e.y, e.ramp ? e.ramp[3] : 0xffffff, e.boss ? 40 : 14, e.boss ? 160 : 100);
    gain(e.boss ? 25 : 2); g.emit('kill', e);
    // 악검 멸천: 쓰러진 적이 검은 불꽃으로 터진다
    if (g.sword.ruin && !e.type.startsWith('dummy')) {
      g.fx.push({ kind: 'ruin', x: e.x, y: e.y, t: 0, life: 0.45 });
      for (const f of g.enemies) if (!f.dead && f !== e && hyp(f.x - e.x, f.y - e.y) < 36 + f.r) g.hitEnemy(f, 14 * g.sword.dmg, { kx: (f.x - e.x) * 2, ky: (f.y - e.y) * 2 });
    }
    if (!g.lab && !e.selfKill && (e.type !== 'swarm' || Math.random() < 0.2)) dropSouls(e.x, e.y - 6, (e.type === 'lord' ? 45 : e.type === 'mid' ? 20 : e.type === 'brute' || e.type === 'shield' || e.type === 'bloater' ? 3 : e.type === 'nest' || e.type === 'shaman' ? 2 : 1) * (e.elite ? 5 : 1));
    if (e.boss) { g.slowmo = 0.8; g.shake = 6; g.fx.push({ kind: 'bossdie', x: e.x, y: e.y, t: 0, life: 1.0, ramp: e.ramp }); }
  }
  // ---- 검혼: 쓰러진 적에게서 나와 플레이어에게 빨려 든다. 모은 검혼으로 대장간에서 검을 강화한다 ----------------------------------
  function dropSouls(x, y, n) {
    const k = Math.min(n, 8);
    for (let i = 0; i < k; i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 50; g.souls.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, t: 0, n: Math.floor(n / k) + (i < n % k ? 1 : 0) }); }
  }
  g.addSouls = (n) => { if (has('greed')) n = Math.round(n * 1.4); g.runSouls += n; g.emit('soul', n); };
  function updateSouls(dt) {
    const p = P();
    for (const s of g.souls) {
      s.t += dt;
      if (s.t < 0.35) { s.vx *= 0.9; s.vy *= 0.9; }
      else { const dx = p.x - s.x, dy = p.y - 8 - s.y, d = hyp(dx, dy) || 1, sp = 120 + s.t * 420; s.vx = (dx / d) * sp; s.vy = (dy / d) * sp; if (d < 6) { s.done = true; g.addSouls(s.n); } }
      s.x += s.vx * dt; s.y += s.vy * dt;
    }
    g.souls = g.souls.filter((s) => !s.done);
  }
  g.burst = (x, y, c, n, sp = 90) => {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random() * 0.7); g.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.3, max: 0.6, c, s: Math.random() < 0.3 ? 2 : 1 }); }
  };
  g.floatText = (x, y, text, c, life = 0.6, small = false) => { if (g.floats.length < 80) g.floats.push({ x, y, text, c, t: 0, life, small }); };

  // ---- 스킬 ----------------------------------------------------------------------------------------------------
  // 검술은 발동 방식과 동작을, 속성은 모양과 뒤끝을 정한다. 같은 참월파라도 화염은 불길을 남기는 초승달,
  // 뇌전은 순식간의 번개 줄기, 바람은 적을 빨아들이는 회오리. 떨어지는 한 방(천강검·검우·돌진 자국)도
  // 운석·고드름·벼락·바위 기둥·빛기둥·균열처럼 속성마다 다르게 생기고, 터진 뒤 남는 것(불바다·독 웅덩이·얼음 바닥·
  // 두 번째 폭발·메아리 일격·흡혈)도 다르다.
  const EK = (el) => ELEMS[el].key;
  const healP = (n) => { const p = P(); p.hp = Math.min(p.maxHp, p.hp + n); };
  /** 범위 안의 (보스가 아닌) 적을 한 점으로 끌어당긴다 */
  const pullTo = (x, y, rad, sp, dt) => {
    for (const e of g.enemies) { if (e.dead || e.boss) continue; const dx = x - e.x, dy = y - e.y, d = hyp(dx, dy); if (d < rad && d > 4) { e.x += (dx / d) * sp * dt; e.y += (dy / d) * sp * dt; } }
  };
  let zoneN = 0;
  /** 바닥에 남는 영역: 불길·독 웅덩이·얼음 바닥·작은 회오리 */
  const zone = (el, x, y, rad, life, dmg, o = {}) => { if (zoneN > 30) return; zoneN++; g.fx.push({ kind: 'zone', elem: el, x, y, rad, t: 0, life, dmg, next: 0.05, ...o }); };
  const HIT_AT = { fire: 0.3, ice: 0.26, thunder: 0.05, wind: 0.2, earth: 0.12, poison: 0.28, light: 0.2, dark: 0.14, blood: 0.12, void: 0.18 };
  /** 떨어지거나 솟는 한 방. style = 속성 (그림과 걸리는 시간이 다르다) */
  function drop(el, x, y, dmg, rad, o = {}) {
    const style = o.style ?? EK(el), hitAt = o.hitAt ?? HIT_AT[style] ?? 0.15;
    g.fx.push({ kind: 'pillar', style, x, y, t: -(o.delay ?? 0), life: hitAt + (o.small ? 0.32 : 0.45), hitAt, done: false, dmg, rad, elem: el, small: !!o.small, after: o.after !== false, echo: o.echo, seed: Math.random() * 99 });
  }
  /** 한 방이 터진 뒤 남는 것 */
  function after(el, x, y, dmg, rad, small, echo) {
    switch (EK(el)) {
      case 'fire': if (!small || Math.random() < 0.45) zone(el, x, y, rad * 0.95, 1.5, dmg * 0.12); break;
      case 'ice': if (!small || Math.random() < 0.5) zone(el, x, y, rad * 1.3, 1.6, 0, { slow: true }); break;
      case 'wind': zone(el, x, y, rad * 1.9, small ? 0.5 : 0.8, dmg * 0.06, { pull: 80 }); break;
      case 'earth': g.fx.push({ kind: 'shock', elem: el, x, y, rad: rad * 2.2, t: 0, life: 0.35 });
        for (const e of g.enemies) { const d = hyp(e.x - x, e.y - y); if (!e.dead && d > rad + e.r && d < rad * 2.2 + e.r) g.hitEnemy(e, dmg * 0.25, { kx: (e.x - x) * 3, ky: (e.y - y) * 3 }); } break;
      case 'poison': zone(el, x, y, rad * 1.15, small ? 1.6 : 2.8, dmg * 0.1); break;
      case 'light': healP(small ? 0.3 : 1); break;
      case 'dark': if (!echo) drop(el, x, y, dmg * 0.5, rad * 1.35, { delay: 0.42, small: true, echo: true, style: 'darkburst', hitAt: 0.12 }); break;
      case 'blood': healP(small ? 0.5 : 1.5); g.fx.push({ kind: 'siphon', elem: el, x, y, t: 0, life: 0.4 }); break;
      case 'void': if (!echo) drop(el, x, y, dmg * 0.5, rad, { delay: 0.3, small: true, echo: true }); break;
    }
  }
  /** 순식간에 꿰뚫는 줄기 (뇌전 번개·신성 광선) */
  function beam(el, x, y, a, len, w, dmg, ticks = 1, life = 0.24) {
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    g.fx.push({ kind: 'beam', elem: el, x, y, x2, y2, a, w, dmg, t: 0, life, ticks, done: 0, seed: Math.random() * 99 });
  }
  /** 날리는 검기 한 줄: 속성마다 날아가는 물건이 다르다. s = 크기 배율, lk = 사거리 배율 */
  function waveOf(el, x, y, a, dmg, s = 1, lk = 1) {
    const ca = Math.cos(a), sa = Math.sin(a);
    const shot = (o) => g.projs.push({ x: x + ca * 8, y: y + sa * 8, hostile: false, pierce: true, elem: el, a, skill: true, ...o });
    switch (EK(el)) {
      case 'fire': shot({ kind: 'crescent', vx: ca * 230, vy: sa * 230, r: 10 * s, dmg, life: 1.0 * lk, zoneEvery: 22, zd: 0 }); break;
      case 'ice': for (const d of [-0.17, 0, 0.17]) shot({ kind: 'spear', a: a + d, vx: Math.cos(a + d) * 330, vy: Math.sin(a + d) * 330, r: 5 * s, dmg: dmg * 0.55, life: 0.55 * lk, shatter: true, pierce: false }); break;
      case 'thunder': beam(el, x, y, a, 160 * lk, 7 * s, dmg * 1.1); g.shake = Math.max(g.shake, 2); break;
      case 'wind': shot({ kind: 'tornado', vx: ca * 85, vy: sa * 85, r: 12 * s, dmg: dmg * 0.28, multi: 0.22, pull: 70, life: 1.7 * lk }); break;
      case 'earth': { const n = Math.round(8 * lk); for (let k = 1; k <= n; k++) drop(el, x + ca * k * 15, y + sa * k * 15, dmg * 0.75, 9 * s, { delay: k * 0.045, small: true, after: k === n }); break; }
      case 'poison': shot({ kind: 'glob', vx: ca * 190, vy: sa * 190, r: 6 * s, dmg: dmg * 0.6, life: 0.5 * lk, max: 0.5 * lk, pierce: false, land: 22 * s }); break;
      case 'light': beam(el, x, y, a, 175 * lk, 11 * s, dmg * 0.45, 3, 0.42); break;
      case 'dark': shot({ kind: 'dorb', vx: ca * 80, vy: sa * 80, r: 7 * s, dmg: dmg * 0.2, multi: 0.3, pull: 60, life: 1.3 * lk, implode: dmg * 1.3, ir: 34 * s }); break;
      case 'blood': shot({ kind: 'scythe', vx: ca * 240, vy: sa * 240, r: 9 * s, dmg: dmg * 0.7, life: 2.4, back: 0.42 * lk, age: 0, heal: 0.8 }); break;
      case 'void': shot({ kind: 'crescent', blink: 0.1, bt: 0, vx: ca * 110, vy: sa * 110, r: 10 * s, dmg, life: 0.9 * lk }); break;
    }
  }
  /** 날아가던 것이 끝날 때 (사거리 끝·명중) */
  function projEnd(b) {
    if (b.shatter) for (let k = 0; k < 5; k++) { const a = b.a + Math.PI + (k - 2) * 0.55 + Math.PI; g.projs.push({ x: b.x, y: b.y, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, r: 3, dmg: b.dmg * 0.3, hostile: false, pierce: false, life: 0.22, kind: 'shard', elem: b.elem, a }); }
    if (b.land) { for (const e of g.enemies) if (!e.dead && hyp(e.x - b.x, e.y - b.y) < b.land + e.r) g.hitEnemy(e, b.dmg, { elem: b.elem }); zone(b.elem, b.x, b.y, b.land, 3, b.dmg * 0.18); elemBurst(g, b.elem, b.x, b.y, 1.2); }
    if (b.implode) { g.fx.push({ kind: 'implode', elem: b.elem, x: b.x, y: b.y, rad: b.ir, t: 0, life: 0.35 }); for (const e of g.enemies) if (!e.dead && hyp(e.x - b.x, e.y - b.y) < b.ir + e.r) g.hitEnemy(e, b.implode, { elem: b.elem }); g.shake = Math.max(g.shake, 3); }
    if (b.hitAfter) after(b.elem, b.x, b.y, b.dmg, 10, true);
  }
  /** 스킬 투사체 한 틱 (적과 부딪히는 건 updateProjs가) */
  function projSkill(b, dt) {
    const p = P();
    if (b.zoneEvery) { b.zd += hyp(b.vx, b.vy) * dt; if (b.zd >= b.zoneEvery) { b.zd = 0; zone(b.elem, b.x, b.y, 8, 1.2, b.dmg * 0.1); } }
    if (b.pull) pullTo(b.x, b.y, b.r * 3.6, b.pull, dt);
    if (b.blink) { b.bt += dt; if (b.bt >= b.blink) { b.bt = 0; drop(b.elem, b.x, b.y, b.dmg * 0.35, 10, { delay: 0.25, small: true, echo: true }); const v = hyp(b.vx, b.vy) || 1; b.x += (b.vx / v) * 24; b.y += (b.vy / v) * 24; elemBurst(g, b.elem, b.x, b.y, 0.4); } }
    if (b.back != null) {
      b.age += dt;
      if (!b.ret && b.age > b.back) { b.ret = true; b.hit = new Set(); }
      if (b.ret) { const dx = p.x - b.x, dy = p.y - b.y, d = hyp(dx, dy) || 1, sp = 270; b.vx = (dx / d) * sp; b.vy = (dy / d) * sp; if (d < 8) b.life = 0; }
    }
    if (b.home) { const t = b.tgt && !b.tgt.dead ? b.tgt : nearest(b.x, b.y); if (t) { const a = Math.atan2(t.y - b.y, t.x - b.x), sp = 280; b.vx += (Math.cos(a) * sp - b.vx) * Math.min(1, dt * 9); b.vy += (Math.sin(a) * sp - b.vy) * Math.min(1, dt * 9); } }
  }

  // ---- 스킬 입력: 검술마다 발동 방식이 다르다 ---------------------------------------------------------------------
  //  모으기(참월파) · 유지(선풍참) · 연속(섬광보) · 표식(천강검) · 반격(검막) · 사출(비검진) · 설치(십자참) · 조준(검우) · 즉발(연환섬·검심)
  function skillInput(dt, I) {
    const p = P(); p.charging = null; p.aiming = null; p.spinning = false;
    for (let i = 0; i < 5; i++) {
      const sk = p.skills[i], st = (p.sk[i] ??= {}); if (!sk) continue;
      const pressed = !!I.skill?.[i], down = !!(I.skillDown ? I.skillDown[i] : I.skill?.[i]), key = sk.archKey;
      if (st.win > 0) st.win -= dt;
      if (g.hidden) { st.charge = st.aim = st.fl = st.iai = null; continue; }
      // 연타(난무): 창이 열린 동안 누를 때마다 벤다. 여섯 번째나 시간이 끝나면 마무리
      if (key === 'flurry' && st.fl) {
        const f = st.fl; f.t += dt;
        if (pressed) flurrySlash(f);
        if (f.n >= 6 || f.t >= 2.5) { flurryEnd(f); st.fl = null; }
        continue;
      }
      // 타이밍(발도): 자세를 잡고 기다린다. 손끝에 별이 뜬 동안(0.62~0.85초) 다시 누르면 완벽한 발도
      if (key === 'iaido' && st.iai) {
        const f = st.iai; f.t += dt;
        const perfect = f.t >= 0.62 && f.t <= 0.85;
        p.charging = { i, k: perfect ? 1 : Math.min(0.97, (f.t / 0.62) * 0.97), elem: sk.elem, iai: true };
        if (pressed && f.t > 0.08) { iaido(f, perfect); st.iai = null; }
        else if (f.t >= 1.2) { iaido(f, false); st.iai = null; }
        continue;
      }
      if (key === 'wave' || key === 'rain') {
        const k0 = key === 'wave' ? 'charge' : 'aim', max = key === 'wave' ? 1.2 : 1.6;
        if (pressed && st[k0] == null && p.cds[i] <= 0) st[k0] = 0;
        if (st[k0] != null) {
          if (down && st[k0] < max) { st[k0] += dt; if (key === 'wave') p.charging = { i, k: Math.min(1, st[k0] / 0.9), elem: sk.elem }; else { const [x, y] = p.aim ? aimPt(160, 60) : aimPt(0, 40 + 110 * Math.min(1, st[k0] / 0.9)); p.aiming = { i, x, y, rad: 50 * (EK(sk.elem) === 'wind' ? 1.3 : 1), elem: sk.elem }; } }
          else { const h = st[k0]; st[k0] = null; castSkill(i, { hold: h }); }
        }
        continue;
      }
      if (key === 'spin' && st.spin && st.spin.t < st.spin.life) {
        if (down && st.spin.t < 2) { st.spin.life = Math.max(st.spin.life, st.spin.t + 0.12); p.spinning = true; }
        continue;
      }
      if (!pressed) continue;
      if (key === 'dash' && st.win > 0 && st.left > 0) { st.left--; st.win = 0.8; dash(sk); continue; }
      if (key === 'strike' && st.marks && st.marks.t < st.marks.life) { st.marks.fire = true; continue; }
      if (key === 'orbit' && st.orbit && st.orbit.t < st.orbit.life - 0.05) { launchOrbit(st.orbit); continue; }
      castSkill(i, {});
    }
  }
  /** 마우스가 가리키는 자리 (플레이어에서 max 안쪽으로), 마우스가 없으면 바라보는 쪽 def 거리 */
  const aimPt = (max, def) => { const p = P(); if (p.aim) { const dx = p.aim[0] - p.x, dy = p.aim[1] - p.y, d = hyp(dx, dy) || 1, k = Math.min(1, max / d); return [p.x + dx * k, p.y + dy * k]; } return [p.x + Math.cos(p.face) * def, p.y + Math.sin(p.face) * def]; };
  const byAim = (list) => { const [ax, ay] = aimPt(400, 60); return list.sort((u, v) => hyp(u.x - ax, u.y - ay) - hyp(v.x - ax, v.y - ay)); };
  const mulOf = (sk) => (EK(sk.elem) === 'blood' ? 1.4 : 1) * (g.sword.elemSword === sk.elem ? 1.3 : 1) * (has('scroll') ? 1.2 : 1);
  function dash(sk, mul = 1) {
    const p = P(), el = sk.elem, m = mulOf(sk) * mul, rm = EK(el) === 'wind' ? 1.3 : 1, a0 = p.face;
    const x0 = p.x, y0 = p.y, L = 80 * rm;
    p.x = clamp(p.x + Math.cos(a0) * L, ARENA.x0 + 6, ARENA.x1 - 6); p.y = clamp(p.y + Math.sin(a0) * L, ARENA.y0 + 6, ARENA.y1 - 6); p.invuln = Math.max(p.invuln, 0.35);
    for (const e of g.enemies) if (!e.dead && segDist(e.x, e.y, x0, y0, p.x, p.y) < e.r + 12) g.hitEnemy(e, 34 * m, { elem: el });
    g.fx.push({ kind: 'line', x: x0, y: y0, x2: p.x, y2: p.y, t: 0, life: 0.3, elem: el, w: 6 });
    // 지나간 자리에 속성 자국이 차례로 터진다
    const n = Math.max(2, Math.floor(hyp(p.x - x0, p.y - y0) / 22));
    for (let k = 1; k <= n; k++) drop(el, x0 + ((p.x - x0) * k) / n, y0 + ((p.y - y0) * k) / n, 9 * m, 10, { delay: 0.05 + k * 0.04, small: true, after: k === n });
    g.emit('skill', sk); elemBurst(g, el, p.x, p.y - 4, 1);
  }
  function launchOrbit(f) {
    const p = P(), used = new Set();
    for (let k = 0; k < f.n; k++) {
      const a = f.t * 7 + (k / f.n) * TAU, sx = f.x + Math.cos(a) * f.rad, sy = f.y + Math.sin(a) * f.rad, [ax, ay] = aimPt(400, 60), t = nearest(ax, ay, used); // 마우스 쪽 적에게
      if (t) used.add(t);
      g.projs.push({ x: sx, y: sy, vx: Math.cos(a + 1.57) * 120, vy: Math.sin(a + 1.57) * 120, r: 5, dmg: f.dmg * 2.6, hostile: false, pierce: false, life: 1.2, kind: 'flyblade', elem: f.elem, home: true, tgt: t, hitAfter: true, skill: true });
    }
    f.life = f.t; g.emit('swing', true); elemBurst(g, f.elem, p.x, p.y - 4, 0.8);
  }
  function castSkill(i, o) {
    const p = P(), sk = p.skills[i], st = (p.sk[i] ??= {});
    if (!sk || p.cds[i] > 0 || g.hidden) return;
    p.cds[i] = sk.cd * (has('wheel') ? 0.85 : 1); if (has('echo') && Math.random() < 0.15) { p.cds[i] = 0; g.floatText(p.x, p.y - 20, 'ECHO', 0xa6b2ff, 0.5); }
    doSkill(sk, st, o);
  }
  /** 스킬 하나를 실제로 펼친다. 슬롯 없이도 부를 수 있다 (히든 스킬의 여운: o.free 체력 소모 없음, o.mul 피해 배율, o.auto 입력 없이 끝까지) */
  function doSkill(sk, st, o = {}) {
    const p = P(), E = EK(sk.elem), m = mulOf(sk) * (o.mul ?? 1), rm = E === 'wind' ? 1.3 : 1, el = sk.elem, a0 = p.face;
    if (E === 'blood' && !o.free) p.hp = Math.max(1, p.hp - 3);
    g.emit('skill', sk); elemBurst(g, el, p.x, p.y - 4, 1.3);
    switch (sk.archKey) {
      case 'wave': { const k = o.auto ? 1 : Math.min(1, (o.hold ?? 0) / 0.9), full = k >= 1; waveOf(el, p.x, p.y, a0, 32 * m * (1 + k), (1 + 0.6 * k) * rm, 1 + 0.3 * k); if (full) { g.shake = Math.max(g.shake, 3); g.floatText(p.x, p.y - 20, 'MAX', ELEMS[el].ramp[4], 0.5); } break; }
      case 'cross': g.fx.push({ kind: 'seal', x: p.x, y: p.y, a: a0, t: 0, life: 3, arm: 0.25, dmg: 22 * m, rm, elem: el }); break;
      case 'spin': st.spin = { kind: 'spin', style: E, follow: true, x: p.x, y: p.y, rad: 44 * rm, t: 0, life: o.auto ? 1.2 : 0.5, tick: 0.16, next: 0, dmg: 15 * m, elem: el }; g.fx.push(st.spin); break;
      case 'dash': st.left = 2; st.win = 0.8; dash(sk, o.mul); break;
      case 'strike': {
        const list = byAim(g.enemies.filter((e) => !e.dead)).slice(0, 5); // 마우스에 가까운 적부터
        if (!list.length) { const [x, y] = aimPt(140, 50); drop(el, x, y, 30 * m, 14 * rm); break; }
        st.marks = { kind: 'marks', list, t: 0, life: 3, dmg: 30 * m, rad: 14 * rm, elem: el, fire: !!o.auto }; g.fx.push(st.marks); break;
      }
      case 'shield': p.shieldT = E === 'wind' ? 3.2 : 2.5; p.shieldN = 0; p.shieldSk = { el, m, rm, style: E }; g.fx.push({ kind: 'shield', follow: true, x: p.x, y: p.y, t: 0, life: p.shieldT, elem: el }); break;
      case 'orbit': st.orbit = { kind: 'orbit', style: E, follow: true, x: p.x, y: p.y, rad: 26 * rm, t: 0, life: 5, n: 3, dmg: 9 * m, elem: el, cool: new Map() }; g.fx.push(st.orbit); break;
      case 'rain': {
        const [cx, cy] = p.aim ? aimPt(160, 60) : aimPt(0, 40 + 110 * Math.min(1, (o.hold ?? 0) / 0.9)); // 마우스 자리에 쏟아진다
        for (let k = 0; k < 14; k++) { const r = Math.sqrt(Math.random()) * 50 * rm, a = Math.random() * TAU; drop(el, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 14 * m, 11, { delay: k * 0.06, small: true }); }
        break;
      }
      case 'chain': g.fx.push({ kind: 'chain', first: byAim(g.enemies.filter((e) => !e.dead))[0], t: 0, life: 0.75, hops: 6, done: new Set(), next: 0, dmg: 24 * m, elem: el, pts: [[p.x, p.y]], fin: false }); p.invuln = Math.max(p.invuln, 0.75); break;
      case 'buff': p.buffT = 5; p.buffEl = el; p.buffM = m; p.buffN = 0; g.fx.push({ kind: 'aura', follow: true, x: p.x, y: p.y, t: 0, life: 5, elem: el }); break;
      case 'flurry': { const f = { t: 0, n: 0, el, m, rm }; if (o.auto) { f.n = 6; flurryEnd(f); break; } st.fl = f; flurrySlash(f); break; }
      case 'iaido': { const f = { t: 0, el, m, rm }; if (o.auto) { iaido(f, true); break; } st.iai = f; g.emit('swing', false); break; }
      case 'brand': {
        const list = byAim(g.enemies.filter((e) => !e.dead)).slice(0, 3); // 마우스에 가까운 적 3명
        if (!list.length) { const [x, y] = aimPt(140, 50); drop(el, x, y, 20 * m, 20); break; }
        for (const e of list) { if (e.brand) popBrand(e); e.brand = { acc: 0, el, m, t: 6 }; elemBurst(g, el, e.x, e.y - 10, 0.6); }
        g.fx.push({ kind: 'brand', list, t: 0, life: 6.1, elem: el }); break;
      }
      case 'ward': { const [x, y] = aimPt(120, 50); g.fx.push({ kind: 'ward', x, y, rad: 44 * rm, t: 0, life: 5, next: 0.25, dmg: 5 * m, elem: el }); g.shake = Math.max(g.shake, 2); break; }
    }
  }
  // ---- 새 검술 ----
  /** 난무 한 칼: 마우스 쪽 부채꼴을 벤다 (좌우 번갈아) */
  function flurrySlash(f) {
    const p = P(), a = p.face, side = f.n % 2 ? 1 : -1, reach = 40 * f.rm; f.n++;
    g.fx.push({ kind: 'eslash', x: p.x, y: p.y, a: a + side * 0.3, range: reach * 1.15, arc: 1.0, t: 0, life: 0.14, ramp: ELEMS[f.el].ramp });
    for (const e of g.enemies) {
      if (e.dead) continue; const d = hyp(e.x - p.x, e.y - p.y), ea = Math.atan2(e.y - p.y, e.x - p.x);
      if (d > reach + e.r || (d > e.r + 4 && angDiff(a, ea) > 1.0)) continue;
      g.hitEnemy(e, 9 * f.m, { elem: f.el, chained: true, kx: Math.cos(ea) * 30, ky: Math.sin(ea) * 30 });
    }
    g.emit('swing', f.n % 3 === 0);
  }
  /** 난무 마무리: 벤 횟수만큼 크게 터진다 */
  function flurryEnd(f) {
    const p = P(), n = Math.max(1, f.n);
    g.fx.push({ kind: 'spin', style: EK(f.el), nova: true, x: p.x, y: p.y, rad: (28 + 5 * n) * f.rm, t: 0, life: 0.45, tick: 9, next: 0, dmg: 10 * f.m * n, elem: f.el });
    g.floatText(p.x, p.y - 22, `x${n}`, ELEMS[f.el].ramp[4], 0.7); g.shake = Math.max(g.shake, 2 + n * 0.4);
  }
  /** 발도: 마우스 쪽으로 한 줄기를 그으며 그 끝으로 건너간다. 완벽하면 피해 3배 */
  function iaido(f, perfect) {
    const p = P(), a = p.face, L = 110 * f.rm, x0 = p.x, y0 = p.y, dmg = 26 * f.m * (perfect ? 3 : 1);
    p.x = clamp(p.x + Math.cos(a) * L, ARENA.x0 + 6, ARENA.x1 - 6); p.y = clamp(p.y + Math.sin(a) * L, ARENA.y0 + 6, ARENA.y1 - 6); p.invuln = Math.max(p.invuln, 0.4);
    for (const e of g.enemies) if (!e.dead && segDist(e.x, e.y, x0, y0, p.x, p.y) < e.r + (perfect ? 14 : 10)) g.hitEnemy(e, dmg, { elem: f.el, crit: perfect, kx: Math.cos(a) * 60, ky: Math.sin(a) * 60 });
    g.fx.push({ kind: 'line', x: x0, y: y0, x2: p.x, y2: p.y, t: 0, life: perfect ? 0.5 : 0.3, elem: f.el, w: perfect ? 11 : 6 });
    drop(f.el, p.x, p.y, dmg * 0.35, perfect ? 26 : 16, { small: !perfect });
    if (perfect) { g.floatText(p.x, p.y - 22, 'PERFECT', 0xffffff, 0.8); g.hitstop = Math.max(g.hitstop, 0.08); g.flash = 0.1; g.shake = Math.max(g.shake, 5); g.emit('parry'); }
    else g.shake = Math.max(g.shake, 2);
    g.emit('swing', true); elemBurst(g, f.el, p.x, p.y - 4, perfect ? 1.4 : 0.8);
  }
  /** 낙인 폭발: 낙인이 끝나거나 그 적이 죽으면, 그동안 받은 피해의 40%를 더해 터진다 */
  function popBrand(e) {
    const b = e.brand; if (!b) return; e.brand = null;
    const dmg = 12 * b.m + Math.min(b.acc, 600) * 0.4;
    drop(b.el, e.x, e.y, dmg, 26); g.shake = Math.max(g.shake, 3); g.emit('brandPop', { e, acc: b.acc });
    if (b.acc > 30) g.floatText(e.x, e.y - 24, 'BRAND', ELEMS[b.el].ramp[4], 0.7);
  }
  /** 검막이 끝날 때: 막아 낸 만큼 크게 터진다 */
  function shieldBurst() {
    const p = P(), s = p.shieldSk; if (!s) return; p.shieldSk = null;
    const n = Math.min(8, p.shieldN ?? 0), rad = (44 + n * 6) * s.rm;
    g.fx.push({ kind: 'spin', style: s.style, nova: true, x: p.x, y: p.y, rad, t: 0, life: 0.45, tick: 9, next: 0, dmg: (14 + n * 10) * s.m, elem: s.el });
    if (n) g.floatText(p.x, p.y - 22, `반격 ×${n}`, ELEMS[s.el].ramp[4], 0.8);
    g.shake = Math.max(g.shake, 2 + n * 0.5);
  }
  function segDist(px, py, x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1, t = clamp(((px - x0) * dx + (py - y0) * dy) / l2, 0, 1);
    return hyp(px - (x0 + dx * t), py - (y0 + dy * t));
  }
  function updateFx(dt) {
    const p = P(); zoneN = 0;
    for (const f of g.fx) {
      f.t += dt;
      if (f.follow) { f.x = p.x; f.y = p.y; }
      if (f.owner && f.owner.dead && f.life > f.t) f.life = f.t; // 주인이 쓰러지면 함께 사라진다
      if (f.kind === 'zone') zoneN++;
      if (f.t < 0) continue;
      if (f.kind === 'spin') {
        // 회전: 0.16초마다 한 번씩 범위 안을 벤다. 속성마다 덧붙는 움직임이 다르다
        while (f.t >= f.next && f.next < f.life) {
          f.next += f.tick;
          const st = f.style, last = f.next >= f.life;
          for (const e of g.enemies) if (!e.dead && hyp(e.x - f.x, e.y - f.y) < f.rad + e.r) {
            const push = st === 'wind' ? (last || f.nova ? 6 : -1.5) : st === 'dark' ? -1 : 2;
            g.hitEnemy(e, f.dmg, { elem: f.elem, kx: (e.x - f.x) * push, ky: (e.y - f.y) * push });
            if (st === 'blood') healP(0.4);
          }
          if (st === 'thunder') { let n = 0; for (const e of g.enemies) { if (e.dead || n >= 3 || hyp(e.x - f.x, e.y - f.y) > f.rad * 1.7) continue; n++; g.fx.push({ kind: 'bolt', x: f.x, y: f.y, x2: e.x, y2: e.y, t: 0, life: 0.14, elem: f.elem }); g.hitEnemy(e, f.dmg * 0.4, { elem: f.elem, chained: true }); } }
          if (st === 'void') for (let k = 0; k < 2; k++) { const a = Math.random() * TAU, r = f.rad * (0.5 + Math.random() * 0.7); drop(f.elem, f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, f.dmg * 0.6, 10, { small: true, echo: true }); }
          if (st === 'earth' && (f.done = (f.done ?? 0) + 1) % 2 === 1) g.fx.push({ kind: 'shock', elem: f.elem, x: f.x, y: f.y, rad: f.rad * 1.3, t: 0, life: 0.35 });
        }
        if (f.style === 'wind' || f.style === 'dark') pullTo(f.x, f.y, f.rad * 1.8, f.style === 'dark' ? 70 : 50, dt);
      } else if (f.kind === 'pillar') {
        if (!f.done && f.t >= f.hitAt) {
          f.done = true; g.shake = Math.max(g.shake, f.small ? 1 : 2); elemBurst(g, f.elem, f.x, f.y, f.small ? 0.5 : 1);
          for (const e of g.enemies) if (!e.dead && hyp(e.x - f.x, e.y - f.y) < f.rad + e.r) g.hitEnemy(e, f.dmg, { elem: f.elem });
          if (f.after) after(f.elem, f.x, f.y, f.dmg, f.rad, f.small, f.echo);
        }
      } else if (f.kind === 'zone') {
        if (f.pull) pullTo(f.x, f.y, f.rad, f.pull, dt);
        if (f.t >= f.next) {
          f.next += 0.4;
          for (const e of g.enemies) if (!e.dead && hyp(e.x - f.x, e.y - f.y) < f.rad + e.r) { if (f.slow) e.slow = Math.max(e.slow, 0.6); if (f.dmg > 0) g.hitEnemy(e, f.dmg, { elem: f.elem, dot: true }); }
        }
      } else if (f.kind === 'beam') {
        const want = Math.min(f.ticks, Math.floor((f.t / f.life) * f.ticks) + 1);
        while ((f.done ?? 0) < want) { f.done++; for (const e of g.enemies) if (!e.dead && segDist(e.x, e.y, f.x, f.y, f.x2, f.y2) < f.w + e.r) g.hitEnemy(e, f.dmg, { elem: f.elem }); }
      } else if (f.kind === 'marks') {
        f.list = f.list.filter((e) => !e.dead);
        if ((f.fire || f.t >= f.life - dt) && !f.shot) {
          f.shot = true; f.life = f.t + 0.05;
          f.list.forEach((e, k) => drop(f.elem, e.x, e.y, f.dmg, f.rad, { delay: k * 0.06 }));
        }
      } else if (f.kind === 'seal') {
        const trig = f.t >= f.life - dt || (f.t > f.arm && g.enemies.some((e) => !e.dead && hyp(e.x - f.x, e.y - f.y) < 16 + e.r));
        if (trig && !f.shot) {
          f.shot = true; f.life = f.t + 0.05;
          for (let k = 0; k < 4; k++) waveOf(f.elem, f.x, f.y, f.a + (k * Math.PI) / 2, f.dmg, 0.75 * f.rm, 0.8);
          drop(f.elem, f.x, f.y, f.dmg, 16, { after: false }); g.emit('swing', true);
        }
      } else if (f.kind === 'orbit') {
        for (let k = 0; k < f.n; k++) {
          const a = f.t * 7 + (k / f.n) * TAU, sx = f.x + Math.cos(a) * f.rad, sy = f.y + Math.sin(a) * f.rad;
          for (const e of g.enemies) { if (e.dead || hyp(e.x - sx, e.y - sy) > e.r + 6) continue; const c = f.cool.get(e) ?? -9; if (f.t - c < 0.25) continue; f.cool.set(e, f.t); g.hitEnemy(e, f.dmg, { elem: f.elem }); }
        }
        // 도는 것들은 적의 탄도 걷어낸다
        for (const b of g.projs) if (b.hostile) for (let k = 0; k < f.n; k++) { const a = f.t * 7 + (k / f.n) * TAU; if (hyp(f.x + Math.cos(a) * f.rad - b.x, f.y + Math.sin(a) * f.rad - b.y) < 6) { b.life = 0; g.burst(b.x, b.y, 0xffffff, 3, 60); } }
      } else if (f.kind === 'hz') {
        if (f.owner) { f.x = f.owner.x; f.y = f.owner.y; }
        if (f.t >= f.warn) {
          if (!f.boom) {
            f.boom = true; if (f.shape === 'circle') { g.shake = Math.max(g.shake, 2); g.burst(f.x, f.y, f.ramp ? f.ramp[3] : 0xff5060, 6, 80); }
            // 폭탄 폭발은 적도 휩쓴다
            if (f.foes) for (const e of g.enemies) if (!e.dead && hyp(e.x - f.x, e.y - f.y) < f.rad + e.r) g.hitEnemy(e, f.foes, { kx: (e.x - f.x) * 4, ky: (e.y - f.y) * 4 });
          }
          // 한 번만 맞는다. 검막은 막아 내고(반격 횟수에 더해진다), 대시·무적이면 지나간다
          if (!f.hit && f.dmg > 0 && hzHits(f, p)) {
            if (p.shieldT > 0) { f.hit = true; p.shieldN = (p.shieldN ?? 0) + 1; }
            else if (p.invuln <= 0 && p.dashT <= 0 && !g.hidden) { f.hit = true; hurt(f.dmg); }
          }
        }
      } else if (f.kind === 'bog') {
        // 독늪 웅덩이: 안에 서 있으면 0.6초마다 피해 (적은 멀쩡하다)
        if (f.t >= f.next) { f.next += 0.6; if (hyp(p.x - f.x, (p.y - f.y) * 1.6) < f.rad && p.invuln <= 0 && p.dashT <= 0 && !g.hidden) hurt(f.dmg); }
      } else if (f.kind === 'arena') {
        // 최후의 결전: 결계가 6초에 걸쳐 좁아진다. 밖(타원 바깥)에 서 있으면 0.5초마다 피해
        f.rad = f.r0 + (f.r1 - f.r0) * Math.min(1, f.t / 6);
        if (f.t >= f.next) { f.next += 0.5; if (hyp(p.x - f.x, (p.y - f.y) * 1.6) > f.rad && p.invuln <= 0 && p.dashT <= 0 && !g.hidden) { if (p.shieldT > 0) p.shieldN = (p.shieldN ?? 0) + 1; else hurt(f.dmg); } }
      } else if (f.kind === 'brand') {
        for (const e of f.list) if (e.brand && !e.dead) { e.brand.t -= dt; if (e.brand.t <= 0) popBrand(e); }
        f.list = f.list.filter((e) => e.brand && !e.dead);
        if (!f.list.length) f.life = f.t;
      } else if (f.kind === 'ward') {
        // 결계: 안의 적은 느려지고 0.5초마다 베이며, 안에 선 나는 평타가 30% 세진다
        for (const e of g.enemies) if (!e.dead && hyp(e.x - f.x, e.y - f.y) < f.rad + e.r) e.slow = Math.max(e.slow, 0.2);
        if (hyp(p.x - f.x, p.y - f.y) < f.rad) p.wardT = 0.15;
        if (f.t >= f.next) {
          f.next += 0.5;
          for (const e of g.enemies) if (!e.dead && hyp(e.x - f.x, e.y - f.y) < f.rad + e.r) { g.hitEnemy(e, f.dmg, {}); if (Math.random() < 0.5) elemBurst(g, f.elem, e.x, e.y - 4, 0.35); }
        }
      } else if (f.kind === 'chain') {
        if (f.t >= f.next && f.done.size < f.hops) {
          f.next += 0.085;
          const e = f.first && !f.first.dead && !f.done.size ? f.first : nearest(p.x, p.y, f.done); // 첫 상대는 마우스에 가장 가까운 적
          if (e) { f.done.add(e); f.last = e; p.x = clamp(e.x - Math.cos(p.face) * 8, ARENA.x0 + 6, ARENA.x1 - 6); p.y = clamp(e.y - Math.sin(p.face) * 8, ARENA.y0 + 6, ARENA.y1 - 6); f.pts.push([e.x, e.y]); g.hitEnemy(e, f.dmg, { elem: f.elem }); g.emit('swing', true); }
          else f.done.add({});
        } else if (f.done.size >= f.hops && !f.fin) {
          // 마지막 일격: 마지막으로 벤 자리에 속성의 큰 한 방
          f.fin = true; const t = f.last ?? p; drop(f.elem, t.x, t.y, f.dmg * 1.5, 22);
        }
      }
    }
    g.fx = g.fx.filter((f) => f.t < f.life);
  }

  // ---- 히든 스킬: 슬롯 5개가 다 찼을 때, 게이지 100에서 R ----------------------------------------------------------------
  function castHidden() {
    const p = P();
    if (g.hidden || !g.hiddenSpec || (p.gauge < 100 && !g.lab)) return;
    p.gauge = 0; g.hidden = { spec: g.hiddenSpec, t: 0, ticks: 0 };
    for (const b of g.projs) if (b.hostile) b.life = 0;
    p.invuln = g.hiddenSpec.duration + 0.5;
    g.emit('hidden', g.hiddenSpec);
  }
  g.castHidden = castHidden;
  function updateHidden(dt) {
    const h = g.hidden; h.t += dt;
    const D = h.spec.duration, start = 0.9, nTicks = 10;
    // 0.9초 연출(이름) 뒤 10번 나누어 전체 피해, 마지막에 한 번 더 크게
    const want = h.t < start ? 0 : Math.min(nTicks, Math.floor(((h.t - start) / (D - start - 0.4)) * nTicks) + 1);
    while (h.ticks < want) {
      h.ticks++;
      const last = h.ticks === nTicks, dmg = (h.spec.power / nTicks) * (last ? 3 : 1) * g.sword.hiddenMul;
      g.shake = Math.max(g.shake, last ? 8 : 3);
      for (const e of g.enemies) if (!e.dead) { const el = h.spec.elems[h.ticks % h.spec.elems.length]; g.hitEnemy(e, dmg, { elem: el, chained: true, quiet: !last }); if (last) e._quiet = 0; }
      g.emit(last ? 'hiddenEnd' : 'hiddenTick', h.ticks);
    }
    if (h.t >= D) { g.hidden = null; g.flash = 0.25; afterglow(h.spec); }
  }
  /** 여운: 히든 스킬이 끝나면 주 검술 × 주 속성 스킬이 공짜로 한 번 더 (피해 2배) */
  function afterglow(spec) {
    const sk = SKILLS[spec.after]; if (!sk) return;
    g.emit('afterglow', { spec, sk });
    doSkill(sk, {}, { free: true, mul: 2, auto: true });
  }

  // ---- 스테이지 ------------------------------------------------------------------------------------------------
  g.spawnAt = (type, x, y, o = {}) => {
    x = clamp(x, ARENA.x0 + 10, ARENA.x1 - 10); y = clamp(y, ARENA.y0 + 10, ARENA.y1 - 10);
    if (!o.quiet) g.fx.push({ kind: 'spawn', x, y, t: 0, life: 0.55, big: !!ETYPES[type].boss });
    g.pendingSpawns = (g.pendingSpawns ?? 0) + 1;
    g.after(0.5, () => { g.pendingSpawns--; const e = new Enemy(type, x, y, g.endless ? Math.min(5, 1 + Math.floor(g.endless.t / 90)) : g.depth, { land: g.stage, ...o }); hooks.dress?.(e); g.enemies.push(e); if (e.boss) g.boss = e; tagEnemy(e); });
  };
  /** 바로 나타나기 (보스가 부르는 호위 등) */
  g.spawnNow = (type, x, y, o = {}) => {
    x = clamp(x, ARENA.x0 + 10, ARENA.x1 - 10); y = clamp(y, ARENA.y0 + 10, ARENA.y1 - 10);
    const e = new Enemy(type, x, y, g.depth, { land: g.stage, ...o }); hooks.dress?.(e); g.enemies.push(e); g.fx.push({ kind: 'spawn', x, y, t: 0, life: 0.4, big: false });
    tagEnemy(e);
    return e;
  };
  /** 그림이 따라붙어야 하는 적 (정예 기운·방패·폭탄 심지): gamefx.js가 owner를 읽어 그린다 */
  const tagEnemy = (e) => { if (e.elite || ETYPES[e.type].guard || e.type === 'bomber' || e.type === 'stalker') g.fx.push({ kind: 'etag', owner: e, x: e.x, y: e.y, t: 0, life: 9999 }); };
  /** 정예 확률: 이야기 모드 2장부터 조금씩, 무한 모드는 시간이 갈수록 (최대 45%) */
  const eliteChance = () => g.endless ? Math.min(0.45, 0.08 + (g.endless.t / 60) * 0.05) : g.room?.type === 'cursed' ? 0.7 : g.depth >= 2 ? 0.04 + 0.025 * g.depth : 0;
  const randElite = () => ELITE_KEYS[Math.floor(Math.random() * ELITE_KEYS.length)];
  function edgePoint() {
    const side = Math.floor(Math.random() * 4), A = ARENA;
    if (side === 0) return [R(A.x0 + 20, A.x1 - 20), A.y0 + 12];
    if (side === 1) return [R(A.x0 + 20, A.x1 - 20), A.y1 - 12];
    if (side === 2) return [A.x0 + 12, R(A.y0 + 20, A.y1 - 20)];
    return [A.x1 - 12, R(A.y0 + 20, A.y1 - 20)];
  }
  // ---- 이야기 모드의 길 (스컬·데드셀처럼): 장마다 방을 지나며 문을 고르고, 장 사이에는 갈림길 ------------------------------
  const land = () => STAGES[g.stage - 1];
  /** 장 시작: 깊이 d의 땅 L. 시간의 문(데드셀): 이 시간 안에 최종 보스를 쓰러뜨리면 비급 하나 */
  function startChapter(d, L) {
    g.depth = d; g.stage = L; g.visited = [...(g.visited ?? []), L];
    g.chapter = { i: -1, t: 0, limit: 105 + 10 * d, timedOk: true };
    g.emit('stage', L); g.phase = 'intro';
    g.after(2.2, () => { g.emit('banner', { title: '시간의 문', sub: `${clockStr(g.chapter.limit)} 안에 ${land().boss}을(를) 쓰러뜨리면 비급` }); nextNode(); });
  }
  const clockStr = (t) => `${Math.floor(t / 60)}분 ${String(Math.floor(t % 60)).padStart(2, '0')}초`;
  g.clockStr = clockStr;
  function nextNode() {
    const C = g.chapter; C.i++;
    const node = PLAN[C.i];
    if (node === 'fight') startRoom('normal');
    else if (node === 'pick') doorChoice();
    else startPhase(node);
  }
  /** 문 고르기: 서로 다른 문 2~3개 (가중치 무작위). 1장 첫 고르기에는 상점·저주가 안 나온다 */
  function doorChoice() {
    const keys = Object.keys(DOORS).filter((k) => !(g.depth === 1 && g.chapter.i <= 1 && (k === 'shop' || k === 'cursed')));
    const n = Math.random() < 0.5 ? 3 : 2, pick = [];
    while (pick.length < n) {
      let r = Math.random() * keys.reduce((a, k) => a + (pick.includes(k) ? 0 : DOORS[k].w), 0);
      for (const k of keys) { if (pick.includes(k)) continue; r -= DOORS[k].w; if (r <= 0) { pick.push(k); break; } }
    }
    choice('door', { title: '문을 고른다', sub: `${g.depth}장 · ${land().name} — 들어간 방을 정리하면 문에 그려진 보상`, options: pick.map((k) => ({ key: k, name: DOORS[k].name, tag: DOORS[k].tag, desc: DOORS[k].desc })) },
      (o) => startRoom(o.key));
  }
  /** 방 하나 (전투 방은 정해진 시간을 버티면 정리, 남은 적은 흩어진다) */
  function startRoom(type) {
    if (type === 'rest') { const p = P(); healP(p.maxHp * 0.4); g.emit('banner', { title: '쉼터', sub: '체력 40% 회복' }); g.after(1.2, nextNode); return; }
    if (type === 'shop') { shop(); return; }
    const len = 13 + 2 * g.depth + (type === 'cursed' ? 4 : 0);
    g.room = { type, kills0: g.kills, goal: type === 'trial' ? 22 + 6 * g.depth : 0, hz: 1.5 };
    g.phase = 'room'; g.hordeT = g.hordeMax = len; g.spawnT = 0.3;
    const D = DOORS[type] ?? { name: '몰려온다!' };
    g.emit('banner', { title: type === 'normal' ? '몰려온다!' : D.name, sub: type === 'trial' ? `${len}초 안에 ${g.room.goal}마리를 베어라` : `${len}초 동안 버텨라` });
    if (type === 'relic') g.after(2, () => { const [x, y] = edgePoint(); g.spawnAt(land().mobs[Math.floor(Math.random() * land().mobs.length)], x, y, { elite: randElite() }); });
  }
  function endRoom() {
    const R0 = g.room, p = P(); g.room = null; g.phase = 'cleared';
    for (const e of g.enemies) if (!e.dead) { e.dead = true; g.burst(e.x, e.y, 0xffffff, 6); }
    for (const s of g.souls) g.addSouls(s.n); g.souls = [];
    const soulsN = Math.round(12 * g.depth * (land().danger ? 1.5 : 1));
    const go = () => g.after(0.6, nextNode);
    switch (R0.type) {
      case 'skill': g.after(0.8, () => offer(go)); break;
      case 'souls': g.addSouls(soulsN); g.emit('banner', { title: `검혼 +${soulsN}`, sub: '검혼의 문' }); go(); break;
      case 'relic': g.after(0.8, () => relicChoice(go)); break;
      case 'cursed': g.addSouls(soulsN * 2); g.after(0.8, () => relicChoice(() => offer(go))); break;
      case 'trial': { const n = g.kills - R0.kills0;
        if (n >= R0.goal) { g.emit('banner', { title: '시련 성공', sub: `${n} / ${R0.goal}` }); g.after(0.8, () => relicChoice(go)); }
        else { g.addSouls(Math.round(soulsN / 2)); g.emit('banner', { title: '시련 실패', sub: `${n} / ${R0.goal} — 검혼만 조금` }); go(); }
        break; }
      default: go();
    }
  }
  // ---- 비급 ----
  const has = (k) => g.relics?.has(k);
  g.hasRelic = has;
  function relicPool(n) { const pool = RELICS.filter((r) => !g.relics.has(r.key)); const out = []; while (out.length < Math.min(n, pool.length)) { const r = pool[Math.floor(Math.random() * pool.length)]; if (!out.includes(r)) out.push(r); } return out; }
  function takeRelic(r) { g.relics.add(r.key); if (r.key === 'iron') { const p = P(); p.maxHp += 25; healP(25); } g.emit('relic', r); }
  function relicChoice(then, title = '비급') {
    const list = relicPool(3); if (!list.length) { then(); return; }
    choice('relic', { title, sub: '한 판 동안 가는 수련서 하나를 고른다', options: list.map((r) => ({ key: r.key, name: r.name, tag: '비급', desc: r.desc })) }, (o) => { takeRelic(RELICS.find((r) => r.key === o.key)); then(); });
  }
  // ---- 상점: 모아 둔 검혼으로 산다 (대장간에 쓸 검혼과 같은 주머니) ----
  function shop() {
    const d = g.depth, stock = { heal: true, relic: relicPool(1)[0], skill: true };
    const wallet = () => hooks.wallet?.() ?? g.runSouls;
    const open = () => {
      const p = P(), w = wallet(), items = [];
      if (stock.heal) items.push({ key: 'heal', name: '보신탕약', tag: `검혼 ${15 * d}`, desc: '체력 50% 회복', cost: 15 * d });
      if (stock.relic) items.push({ key: 'relic', name: stock.relic.name, tag: `검혼 ${35 * d}`, desc: `비급: ${stock.relic.desc}`, cost: 35 * d });
      if (stock.skill) items.push({ key: 'skill', name: '검보(劍譜)', tag: `검혼 ${25 * d}`, desc: '스킬 셋 중 하나를 고른다', cost: 25 * d });
      for (const it of items) it.disabled = it.cost > w;
      items.push({ key: 'leave', name: '나가기', tag: `가진 검혼 ${w}`, desc: '다음 문으로' });
      choice('shop', { title: '상점', sub: `${g.depth}장 · ${land().name} — 대장간 검혼과 같은 주머니에서 나간다`, options: items }, (o) => {
        if (o.key === 'leave') { g.after(0.3, nextNode); return; }
        if (o.disabled) { open(); return; }
        hooks.spend?.(o.cost); g.emit('spend', o.cost);
        if (o.key === 'heal') { stock.heal = false; healP(p.maxHp * 0.5); open(); }
        else if (o.key === 'relic') { takeRelic(stock.relic); stock.relic = null; open(); }
        else { stock.skill = false; offer(open); }
      });
    };
    g.phase = 'shop'; g.emit('banner', { title: '상점', sub: '싸움 없음' }); g.after(0.6, open);
  }
  /** 갈림길: 다음 장의 땅을 고른다 */
  function landChoice(then) {
    const d = g.depth + 1; let opts = ROUTE[d];
    if (!opts) { then(5); return; }
    if (d === 4) { const rest = [2, 3, 6, 7].filter((x) => !g.visited.includes(x)); opts = [4, rest[Math.floor(Math.random() * rest.length)]].filter((x) => x && !g.visited.includes(x)); }
    opts = opts.filter((x) => !g.visited.includes(x)); if (opts.length < 2) { then(opts[0] ?? 4); return; }
    choice('land', { title: '갈림길', sub: `${d}장으로 — 어느 땅으로 갈까`, options: opts.map((L) => { const S0 = STAGES[L - 1]; return { key: L, name: S0.name, tag: S0.danger ? '위험 ★★ · 검혼 +50% · 장 끝에 비급' : '위험 ★', desc: `${S0.mid} · ${S0.boss} / 바닥: ${HAZARD_DESC[HAZARD[L - 1]] || '없음'}` }; }) },
      (o) => then(o.key));
  }
  const HAZARD_DESC = { bamboo: '죽창이 솟는다', ice: '빙판에 미끄러진다', arrows: '벽에서 화살 함정', lava: '용암이 터진다', rocks: '낙석 (적도 맞는다)', bog: '독 웅덩이가 생긴다' };
  /** 고르기 화면 공통: hud가 g.pickChoice(i)로 답한다 */
  function choice(kind, data, then) { g.state = 'pick'; g.choiceThen = (i) => then(data.options[i]); g.emit('choice', { kind, ...data }); }
  g.pickChoice = (i) => { const t = g.choiceThen; g.choiceThen = null; g.state = 'play'; t?.(i); };
  // ---- 땅의 바닥 기믹 (전투 방에서만) ----
  function landHazard(dt) {
    const key = HAZARD[g.stage - 1]; if (!key || key === 'ice' || !g.room) return;
    g.room.hz -= dt; if (g.room.hz > 0) return;
    const p = P(), d = g.depth, dmg = 6 + 2 * d, red = [0x3a0610, 0x8c1024, 0xe62a44, 0xff8a98, 0xffe0e4];
    if (key === 'bamboo') { g.room.hz = 3; for (let i = 0; i < 2; i++) g.hazard({ shape: 'circle', x: p.x + (i ? R(-40, 40) : 0), y: p.y + (i ? R(-26, 26) : 0), rad: 12, warn: 0.8, life: 1.05, dmg, ramp: ELEMS[3].ramp }); }
    else if (key === 'arrows') { g.room.hz = 4; const left = Math.random() < 0.5; g.hazard({ shape: 'line', x: left ? ARENA.x0 : ARENA.x1, y: p.y + 6, a: left ? 0 : Math.PI, len: ARENA.x1 - ARENA.x0, w: 3, warn: 0.9, life: 1.1, dmg, ramp: red }); }
    else if (key === 'lava') { g.room.hz = 2.5; g.hazard({ shape: 'circle', x: R(ARENA.x0 + 20, ARENA.x1 - 20), y: R(ARENA.y0 + 20, ARENA.y1 - 20), rad: 22, warn: 1.0, life: 1.25, dmg: dmg * 1.3, ramp: ELEMS[0].ramp }); g.hazard({ shape: 'circle', x: p.x, y: p.y, rad: 16, warn: 1.1, life: 1.35, dmg, ramp: ELEMS[0].ramp }); }
    else if (key === 'rocks') { g.room.hz = 2.2; for (let i = 0; i < 3; i++) g.hazard({ shape: 'circle', x: i ? R(ARENA.x0 + 20, ARENA.x1 - 20) : p.x, y: i ? R(ARENA.y0 + 20, ARENA.y1 - 20) : p.y, rad: 14, warn: 1.0, life: 1.25, dmg, foes: 30, ramp: ELEMS[4].ramp }); }
    else if (key === 'bog') { g.room.hz = 3.5; g.fx.push({ kind: 'bog', x: R(ARENA.x0 + 30, ARENA.x1 - 30), y: R(ARENA.y0 + 24, ARENA.y1 - 20), rad: 22, t: 0, life: 7, next: 0.6, dmg: dmg * 0.5, elem: 5 }); }
  }
  g.landHazard = landHazard;
  function startPhase(ph) {
    g.phase = ph; const st = STAGES[g.stage - 1];
    if (ph === 'mid') { g.emit('banner', { title: '중간 보스', sub: st.mid, boss: true }); g.after(1.0, () => g.spawnAt('mid', W / 2, ARENA.y0 + 40, { name: st.mid, hpMul: 1 })); }
    if (ph === 'boss') { g.emit('banner', { title: '최종 보스', sub: st.boss, boss: true }); g.after(1.0, () => g.spawnAt('lord', W / 2, ARENA.y0 + 40, { name: st.boss, hpMul: g.depth === 5 ? 1.4 : 1 })); }
  }
  /** 무리 하나: 한쪽 가장자리에서 떼거리 졸개 여럿 + 가끔 그 장의 일반 적 */
  function spawnGroup(k, hpMul = 1, dmgMul = 1) {
    const st = STAGES[(g.stage - 1) % STAGES.length], [x, y] = edgePoint(), n = 2 + Math.floor(Math.random() * (2 + g.depth * 0.6 + k));
    for (let i = 0; i < n; i++) g.spawnAt('swarm', x + R(-14, 14), y + R(-14, 14), { hpMul, dmgMul, quiet: i > 0 });
    if (Math.random() < 0.3 + 0.1 * k) { const [x2, y2] = edgePoint(); g.spawnAt(st.mobs[Math.floor(Math.random() * st.mobs.length)], x2, y2, { hpMul, dmgMul, elite: Math.random() < eliteChance() ? randElite() : null }); }
  }
  /** 몰이 사건 (뱀파이어 서바이버류의 '사건'처럼): 포위 · 돌진 떼 · 정예 무리 · 폭탄 비 */
  const EVENTS = {
    ring: { title: '포위당했다!', sub: '사방에서 좁혀 온다 — 한쪽을 뚫어라', run(k) { const p = P(), n = 14 + Math.round(k * 4); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.spawnAt('swarm', p.x + Math.cos(a) * 120, p.y + Math.sin(a) * 75, { quiet: i > 0, hpMul: k }); } } },
    stampede: { title: '추격귀 떼!', sub: '점점 빨라진다 — 옆으로 비켜라', run(k) { const left = Math.random() < 0.5, n = 8 + Math.round(k * 2); for (let i = 0; i < n; i++) g.spawnAt('stalker', left ? ARENA.x0 + 12 : ARENA.x1 - 12, ARENA.y0 + 16 + (i / (n - 1)) * (ARENA.y1 - ARENA.y0 - 32), { quiet: i > 0, hpMul: k }); } },
    elites: { title: '정예 무리', sub: '금빛 기운의 적 셋 — 쓰러뜨리면 검혼 5배', run(k) { const st = STAGES[(g.stage - 1) % STAGES.length]; for (let i = 0; i < 3; i++) { const [x, y] = edgePoint(); g.spawnAt(st.mobs[Math.floor(Math.random() * st.mobs.length)], x, y, { hpMul: k, elite: randElite() }); } } },
    bombs: { title: '폭탄귀 습격', sub: '몰아서 한꺼번에 터뜨려라', run(k) { const n = 6 + Math.round(k * 2); for (let i = 0; i < n; i++) { const [x, y] = edgePoint(); g.spawnAt('bomber', x, y, { hpMul: k }); } } },
  };
  function fireEvent(key, k = 1) { const E = EVENTS[key]; g.emit('banner', { title: E.title, sub: E.sub, boss: true }); E.run(k); g.emit('event', key); }
  g.fireEvent = fireEvent;
  /** 쉬지 않고 몰려오기. k = 세기(1 보통, 보스전 중엔 약하게), prog = 0→1 갈수록 빽빽 */
  function horde(dt, k, prog, hpMul = 1, dmgMul = 1) {
    g.spawnT -= dt;
    const alive = g.enemies.filter((e) => !e.dead).length, cap = Math.round((10 + g.depth * 3 + prog * 10) * Math.sqrt(k));
    if (g.spawnT <= 0 && alive + g.pendingSpawns < cap) { spawnGroup(k, hpMul, dmgMul); g.spawnT = Math.max(0.35, (1.5 - 0.7 * prog - 0.05 * g.depth) / k); }
  }
  function updatePhase(dt) {
    const pending = g.timers.length;
    if (g.chapter && g.phase !== 'intro') { g.chapter.t += dt; if (g.chapter.timedOk && g.chapter.t > g.chapter.limit) { g.chapter.timedOk = false; g.emit('banner', { title: '시간의 문이 닫혔다', sub: '이번 장에서는 비급을 못 받는다' }); } }
    if (g.phase === 'room') {
      g.hordeT -= dt;
      horde(dt, g.room.type === 'cursed' ? 1.2 : 1, 1 - g.hordeT / g.hordeMax);
      landHazard(dt);
      // 2장부터: 장의 마지막 전투 방 한가운데에 사건 하나
      if (g.depth >= 2 && g.chapter.i === PLAN.length - 2 && !g.room.ev && g.hordeT < g.hordeMax / 2) { g.room.ev = true; fireEvent(['ring', 'bombs', 'elites', 'stampede'][(g.depth - 2) % 4]); }
      if (g.hordeT <= 0) { g.hordeT = 0; endRoom(); }
    } else if ((g.phase === 'mid' || g.phase === 'boss') && g.boss && !g.boss.dead) {
      horde(dt, 0.4, 0.3); // 보스전 중에도 졸개는 계속 온다
    } else if ((g.phase === 'mid' || g.phase === 'boss') && g.boss && g.boss.dead && !pending) {
      const which = g.phase; g.phase = 'cleared'; g.boss = null;
      // 보스가 쓰러지면 남은 졸개도 흩어진다
      for (const e of g.enemies) if (!e.dead) { e.dead = true; g.burst(e.x, e.y, 0xffffff, 6); }
      g.after(1.4, () => reward(which));
    } else if (g.phase === 'endless') updateEndless(dt);
  }

  // ---- 무한 모드: 천하 평정 뒤 이어서 (또는 타이틀에서). 버틴 시간이 기록이다 ----------------------------------------
  const EBOSS = ['무한의 산적왕', '무한의 검귀', '무한의 마녀', '무한의 폭군', '무한의 검마'];
  g.startEndless = (keep) => {
    if (!keep) { Object.assign(g, { t: 0, player: new Player(), enemies: [], projs: [], fx: [], parts: [], floats: [], kills: 0, hidden: null, hiddenSpec: null, timers: [], boss: null, lab: false, souls: [], runSouls: 0, infuse: null }); }
    else { for (const e of g.enemies) e.dead = true; g.enemies = []; g.projs = []; g.timers = []; g.boss = null; const p = P(); p.hp = p.maxHp; }
    g.endless = { t: 0, offerT: keep ? 60 : 0.5, bossT: 120, bosses: 0 }; g.mode = 'endless';
    g.stage = 1; g.depth = 1; g.relics ??= new Set(); g.chapter = null; g.room = null; g.phase = 'endless'; g.state = 'play'; g.spawnT = 1.5; g.pendingSpawns = 0;
    g.emit('stage', 1); g.emit('banner', { title: '무한 모드', sub: '끝없이 몰려온다 — 얼마나 버틸 수 있나', boss: true });
  };
  function updateEndless(dt) {
    const E = g.endless, p = P(); E.t += dt;
    // 무한 모드는 갈수록 가파르다: 체력 +40%/분, 공격력 +8%/분, 정예 확률 ↑, 90초부터 40초마다 사건, 5분부터 보스가 둘씩
    const min = E.t / 60, hpMul = 1 + min * 0.4, dmgMul = 1 + min * 0.08;
    g.stage = 1 + (Math.floor(E.t / 75) % 5); g.depth = Math.min(5, 1 + Math.floor(E.t / 90)); // 바닥·날씨는 75초마다 다른 땅으로
    horde(dt, 1 + min * 0.3, Math.min(1, min / 4), hpMul, dmgMul);
    E.offerT -= dt; E.bossT -= dt;
    E.eventT = (E.eventT ?? 90) - dt;
    if (E.eventT <= 0) { E.eventT = Math.max(25, 40 - min); const keys = Object.keys(EVENTS); fireEvent(keys[(E.events = (E.events ?? 0) + 1) % keys.length], hpMul); }
    // 60초마다 스킬 보상 (슬롯도 하나씩 열린다)
    if (E.offerT <= 0) { E.offerT = 60; if (p.slots < 5) p.slots++; offer(() => {}); return; }
    // 120초마다 보스
    if (E.bossT <= 0 && !g.boss) {
      E.bossT = 120; const lord = E.bosses % 2 === 1, name = EBOSS[E.bosses % EBOSS.length]; E.bosses++;
      g.emit('banner', { title: lord ? '무한의 군주' : '무한의 장수', sub: name, boss: true });
      g.after(1.0, () => g.spawnAt(lord ? 'lord' : 'mid', W / 2, ARENA.y0 + 40, { name, hpMul: hpMul * 0.8, dmgMul }));
      // 5분이 지나면 보스가 둘씩: 장수와 군주가 함께 온다
      if (min >= 5) g.after(1.6, () => g.spawnAt(lord ? 'mid' : 'lord', W / 2 + 80, ARENA.y0 + 50, { name: EBOSS[(E.bosses + 2) % EBOSS.length], hpMul: hpMul * 0.6, dmgMul }));
    }
    if (g.boss && g.boss.dead) { g.boss = null; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.3); g.addSouls(15 + E.bosses * 5); }
  }

  function reward(which) {
    const p = P(), key = `${g.depth}-${which}`;
    if (which === 'boss') { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.4); g.addSouls(Math.round(10 * g.depth * (land().danger ? 1.5 : 1))); }
    for (const s of g.souls) g.addSouls(s.n); g.souls = [];
    if (UNLOCK[key]) p.slots = UNLOCK[key];
    if (which === 'boss' && g.depth === 5) { g.addSouls(50); g.state = 'victory'; g.emit('victory'); return; }
    if (which === 'mid') { offer(() => g.after(0.6, nextNode)); return; }
    // 최종 보스: 스킬 → (시간의 문) 비급 → (위험한 땅) 비급 → 갈림길 → 다음 장
    const timed = g.chapter.timedOk, danger = land().danger;
    if (timed) g.emit('banner', { title: '시간의 문이 열렸다', sub: `${clockStr(g.chapter.t)} — 비급 하나` });
    offer(() => {
      const after = () => landChoice((L) => startChapter(g.depth + 1, L));
      const r2 = () => (danger ? relicChoice(after, '위험한 땅의 보상') : after());
      if (timed) relicChoice(r2, '시간의 문'); else r2();
    });
  }
  /** 스킬 3장(+ 슬롯이 다 찼으면 회복 카드) 제시. 매 판 무작위라 판마다 빌드가 달라진다. */
  function offer(then) {
    const p = P(), owned = new Set(p.skills.filter(Boolean).map((s) => s.id));
    const pool = SKILLS.filter((s) => !owned.has(s.id));
    const cards = [];
    while (cards.length < 3) { const s = pool[Math.floor(Math.random() * pool.length)]; if (!cards.includes(s)) cards.push(s); }
    g.state = 'pick'; g.offerThen = then;
    g.emit('offer', { cards, full: p.skills.slice(0, p.slots).every(Boolean), slots: p.slots });
  }
  /** UI가 부른다: card = 스킬 또는 'heal', slot = 넣을 칸 (비었으면 첫 빈칸) */
  g.choose = (card, slot) => {
    const p = P();
    if (card === 'heal') p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.5);
    else if (card) {
      let i = slot ?? p.skills.findIndex((s, k) => !s && k < p.slots);
      if (i < 0) i = 0;
      p.skills[i] = card; p.cds[i] = 0; p.lastElem = card.elem;
    }
    refreshHidden();
    g.state = 'play';
    const t = g.offerThen; g.offerThen = null; t?.();
  };
  /** 검에 깃든 속성: 장착한 스킬 속성 중 가장 많은 것(같으면 나중에 고른 것) */
  function refreshInfuse() {
    const list = P().skills.filter(Boolean);
    if (!list.length) { g.infuse = null; return; }
    const cnt = new Map(); for (const sk of list) cnt.set(sk.elem, (cnt.get(sk.elem) ?? 0) + 1);
    let main = cnt.has(P().lastElem) ? P().lastElem : list[list.length - 1].elem;
    for (const [el, n] of cnt) if (n > cnt.get(main)) main = el;
    const prev = g.infuse?.main;
    g.infuse = { main, count: cnt.get(main), elems: [...cnt.keys()] };
    if (prev !== main) g.emit('infuse', g.infuse);
  }
  g.refreshInfuse = refreshInfuse;
  function refreshHidden() {
    refreshInfuse();
    const p = P();
    const prev = g.hiddenSpec;
    g.hiddenSpec = p.skills.every(Boolean) ? genHidden(p.skills.map((s) => s.id)) : null;
    if (g.hiddenSpec && (!prev || prev.seed !== g.hiddenSpec.seed)) g.emit('hiddenUnlocked', g.hiddenSpec);
  }
  g.refreshHidden = refreshHidden;

  g.startRun = () => {
    Object.assign(g, { t: 0, player: new Player(), enemies: [], projs: [], fx: [], parts: [], floats: [], stage: 1, depth: 1, phase: 'intro', kills: 0, hidden: null, hiddenSpec: null, timers: [], boss: null, lab: false, souls: [], runSouls: 0, infuse: null, mode: 'story', endless: null, pendingSpawns: 0, hordeT: 0, relics: new Set(), visited: [], chapter: null, room: null });
    g.state = 'play'; g.emit('stage', 1);
    g.after(0.4, () => offer(() => startChapter(1, 1)));
  };
  g.startLab = (ids) => {
    Object.assign(g, { t: 0, player: new Player(), enemies: [], projs: [], fx: [], parts: [], floats: [], stage: 1, depth: 1, relics: new Set(), chapter: null, room: null, phase: 'lab', kills: 0, hidden: null, timers: [], boss: null, lab: true, souls: [], infuse: null, mode: 'lab', endless: null, pendingSpawns: 0 });
    const p = P(); p.slots = 5; p.skills = ids.map((i) => SKILLS[i]); p.gauge = 100;
    g.hiddenSpec = genHidden(ids); refreshInfuse();
    g.state = 'play';
    const pts = [[W / 2 - 70, 70, 'dummy'], [W / 2 + 70, 70, 'dummy'], [W / 2, 60, 'dummyArcher'], [W / 2 - 110, 150, 'dummy'], [W / 2 + 110, 150, 'dummyArcher']];
    for (const [x, y, t] of pts) g.spawnAt(t, x, y);
  };

  // ---- 한 틱 ---------------------------------------------------------------------------------------------------
  g.update = (dt, I) => {
    if (g.state !== 'play') { tickCosmetic(dt); return; }
    // 멈칫(hitstop) 중에 누른 스킬 키는 버리지 않고 다음 틱으로 넘긴다 (다시 누르는 발동 방식이 씹히지 않게)
    const pend = (g._press ??= [false, false, false, false, false]);
    for (let i = 0; i < 5; i++) if (I.skill?.[i]) pend[i] = true;
    if (g.hitstop > 0) { g.hitstop -= dt; tickCosmetic(dt); return; }
    I = { ...I, skill: pend.slice() }; pend.fill(false);
    if (g.slowmo > 0) { g.slowmo -= dt; dt *= 0.35; }
    g.t += dt;
    for (const tm of g.timers) { tm.t -= dt; if (tm.t <= 0) tm.fn(); }
    g.timers = g.timers.filter((tm) => tm.t > 0);
    if (g.hidden) { updateHidden(dt); updatePlayer(dt, { ...I, attackPressed: false, attackHeld: false, dashPressed: false, skill: [], hiddenPressed: false }); tickCosmetic(dt); updateFx(dt); updateSouls(dt); return; }
    updatePlayer(dt, I);
    for (const e of g.enemies) if (!e.dead) e.update(dt, g);
    separate();
    contact();
    updateProjs(dt);
    updateFx(dt);
    updateSouls(dt);
    g.enemies = g.enemies.filter((e) => !e.dead);
    if (g.lab) { P().gauge = 100; if (g.enemies.length < 5 && !g.timers.length) g.startLab(P().skills.map((s) => s.id)); }
    else if (g.state === 'play') updatePhase(dt);
    tickCosmetic(dt);
  };
  /** 떼거리 졸개: 몸으로 부딪히면 피해 (대시·무적 중엔 통과) */
  function contact() {
    const p = P(); if (p.invuln > 0 || p.dashT > 0 || g.hidden) return;
    for (const e of g.enemies) {
      if (e.dead || !ETYPES[e.type].contact || e.stun > 0) continue;
      if (hyp(e.x - p.x, e.y - p.y) < e.r + p.r) { const a = Math.atan2(e.y - p.y, e.x - p.x); e.kx += Math.cos(a) * 160; e.ky += Math.sin(a) * 160; hurt(e.dmg); break; }
    }
  }
  function separate() {
    const list = g.enemies, p = P();
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy), m = a.r + b.r;
        if (d > 0 && d < m) { const k = (m - d) / d / 2; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; }
      }
      const dx = p.x - a.x, dy = p.y - a.y, d = hyp(dx, dy), m = a.r + p.r - 1;
      if (d > 0 && d < m && p.dashT <= 0) { const k = (m - d) / d; p.x += dx * k * 0.6; p.y += dy * k * 0.6; a.x -= dx * k * 0.4; a.y -= dy * k * 0.4; }
    }
  }
  function tickCosmetic(dt) {
    g.shake = Math.max(0, g.shake - dt * 20); g.flash = Math.max(0, g.flash - dt);
    stepParts(g, dt);
    for (const f of g.floats) { f.t += dt; f.y -= dt * 18; }
    g.floats = g.floats.filter((f) => f.t < f.life);
  }
  return g;
}
