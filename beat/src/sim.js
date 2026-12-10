// 박자 주먹 — 전투 규칙. DOM·소리 없이 순수하게 돈다 (node 테스트 가능).
// 시간 t는 곡 시간(초). 0박 = 곡 시작. 처음 4박은 카운트.
import { WIN, GRADE, ARENA, MOVES, COMBOS, ETYPES, BOSSES, STAGES, DROP_BEATS } from './data.js?v=mxhompx5';

const INTRO = 4;

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sign = (v) => (v < 0 ? -1 : 1);

export function gradeOf(dt) {
  const a = Math.abs(dt);
  return a <= WIN.PERFECT ? 'PERFECT' : a <= WIN.GREAT ? 'GREAT' : a <= WIN.GOOD ? 'GOOD' : 'MISS';
}

export function newGame(stage = 0, opts = {}) {
  const st = STAGES[stage];
  return {
    stage, st, bpm: st.bpm, B: 60 / st.bpm, t: 0, beat: -1, rng: rng(opts.seed ?? stage * 7 + 1),
    p: { x: 110, y: 168, face: 1, hp: opts.hp ?? 100, hpMax: 100, pose: 'idle', poseT: 0, inv: 0, stagger: 0, dodgeCd: 0,
      groove: 0, combo: 0, maxCombo: 0, seq: [], lastBeat: -99, hurtT: 0, walk: 0, moving: false, alt: 0 },
    es: [], strikes: [], fx: [], pops: [], events: [], score: 0, waveI: 0, nextId: 1,
    stats: { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0, parry: 0, hurt: 0, combos: 0, hits: 0 },
    drop: null, over: false, clear: false, clearT: 0, shake: 0, boss: null, tier: 0,
  };
}

// 박자 위치 도우미
export const beatOf = (g, t = g.t) => t / g.B;
export const intro = INTRO;

function pop(g, text, x, y, col, big = false) { g.pops.push({ text, x, y, col, t: g.t, big }); }
function ev(g, k, o = {}) { g.events.push({ k, t: g.t, ...o }); }

// ───────── 적 ─────────
function spawn(g, kind, side, i) {
  const boss = kind.startsWith('boss:') ? kind.slice(5) : null;
  const T = boss ? BOSSES[boss] : ETYPES[kind];
  const x = side > 0 ? ARENA.x1 + 16 + i * 14 : ARENA.x0 - 16 - i * 14;
  const e = {
    id: g.nextId++, kind: boss ? 'boss' : kind, boss, T, x, y: clamp(g.p.y + (g.rng() - 0.5) * 40, ARENA.y0, ARENA.y1),
    hp: T.hp, hpMax: T.hp, face: -side, vx: 0, z: 0, airT0: 0, airUntil: 0, downUntil: 0, stunUntil: 0, hurtT: -9,
    busy: 0, nextPlan: g.beat + 1 + i, lane: (g.rng() - 0.5) * 14, dead: 0, pose: 'idle', poseT: 0, walk: 0, bar: -1, phase: 0,
  };
  if (boss) { e.x = side > 0 ? ARENA.x1 : ARENA.x0; e.inside = true; g.boss = e; e.nextPlan = Math.ceil((g.beat + 2) / 4) * 4; }
  g.es.push(e);
  return e;
}

function spawnWave(g) {
  const w = g.st.waves[g.waveI++];
  w.forEach((k, i) => spawn(g, k, i % 2 ? -1 : 1, i >> 1));
  if (w[0].startsWith('boss:')) ev(g, 'boss', { name: BOSSES[w[0].slice(5)].name });
  else ev(g, 'wave', { n: g.waveI, of: g.st.waves.length });
}

const alive = (e) => !e.dead;
const stunned = (g, e) => g.t < e.stunUntil || g.t < e.airUntil || g.t < e.downUntil;

function strike(g, o) {
  const s = { id: g.nextId++, parried: false, snap: false, resolved: false, aimed: false, hitWould: false, ...o };
  g.strikes.push(s);
  return s;
}

