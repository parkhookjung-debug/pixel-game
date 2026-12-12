// 천 번 베기 — 규칙. 그림 없이 돈다(node에서 봇 테스트). render는 g를 읽기만 하고, g.ev(한 프레임 사건)를 소비한다.
import { WEAPONS, PASSIVES, CHARS, ENEMIES, WAVES, EVENTS, GOAL, xpNeed, maxLv, upText, RARITY, ARCANA, SPECS, FAMILY, FUSIONS, ULTS, ULT_NEED, AFFIX, HEAT } from './data.js?v=mxk3zksr';

const TAU = Math.PI * 2;
const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const HALF = { w: 240, h: 135 };

// ── 공간 격자: 무리 수백 마리의 충돌을 가까운 칸만 본다 ──
const CELL = 24;
function gridBuild(g) {
  const m = g.grid; m.clear();
  for (const e of g.en) {
    if (e.dead) continue;
    const k = ((Math.floor(e.x / CELL) + 4096) << 13) | (Math.floor(e.y / CELL) + 4096);
    let a = m.get(k); if (!a) m.set(k, (a = [])); a.push(e);
  }
}
function near(g, x, y, r, fn) {
  const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), y0 = Math.floor((y - r) / CELL), y1 = Math.floor((y + r) / CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
    const a = g.grid.get(((cx + 4096) << 13) | (cy + 4096)); if (!a) continue;
    for (const e of a) if (!e.dead) fn(e);
  }
}

export function createGame({ seed = 1, char = 'hwi', meta = {}, heat = 0, arcana = true } = {}) {
  const g = {
    t: 0, seed, rng: rng(seed), char, meta, grid: new Map(), uid: 1,
    p: { x: 0, y: 0, vx: 0, vy: 0, r: 5, hp: 100, face: 1, dash: 0, dashCd: 0, ddx: 1, ddy: 0, inv: 0, moving: false, swing: null, orbit: null, aura: 0, hurtT: 0 },
    en: [], shots: [], eshots: [], gems: [], picks: [], fx: [], ev: [],
    wp: [], ps: {}, P: null, lvl: 1, xp: 0, need: xpNeed(1), pending: 0, choice: null,
    kills: 0, spawnAcc: 0, nextElite: 45, evI: 0, lampT: 6, bosses: [], bossKills: 0, won: false, over: false, endless: false,
    stop: 0, shake: 0, dmgBy: {}, aim: 0, rerolls: meta.reroll || 0, revives: meta.revive || 0, chestsOpened: 0, hurtTaken: 0,
    heat, arcana: [], banned: new Set(), banishes: 1 + (meta.banish || 0), ult: 0, ultT: 0, ultMul: 1 + 0.1 * (meta.ult || 0), gold: 0,
    shrines: [], nextShrine: 55, shrineN: 0, merchant: null, merchI: 0, buffT: 0, frostCd: 0, pendingArcana: 0,
    stats: { evos: 0, fusions: 0, ults: 0, specs: 0, legend: 0, shrines: 0, bought: 0 },
  };
  addItem(g, CHARS[char].start);
  recalc(g);
  g.p.hp = g.P.maxHp;
  if (arcana) g.pendingArcana = 1;
  return g;
}
const has = (g, a) => g.arcana.includes(a);

// ── 능력치: 영구 강화 + 캐릭터 + 지닌 강화 ──
export function recalc(g) {
  const m = g.meta, b = CHARS[g.char].bonus, L = (k) => g.ps[k] || 0;
  const P = {
    might: 1 + 0.05 * (m.might || 0) + (b.might || 0) + 0.1 * L('might'),
    area: 1 + 0.1 * L('area'),
    haste: 1 - 0.07 * L('haste'),
    speed: 1 + 0.05 * (m.speed || 0) + (b.speed || 0) + 0.1 * L('speed'),
    maxHp: 100 + 10 * (m.maxHp || 0) + (b.maxHp || 0) + 20 * L('heart'),
    regen: 0.15 * (m.regen || 0) + 0.2 * L('heart'),
    magnet: 1 + 0.15 * (m.magnet || 0) + 0.4 * L('magnet'),
    amount: L('amount'),
    crit: 0.05 + (b.crit || 0) + 0.06 * L('crit'),
    armor: (m.armor || 0) + (b.armor || 0) + L('armor'),
    growth: 1 + 0.05 * (m.growth || 0) + 0.1 * L('growth'),
    cards: 3 + (m.luck ? 1 : 0),
    vamp: g.wp.some((w) => w.id === 'aura2'),
    frzMul: g.wp.some((w) => w.id === 'frost2' || w.id === 'frostmoon') ? 2 : 1.5,
    curse: L('curse'), hurtMul: 1, dashCd: 0.9,
  };
  // 저주
  P.growth *= 1 + 0.12 * P.curse;
  // 비전
  const A = (k) => g.arcana.includes(k);
  if (A('bloodmoon')) P.maxHp = Math.round(P.maxHp * 0.8);
  if (A('greed')) P.growth *= 1.5;
  if (A('rift')) { P.haste *= 0.82; P.speed *= 0.92; }
  if (A('giant')) { P.area *= 1.4; P.haste *= 1.1; }
  if (A('ember')) P.dashCd = 0.585;
  if (A('echo')) { P.amount += 1; P.hurtMul = 1.3; }
  if (A('star')) { P.magnet *= 2; P.growth *= 1.2; }
  // 축복의 샘
  if (g.buffT > 0) { P.might *= 1.3; P.speed *= 1.2; }
  const old = g.P;
  g.P = P;
  if (old && P.maxHp > old.maxHp) g.p.hp += P.maxHp - old.maxHp;
  g.p.hp = Math.min(g.p.hp, P.maxHp);
}

function wstat(w) {
  const d = WEAPONS[w.id], s = { ...d.base };
  for (let i = 0; i < w.lv - 1; i++) for (const k in d.up[i]) if (k !== 'note') s[k] = (s[k] || 0) + d.up[i][k];
  return s;
}
// 무기 한 개의 실제 값: 힘·숫돌·가속·쌍수가 곱해진다
function wcur(g, w) {
  const s = wstat(w), P = g.P, sp = w.spec, fam = FAMILY[w.id];
  const o = { ...s, dmg: s.dmg * P.might, area: (s.area || 1) * P.area, cd: s.cd * P.haste * (1 - (s.cdr || 0)), n: (s.n || 1) + P.amount, wave: (w.id === 'blade' && w.lv >= 6) || w.id === 'frostmoon', spec: sp };
  // 특화
  if (fam === 'orbit' && sp === 'a') o.area *= 1.4;
  if (fam === 'orbit' && sp === 'b') { o.spd *= 2; o.dmg *= 1.25; }
  if (fam === 'aura' && sp === 'b') { o.slow = (o.slow || 0) + 0.25; o.dmg *= 1.4; }
  if (fam === 'frost' && sp === 'b') { o.frz += 1; o.area *= 1.25; }
  if (fam === 'scythe' && sp === 'a') o.n += 1;
  if (fam === 'bolt' && sp === 'b') o.chain = (o.chain || 0) + 2;
  return o;
}

function addItem(g, id) {
  if (WEAPONS[id]) {
    const w = g.wp.find((x) => x.id === id);
    if (w) w.lv++; else g.wp.push({ id, lv: 1, t: 0.3, on: 0, q: 0, qt: 0, qi: 0, qn: 0 });
  } else g.ps[id] = (g.ps[id] || 0) + 1;
  if (g.P) recalc(g);
}