// 박마다 적이 다음 수를 정한다
function planEnemies(g, n) {
  const p = g.p;
  const pending = g.strikes.filter((s) => !s.resolved && !s.parried && g.es.find((e) => e.id === s.owner && e.kind !== 'boss')).length;
  let budget = g.st.maxPending - pending;
  // 가까운 적부터
  const list = g.es.filter((e) => alive(e) && e.kind !== 'boss').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
  for (const e of list) {
    if (budget <= 0) break;
    if (e.busy || n < e.nextPlan || stunned(g, e) || g.drop) continue;
    const T = e.T;
    if (Math.abs(e.x - p.x) > T.reach + 6 || Math.abs(e.y - p.y) > 12) continue;
    const at = (n + T.lead + T.off) * g.B;
    if (g.strikes.some((s) => !s.resolved && Math.abs(s.t - at) < g.B * 0.4)) continue; // 같은 박에 겹치지 않게
    e.face = sign(p.x - e.x);
    const s = strike(g, { owner: e.id, k: 'melee', t: at, t0: g.t, dmg: T.dmg, x: e.x + e.face * (T.reach / 2 + 2), y: e.y, w: T.reach + 4, h: T.h, aimed: true });
    e.busy = s.id; e.nextPlan = n + T.lead + Math.ceil(T.off) + T.rest;
    budget--;
  }
}

function planBoss(g, e, n) {
  if (n < e.nextPlan || g.drop || n % 4) return;
  const frac = e.hp / e.hpMax;
  const ph = e.T.phases.reduce((acc, ph, i) => (frac <= ph.below ? i : acc), 0);
  if (ph !== e.phase) { e.phase = ph; ev(g, 'phase', { n: ph }); pop(g, 'RAGE', e.x, e.y - 62, '#ff5a6a', true); }
  const pats = e.T.phases[ph].pats;
  const pat = pats[Math.floor(g.rng() * pats.length)];
  const bar = n + 4; // 한 마디 예고
  for (const [at, k] of pat) strike(g, { owner: e.id, k, t: (bar + at) * g.B, t0: g.t, dmg: e.T.dmg, x: e.x, y: e.y, w: 0, h: 0, r: 0 });
  e.nextPlan = n + 8;
  e.restFrom = (n + 8) * g.B; // 패턴 끝 → 숨 고르기 한 마디
  ev(g, 'bossPlan', { n: pat.length });
}

// 박 직전에 판정 자리를 정한다 (보스: 1박 전, 내 자리를 노림)
function aimStrike(g, s, e) {
  const p = g.p;
  s.aimed = true;
  if (s.k === 'melee') {
    let side = sign(e.x - p.x);
    const want = e.T.reach - 10;
    if (p.x + side * want > ARENA.x1 || p.x + side * want < ARENA.x0) side = -side;
    e.x = p.x + side * want;
    e.y = clamp(p.y, ARENA.y0, ARENA.y1);
    e.face = -side;
    Object.assign(s, { x: e.x + e.face * (e.T.reach / 2 + 2), y: e.y, w: e.T.reach + 6, h: e.T.h });
  } else if (s.k === 'wave') {
    Object.assign(s, { x: (ARENA.x0 + ARENA.x1) / 2, y: p.y, w: ARENA.x1 - ARENA.x0 + 40, h: 7, fromX: e.x });
  } else if (s.k === 'disc') {
    Object.assign(s, { x: p.x, y: p.y, r: 17, fromX: e.x, fromY: e.y - 30 });
  }
}

export function inArea(s, x, y) {
  if (!s.aimed) return false;
  if (s.k === 'disc') { const dx = x - s.x, dy = (y - s.y) * 2; return dx * dx + dy * dy <= s.r * s.r; }
  return Math.abs(x - s.x) <= s.w / 2 && Math.abs(y - s.y) <= s.h;
}

// ───────── 플레이어 입력 ─────────
function press(g, k, tp) {
  const p = g.p;
  if (g.over || g.clear) return;
  if (k === 'S') return dropStart(g, tp);
  if (k === 'D') return dodge(g, tp);
  attack(g, k, tp);
}

function nearestBeat(g, tp) { const nb = Math.round(tp / g.B); return { nb, dt: tp - nb * g.B }; }

function attack(g, k, tp) {
  const p = g.p;
  const { nb, dt } = nearestBeat(g, tp);
  let gr = gradeOf(dt);
  if (nb === p.lastBeat && gr !== 'MISS') gr = 'MISS'; // 한 박에 두 번
  if (nb < INTRO) gr = gr === 'MISS' ? 'MISS' : gr;
  p.pose = k === 'P' ? (p.alt++ % 2 ? 'cross' : 'jab') : 'kick'; p.poseT = g.t;
  g.stats[gr]++;
  if (gr === 'MISS') {
    pop(g, 'MISS', p.x, p.y - 42, GRADE.MISS.col);
    if (p.combo >= 5) pop(g, 'BREAK', p.x, p.y - 50, '#ff9aa6');
    p.combo = 0; p.seq = []; p.groove = Math.max(0, p.groove + GRADE.MISS.groove); p.stagger = 0.28; p.pose = 'stagger';
    ev(g, 'miss', { early: dt < 0 });
    return;
  }
  p.lastBeat = nb;
  pop(g, gr, p.x, p.y - 42, GRADE[gr].col);

  if (g.drop) { // 드롭 중: 박에 맞춰 누르면 화면 전체 타격
    const targets = g.es.filter(alive);
    for (const e of targets) hitEnemy(g, e, MOVES[k].dmg * GRADE[gr].mult * (e.kind === 'boss' ? 1 : 1.6), gr, { fx: 'drop' });
    p.combo++; p.maxCombo = Math.max(p.maxCombo, p.combo);
    g.score += GRADE[gr].score * 2 * (1 + p.combo / 20);
    g.shake = 4; ev(g, 'dropHit', { gr, k });
    return;
  }

  // 연속기
  const last = p.seq[p.seq.length - 1];
  if (!last || nb - last.nb > 2) p.seq = [];
  p.seq.push({ k, nb });
  if (p.seq.length > 6) p.seq.shift();
  let str = '';
  p.seq.forEach((s, i) => { if (i && s.nb - p.seq[i - 1].nb === 2) str += '-'; str += s.k; });
  const combo = COMBOS.find((c) => str.endsWith(c.seq));
  if (combo) {
    if (combo.fx === 'launch' || combo.fx === 'spin' || combo.fx === 'blast') p.pose = combo.fx === 'launch' ? 'high' : 'spin';
    if (combo.fx === 'push' || combo.fx === 'stun' || combo.fx === 'flurry') p.pose = 'upper';
    if (combo.fx === 'slam') p.pose = 'high';
  }

  // 대상
  const M = MOVES[k];
  const reach = M.reach;
  let hits = [];
  if (combo && combo.aoe) {
    hits = g.es.filter((e) => alive(e) && Math.abs(e.x - p.x) <= combo.aoe && Math.abs(e.y - p.y) <= 16);
  } else {
    const inFront = (e, f) => { const dx = (e.x - p.x) * f; return dx >= -4 && dx <= reach + (e.kind === 'boss' ? 8 : 0) && Math.abs(e.y - p.y) <= 13; };
    let c = g.es.filter((e) => alive(e) && inFront(e, p.face));
    if (!c.length) { const back = g.es.filter((e) => alive(e) && inFront(e, -p.face)); if (back.length) { p.face = -p.face; c = back; } }
    c.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
    if (c[0]) hits = [c[0]];
  }

  p.groove = Math.min(100, p.groove + GRADE[gr].groove);
  if (!hits.length) { ev(g, 'whiff', { gr, k }); return; } // 박은 맞췄지만 허공: 콤보 유지
  p.combo++; p.maxCombo = Math.max(p.maxCombo, p.combo);
  g.stats.hits++;
  if (combo) { g.stats.combos++; ev(g, 'combo', { name: combo.name, seq: combo.seq }); p.groove = Math.min(100, p.groove + 4); }
  const mult = GRADE[gr].mult * (combo ? combo.mult : 1) * (1 + Math.min(p.combo, 60) * 0.01);
  for (const e of hits) hitEnemy(g, e, M.dmg * mult, gr, combo || { fx: k === 'K' ? 'kick' : 'punch' });
  g.score += Math.round(GRADE[gr].score * (1 + p.combo / 10) * (combo ? 2 : 1));
  ev(g, 'hit', { gr, k, combo: !!combo });
}