// ── 레벨업 카드 ──
function pool(g) {
  const out = [];
  for (const w of g.wp) if (w.lv < maxLv(w.id)) out.push({ id: w.id, w: 3 });
  for (const w of g.wp) { const f = FAMILY[w.id]; if (!w.spec && (w.lv >= 4 || WEAPONS[w.id].evolved) && SPECS[f]) for (const k of ['a', 'b']) out.push({ id: `spec:${w.id}:${k}`, w: 2.5 }); }
  for (const k in g.ps) if (g.ps[k] < PASSIVES[k].max) out.push({ id: k, w: 2 });
  const owned = new Set(g.wp.map((w) => w.id));
  // 진화한 무기는 원래 무기를 가진 것으로 친다
  for (const w of g.wp) for (const id in WEAPONS) if (WEAPONS[id].evo && WEAPONS[id].evo.to === w.id) owned.add(id);
  // 합체한 무기는 재료 넷(원래·진화 양쪽)을 모두 가진 것으로 친다
  for (const w of g.wp) for (const f of FUSIONS) if (f.to === w.id) for (const id of [...f.a, ...f.b]) owned.add(id);
  if (g.wp.length < 6) for (const id in WEAPONS) if (!WEAPONS[id].evolved && !owned.has(id)) out.push({ id, w: 2 });
  if (Object.keys(g.ps).length < 6) for (const k in PASSIVES) if (!(k in g.ps)) out.push({ id: k, w: k === 'curse' ? 0.8 : 1.5 });
  return out.filter((o) => !g.banned.has(o.id));
}
export function cardOf(g, id, n = 1) {
  if (id.startsWith('spec:')) {
    const [, wid, k] = id.split(':'), sp = SPECS[FAMILY[wid]][k];
    return { id, name: sp.name, kind: 'spec', lv: 0, text: `${WEAPONS[wid].name} 특화 · ${sp.desc}`, spec: true, wid };
  }
  if (id === 'heal') return { id, name: '약초 주머니', kind: 'etc', lv: 0, text: '체력 30 회복' };
  if (id === 'gold') return { id, name: '잿불 주머니', kind: 'etc', lv: 0, text: '잿불 +15' };
  const isW = !!WEAPONS[id], d = isW ? WEAPONS[id] : PASSIVES[id];
  const cur = isW ? (g.wp.find((w) => w.id === id)?.lv || 0) : g.ps[id] || 0;
  let text = d.desc;
  if (cur > 0 && isW) { const t = []; for (let i = 0; i < n && cur - 1 + i < d.up.length; i++) t.push(upText(d.up[cur - 1 + i])); text = t.join(' · '); }
  else if (cur > 0 && n > 1) text = `${d.desc} (×${n})`;
  const evo = isW && d.evo ? `${PASSIVES[d.evo.with].name} + 최대 레벨 → ${WEAPONS[d.evo.to].name}` : '';
  return { id, name: d.name, kind: isW ? 'weapon' : 'passive', lv: cur + n, isNew: cur === 0, text, evo, n };
}
function rollCards(g) {
  const pl = pool(g), out = [];
  while (out.length < g.P.cards && pl.length) {
    let sum = 0; for (const o of pl) sum += o.w;
    let r = g.rng() * sum, i = 0;
    for (; i < pl.length - 1; i++) { r -= pl[i].w; if (r <= 0) break; }
    out.push(pl[i].id); pl.splice(i, 1);
  }
  if (!out.length) out.push('heal', 'gold');
  return out.map((id) => {
    const isW = !!WEAPONS[id], cur = isW ? g.wp.find((w) => w.id === id)?.lv || 0 : g.ps[id] || 0;
    if (cur === 0 || id.startsWith('spec:') || !(isW || PASSIVES[id])) return cardOf(g, id);
    // 등급: 가진 것을 올리는 카드만. 행운이 있으면 전설이 더 자주
    const room = maxLv(id) - cur, ws = RARITY.map((r) => r.w * (r.id === 'legend' && g.meta.luck ? 1.7 : 1));
    let r = g.rng() * ws.reduce((a, b) => a + b), k = 0;
    for (; k < RARITY.length - 1; k++) { r -= ws[k]; if (r <= 0) break; }
    const n = Math.min(RARITY[k].lv, room), c = cardOf(g, id, n);
    c.rarity = n > 1 ? RARITY[n - 1].id : 'common'; c.rname = n > 1 ? RARITY[n - 1].name : '';
    return c;
  });
}
function openLevel(g) { g.choice = { kind: 'level', cards: rollCards(g) }; g.ev.push({ k: 'level', lv: g.lvl }); }
// 추방: 이 카드는 이번 판에 다시 안 나온다. 건너뛰기: 아무것도 안 받고 체력 10
export function banish(g, i) {
  const c = g.choice; if (!c || c.kind !== 'level' || g.banishes <= 0) return false;
  const card = c.cards[i]; if (!card || card.id === 'heal' || card.id === 'gold') return false;
  g.banishes--; g.banned.add(card.id);
  const keep = new Set(c.cards.map((x) => x.id));
  const pl = pool(g).filter((o) => !keep.has(o.id));
  c.cards = c.cards.slice();
  if (pl.length) c.cards[i] = cardOf(g, pl[Math.floor(g.rng() * pl.length)].id); else c.cards.splice(i, 1);
  if (!c.cards.length) c.cards.push(cardOf(g, 'heal'));
  return true;
}
export function skip(g) {
  const c = g.choice; if (!c || c.kind !== 'level') return;
  g.p.hp = Math.min(g.P.maxHp, g.p.hp + 10); g.pending--; g.choice = null;
  if (g.pending > 0) openLevel(g);
}
function openArcana(g) {
  const ids = Object.keys(ARCANA).filter((k) => !g.arcana.includes(k)), cards = [];
  while (cards.length < 3 && ids.length) { const k = ids.splice(Math.floor(g.rng() * ids.length), 1)[0]; cards.push({ id: k, name: ARCANA[k].name, text: ARCANA[k].desc }); }
  g.choice = { kind: 'arcana', cards };
}
export function reroll(g) {
  if (!g.choice || g.choice.kind !== 'level' || g.rerolls <= 0) return false;
  g.rerolls--; g.choice.cards = rollCards(g); return true;
}
export function pick(g, i) {
  const c = g.choice; if (!c) return;
  if (c.kind === 'level') {
    const card = c.cards[Math.max(0, Math.min(i, c.cards.length - 1))];
    if (card.id === 'heal') g.p.hp = Math.min(g.P.maxHp, g.p.hp + 30);
    else if (card.id === 'gold') g.bonusEmbers = (g.bonusEmbers || 0) + 15;
    else if (card.spec) { const [, wid, k] = card.id.split(':'); const w = g.wp.find((x) => x.id === wid); if (w) { w.spec = k; g.stats.specs++; } }
    else { for (let i = 0; i < (card.n || 1); i++) addItem(g, card.id); if (card.rarity === 'legend') g.stats.legend++; }
    g.pending--;
  } else if (c.kind === 'arcana') {
    const a = c.cards[Math.max(0, Math.min(i, c.cards.length - 1))];
    g.arcana.push(a.id); recalc(g); g.ev.push({ k: 'arcana', id: a.id });
  } else if (c.kind === 'shop') {
    if (i >= 0 && i < c.items.length) { buy(g, c.items[i]); c.ver = (c.ver || 0) + 1; return; }
    if (g.merchant) g.merchant.away = false;
  } else if (c.kind === 'victory') {
    if (i === 0) { g.endless = true; } else { g.over = true; g.choice = null; return; }
  }
  g.choice = null;
  if (g.pending > 0) openLevel(g);
}

// 보물 상자: 진화할 수 있으면 진화, 아니면 강화 1~3개
function openChest(g, big) {
  const items = [];
  // 합체: 최대 레벨(또는 진화한) 두 무기를 하나로
  const ready = (w) => w && (WEAPONS[w.id].evolved || w.lv >= maxLv(w.id));
  for (const f of FUSIONS) {
    const A = g.wp.find((w) => f.a.includes(w.id)), B = g.wp.find((w) => f.b.includes(w.id));
    if (A && B && ready(A) && ready(B)) {
      const names = `${WEAPONS[A.id].name} + ${WEAPONS[B.id].name}`;
      A.id = f.to; A.lv = 1; A.t = 0.2; A.on = 0; A.q = 0;
      g.wp = g.wp.filter((w) => w !== B);
      items.push({ id: f.to, name: WEAPONS[f.to].name, text: `합체! ${names} → ${WEAPONS[f.to].desc}`, evo: true });
      g.stats.fusions++;
      break;
    }
  }
  if (!items.length) for (const w of g.wp) {
    const d = WEAPONS[w.id];
    if (d.evo && w.lv >= maxLv(w.id) && g.ps[d.evo.with]) {
      const from = d.name; w.id = d.evo.to; w.lv = 1; w.t = 0.2; w.on = 0;
      items.push({ id: w.id, name: WEAPONS[w.id].name, text: `${from} 진화! ${WEAPONS[w.id].desc}`, evo: true });
      g.stats.evos++;
      break;
    }
  }
  if (!items.length) {
    const n = big ? 3 : g.rng() < 0.25 ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const pl = pool(g).filter((o) => g.wp.some((w) => w.id === o.id) || o.id in g.ps);
      if (!pl.length) { g.p.hp = Math.min(g.P.maxHp, g.p.hp + 40); items.push({ id: 'heal', name: '약초 주머니', text: '체력 40 회복' }); break; }
      const id = pl[Math.floor(g.rng() * pl.length)].id, c = cardOf(g, id);
      addItem(g, id); items.push({ id, name: c.name, text: `Lv ${c.lv} · ${c.text}` });
    }
  }
  recalc(g);
  g.chestsOpened++;
  g.choice = { kind: 'chest', items };
  g.ev.push({ k: 'chest' });
}