function hitEnemy(g, e, dmg, gr, c) {
  const p = g.p;
  if (e.kind === 'boss' && e.restFrom && g.t >= e.restFrom && g.t < e.restFrom + 4 * g.B) dmg *= 1.5; // 숨 고르기
  if (g.t < e.airUntil) dmg *= 1.3; // 띄운 적
  e.hp -= dmg; e.hurtT = g.t;
  const dir = sign(e.x - p.x);
  const armor = e.kind === 'boss' || e.T.armor;
  if (!armor) e.vx += dir * (c.fx === 'push' || c.fx === 'blast' ? 160 : c.fx === 'kick' ? 70 : 40);
  else e.vx += dir * 20;
  // 예고 중인 공격을 끊는다 (GREAT 이상, 갑옷 없는 적)
  if (!armor && e.busy && gr !== 'GOOD') {
    const s = g.strikes.find((s) => s.id === e.busy);
    if (s && !s.snap) { s.resolved = true; s.cut = true; e.busy = 0; e.nextPlan = g.beat + 2; pop(g, 'CUT', e.x, e.y - 46, '#ffffff'); }
  }
  if (!armor) {
    if (c.fx === 'launch') { e.airT0 = g.t; e.airUntil = g.t + 2 * g.B; }
    else if (g.t < e.airUntil) e.airUntil = Math.min(e.airUntil + 0.5 * g.B, e.airT0 + 3.5 * g.B);
    if (c.fx === 'stun' || c.fx === 'slam') e.stunUntil = g.t + 2 * g.B;
    if (c.fx === 'blast' || c.fx === 'slam') e.downUntil = g.t + 2 * g.B;
  }
  g.fx.push({ k: 'spark', x: e.x - dir * 4, y: e.y - 20 - e.z, t: g.t, gr, big: !!c.seq || c.fx === 'drop' });
  if (e.hp <= 0) {
    e.dead = g.t; e.vx = dir * 120;
    if (e.busy) { const s = g.strikes.find((s) => s.id === e.busy); if (s) s.resolved = true; }
    if (e.kind === 'boss') for (const s of g.strikes) if (s.owner === e.id) s.resolved = true;
    g.score += e.kind === 'boss' ? 5000 : 300;
    ev(g, 'ko', { boss: e.kind === 'boss' });
    g.shake = e.kind === 'boss' ? 10 : 3;
  }
}

function dodge(g, tp) {
  const p = g.p;
  // 박에 맞춘 받아치기: 내가 맞을 공격이 판정 창 안에 있으면
  const cands = g.strikes.filter((s) => !s.resolved && !s.parried && s.aimed && Math.abs(s.t - tp) <= WIN.GOOD && inArea(s, p.x, p.y));
  if (cands.length) {
    for (const s of cands) {
      const gr = gradeOf(s.t - tp);
      const e = g.es.find((e) => e.id === s.owner);
      s.parried = true;
      if (gr === 'GOOD') { pop(g, 'BLOCK', p.x, p.y - 42, GRADE.GOOD.col); ev(g, 'block'); continue; }
      g.stats.parry++;
      p.groove = Math.min(100, p.groove + 10); p.combo++; p.maxCombo = Math.max(p.maxCombo, p.combo);
      if (gr === 'PERFECT') p.hp = Math.min(p.hpMax, p.hp + 3);
      g.score += gr === 'PERFECT' ? 500 : 300;
      pop(g, gr === 'PERFECT' ? 'PERFECT PARRY' : 'PARRY', p.x, p.y - 42, GRADE[gr].col);
      ev(g, 'parry', { gr, k: s.k });
      p.pose = 'parry'; p.poseT = g.t;
      if (e && alive(e)) {
        if (e.kind === 'boss') hitEnemy(g, e, s.k === 'disc' ? 16 : 10, gr, { fx: 'counter' });
        else { e.stunUntil = g.t + 2 * g.B; e.busy = 0; hitEnemy(g, e, 8, gr, { fx: 'counter' }); }
      }
      g.fx.push({ k: 'parry', x: p.x + p.face * 8, y: p.y - 20, t: g.t });
    }
    return;
  }
  if (p.dodgeCd > 0) return;
  // 그냥 피하기: 짧은 무적 + 미끄러지기
  p.inv = 0.2; p.dodgeCd = 0.32; p.pose = 'dodge'; p.poseT = g.t;
  const near = g.es.filter(alive).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  p.dashDir = p.moveX ? sign(p.moveX) : near ? -sign(near.x - p.x) : -p.face;
  p.dashT = g.t;
  ev(g, 'dodge');
}