// ── 피해 ──
function hurt(g, e, dmg, src, kx = 0, ky = 0, kb = 0) {
  if (e.dead) return;
  const crit = g.rng() < g.P.crit;
  if (crit) dmg *= 2;
  if (e.frz > 0) dmg *= g.P.frzMul;
  const fam = FAMILY[src], w = fam && g.wp.find((x) => FAMILY[x.id] === fam);
  if (fam === 'blade' && w && w.spec === 'b' && e.hp < e.max * 0.5) dmg *= 1.8;
  dmg = Math.max(1, Math.round(dmg * (0.9 + g.rng() * 0.2)));
  // 보호막 정예: 막이 먼저 깎인다
  if (e.shield > 0) { const a = Math.min(e.shield, dmg); e.shield -= a; dmg -= a; if (e.shield <= 0) g.ev.push({ k: 'shieldbreak', x: e.x, y: e.y }); }
  g.dmgBy[src] = (g.dmgBy[src] || 0) + Math.min(dmg, Math.max(0, e.hp));
  e.hp -= dmg; e.flash = 0.1;
  if (src === 'frostmoon' && !e.boss) e.frz = Math.max(e.frz, 1.2);
  if (fam === 'bolt' && w && w.spec === 'a' && !e.boss) e.frz = Math.max(e.frz, 0.8);
  if (fam === 'scythe' && w && w.spec === 'b') g.p.hp = Math.min(g.P.maxHp, g.p.hp + 0.2);
  if (crit && src !== 'storm' && has(g, 'storm')) {
    g.fx.push({ k: 'boom', x: e.x, y: e.y, r: 16, t: 0, life: 0.22, spark: true });
    const d0 = dmg * 0.6;
    near(g, e.x, e.y, 30, (o) => { if (o !== e && Math.hypot(o.x - e.x, o.y - e.y) < 16 + o.r) hurt(g, o, d0, 'storm', o.x - e.x, o.y - e.y, 1); });
  }
  if (has(g, 'execute') && !e.boss && !e.passive && e.hp > 0 && e.hp < e.max * 0.15) { e.hp = 0; g.ev.push({ k: 'execute', x: e.x, y: e.y }); }
  const res = e.kbRes || 0;
  if (kb && res < 1) { e.kx += kx * kb * (1 - res); e.ky += ky * kb * (1 - res); }
  if (!e.passive) g.ev.push({ k: 'num', x: e.x, y: e.y - e.r - 4, v: dmg, crit });
  g.ev.push({ k: 'hit', x: e.x, y: e.y, dx: kx, dy: ky, type: e.type, src, crit });
  if (e.hp <= 0) kill(g, e, kx, ky);
}
function kill(g, e, kx = 0, ky = 0) {
  if (e.dead) return;
  e.dead = true;
  g.ev.push({ k: 'die', x: e.x, y: e.y, dx: kx, dy: ky, type: e.type, elite: e.elite, face: e.face, big: e.r });
  if (e.type === 'lamp') { dropLamp(g, e); return; }
  g.kills++;
  if (g.ultT <= 0) g.ult = Math.min(ULT_NEED, g.ult + (e.boss ? 60 : e.elite ? 15 : 1) * g.ultMul);
  if (e.type === 'bloat' && e.fuse > 0) boom(g, e);
  if (g.P.vamp) g.p.hp = Math.min(g.P.maxHp, g.p.hp + 0.35);
  if (has(g, 'bloodmoon')) g.p.hp = Math.min(g.P.maxHp, g.p.hp + 0.3);
  // 불씨 특화: 잿불 고리 안에서 죽으면 터진다
  const aw = g.wp.find((x) => FAMILY[x.id] === 'aura');
  if (aw && aw.spec === 'a' && g.p.aura && Math.hypot(e.x - g.p.x, e.y - g.p.y) < g.p.aura + 4) {
    g.fx.push({ k: 'boom', x: e.x, y: e.y, r: 18, t: 0, life: 0.25, spark: true });
    const d0 = 14 * g.P.might;
    near(g, e.x, e.y, 30, (o) => { if (Math.hypot(o.x - e.x, o.y - e.y) < 18 + o.r) hurt(g, o, d0, 'aura', o.x - e.x, o.y - e.y, 2); });
  }
  // 분열 정예
  if (e.affix === 'split') for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; const o = spawn(g, e.type === 'brute' || e.type === 'knight' ? 'ghoul' : e.type, e.x + Math.cos(a) * 10, e.y + Math.sin(a) * 10); o.kx = Math.cos(a) * 120; o.ky = Math.sin(a) * 120; o.trial = e.trial; if (e.trial) e.trial.left++; }
  // 시련의 비석
  if (e.trial) { const sh = e.trial; sh.left--; if (sh.left <= 0 && !sh.done) { sh.done = true; g.picks.push({ k: 'chest', x: sh.x, y: sh.y }); g.ev.push({ k: 'trialdone', x: sh.x, y: sh.y }); g.stats.shrines++; } }
  // 은전: 떠돌이 상인에게 쓴다
  if (!e.boss && !e.elite && g.rng() < 0.012) g.picks.push({ k: 'silver', x: e.x + 3, y: e.y });
  if (e.elite) g.picks.push({ k: 'purse', x: e.x - 8, y: e.y + 4 });
  let xp = e.xp;
  if (e.elite || e.boss) {
    if (e.boss || !e.trial && g.rng() < 0.65) g.picks.push({ k: 'chest', x: e.x, y: e.y, big: !!e.boss });
    for (let i = 0; i < (e.boss ? 14 : 5); i++) gem(g, e.x + (g.rng() - 0.5) * 30, e.y + (g.rng() - 0.5) * 30, e.boss ? 25 : 5);
  } else gem(g, e.x, e.y, xp);
  if (e.boss) {
    g.bossKills++; g.shake = 10; g.stop = 0.25;
    g.ev.push({ k: 'bossdie', x: e.x, y: e.y, type: e.type });
    g.bosses = g.bosses.filter((b) => b !== e);
    if (e.type === 'queen' && !g.won) { g.won = true; g.victoryAt = g.t + 2.2; }
    if (e.type === 'bell') g.pendingArcana++;
  }
}
function gem(g, x, y, v) {
  if (v <= 0) return;
  g.gems.push({ x, y, v, fly: false, vx: 0, vy: 0, t: 0 });
}
function dropLamp(g, e) {
  const r = g.rng();
  const k = r < 0.3 ? 'heal' : r < 0.52 ? 'magnet' : r < 0.65 ? 'bomb' : r < 0.82 ? 'purse' : 'coin';
  g.picks.push({ k, x: e.x, y: e.y });
}
function boom(g, e) {
  const R = 30;
  g.fx.push({ k: 'boom', x: e.x, y: e.y, r: R, t: 0, life: 0.35 });
  g.ev.push({ k: 'boom', x: e.x, y: e.y });
  g.shake = Math.max(g.shake, 4);
  const p = g.p;
  if (Math.hypot(p.x - e.x, p.y - e.y) < R + p.r) hitPlayer(g, 16, 'boom');
  near(g, e.x, e.y, R + 12, (o) => { if (o !== e && Math.hypot(o.x - e.x, o.y - e.y) < R + o.r) hurt(g, o, 30 * g.P.might, 'bloat', o.x - e.x, o.y - e.y, 4); });
}

function hitPlayer(g, dmg, src = '?') {
  const p = g.p;
  if (p.inv > 0 || g.over || (g.won && !g.endless)) return;
  dmg = Math.max(1, dmg * g.P.hurtMul - g.P.armor);
  if (has(g, 'frostheart') && g.frostCd <= 0) {
    g.frostCd = 3; g.fx.push({ k: 'nova', x: p.x, y: p.y, r: 60, t: 0, life: 0.4 }); g.ev.push({ k: 'nova' });
    near(g, p.x, p.y, 74, (e) => { if (Math.hypot(e.x - p.x, e.y - p.y) < 60 + e.r) { e.frz = Math.max(e.frz, e.boss ? 0.3 : 1.5); hurt(g, e, 10 * g.P.might, 'frostheart', e.x - p.x, e.y - p.y, 60); } });
  }
  p.hp -= dmg; p.inv = 0.5; p.hurtT = 0.25; g.hurtTaken += dmg;
  (g.hurtBy ||= {})[src] = (g.hurtBy[src] || 0) + dmg;
  g.shake = Math.max(g.shake, 3); g.stop = Math.max(g.stop, 0.04);
  g.ev.push({ k: 'hurt', x: p.x, y: p.y, v: dmg });
  if (p.hp <= 0) {
    if (g.revives > 0) {
      g.revives--; p.hp = g.P.maxHp * 0.5; p.inv = 2;
      g.ev.push({ k: 'revive', x: p.x, y: p.y });
      near(g, p.x, p.y, 90, (e) => { if (!e.boss) hurt(g, e, 999, 'revive', e.x - p.x, e.y - p.y, 6); });
    } else { p.hp = 0; g.over = true; g.ev.push({ k: 'dead', x: p.x, y: p.y }); }
  }
}

// ── 적 만들기 ──
function hpScale(g) { const m = g.t / 60; return (1 + 0.26 * m + (g.t > GOAL ? 0.35 * (m - GOAL / 60) ** 1.3 : 0)) * (g.heat >= 1 ? 1.25 : 1) * (1 + 0.1 * g.P.curse); }
function spawn(g, type, x, y, opt = {}) {
  const d = ENEMIES[type];
  const hp = d.hp * (d.boss || d.passive ? 1 : hpScale(g)) * (opt.elite ? 9 : 1);
  const e = { id: g.uid++, type, x, y, kx: 0, ky: 0, vx: 0, vy: 0, hp, max: hp, r: d.r * (opt.elite ? 1.4 : 1), spd: d.spd * (opt.elite ? 1.1 : 1),
    dmg: d.dmg * (opt.elite ? 1.5 : 1) * (g.t > GOAL ? 1 + 0.08 * (g.t - GOAL) / 60 : 1), xp: d.xp, kbRes: opt.elite ? Math.max(0.6, d.kbRes || 0) : d.kbRes || 0,
    ai: d.ai || 'chase', passive: !!d.passive, boss: !!d.boss, elite: !!opt.elite, flash: 0, frz: 0, slow: 0, ih: {}, face: 1, ph: g.rng() * TAU,
    ct: 1 + g.rng() * 2, st: 0, fuse: 0, ...opt.extra };
  if (!d.passive) {
    e.spd *= (g.heat >= 2 ? 1.12 : 1) * (1 + 0.1 * g.P.curse);
    e.dmg *= g.heat >= 4 ? 1.3 : 1;
  }
  // 정예 변이
  if (opt.elite) {
    const ks = Object.keys(AFFIX), a = ks[Math.floor(g.rng() * ks.length)];
    e.affix = a;
    if (a === 'swift') e.spd *= 1.6;
    if (a === 'shield') e.shield = e.max * 0.7;
    if (a === 'frenzy') { e.dmg *= 2; e.spd *= 1.15; }
  }
  g.en.push(e);
  if (e.boss) { g.bosses.push(e); e.at = 2; e.pat = ''; e.k = 0; }
  return e;
}
function edgePoint(g, a) {
  const p = g.p;
  return { x: p.x + Math.cos(a) * (HALF.w + 24), y: p.y + Math.sin(a) * (HALF.h + 24) };
}
function weightPick(g, mix) {
  let s = 0; for (const k in mix) s += mix[k];
  let r = g.rng() * s;
  for (const k in mix) { r -= mix[k]; if (r <= 0) return k; }
  return Object.keys(mix)[0];
}
function waveNow(g) { return WAVES[Math.min(Math.floor(g.t / 60), WAVES.length - 1)]; }

function spawning(g, dt) {
  const w = waveNow(g), extra = (g.t > GOAL ? 1 + (g.t - GOAL) / 120 : 1) * (has(g, 'greed') ? 1.3 : 1) * (1 + 0.1 * g.P.curse);
  const alive = g.en.reduce((n, e) => n + (e.dead || e.passive ? 0 : 1), 0);
  g.spawnAcc += w.rate * extra * dt;
  while (g.spawnAcc >= 1) {
    g.spawnAcc--;
    if (alive >= Math.min(440, w.max * Math.min(extra, 1.4))) continue;
    // 움직이는 쪽 앞에서 더 자주 나온다
    let a = g.rng() * TAU;
    if (g.p.moving && g.rng() < 0.4) a = Math.atan2(g.p.ddy, g.p.ddx) + (g.rng() - 0.5) * 1.6;
    const q = edgePoint(g, a);
    spawn(g, weightPick(g, w.mix), q.x, q.y);
  }
  // 정예: 보물 상자를 떨군다
  if (g.t >= g.nextElite) {
    g.nextElite += (g.t > GOAL ? 30 : 55) / (g.heat >= 3 ? 2 : 1);
    const mix = { ...w.mix }; delete mix.bat;
    const q = edgePoint(g, g.rng() * TAU);
    spawn(g, weightPick(g, mix), q.x, q.y, { elite: true });
    g.ev.push({ k: 'elite' });
  }
  // 정해진 사건
  while (g.evI < EVENTS.length && g.t >= EVENTS[g.evI].t) {
    const v = EVENTS[g.evI++];
    g.ev.push({ k: 'event', text: v.text, boss: v.k === 'boss' });
    const p = g.p;
    if (v.k === 'ring') for (let i = 0; i < v.n; i++) { const a = (i / v.n) * TAU; spawn(g, v.type, p.x + Math.cos(a) * 170, p.y + Math.sin(a) * 120); }
    else if (v.k === 'stream') {
      const a = g.rng() * TAU, cx = Math.cos(a), cy = Math.sin(a);
      for (let i = 0; i < v.n; i++) {
        const off = (i % 9 - 4) * 12, back = Math.floor(i / 9) * 22;
        const e = spawn(g, v.type, p.x - cx * (270 + back) - cy * off, p.y - cy * (270 + back) + cx * off);
        e.ai = 'stream'; e.vx = cx * 95; e.vy = cy * 95; e.life = 9;
      }
    } else if (v.k === 'boss') {
      const q = edgePoint(g, g.rng() * TAU);
      spawn(g, v.type, (q.x + p.x) / 2, (q.y + p.y) / 2 - 20);
      g.shake = 6;
    }
  }
  // 촛대: 부수면 약초·자석·성수·잿불
  g.lampT -= dt;
  if (g.lampT <= 0) {
    g.lampT = 14 + g.rng() * 8;
    if (g.en.filter((e) => e.type === 'lamp' && !e.dead).length < 4) {
      const a = g.rng() * TAU, d = 120 + g.rng() * 90;
      spawn(g, 'lamp', g.p.x + Math.cos(a) * d, g.p.y + Math.sin(a) * d * 0.7);
    }
  }
}

// ── 무기 ──
function nearest(g, x, y, R, skip) {
  let best = null, bd = R * R;
  near(g, x, y, R, (e) => { if (e.passive && R > 60) return; if (skip && skip.has(e)) return; const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; best = e; } });
  if (!best && R > 120) for (const e of g.en) { if (e.dead || e.passive || (skip && skip.has(e))) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; best = e; } }
  return best;
}

function slash(g, w, s, i, total, last, back = false) {
  const p = g.p, evo = w.id === 'moon' || w.id === 'frostmoon';
  const spin = evo && last;
  const R = s.range * s.area * (last && total > 2 ? 1.15 : 1);
  const arc = spin ? TAU : 2.5;
  const dir = i % 2 ? -1 : 1;
  const ang = g.aim + (back ? Math.PI : 0);
  const dmg = s.dmg * (last && total > 2 ? 1.5 : 1) * (back ? 0.7 : 1);
  const f = { k: 'slash', x: p.x, y: p.y, ang, arc, rad: R, dir, t: 0, life: spin ? 0.24 : 0.16, heavy: last && total > 2, evo, spin, ice: w.id === 'frostmoon', back };
  g.fx.push(f); if (!back) p.swing = f;
  // 베는 순간 앞으로 반 걸음
  if (!back) { p.vx += Math.cos(ang) * 30; p.vy += Math.sin(ang) * 30; }
  let n = 0;
  near(g, p.x, p.y, R + 16, (e) => {
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
    if (d > R + e.r) return;
    if (!spin && d > e.r && Math.abs(angDiff(Math.atan2(dy, dx), ang)) > arc / 2 + e.r / Math.max(d, 1)) return;
    const k = d || 1; hurt(g, e, dmg, w.id, dx / k, dy / k, f.heavy ? 160 : 110); n++;
  });
  if (n) { g.stop = Math.max(g.stop, f.heavy ? 0.06 : 0.03); g.shake = Math.max(g.shake, f.heavy ? 3 : 1.5); }
  if (!back) g.ev.push({ k: 'swing', heavy: f.heavy, n });
  if (!back && ((s.wave && last) || evo && last)) {
    const dirs = evo ? [0, 1, 2, 3, 4, 5].map((j) => ang + (j * TAU) / 6) : [ang];
    for (const a of dirs) g.shots.push({ k: 'crescent', src: w.id, x: p.x, y: p.y, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230, ang: a, r: 12 * s.area, dmg: dmg * 0.8, life: 0.55, pierce: 99, hit: new Set(), kb: 90, ice: w.id === 'frostmoon' });
  }
  if (!back && w.spec === 'a') slash(g, w, s, i, total, last, true);
}