function dropStart(g, tp) {
  const p = g.p;
  if (p.groove < 100 || g.drop) return;
  const { nb } = nearestBeat(g, tp);
  const start = Math.max(nb, Math.floor(g.t / g.B)) + 1;
  g.drop = { start, end: start + DROP_BEATS };
  for (const s of g.strikes) if (!s.snap) s.resolved = true;
  for (const e of g.es) e.busy = 0;
  p.pose = 'drop'; p.poseT = g.t;
  ev(g, 'drop');
}

// ───────── 박 ─────────
function onBeat(g, n) {
  if (n < INTRO) { ev(g, 'count', { n: INTRO - n }); if (n === INTRO - 1) {} }
  if (n === INTRO) ev(g, 'go');
  if (g.drop && n >= g.drop.end) { g.drop = null; g.p.groove = 0; ev(g, 'dropEnd'); }
  if (n >= INTRO && !g.clear && !g.over && n % 4 === 0) {
    if (!g.es.some(alive)) {
      if (g.waveI < g.st.waves.length) spawnWave(g);
      else if (!g.clear) { g.clear = true; g.clearT = g.t; ev(g, 'clear'); }
    }
  }
  if (n >= INTRO) planEnemies(g, n);
  if (g.boss && alive(g.boss)) planBoss(g, g.boss, n);
  // 곡의 층: 그루브가 오를수록 악기가 늘어난다
  const p = g.p;
  g.tier = g.drop ? 3 : p.groove >= 66 ? 2 : p.groove >= 33 ? 1 : 0;
  ev(g, 'beat', { n });
}