function weapons(g, dt) {
  const p = g.p;
  p.orbit = null; p.aura = 0;
  for (const w of g.wp) {
    const s = wcur(g, w);
    w.t -= dt;
    switch (w.id) {
      case 'blade': case 'moon': case 'frostmoon': {
        if (w.q > 0) {
          w.qt -= dt;
          if (w.qt <= 0) { slash(g, w, s, w.qi, w.qn, w.qi === w.qn - 1); w.qi++; w.q--; w.qt = w.qi === w.qn - 1 ? 0.2 : 0.13; }
        } else if (w.t <= 0) { w.t = s.cd; w.q = w.qn = s.n; w.qi = 0; w.qt = 0; }
        break;
      }
      case 'orbit': case 'orbit2': case 'sunwheel': {
        if (w.on > 0) w.on -= dt;
        else if (w.t <= 0) { w.on = s.dur; w.t = s.cd + s.dur; g.ev.push({ k: 'orbitOn' }); }
        if (w.on > 0) {
          const R = 34 * s.area, ang = g.t * 4.2 * s.spd, br = 6 * s.area;
          p.orbit = { n: s.n, R, ang, br, evo: w.id !== 'orbit', sun: w.id === 'sunwheel' };
          // 불꽃 윤무: 궤도 안쪽이 함께 불탄다
          if (w.id === 'sunwheel') {
            p.aura = Math.max(p.aura, R + 6); p.auraEvo = true;
            w.bt = (w.bt || 0) - dt;
            if (w.bt <= 0) { w.bt = s.cd; near(g, p.x, p.y, R + 20, (e) => { if (Math.hypot(e.x - p.x, e.y - p.y) < R + 6 + e.r) { hurt(g, e, s.dmg * 0.35, w.id, 0, 0, 0); e.slow = Math.max(e.slow, 0.6); e.slowK = s.slow; } }); }
          }
          for (let i = 0; i < s.n; i++) {
            const a = ang + (i / s.n) * TAU, bx = p.x + Math.cos(a) * R, by = p.y + Math.sin(a) * R;
            near(g, bx, by, br + 14, (e) => {
              if ((e.ih.orbit || 0) > g.t || Math.hypot(e.x - bx, e.y - by) > br + e.r) return;
              e.ih.orbit = g.t + 0.4; hurt(g, e, s.dmg, w.id, Math.cos(a), Math.sin(a), 90);
            });
          }
        }
        break;
      }
      case 'knife': case 'knife2': case 'thunderknife': {
        if (w.q > 0) {
          w.qt -= dt;
          if (w.qt <= 0) {
            w.q--; w.qt = 0.05;
            const tgt = nearest(g, p.x, p.y, 220, w.used);
            let a = g.aim;
            if (tgt) { w.used.add(tgt); a = Math.atan2(tgt.y - p.y, tgt.x - p.x); }
            a += (g.rng() - 0.5) * 0.1;
            const v = 290 * s.spd;
            const kn = (aa, dm) => g.shots.push({ k: 'knife', src: w.id, x: p.x, y: p.y - 3, vx: Math.cos(aa) * v, vy: Math.sin(aa) * v, ang: aa, r: 3, dmg: dm, life: 0.8, pierce: s.pierce, hit: new Set(), kb: 40, evo: w.id !== 'knife', thunder: w.id === 'thunderknife' ? s.chain : 0, bounce: w.spec === 'b' ? 2 : 0 });
            kn(a, s.dmg);
            if (w.spec === 'a') { kn(a - 0.35, s.dmg * 0.6); kn(a + 0.35, s.dmg * 0.6); }
            g.ev.push({ k: 'throw' });
          }
        } else if (w.t <= 0) { w.t = s.cd; w.q = s.n; w.qt = 0; w.used = new Set(); }
        break;
      }
      case 'bolt': case 'bolt2': {
        if (w.t <= 0) {
          w.t = s.cd;
          const vis = g.en.filter((e) => !e.dead && Math.abs(e.x - p.x) < HALF.w && Math.abs(e.y - p.y) < HALF.h);
          const used = new Set();
          for (let i = 0; i < s.n && vis.length; i++) {
            let e = vis[Math.floor(g.rng() * vis.length)];
            for (let tries = 0; used.has(e) && tries < 4; tries++) e = vis[Math.floor(g.rng() * vis.length)];
            used.add(e);
            const pts = [{ x: e.x, y: e.y }], R = 14 * s.area;
            const strike = (x, y, dmg) => near(g, x, y, R + 12, (o) => { if (Math.hypot(o.x - x, o.y - y) < R + o.r) hurt(g, o, dmg, w.id, o.x - x, o.y - y, 2); });
            strike(e.x, e.y, s.dmg);
            let cur = e; const hit = new Set([e]);
            for (let c = 0; c < s.chain; c++) {
              const nx = nearest(g, cur.x, cur.y, 70, hit); if (!nx) break;
              hit.add(nx); pts.push({ x: nx.x, y: nx.y }); strike(nx.x, nx.y, s.dmg * 0.7); cur = nx;
            }
            g.fx.push({ k: 'bolt', pts, r: R, t: 0, life: 0.28, evo: w.id === 'bolt2', seed: g.rng() });
            if (w.id === 'bolt2') g.fx.push({ k: 'scorch', x: e.x, y: e.y, r: R * 1.2, t: 0, life: 1.2, dmg: s.dmg * 0.25, tick: 0 });
          }
          if (used.size) { g.shake = Math.max(g.shake, 2); g.ev.push({ k: 'bolt' }); }
        }
        break;
      }
      case 'aura': case 'aura2': {
        const R = 30 * s.area; p.aura = R; p.auraEvo = w.id === 'aura2';
        if (w.t <= 0) {
          w.t = s.cd;
          near(g, p.x, p.y, R + 14, (e) => { if (Math.hypot(e.x - p.x, e.y - p.y) < R + e.r) { hurt(g, e, s.dmg, w.id, 0, 0, 0); e.slow = Math.max(e.slow, 0.6); e.slowK = s.slow; } });
        }
        break;
      }
      case 'frost': case 'frost2': {
        const shards = w.spec === 'a';
        if (w.t <= 0) {
          w.t = s.cd;
          const R = 56 * s.area;
          g.fx.push({ k: 'nova', x: p.x, y: p.y, r: R, t: 0, life: 0.4, evo: w.id === 'frost2' });
          g.ev.push({ k: 'nova' });
          near(g, p.x, p.y, R + 14, (e) => {
            const d = Math.hypot(e.x - p.x, e.y - p.y); if (d > R + e.r) return;
            e.frz = Math.max(e.frz, e.boss ? 0.3 : s.frz);
            hurt(g, e, s.dmg, w.id, (e.x - p.x) / (d || 1), (e.y - p.y) / (d || 1), 60);
          });
          if (shards) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + g.t; g.shots.push({ k: 'shard', src: w.id, x: p.x, y: p.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, ang: a, r: 4, dmg: s.dmg * 0.6, life: 0.6, pierce: 2, hit: new Set(), kb: 40 }); }
        }
        break;
      }
      case 'scythe': case 'scythe2': {
        if (w.t <= 0) {
          w.t = s.cd;
          const tgt = nearest(g, p.x, p.y, 180);
          const base = tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : g.aim;
          const evo = w.id === 'scythe2';
          for (let i = 0; i < s.n; i++) {
            const a = evo ? base + (i / s.n) * TAU : base + (i - (s.n - 1) / 2) * 0.55;
            g.shots.push({ k: 'scythe', src: w.id, x: p.x, y: p.y, ox: p.x, oy: p.y, ang: a, r: 8 * s.area, dmg: s.dmg, life: 3, age: 0, out: 105 * s.area, spd: 1.6 * s.spd, pierce: 999, cdHit: 0.3, kb: 70, evo, spin: 0 });
          }
          g.ev.push({ k: 'throw' });
        }
        break;
      }
    }
  }
}

function shots(g, dt) {
  const p = g.p;
  for (const b of g.shots) {
    b.life -= dt;
    if (b.k === 'scythe') {
      b.age += dt;
      // 나갔다가(감속) 돌아온다(가속). 사신의 원무는 나선으로 돈다
      const T = b.age * b.spd, out = T < 1 ? Math.sin((T * Math.PI) / 2) : Math.max(0, 1 - (T - 1) * 1.4);
      const a = b.ang + (b.evo ? T * 2.2 : 0);
      b.x = p.x + Math.cos(a) * b.out * out; b.y = p.y + Math.sin(a) * b.out * out;
      b.spin += dt * 22;
      if (T > 1 && out <= 0) b.life = 0;
    } else { b.x += b.vx * dt; b.y += b.vy * dt; }
    near(g, b.x, b.y, b.r + 14, (e) => {
      if (b.life <= 0 || Math.hypot(e.x - b.x, e.y - b.y) > b.r + e.r) return;
      if (b.cdHit) { if ((e.ih[b.src] || 0) > g.t) return; e.ih[b.src] = g.t + b.cdHit; }
      else { if (b.hit.has(e)) return; b.hit.add(e); }
      const vx = b.vx ?? Math.cos(b.ang), vy = b.vy ?? Math.sin(b.ang), m = Math.hypot(vx, vy) || 1;
      hurt(g, e, b.dmg, b.src, vx / m, vy / m, b.kb);
      if (b.ice && !e.boss) e.frz = Math.max(e.frz, 1);
      if (b.thunder) {
        const pts = [{ x: e.x, y: e.y }], hit = new Set([e]); let cur = e;
        for (let c = 0; c < b.thunder; c++) { const nx = nearest(g, cur.x, cur.y, 60, hit); if (!nx) break; hit.add(nx); pts.push({ x: nx.x, y: nx.y }); hurt(g, nx, b.dmg * 0.5, b.src, 0, 0, 0); cur = nx; }
        if (pts.length > 1) g.fx.push({ k: 'arc', pts, t: 0, life: 0.15, seed: g.rng() });
      }
      if (b.bounce > 0) {
        const nx = nearest(g, e.x, e.y, 90, b.hit);
        if (nx) { b.bounce--; const a = Math.atan2(nx.y - e.y, nx.x - e.x), sp = Math.hypot(b.vx, b.vy); b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.ang = a; b.life = Math.max(b.life, 0.4); b.pierce++; }
      }
      if (--b.pierce < 0) b.life = 0;
    });
  }
  g.shots = g.shots.filter((b) => b.life > 0);
  for (const b of g.eshots) {
    b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r - 1 && p.inv <= 0) { hitPlayer(g, b.dmg, b.moon ? 'spiral' : 'orb'); b.life = 0; }
  }
  g.eshots = g.eshots.filter((b) => b.life > 0);
}

// ── 적 ──
function bossAI(g, e, dt, dx, dy, d) {
  const p = g.p, enr = e.hp < e.max * 0.5 || g.heat >= 5;
  e.at -= dt * (enr ? 1.35 : 1);
  if (e.type === 'bell') {
    if (e.jump) {
      e.jump.t += dt; const k = Math.min(1, e.jump.t / 0.55);
      e.x = e.jump.x0 + (e.jump.x1 - e.jump.x0) * k; e.y = e.jump.y0 + (e.jump.y1 - e.jump.y0) * k; e.z = Math.sin(k * Math.PI) * 40;
      if (k >= 1) {
        e.jump = null; e.z = 0; g.shake = 7; g.ev.push({ k: 'slam', x: e.x, y: e.y });
        g.fx.push({ k: 'boom', x: e.x, y: e.y, r: 38, t: 0, life: 0.4, dust: true });
        if (Math.hypot(p.x - e.x, p.y - e.y) < 38 + p.r) hitPlayer(g, 24, 'slam');
        for (let i = 0; i < (enr ? 10 : 6); i++) { const a = (i / (enr ? 10 : 6)) * TAU; spawn(g, 'shade', e.x + Math.cos(a) * 30, e.y + Math.sin(a) * 30); }
      }
      return true;
    }
    if (e.at <= 0) {
      const r = g.rng();
      if (r < 0.4) { // 종소리: 퍼지는 고리. 대시로 넘는다
        e.at = 3.2; e.tele = 0.7; e.pat = 'ring';
      } else if (r < 0.75) { // 도약 내려찍기
        e.at = 3.6; const tx = p.x, ty = p.y;
        g.fx.push({ k: 'mark', x: tx, y: ty, r: 38, t: 0, life: 0.9 });
        e.pending = { k: 'jump', t: 0.35, x1: tx, y1: ty };
      } else { // 망령 부르기
        e.at = 2.8; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; spawn(g, 'shade', p.x + Math.cos(a) * 120, p.y + Math.sin(a) * 90); }
        g.ev.push({ k: 'toll' });
      }
    }
    if (e.pending) { e.pending.t -= dt; if (e.pending.t <= 0) { e.jump = { t: 0, x0: e.x, y0: e.y, x1: e.pending.x1, y1: e.pending.y1 }; e.pending = null; } }
    if (e.tele > 0) {
      e.tele -= dt;
      if (e.tele <= 0) {
        g.ev.push({ k: 'toll' });
        // 고리에는 틈이 셋 있다: 틈으로 빠지거나 대시로 넘는다
        const o = g.rng() * TAU, gaps = [0, 1, 2].map((i) => o + (i * TAU) / 3);
        g.fx.push({ k: 'wave', x: e.x, y: e.y, r: 8, spd: enr ? 120 : 95, max: 240, w: 6, t: 0, life: 2.4, hit: false, gaps, gw: 0.34 });
      }
      return true;
    }
    return false;
  }
  // 달그림자 여왕
  if (e.dashes) {
    const ds = e.dashes;
    ds.t -= dt;
    if (ds.ph === 'aim' && ds.t <= 0) { ds.ph = 'go'; ds.t = 0.38; }
    else if (ds.ph === 'go') {
      e.x += Math.cos(ds.a) * 330 * dt; e.y += Math.sin(ds.a) * 330 * dt;
      if (Math.hypot(p.x - e.x, p.y - e.y) < e.r + p.r) hitPlayer(g, 22, 'qdash');
      if (ds.t <= 0) {
        if (--ds.n > 0) { ds.ph = 'aim'; ds.t = 0.45; ds.a = Math.atan2(p.y - e.y, p.x - e.x); g.fx.push({ k: 'line', x: e.x, y: e.y, ang: ds.a, len: 130, t: 0, life: 0.45 }); }
        else e.dashes = null;
      }
    }
    return true;
  }
  if (e.spiral > 0) {
    e.spiral -= dt; e.st -= dt;
    if (e.st <= 0) {
      e.st = 0.09; const arms = enr ? 6 : 4;
      for (let i = 0; i < arms; i++) { const a = e.k + (i / arms) * TAU; g.eshots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 80, vy: Math.sin(a) * 80, r: 3, dmg: 12, life: 4, moon: true }); }
      e.k += 0.21;
    }
    return true;
  }
  if (e.at <= 0) {
    const r = g.rng();
    if (r < 0.35) { e.at = 3.6; e.spiral = 2.2; e.st = 0; }
    else if (r < 0.7) { e.at = 3.4; const a = Math.atan2(dy, dx); e.dashes = { n: 3, ph: 'aim', t: 0.55, a }; g.fx.push({ k: 'line', x: e.x, y: e.y, ang: a, len: 130, t: 0, life: 0.55 }); }
    else {
      e.at = 3; const n = enr ? 10 : 7;
      for (let i = 0; i < n; i++) {
        const a = g.rng() * TAU, rr = i === 0 ? 0 : 20 + g.rng() * 60;
        g.fx.push({ k: 'mark', x: p.x + Math.cos(a) * rr, y: p.y + Math.sin(a) * rr, r: 18, t: 0, life: 0.95, moon: true, dmg: 18 });
      }
      if (enr) for (let i = 0; i < 8; i++) { const q = edgePoint(g, g.rng() * TAU); spawn(g, 'bat', q.x, q.y); }
    }
  }
  return false;
}

function enemies(g, dt) {
  const p = g.p;
  for (const e of g.en) {
    if (e.dead) continue;
    e.flash -= dt;
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (e.passive) continue;
    if (e.ai === 'stream') { e.life -= dt; e.x += e.vx * dt; e.y += e.vy * dt; e.face = Math.sign(e.vx) || 1; if (e.life <= 0) e.dead = true; }
    else {
      // 너무 멀어지면 앞쪽으로 다시 데려온다
      if (!e.boss && d > 430) { const q = edgePoint(g, Math.atan2(dy, dx) + Math.PI + (g.rng() - 0.5) * 0.8); e.x = 2 * p.x - q.x; e.y = 2 * p.y - q.y; continue; }
      let sp = e.spd;
      if (e.frz > 0) { e.frz -= dt; sp = 0; }
      if (e.slow > 0) { e.slow -= dt; sp *= 1 - (e.slowK || 0.25); }
      let mx = dx / d, my = dy / d, busy = false;
      if (e.boss) busy = bossAI(g, e, dt, dx, dy, d);
      else if (e.ai === 'bat') { const w = Math.sin(g.t * 6 + e.ph) * 0.8; const ox = -my * w, oy = mx * w; mx += ox; my += oy; }
      else if (e.ai === 'caster') {
        if (d < 80) { mx = -mx; my = -my; } else if (d < 115) { const s = Math.sin(e.ph) > 0 ? 1 : -1; const t = mx; mx = -my * s; my = t * s; sp *= 0.6; }
        e.ct -= dt;
        if (e.ct <= 0 && d < 200 && e.frz <= 0) { e.ct = 2.6 + g.rng(); g.eshots.push({ x: e.x, y: e.y - 4, vx: (dx / d) * 78, vy: (dy / d) * 78, r: 3, dmg: e.dmg, life: 4 }); g.ev.push({ k: 'cast', x: e.x, y: e.y }); }
      } else if (e.ai === 'bloat') {
        if (e.fuse > 0) { e.fuse -= dt; sp = 0; if (e.fuse <= 0) { e.fuse = 0.01; kill(g, e); continue; } }
        else if (d < 26 && e.frz <= 0) { e.fuse = 0.75; g.ev.push({ k: 'fuse', x: e.x, y: e.y }); }
      } else if (e.ai === 'brute') {
        e.ct -= dt;
        if (e.wind > 0) { e.wind -= dt; sp = 0; if (e.wind <= 0) { e.charge = 0.9; e.ca = Math.atan2(dy, dx); } }
        else if (e.charge > 0) { e.charge -= dt; sp *= 3.2; mx = Math.cos(e.ca); my = Math.sin(e.ca); }
        else if (e.ct <= 0 && d < 140 && e.frz <= 0) { e.ct = 4 + g.rng() * 2; e.wind = 0.6; g.ev.push({ k: 'roar', x: e.x, y: e.y }); }
      }
      if (!busy) { e.vx = mx * sp; e.vy = my * sp; e.x += e.vx * dt; e.y += e.vy * dt; if (Math.abs(e.vx) > 2) e.face = Math.sign(e.vx); }
      else e.face = Math.sign(dx) || 1;
    }
    // 넉백
    e.x += e.kx * dt; e.y += e.ky * dt;
    const f = Math.exp(-9 * dt); e.kx *= f; e.ky *= f;
    // 닿으면 아프다
    if (!e.passive && d < e.r + p.r && e.frz <= 0) hitPlayer(g, e.dmg, e.type);
  }
  // 서로 밀어내기
  gridBuild(g);
  for (const e of g.en) {
    if (e.dead || e.passive) continue;
    near(g, e.x, e.y, e.r + 14, (o) => {
      if (o === e || o.passive) return;
      const dx = e.x - o.x, dy = e.y - o.y, d2 = dx * dx + dy * dy, R = (e.r + o.r) * 0.85;
      if (d2 >= R * R || d2 === 0) return;
      const d = Math.sqrt(d2), push = (R - d) * 0.5, wE = e.boss ? 0.05 : o.boss ? 1 : 0.5;
      e.x += (dx / d) * push * wE * 2 * 0.5; e.y += (dy / d) * push * wE * 2 * 0.5;
    });
  }
  // 위험 지대
  for (const f of g.fx) {
    if (f.k === 'wave' && f.r > 0 && !f.hit) {
      const dd = Math.hypot(p.x - f.x, p.y - f.y), a = Math.atan2(p.y - f.y, p.x - f.x);
      const safe = f.gaps.some((q) => Math.abs(angDiff(a, q)) < f.gw);
      if (Math.abs(dd - f.r) < f.w && p.inv <= 0 && !safe) { f.hit = true; hitPlayer(g, 15, 'wave'); }
    }
    if (f.k === 'mark' && f.moon && !f.done && f.t >= f.life - 0.02) {
      f.done = true; g.fx.push({ k: 'boom', x: f.x, y: f.y, r: f.r, t: 0, life: 0.3, moon: true });
      if (Math.hypot(p.x - f.x, p.y - f.y) < f.r + p.r) hitPlayer(g, f.dmg, 'rain');
    }
    if (f.k === 'scorch') { f.tick -= dt; if (f.tick <= 0) { f.tick = 0.25; near(g, f.x, f.y, f.r + 12, (e) => { if (Math.hypot(e.x - f.x, e.y - f.y) < f.r + e.r) hurt(g, e, f.dmg, f.src || 'bolt2'); }); } }
  }
  g.en = g.en.filter((e) => !e.dead);
}