// ───────── 한 프레임 ─────────
// input: { mx, my (−1..1), presses: [{k:'P'|'K'|'D'|'S', t}] }
export function step(g, t, input = {}) {
  const dt = clamp(t - g.t, 0, 0.1);
  const t0 = g.t;
  g.events.length = 0;
  // 박 사이의 입력을 시간 순서대로 처리하면서 박을 넘긴다
  const presses = (input.presses || []).slice().sort((a, b) => a.t - b.t);
  for (const pr of presses) {
    const tp = clamp(pr.t, t0 - 0.2, t);
    while (Math.floor(tp / g.B) > g.beat) { g.beat++; g.t = g.beat * g.B; onBeat(g, g.beat); }
    g.t = Math.max(g.t, tp);
    press(g, pr.k, tp);
  }
  while (Math.floor(t / g.B) > g.beat) { g.beat++; g.t = Math.max(g.t, g.beat * g.B); onBeat(g, g.beat); }
  g.t = t;
  const p = g.p;

  // 플레이어
  p.inv = Math.max(0, p.inv - dt); p.dodgeCd = Math.max(0, p.dodgeCd - dt); p.stagger = Math.max(0, p.stagger - dt);
  p.moveX = input.mx || 0;
  if (!g.over) {
    const busyPose = g.t - p.poseT < 0.14 && p.pose !== 'idle';
    let mx = input.mx || 0, my = input.my || 0;
    if (p.stagger > 0 || busyPose) { mx *= 0.2; my *= 0.2; }
    if (g.t - (p.dashT ?? -9) < 0.16) { mx = p.dashDir * 3.2; my = 0; }
    p.x = clamp(p.x + mx * 82 * dt, ARENA.x0, ARENA.x1);
    p.y = clamp(p.y + my * 52 * dt, ARENA.y0, ARENA.y1);
    p.moving = Math.abs(mx) + Math.abs(my) > 0.1;
    if (p.moving) p.walk += dt * 8;
    if (mx && !busyPose && g.t - (p.dashT ?? -9) > 0.16) p.face = sign(mx);
  }

  // 적
  for (const e of g.es) {
    if (e.dead) { e.x += e.vx * dt; e.vx *= 0.9; continue; }
    e.x += e.vx * dt; e.vx *= Math.pow(0.002, dt);
    e.z = g.t < e.airUntil ? Math.sin(clamp((g.t - e.airT0) / (e.airUntil - e.airT0), 0, 1) * Math.PI) * 26 : 0;
    const s = e.busy ? g.strikes.find((s) => s.id === e.busy) : null;
    const bossActive = e.kind === 'boss' && g.strikes.some((s) => s.owner === e.id && !s.resolved && s.t - g.t < g.B * 1.2);
    if (stunned(g, e) || s || bossActive || g.drop) { e.moving = false; }
    else {
      // 가까운 셋까지만 붙고 나머지는 둘레를 돈다
      const order = g.es.filter((o) => alive(o)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x)).indexOf(e);
      let side = sign(e.x - p.x);
      const want = e.kind === 'boss' ? e.T.reach - 8 : order < 2 ? e.T.reach - 6 : 62 + order * 8;
      if (e.inside && (p.x + side * want > ARENA.x1 || p.x + side * want < ARENA.x0)) side = -side;
      const tx = p.x + side * want, ty = clamp(p.y + e.lane * (order < 2 ? 0.3 : 1), ARENA.y0, ARENA.y1);
      const dx = tx - e.x, dy = ty - e.y;
      const d = Math.hypot(dx, dy);
      e.moving = d > 3;
      if (e.moving) { e.x += (dx / d) * e.T.speed * dt; e.y += (dy / d) * e.T.speed * 0.7 * dt; e.walk += dt * 7; }
      e.face = sign(p.x - e.x);
    }
    for (const o of g.es) if (o !== e && !o.dead) { const dx = e.x - o.x, dy = e.y - o.y; if (Math.abs(dx) < 12 && Math.abs(dy) < 6) e.x += sign(dx || e.id - o.id) * 20 * dt; }
    e.y = clamp(e.y, ARENA.y0, ARENA.y1);
    if (e.x > ARENA.x0 - 14 && e.x < ARENA.x1 + 14) e.inside = true;
    if (e.inside) e.x = clamp(e.x, ARENA.x0, ARENA.x1);
  }
  g.es = g.es.filter((e) => !e.dead || g.t - e.dead < 1.2);

  // 공격 판정
  for (const s of g.strikes) {
    if (s.resolved) continue;
    const e = g.es.find((e) => e.id === s.owner);
    if (!e || e.dead) { s.resolved = true; continue; }
    if (!s.aimed && g.t >= s.t - g.B) aimStrike(g, s, e);
    if (!s.snap && g.t >= s.t) {
      s.snap = true;
      s.hitWould = inArea(s, p.x, p.y) && p.inv <= 0 && !g.drop;
      e.pose = 'strike'; e.poseT = s.t;
      if (s.k !== 'melee') g.fx.push({ k: s.k, x: s.x, y: s.y, t: s.t, r: s.r });
      ev(g, 'enemyStrike', { k: s.k, parried: s.parried });
    }
    if (s.snap && g.t >= s.t + WIN.GREAT) {
      s.resolved = true;
      if (e.busy === s.id) e.busy = 0;
      if (!s.parried && s.hitWould && !g.over) {
        p.hp -= s.dmg; p.hurtT = g.t; p.stagger = 0.3; p.pose = 'hurt'; p.poseT = g.t;
        g.stats.hurt++;
        if (p.combo >= 5) pop(g, 'BREAK', p.x, p.y - 50, '#ff9aa6');
        p.combo = 0; p.seq = []; p.groove = Math.max(0, p.groove - 20);
        g.shake = 5; ev(g, 'hurt', { dmg: s.dmg });
        g.fx.push({ k: 'hurt', x: p.x, y: p.y - 16, t: g.t });
        if (p.hp <= 0) { p.hp = 0; g.over = true; ev(g, 'over'); }
      } else if (!s.parried && inArea(s, p.x, p.y) && p.inv > 0) { pop(g, 'DODGE', p.x, p.y - 42, '#c8b4ff'); }
    }
  }
  g.strikes = g.strikes.filter((s) => !s.resolved || g.t - s.t < 0.5);
  g.fx = g.fx.filter((f) => g.t - f.t < 0.8);
  g.pops = g.pops.filter((q) => g.t - q.t < 0.8);
  g.shake = Math.max(0, g.shake - dt * 30);
  if (g.t - p.poseT > 0.22 && p.pose !== 'idle' && p.stagger <= 0) p.pose = 'idle';
  for (const e of g.es) if (e.pose === 'strike' && g.t - e.poseT > 0.2) e.pose = 'idle';
  return g;
}

export function rank(g) {
  const s = g.stats, n = s.PERFECT + s.GREAT + s.GOOD + s.MISS || 1;
  const acc = (s.PERFECT + s.GREAT * 0.8 + s.GOOD * 0.5) / n;
  const r = acc >= 0.9 && s.hurt <= 2 ? 'S' : acc >= 0.78 ? 'A' : acc >= 0.6 ? 'B' : acc >= 0.4 ? 'C' : 'D';
  return { r, acc };
}

// ───────── 봇 (테스트·자동 시연) ─────────
// 박마다 한 번: 맞을 공격이 있으면 받아치고, 아니면 연속기를 친다.
const BOT_SEQ = ['P', 'P', 'P', 'K', null, 'K', 'K', null, 'P', 'P', 'K', null, 'P', null, 'P', null];
export function bot(g, t, jitter = 0) {
  const p = g.p, B = g.B, out = { mx: 0, my: 0, presses: [] };
  g._bot ??= { done: -1, i: 0 };
  const bs = g._bot;
  // 다음 판정 지점: 정박 또는 엇박(받아치기)
  const live = g.es.filter((e) => !e.dead);
  const threat = g.strikes.filter((s) => !s.resolved && !s.parried && s.aimed && s.t <= t + 0.001 && s.t > g.t - 0.001 && inArea(s, p.x, p.y));
  for (const s of threat) out.presses.push({ k: 'D', t: s.t + jitter });
  const nb = Math.floor(t / B);
  if (nb > bs.done && nb * B > g.t - 0.001 && nb * B <= t + 0.001) {
    bs.done = nb;
    if (!threat.length && !g.strikes.some((s) => !s.resolved && Math.abs(s.t - nb * B) < 0.15)) {
      if (p.groove >= 100 && !g.drop && (live.length >= 2 || g.boss && !g.boss.dead)) out.presses.push({ k: 'S', t: nb * B });
      const near = live.filter((e) => Math.abs(e.y - p.y) <= 12 && Math.abs(e.x - p.x) <= 28)[0];
      if (near && nb >= INTRO) {
        const k = g.drop ? 'P' : BOT_SEQ[bs.i++ % BOT_SEQ.length];
        if (k) out.presses.push({ k, t: nb * B + jitter });
      }
    }
  }
  // 이동: 가장 가까운 적 옆으로, 가로줄·떨어지는 공격은 피한다
  const tgt = live.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (tgt) {
    const side = sign(p.x - tgt.x);
    const tx = tgt.x + side * 18, ty = tgt.y;
    if (Math.abs(tx - p.x) > 4) out.mx = sign(tx - p.x);
    if (Math.abs(ty - p.y) > 3) out.my = sign(ty - p.y);
    if (!out.mx && Math.abs(tgt.x - p.x) > 2) p.face = sign(tgt.x - p.x);
  }
  return out;
}