// ── 궁극기 ──
function ultimate(g, dt, start) {
  const p = g.p, P = g.P;
  if (start) {
    g.ult = 0; g.stats.ults++;
    g.ultT = g.char === 'hwi' ? 1.6 : g.char === 'yeon' ? 1.2 : 0.6; g.ultK = 0;
    p.inv = Math.max(p.inv, g.ultT + 0.3);
    g.ev.push({ k: 'ult', char: g.char }); g.shake = 5;
    if (g.char === 'muhon') for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      g.shots.push({ k: 'scythe', src: 'ult', x: p.x, y: p.y, ox: p.x, oy: p.y, ang: a, r: 18 * P.area, dmg: 70 * P.might, life: 3, age: 0, out: 170, spd: 0.9, pierce: 999, cdHit: 0.15, kb: 120, evo: true, spin: 0, big: true });
    }
    return;
  }
  g.ultT -= dt; g.ultK -= dt;
  if (g.ultK > 0) return;
  if (g.char === 'hwi') {
    // 화면 안의 적을 마구 벤다: 한 번에 세 군데
    g.ultK = 0.045;
    const vis = g.en.filter((e) => !e.dead && !e.passive && Math.abs(e.x - p.x) < HALF.w && Math.abs(e.y - p.y) < HALF.h);
    for (let n = 0; n < 3 && vis.length; n++) {
      const e = vis[Math.floor(g.rng() * vis.length)], a = g.rng() * TAU;
      g.fx.push({ k: 'slash', x: e.x, y: e.y + 4, ang: a, arc: 2.4, rad: 20, dir: g.rng() < 0.5 ? 1 : -1, t: 0, life: 0.14, fixed: true, ult: true });
      near(g, e.x, e.y, 34, (o) => { if (Math.hypot(o.x - e.x, o.y - e.y) < 20 + o.r) hurt(g, o, (34 + g.lvl * 1.2) * P.might, 'ult', Math.cos(a), Math.sin(a), 40); });
    }
    g.shake = Math.max(g.shake, 2); g.ev.push({ k: 'swing', n: 1 });
  } else if (g.char === 'yeon') {
    g.ultK = 0.04;
    for (let i = 0; i < 3; i++) {
      const a = g.t * 9 + (i * TAU) / 3;
      g.shots.push({ k: 'knife', src: 'ult', x: p.x, y: p.y - 3, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, ang: a, r: 4, dmg: (24 + g.lvl) * P.might, life: 0.8, pierce: 5, hit: new Set(), kb: 60, evo: true });
    }
    g.ev.push({ k: 'throw' });
  } else g.ultK = 1;
}

// ── 성소·떠돌이 상인 ──
function shrines(g, dt) {
  const p = g.p;
  g.nextShrine -= dt;
  if (g.nextShrine <= 0) {
    g.nextShrine = 80 + g.rng() * 30;
    if (g.shrines.length < 2) {
      const a = g.rng() * TAU, d = 150 + g.rng() * 50;
      g.shrines.push({ k: g.shrineN++ % 3 === 1 ? 'spring' : 'trial', x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d * 0.7, prog: 0, active: false, left: 0, done: false });
      g.ev.push({ k: 'shrineup' });
    }
  }
  for (const sh of g.shrines) {
    const d = Math.hypot(p.x - sh.x, p.y - sh.y);
    if (!sh.active) {
      sh.prog = d < 20 ? sh.prog + dt : Math.max(0, sh.prog - dt * 0.5);
      if (sh.prog >= 1.6) {
        sh.active = true; g.ev.push({ k: 'shrine', what: sh.k, x: sh.x, y: sh.y });
        if (sh.k === 'spring') { sh.done = true; p.hp = Math.min(g.P.maxHp, p.hp + g.P.maxHp * 0.4); g.buffT = 20; recalc(g); g.stats.shrines++; }
        else {
          // 시련: 무리가 둘러싼다. 모두 쓰러뜨리면 상자
          const mix = { ...waveNow(g).mix }; delete mix.bat;
          const n = 22;
          for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const e = spawn(g, weightPick(g, mix), sh.x + Math.cos(a) * 110, sh.y + Math.sin(a) * 80); e.trial = sh; }
          const el = spawn(g, weightPick(g, mix), sh.x, sh.y - 90, { elite: true }); el.trial = sh;
          sh.left = n + 1;
        }
      }
    }
    if (d > 520 && !sh.active) sh.gone = true;
  }
  g.shrines = g.shrines.filter((sh) => !sh.gone && !(sh.done && (sh.k === 'spring' || sh.left <= 0)));
  if (g.buffT > 0) { g.buffT -= dt; if (g.buffT <= 0) recalc(g); }
  // 상인: 정해진 때에 나타나 40초 머문다
  const MT = [150, 390, 525];
  if (g.merchI < MT.length && g.t >= MT[g.merchI]) {
    g.merchI++;
    const a = g.rng() * TAU;
    g.merchant = { x: p.x + Math.cos(a) * 110, y: p.y + Math.sin(a) * 70, t: 40, away: true, stock: null };
    g.ev.push({ k: 'merchant' });
  }
  const m = g.merchant;
  if (m) {
    m.t -= dt;
    const d = Math.hypot(p.x - m.x, p.y - m.y);
    if (d > 26) m.away = true;
    if (d < 14 && m.away && !g.choice) {
      m.away = false;
      if (!m.stock) {
        const pl = pool(g).filter((o) => !o.id.startsWith('spec:')), ids = [];
        while (ids.length < 2 && pl.length) ids.push(pl.splice(Math.floor(g.rng() * pl.length), 1)[0].id);
        m.stock = [
          ...ids.map((id) => ({ id: 'card', card: cardOf(g, id), price: 12 })),
          { id: 'heal', name: '약초 꾸러미', text: '체력 50 회복', price: 8 },
          { id: 'chest', name: '봉인된 상자', text: '보물 상자 하나 (진화·합체 가능)', price: 40 },
          { id: 'charm', name: '부적 묶음', text: '다시 뽑기 +1, 추방 +1', price: 10 },
        ];
      }
      g.choice = { kind: 'shop', items: m.stock };
    }
    if (m.t <= 0 && !g.choice) { g.merchant = null; g.ev.push({ k: 'merchantgone' }); }
  }
}
function buy(g, it) {
  if (it.sold || g.gold < it.price) return false;
  g.gold -= it.price; it.sold = true; g.stats.bought++;
  if (it.id === 'card') addItem(g, it.card.id);
  else if (it.id === 'heal') g.p.hp = Math.min(g.P.maxHp, g.p.hp + 50);
  else if (it.id === 'charm') { g.rerolls++; g.banishes++; }
  else if (it.id === 'chest') { g.picks.push({ k: 'chest', x: g.p.x, y: g.p.y + 14 }); g.merchant && (g.merchant.away = false); }
  g.ev.push({ k: 'buy' });
  return true;
}

// ── 줍기 ──
function pickups(g, dt) {
  const p = g.p, R = 36 * g.P.magnet;
  for (const q of g.gems) {
    q.t += dt;
    const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1;
    if (!q.fly && d < R) { q.fly = true; q.vx = (-dx / d) * 60; q.vy = (-dy / d) * 60; }
    if (q.fly) {
      const a = 900; q.vx += (dx / d) * a * dt; q.vy += (dy / d) * a * dt;
      const f = Math.exp(-3 * dt); q.vx *= f; q.vy *= f;
      q.x += q.vx * dt; q.y += q.vy * dt;
      if (d < 7) { q.got = true; g.xp += q.v * g.P.growth; g.ev.push({ k: 'gem', v: q.v }); }
    }
  }
  g.gems = g.gems.filter((q) => !q.got);
  // 너무 많으면 먼 보석을 하나로 모은다
  if (g.gems.length > 380) {
    g.gems.sort((a, b) => Math.hypot(b.x - p.x, b.y - p.y) - Math.hypot(a.x - p.x, a.y - p.y));
    const far = g.gems.splice(0, 120); let v = 0; for (const q of far) v += q.v;
    g.gems.push({ x: far[0].x, y: far[0].y, v, fly: false, vx: 0, vy: 0, t: 0 });
  }
  for (const q of g.picks) {
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    if (d < (q.k === 'chest' ? 12 : 10)) {
      q.got = true;
      g.ev.push({ k: 'pick', what: q.k, x: q.x, y: q.y });
      if (q.k === 'heal') p.hp = Math.min(g.P.maxHp, p.hp + 30);
      else if (q.k === 'magnet') for (const m of g.gems) m.fly = true;
      else if (q.k === 'coin') g.bonusEmbers = (g.bonusEmbers || 0) + 10;
      else if (q.k === 'silver') g.gold += 1;
      else if (q.k === 'purse') g.gold += 6;
      else if (q.k === 'bomb') { g.shake = 8; g.fx.push({ k: 'flash', t: 0, life: 0.4 }); for (const e of g.en) if (!e.passive && Math.abs(e.x - p.x) < HALF.w + 10 && Math.abs(e.y - p.y) < HALF.h + 10) hurt(g, e, e.boss ? 300 : 9999, 'bomb', e.x - p.x, e.y - p.y, 3); }
      else if (q.k === 'chest') openChest(g, q.big);
    }
  }
  g.picks = g.picks.filter((q) => !q.got);
  while (g.xp >= g.need) { g.xp -= g.need; g.lvl++; g.need = xpNeed(g.lvl); g.pending++; }
  if (g.pendingArcana > 0 && !g.choice && Object.keys(ARCANA).length > g.arcana.length) { g.pendingArcana--; openArcana(g); return; }
  if (g.pending > 0 && !g.choice) openLevel(g);
}

// ── 한 틱 ──
// inp: { mx, my: 이동(-1..1), dash: 이번 틱에 눌림, aim: 각도 또는 null }
export function step(g, dt, inp = {}) {
  if (g.choice || g.over) return;
  if (g.pendingArcana > 0 && g.t === 0) { g.pendingArcana--; openArcana(g); return; }
  if (g.won && g.t >= g.victoryAt && !g.endless && !g.victoryShown) { g.victoryShown = true; g.choice = { kind: 'victory' }; return; }
  g.t += dt;
  const p = g.p, P = g.P;
  p.inv -= dt; p.hurtT -= dt; p.dashCd -= dt; g.frostCd -= dt;
  let mx = inp.mx || 0, my = inp.my || 0; const m = Math.hypot(mx, my);
  if (m > 1) { mx /= m; my /= m; }
  p.moving = m > 0.1;
  if (p.moving) { p.ddx = mx; p.ddy = my; if (Math.abs(mx) > 0.2) p.face = Math.sign(mx); }
  if (inp.dash && p.dashCd <= 0 && p.dash <= 0) {
    p.dash = 0.17; p.dashCd = P.dashCd; p.inv = Math.max(p.inv, 0.22);
    const a = p.moving ? Math.atan2(p.ddy, p.ddx) : (inp.aim ?? g.aim);
    p.dvx = Math.cos(a); p.dvy = Math.sin(a);
    g.ev.push({ k: 'dash', x: p.x, y: p.y });
  }
  const spd = 72 * P.speed;
  if (p.dash > 0) {
    p.dash -= dt; p.vx = p.dvx * 260; p.vy = p.dvy * 260;
    // 잔불의 맹세: 구른 길이 탄다
    if (has(g, 'ember') && (g.emberK = (g.emberK || 0) - dt) <= 0) { g.emberK = 0.05; g.fx.push({ k: 'scorch', x: p.x, y: p.y, r: 12, t: 0, life: 1.6, dmg: 9 * P.might, tick: 0, src: 'ember' }); }
  }
  else {
    const k = 1 - Math.exp(-16 * dt);
    p.vx += (mx * spd - p.vx) * k; p.vy += (my * spd - p.vy) * k;
  }
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.hp = Math.min(P.maxHp, p.hp + P.regen * dt);
  // 조준: 마우스가 있으면 마우스, 아니면 가장 가까운 적, 없으면 바라보는 쪽
  if (inp.aim != null) g.aim = inp.aim;
  else { const t = nearest(g, p.x, p.y, 110); g.aim = t ? Math.atan2(t.y - p.y, t.x - p.x) : Math.atan2(p.ddy, p.ddx); }
  if (Math.abs(Math.cos(g.aim)) > 0.3 && (inp.aim != null || !p.moving)) p.face = Math.sign(Math.cos(g.aim));

  gridBuild(g);
  spawning(g, dt);
  shrines(g, dt);
  gridBuild(g);
  if (inp.ult && g.ult >= ULT_NEED && g.ultT <= 0) ultimate(g, dt, true);
  else if (g.ultT > 0) ultimate(g, dt, false);
  weapons(g, dt);
  shots(g, dt);
  enemies(g, dt);
  for (const f of g.fx) { f.t += dt; if (f.k === 'wave') f.r += f.spd * dt; if (f.k === 'slash' && !f.fixed) { f.x = p.x; f.y = p.y; } }
  g.fx = g.fx.filter((f) => f.t < f.life && !(f.k === 'wave' && f.r > f.max));
  if (p.swing && p.swing.t >= p.swing.life) p.swing = null;
  pickups(g, dt);
}

export function embersOf(g) {
  const base = g.kills / 20 + g.t / 6 + g.bossKills * 60 + (g.won ? 150 : 0) + (g.bonusEmbers || 0);
  return Math.floor(base * (1 + 0.25 * g.heat) * (1 + 0.15 * (g.P.curse || 0)));
}

// 테스트·데모용 봇: 가까이 붙은 적은 피하고, 보석을 줍고, 근접 무기면 무리 가장자리를 스치며 벤다
export function bot(g) {
  const p = g.p; let fx = 0, fy = 0, close = 0;
  for (const e of g.en) {
    if (e.passive) continue;
    const dx = p.x - e.x, dy = p.y - e.y, d2 = dx * dx + dy * dy, R = 34 + e.r * 2 + (e.boss ? 40 : 0);
    if (d2 < R * R) { const w = (e.boss ? 4 : 1) / (d2 + 20); fx += dx * w; fy += dy * w; close++; }
  }
  for (const b of g.eshots) { const dx = p.x - b.x, dy = p.y - b.y, d2 = dx * dx + dy * dy; if (d2 < 50 * 50) { fx += (dx * 3) / (d2 + 30); fy += (dy * 3) / (d2 + 30); } }
  for (const f of g.fx) if (f.k === 'mark' || f.k === 'line') { const dx = p.x - f.x, dy = p.y - f.y, d2 = dx * dx + dy * dy; if (d2 < ((f.r || 30) + 16) ** 2) { fx += (dx * 8) / (d2 + 30); fy += (dy * 8) / (d2 + 30); } }
  let mx = 0, my = 0;
  const fm = Math.hypot(fx, fy);
  if (fm > 0.001) { mx = fx / fm; my = fy / fm; }
  let best = null, bd = 1e9;
  for (const q of g.picks) { const d = Math.hypot(q.x - p.x, q.y - p.y) * 0.5; if (d < bd) { bd = d; best = q; } }
  for (const q of g.gems) { const d = Math.hypot(q.x - p.x, q.y - p.y) - q.v * 2; if (d < bd) { bd = d; best = q; } }
  const lowHp = p.hp < g.P.maxHp * 0.35;
  if (best) { const d = Math.hypot(best.x - p.x, best.y - p.y) || 1, w = fm > 0.02 ? 0.4 : 1; mx += ((best.x - p.x) / d) * w; my += ((best.y - p.y) / d) * w; }
  else if (!lowHp) {
    let t = null, td = 1e9; for (const e of g.en) { if (e.passive) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < td) { td = d; t = e; } }
    if (t && td > 46) { mx += ((t.x - p.x) / td) * 0.6; my += ((t.y - p.y) / td) * 0.6; }
  }
  mx += Math.cos(g.t * 0.25) * 0.2; my += Math.sin(g.t * 0.25) * 0.2;
  let dash = false;
  let wave = false;
  for (const f of g.fx) if (f.k === 'wave') {
    const dd = Math.hypot(p.x - f.x, p.y - f.y), gap = dd - f.r; if (gap < -8) continue;
    wave = true;
    // 가장 가까운 틈 쪽으로 돈다
    const a = Math.atan2(p.y - f.y, p.x - f.x); let bq = f.gaps[0];
    for (const q of f.gaps) if (Math.abs(angDiff(a, q)) < Math.abs(angDiff(a, bq))) bq = q;
    const dq = angDiff(bq, a), tx = -Math.sin(a) * Math.sign(dq), ty = Math.cos(a) * Math.sign(dq);
    if (gap < 60 && Math.abs(dq) > 0.15) { mx = mx * 0.3 + tx * 1.5; my = my * 0.3 + ty * 1.5; }
    if (gap > -4 && gap < 14 && Math.abs(dq) > f.gw * 0.8) dash = true;
  }
  for (const f of g.fx) if (f.k === 'line' && f.t > f.life - 0.15) dash = true;
  if (!wave && close > 6 && fm > 0.04) dash = true;
  // 성소가 가까우면 들른다
  for (const sh of g.shrines) if (!sh.active && !lowHp) { const d = Math.hypot(sh.x - p.x, sh.y - p.y); if (d < 200 && fm < 0.03) { mx += (sh.x - p.x) / d; my += (sh.y - p.y) / d; } }
  if (g.merchant && g.merchant.away && g.gold >= 8) { const m = g.merchant, d = Math.hypot(m.x - p.x, m.y - p.y) || 1; if (fm < 0.03) { mx += ((m.x - p.x) / d) * 1.5; my += ((m.y - p.y) / d) * 1.5; } }
  const ult = g.ult >= ULT_NEED && (close > 8 || g.bosses.length > 0);
  return { mx, my, dash, aim: null, ult };
}
// 봇이 고르기 화면에서 고르는 것: 무기·특화 먼저, 상점은 살 수 있는 걸 사고 나간다
export function botPick(g) {
  const c = g.choice;
  if (c.kind === 'level') { let i = c.cards.findIndex((x) => x.kind === 'spec'); if (i < 0) i = c.cards.findIndex((x) => x.kind === 'weapon'); return Math.max(0, i); }
  if (c.kind === 'shop') { const order = ['chest', 'card', 'heal', 'charm']; for (const id of order) { const i = c.items.findIndex((x) => x.id === id && !x.sold && x.price <= g.gold && (id !== 'heal' || g.p.hp < g.P.maxHp * 0.7)); if (i >= 0) return i; } return 99; }
  return 0;
}
