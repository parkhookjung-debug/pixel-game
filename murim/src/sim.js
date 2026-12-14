// 합(合) — 규칙. 주고받기 전투(공격·수비·반격·운기·절초) + 덱빌딩(덱에서 손패를 뽑아 한 합에 하나),
// 연환(연속 승리 배율·연환초식), 기색 읽기(2d6), 버릇을 읽는 AI, 강호 지도·기연·기인·법보·단약·각인·성장.
// 화면 없이 돌아간다(node 테스트). 상태는 평범한 객체라 JSON으로 저장된다.
import { ART, ARTS, RARE, SCHOOL, FOES, CHAPTERS, EVENTS, REALMS, LINES, TYPES, DRUNK, COMBOS, CHAIN_MAX, CHAIN_K, ENCH, RELICS, RELIC, POTIONS, POTION, ANCIENTS, PRICE, HAND } from './data.js?v=mxn0e3x8';

// ── 난수: 상태를 o.rs에 둔다 ──
export function rnd(o) {
  let t = (o.rs = (o.rs + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (o, n) => Math.floor(rnd(o) * n);
const pickOf = (o, a) => a[ri(o, a.length)];
const d6 = (o) => 1 + ri(o, 6);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = (o, a) => { for (let i = a.length - 1; i > 0; i--) { const j = ri(o, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28) ? a : b; };
const 이 = (w) => w + josa(w, '이', '가'), 을 = (w) => w + josa(w, '을', '를'), 은 = (w) => w + josa(w, '은', '는'), 와 = (w) => w + josa(w, '과', '와'), 로 = (w) => { const c = w.charCodeAt(w.length - 1), j = (c - 0xac00) % 28; return w + (c >= 0xac00 && j && j !== 8 ? '으로' : '로'); };

export const maxHpOf = (st, bonus = 0) => 50 + st.str * 10 + bonus;
export const maxQiOf = (st, bonus = 0) => 20 + st.nei * 10 + bonus;
const lnText = (ln) => ln.map((l) => LINES[l]).join('·');
export const artOf = (a) => (typeof a === 'string' ? ART[a] : a);

// ── 카드(덱 안의 무공 한 장): { u, id, up, en } ──
export function upgradeArt(a) {
  const o = { ...a, up: 1, n: a.n + '+' };
  if (a.pow) o.pow = a.pow + Math.max(3, Math.round(a.pow * 0.3));
  if (a.cost) o.cost = Math.max(0, a.cost - 2);
  if (a.blk && a.blk < 1) o.blk = Math.min(0.95, a.blk + 0.1);
  if (a.gain) o.gain = a.gain + 6;
  return o;
}
export function cardArt(c) {
  let a = ART[c.id];
  if (c.up) a = upgradeArt(a);
  if (c.en) {
    const e = ENCH[c.en]; a = { ...a, en: c.en };
    if (e.pow) a.pow += e.pow; if (e.spd) a.spd += e.spd; if (e.cost) a.cost = Math.max(0, a.cost + e.cost);
    if (e.blk) a.blk = Math.min(0.95, a.blk + e.blk); if (e.vamp) a.vamp = e.vamp; if (e.chain) a.chainAdd = e.chain; if (e.ctrRes) a.ctrRes = 1;
  }
  return { ...a, key: c.u, base: c.id };
}
export const cardName = (c) => ART[c.id].n + (c.up ? '+' : '') + (c.en ? `·${ENCH[c.en].k}` : '');

// ── 전투원 ──
export function fighter(o) {
  return { n: o.n, look: o.look, w: o.w, st: { ...o.st }, hp: o.hp, maxhp: o.maxhp ?? o.hp, qi: o.qi, maxqi: o.maxqi ?? o.qi,
    mo: o.mo || 0, deck: o.deck.slice(), bleed: [], stun: 0, hist: { atk: 1, def: 1, ctr: 1, qi: 1, ult: 0 }, lh: [1, 1, 1], last: [], side: o.side,
    chain: 0, seq: [], mod: o.mod || {}, school: o.school || '', shield: 0, turn: 0 };
}
export function usable(f, a) {
  a = artOf(a);
  if (!a || f.qi < a.cost) return false;
  if (a.t === 'ult' && f.mo < 100) return false;
  if (f.stun && a.t === 'ctr') return false;
  return true;
}
const chainMul = (f) => 1 + Math.min(f.chain, CHAIN_MAX + (f.mod.chainMax || 0)) * (CHAIN_K + (f.mod.chainK || 0));
function powOf(f, a, k = 1) {
  let p = a.pow;
  if (a.t === 'atk') p += f.mod.atkPow || 0;
  if (a.t === 'ctr') p += f.mod.ctrPow || 0;
  if (a.tag?.brk || a.brk) p += f.mod.brkPow || 0;
  return Math.round(p * (1 + f.st.str * 0.07) * k * (a.mul || 1) * chainMul(f));
}
const gainOf = (f, a) => Math.round(a.gain + f.st.nei * 1.5 + (f.mod.qiGain || 0) + (a.gainAdd || 0));
const lnsOf = (a) => a.ln || [];
// 받는 쪽 감쇄: 철피단·금사갑(첫 합)·호구 목걸이
const guardK = (f) => (f.shield ? 0.5 : 1) * (f.mod.firstHalf && f.turn <= 1 ? 0.5 : 1) * (f.mod.chainGuard && f.chain >= 3 ? 0.8 : 1);

// ── 연환초식 ──
function tokOk(tok, e) { return TYPES[tok] ? e.t === tok : tok === 'feint' ? e.t === 'atk' && e.feint : e.id === tok; }
export function comboFor(f, a) {
  a = artOf(a);
  const cur = { t: a.t, id: a.base || a.id, feint: !!a.tag?.feint };
  let best = null;
  for (const c of COMBOS) {
    if (c.s && c.s !== f.school) continue;
    const L = c.seq.length;
    if (f.seq.length < L - 1) continue;
    const prev = f.seq.slice(-(L - 1));
    if (!tokOk(c.seq[L - 1], cur)) continue;
    if (!prev.every((e, i) => tokOk(c.seq[i], e))) continue;
    if (!best || (c.s && !best.s) || L > best.seq.length) best = c;
  }
  return best;
}
export function withCombo(f, a) {
  a = artOf(a);
  const c = comboFor(f, a); if (!c) return a;
  const fx = c.fx, o = { ...a, combo: c.id, comboN: c.n, tag: { ...(a.tag || {}) } };
  if (fx.mul) o.mul = (o.mul || 1) * fx.mul;
  if (fx.spd) o.spd = (o.spd || 3) + fx.spd;
  if (fx.brk) o.tag.brk = 1;
  if (fx.covAll && o.cov) o.cov = [0, 1, 2];
  if (fx.gain) o.gainAdd = fx.gain;
  if (fx.stun) o.tag.stun = 1;
  if (fx.bleed) o.tag.bleed = Math.max(o.tag.bleed || 0, fx.bleed);
  return o;
}

// ── 한 합 판정 ──
const blank = () => ({ taken: 0, qi: 0, mo: 0, bleed: 0, stun: 0, drain: 0, heal: 0, self: 0, lost: false, ok: false });
const RANK = { ult: 0, atk: 1, ctr: 2, def: 3, qi: 4 };

export function resolve(A, aIn, B, bIn, rng) {
  const aA = artOf(aIn), bA = artOf(bIn);
  let X = A, x = aA, Y = B, y = bA, swap = false;
  if (RANK[x.t] > RANK[y.t]) { [X, x, Y, y] = [B, bA, A, aA]; swap = true; }
  const rx = blank(), ry = blank(), out = { fx: [], txt: '', win: 'draw', init: null };
  const hit = (att, art, def, r, k, ra) => {
    const d = Math.round(powOf(att, art, k) * guardK(def));
    r.taken += d;
    if (d > 0) {
      const t = art.tag || {};
      if (t.bleed && !def.mod.bleedImm) r.bleed = Math.max(r.bleed, t.bleed + (att.mod.bleedAdd || 0));
      if (t.stun) r.stun = 1;
      if (t.drain) r.drain += t.drain;
      if (art.vamp && ra) ra.heal += art.vamp;
    }
    return d;
  };
  const N = (f) => f.n, gainX = x.t === 'qi' ? gainOf(X, x) : 0, gainY = y.t === 'qi' ? gainOf(Y, y) : 0;
  const tx = x.t, ty = y.t;
  const covered = (atk, df) => { const l = lnsOf(atk); if (!l.length) return 0; return l.filter((v) => df.cov.includes(v)).length / l.length; };
  const blkOf = (f, a) => Math.min(0.95, a.blk + (f.mod.blk || 0));
  let win = 'draw';

  if (tx === 'ult' && ty === 'ult') {
    hit(X, x, Y, ry, 1, rx); hit(Y, y, X, rx, 1, ry); out.fx.push('clash', 'ult');
    out.txt = `${N(X)}의 ${와(x.n)} ${N(Y)}의 ${이(y.n)} 천지를 가르며 맞부딪혔다! 둘 다 피를 토한다.`;
  } else if (tx === 'ult') {
    if (ty === 'def' && y.tag?.evade) {
      ry.mo += 30; win = 'Y'; out.fx.push('ult', 'evade');
      out.txt = `${N(X)}의 ${이(x.n)} 하늘을 덮었으나, ${N(Y)}의 몸은 이미 ${로(y.n)} 그 자리에 없었다!`;
    } else {
      const k = ty === 'qi' ? 1.3 : ty === 'def' ? 1 - blkOf(Y, y) * 0.5 : 1;
      hit(X, x, Y, ry, k, rx); if (ty === 'qi') ry.lost = true; if (ty === 'def') out.fx.push('block'); win = 'X'; out.fx.push('ult', 'hitY');
      out.txt = ty === 'atk' ? `${N(Y)}의 ${은(y.n)} 펼치기도 전에 꺾였다. ${N(X)}의 ${이(x.n)} 모든 것을 휩쓴다!`
        : ty === 'ctr' ? `${N(Y)}의 ${y.n}, 절초 앞에서는 받아칠 틈조차 없다! ${x.n}!`
        : ty === 'def' ? `${N(Y)}의 ${y.n}마저 금이 간다. 막아도 절반은 뚫고 들어오는 절초, ${x.n}!`
        : `운기하던 ${N(Y)}에게 ${N(X)}의 ${이(x.n)} 떨어졌다!`;
    }
  } else if (tx === 'atk' && ty === 'atk') {
    const ix = x.spd * 2 + X.st.agi + (rng ? d6(rng) : 3.5), iy = y.spd * 2 + Y.st.agi + (rng ? d6(rng) : 3.5), diff = ix - iy;
    out.init = swap ? [iy, ix] : [ix, iy];
    if (Math.abs(diff) <= 1) {
      hit(X, x, Y, ry, 1, rx); hit(Y, y, X, rx, 1, ry); out.fx.push('clash', 'hitX', 'hitY');
      out.txt = pickOf(rng || { rs: 1 }, [`${N(X)}의 ${와(x.n)} ${N(Y)}의 ${이(y.n)} 동시에 꽂혔다! 서로 피를 뿌린다.`, `검광이 교차한다. ${N(X)}도 ${N(Y)}도 물러서지 않았다!`]);
    } else {
      const [F, f, rf, S, s, rs] = diff > 0 ? [X, x, rx, Y, y, ry] : [Y, y, ry, X, x, rx];
      hit(F, f, S, rs, 1, rf);
      const late = Math.abs(diff) < 5 ? 0.5 : 0;
      if (late) hit(S, s, F, rf, late, rs);
      win = diff > 0 ? 'X' : 'Y'; out.fx.push('clash', diff > 0 ? 'hitY' : 'hitX');
      if (late) out.fx.push(diff > 0 ? 'hitX' : 'hitY');
      out.txt = late ? `${N(F)}의 ${이(f.n)} 한발 빨랐다! ${N(S)}의 ${은(s.n)} 반쯤 빗나간다.`
        : `${N(F)}의 ${이(f.n)} 번개처럼 먼저 닿았다. ${N(S)}는 선수를 빼앗겨 초식을 거둔다.`;
    }
  } else if (tx === 'atk' && ty === 'ctr') {
    if (covered(x, y) === 1) {
      hit(Y, y, X, rx, (1 + powOf(X, x) / Math.max(1, powOf(Y, y)) * 0.4) * (x.ctrRes ? 0.5 : 1), ry);
      ry.mo += 10; win = 'Y'; out.fx.push('counter', 'hitX');
      out.txt = pickOf(rng || { rs: 2 }, [`${N(Y)}가 ${N(X)}의 ${을(x.n)} 흘려내더니 ${로(y.n)} 되받아쳤다!`, `읽혔다! ${N(X)}의 ${x.n}, 그 힘이 고스란히 ${N(Y)}의 ${로(y.n)} 돌아온다.`]);
    } else {
      hit(X, x, Y, ry, 1.4, rx); ry.mo -= 10; win = 'X'; out.fx.push('whiff', 'hitY');
      out.txt = `${N(Y)}는 ${로(y.n)} ${lnText(y.cov)}을 노렸으나, ${N(X)}의 ${은(x.n)} ${lnText(lnsOf(x))}으로 파고들었다!`;
    }
  } else if (tx === 'atk' && ty === 'def') {
    if (y.tag?.evade) {
      ry.qi += 4; ry.mo += 12; win = 'Y'; out.fx.push('evade');
      out.txt = `${N(Y)}의 몸이 흐릿해진다. ${N(X)}의 ${이(x.n)} 허공을 갈랐다.`;
    } else {
      const f = covered(x, y);
      if (f === 0) {
        hit(X, x, Y, ry, 1.25, rx); win = 'X'; out.fx.push('hitY', 'open');
        out.txt = `${N(Y)}는 ${로(y.n)} ${lnText(y.cov)}을 굳혔으나, ${N(X)}의 ${은(x.n)} ${lnText(lnsOf(x))}을 파고들었다!`;
      } else {
        let eff = blkOf(Y, y) * f; if (x.tag?.brk) eff *= 0.5;
        hit(X, x, Y, ry, 1 - eff, rx); ry.qi += 6; out.fx.push('block');
        if (f === 1 && !x.tag?.brk) { win = 'Y'; out.txt = `${N(Y)}의 ${이(y.n)} ${N(X)}의 ${을(x.n)} 막아냈다. 손목이 저릿하다.`; }
        else { win = 'X'; out.fx.push('hitY'); out.txt = x.tag?.brk ? `${N(X)}의 ${이(x.n)} ${N(Y)}의 ${을(y.n)} 짓눌러 부순다!` : `${N(Y)}의 ${이(y.n)} 반만 막았다. ${x.n}의 한 갈래가 몸을 스친다!`; }
      }
    }
  } else if (tx === 'atk' && ty === 'qi') {
    hit(X, x, Y, ry, 1.4, rx); ry.lost = true; win = 'X'; out.fx.push('hitY', 'scatter');
    out.txt = `운기하던 ${N(Y)}의 빈틈을 ${N(X)}의 ${이(x.n)} 꿰뚫었다! 모으던 기가 흩어진다.`;
  } else if (tx === 'ctr' && ty === 'ctr') {
    rx.mo -= 5; ry.mo -= 5; out.fx.push('stare');
    out.txt = `둘 다 상대의 수를 기다린다. 숨 막히는 대치 끝에 아무 일도 일어나지 않았다.`;
  } else if (tx === 'ctr' && ty === 'def') {
    rx.mo -= 10; ry.qi += 6; win = 'Y'; out.fx.push('stare');
    out.txt = `${N(X)}가 받아칠 틈을 노렸으나 ${N(Y)}는 굳게 웅크린 채 움직이지 않았다.`;
  } else if (tx === 'ctr' && ty === 'qi') {
    rx.mo -= 10; win = 'Y'; out.fx.push('qiY');
    out.txt = `${N(X)}가 반격의 자세로 기다리는 사이, ${N(Y)}는 유유히 내공을 끌어모았다.`;
  } else if (tx === 'def' && ty === 'def') {
    rx.qi += 6; ry.qi += 6; out.fx.push('stare');
    out.txt = `서로 빈틈을 보이지 않는다. 바람만 지나간다.`;
  } else if (tx === 'def' && ty === 'qi') {
    rx.qi += 6; win = 'Y'; out.fx.push('qiY');
    out.txt = `${N(X)}가 수비에 몰두하는 동안 ${N(Y)}의 단전에 기가 차오른다.`;
  } else if (tx === 'qi' && ty === 'qi') {
    out.fx.push('qiX', 'qiY');
    out.txt = `두 사람 모두 눈을 감고 운기한다. 주위의 공기가 무거워진다.`;
  }
  if (x.t === 'qi' && !rx.lost) { rx.qi += gainX; if (x.tag?.heal) rx.heal += x.tag.heal; }
  if (y.t === 'qi' && !ry.lost) { ry.qi += gainY; if (y.tag?.heal) ry.heal += y.tag.heal; }
  if (x.tag?.self) rx.self += x.tag.self;
  if (y.tag?.self) ry.self += y.tag.self;
  if (win === 'X') { rx.mo += 25; rx.ok = true; } else if (win === 'Y') { ry.mo += 25; ry.ok = true; } else { rx.mo += 8; ry.mo += 8; }
  if (rx.taken > 0) rx.mo += 5; if (ry.taken > 0) ry.mo += 5;
  if (x.combo) { rx.mo += X.mod.comboMo || 0; } if (y.combo) { ry.mo += Y.mod.comboMo || 0; }
  out.win = win === 'draw' ? 'draw' : (win === 'X') !== swap ? 'A' : 'B';
  out.ra = swap ? ry : rx; out.rb = swap ? rx : ry;
  return out;
}

// 결과를 전투원에게 반영
function apply(f, art, r, other, ro, won, lost) {
  f.qi -= art.cost;
  if (art.t === 'ult') f.mo = 0;
  f.hp -= r.taken + r.self;
  f.hp = Math.min(f.maxhp, f.hp + r.heal);
  f.qi = clamp(f.qi + r.qi - r.drain, 0, f.maxqi);
  f.mo = clamp(f.mo + r.mo, 0, 100);
  if (r.bleed) f.bleed.push({ d: r.bleed, n: 3 });
  f.stun = r.stun ? 1 : 0;
  f.hist[art.t] = (f.hist[art.t] || 0) * 0.85 + 1;
  if (art.t === 'atk') { f.lh = f.lh.map((v) => v * 0.8); for (const l of art.ln) f.lh[l] += 1 / art.ln.length; }
  f.last.push(art.t); if (f.last.length > 6) f.last.shift();
  f.seq.push({ t: art.t, id: art.base || art.id, feint: !!art.tag?.feint }); if (f.seq.length > 4) f.seq.shift();
  if (won) f.chain += 1 + (art.chainAdd || 0); else if (lost) f.chain = 0;
  if (ro.drain) other.qi = clamp(other.qi + ro.drain, 0, other.maxqi);
}

// ── AI: 상대가 낼 법한 수의 분포를 버릇으로 추정하고, 그 분포에 대해 기대 이득이 큰 수를 고른다 ──
function oppDist(opp, smart, read) {
  const arts = opp.deck.map(artOf).filter((a) => usable(opp, a));
  if (!arts.length) return [[ART.jo, 1]];
  const tot = Object.values(opp.hist).reduce((s, v) => s + v, 0) || 1;
  const byT = {}; for (const a of arts) (byT[a.t] ||= []).push(a);
  const out = [];
  for (const a of arts) {
    const t = a.t;
    let w = (smart * (opp.hist[t] || 0.2) / tot + (1 - smart) / Object.keys(byT).length) / byT[t].length;
    if (t === 'atk' && smart > 0.3) { const lt = opp.lh[0] + opp.lh[1] + opp.lh[2]; w *= 0.4 + 1.8 * smart * a.ln.reduce((s, l) => s + opp.lh[l] / lt, 0) / a.ln.length * 1.5; }
    if (read && read.level >= 1 && !read.lie) {
      if (t !== read.type) w *= 0.02;
      else if (read.level >= 2 && read.lines && t === 'atk') { const l = a.tag?.feint ? [a.fake] : a.ln; if (l.join() !== read.lines.join()) w *= 0.1; }
    }
    if (t === 'ult') w = 3;
    out.push([a, w]);
  }
  return out;
}
const valueOf = (r) => (r.rb.taken - r.ra.taken - r.ra.self) + (r.ra.qi - r.rb.qi) * 0.25 + (r.ra.mo - r.rb.mo) * 0.12 + (r.ra.bleed ? -4 : 0) + (r.rb.bleed ? 4 : 0) - (r.ra.lost ? 2 : 0) + (r.ra.heal - r.rb.heal) * 0.8;

// opts: 고를 수 있는 초식(art 객체 또는 id) 목록. 없으면 me.deck 전부.
export function choose(me, opp, o = {}, rng, opts) {
  const smart = o.smart ?? 0.5, ai = o.ai || { atk: 3, def: 2, ctr: 2, qi: 2 };
  const mine = (opts || me.deck).map(artOf).filter((a) => usable(me, a));
  const dist = oppDist(opp, smart, o.read);
  const W = dist.reduce((s, d) => s + d[1], 0);
  const sc = mine.map((a0) => {
    const a = withCombo(me, a0);
    let v = 0;
    for (const [oa, w] of dist) v += valueOf(resolve(me, a, opp, oa, null)) * w / W;
    v -= a.cost * 0.12;
    if (a.t === 'qi' && me.qi < me.maxqi * 0.35) v += 3;
    if (a.t === 'qi' && me.qi >= me.maxqi - 4) v -= 6;
    if ((a.t === 'atk' || a.t === 'ult') && powOf(me, a) >= opp.hp) v += 4;
    if (a.combo) v += 1.5;
    return v;
  });
  const temp = 0.12 + smart * 0.55;
  const lg = mine.map((a, i) => sc[i] * temp + Math.log((ai[a.t] ?? 2) + 0.4) + (a.t === 'ult' ? 2 : 0));
  const m = Math.max(...lg), ex = lg.map((l, i) => Math.exp(l - m) * (me.last.at(-1) === mine[i].t ? 0.75 : 1));
  let pick = mine.length - 1;
  if (o.greedy) pick = ex.indexOf(Math.max(...ex));
  else { let r = (rng ? rnd(rng) : Math.random()) * ex.reduce((s, v) => s + v, 0); for (let i = 0; i < mine.length; i++) { r -= ex[i]; if (r <= 0) { pick = i; break; } } }
  return mine[pick];
}

// ── 기색 읽기: 2d6 + 안력 ≥ 6 + 은형×2 이면 종류, +3 넘기면 선까지 ──
export function readTell(P, E, aIn, foe, rng) {
  const a = artOf(aIn);
  const dice = [d6(rng), d6(rng)], dc = 6 + (foe.hide || 0) * 2, total = dice[0] + dice[1] + P.st.ins + (P.mod?.read || 0);
  let level = total >= dc + 3 ? 2 : total >= dc ? 1 : 0, lie = false;
  if (E.stun) level = 2;
  let type = a.t, lines = null;
  if (dice[0] + dice[1] === 2 && (foe.hide || 0) >= 2 && !E.stun) {
    lie = true; level = 1; type = pickOf(rng, ['atk', 'def', 'ctr', 'qi'].filter((t) => t !== a.t));
  }
  if (level >= 2) {
    if (a.t === 'atk') lines = a.tag?.feint && !E.stun && P.st.ins < 8 ? [a.fake] : a.ln.slice();
    else if (a.t === 'def' || a.t === 'ctr') lines = a.cov.slice();
  }
  return { dice, dc, total, level, type, lines, lie, stun: !!E.stun };
}
export function tellText(t) {
  if (t.level === 0) return { short: '?', txt: '속을 알 수 없다.' };
  const T = { atk: '살기가 일렁인다', def: '몸을 웅크린다', ctr: '눈빛이 가라앉는다', qi: '호흡이 길어진다', ult: '기세가 하늘을 찌른다' }[t.type];
  const L = t.lines ? ` · ${t.lines.map((l) => LINES[l]).join('·')}` : '';
  return { short: TYPES[t.type].n + L, txt: `${T}${t.lines ? ` — ${t.type === 'atk' ? '노리는 곳' : '지키는 곳'} ${t.lines.map((l) => LINES[l]).join('·')}` : ''}.` };
}

// ── 법보 효과 모으기 ──
export function modsOf(run) {
  const m = {};
  for (const id of run.relics || []) for (const [k, v] of Object.entries(RELIC[id]?.mod || {})) m[k] = (m[k] || 0) + v;
  return m;
}
const runMod = (run, k) => (run.relics || []).reduce((s, id) => s + (RELIC[id]?.run?.[k] || 0), 0);

// ── 전투 ──
export function playerFighter(run) {
  const sc = SCHOOL[run.school], mod = modsOf(run);
  const uniq = [...new Set(run.deck.map((c) => c.id))];
  const f = fighter({ n: run.name, look: sc.look, w: sc.w, st: effStats(run), hp: run.hp, maxhp: run.maxhp, qi: Math.round(run.maxqi * 0.5), maxqi: run.maxqi,
    deck: ['jo', ...uniq, sc.ult], side: 'P', mod, school: run.school });
  if (mod.startQi) f.qi = f.maxqi;
  if (mod.startMo) f.mo = Math.min(100, mod.startMo);
  return f;
}
export function effStats(run) { const st = { ...run.st }; for (const id of run.relics || []) for (const [k, v] of Object.entries(RELIC[id]?.stat || {})) st[k] += v; return st; }
export function foeFighter(def, run) {
  const sc = 1.15 + (run.heat || 0) * 0.1;
  return fighter({ n: def.n, look: def.look, w: def.w, st: def.st, hp: Math.round(def.hp * sc), qi: Math.round(def.qi * 0.5), maxqi: def.qi, deck: def.deck.includes('jo') ? def.deck : ['jo', ...def.deck], side: 'E' });
}
export function newBattle(run, foeId, opt = {}) {
  const def = foeId === 'drunk' ? DRUNK : FOES[foeId];
  const B = { foeId, def, P: playerFighter(run), E: foeFighter(def, run), turn: 0, log: [], over: false, won: false, kind: opt.kind || 'fight', phase: 1,
    draw: shuffle(run, run.deck.map((c) => ({ ...c }))), hand: [], disc: [], redraws: 0 };
  if (opt.ambush) { B.E.mo = 50; B.P.qi = 0; B.log.push('기습이다! 내공을 끌어올릴 틈도 없었다.'); }
  B.log.push(`${def.title ? def.title + ' ' : ''}${def.n}: "${def.say[0]}"`);
  startTurn(B, run);
  return B;
}
function drawHand(B, run) {
  B.disc.push(...B.hand); B.hand = [];
  const n = HAND + (B.P.mod.hand || 0);
  for (let i = 0; i < n; i++) {
    if (!B.draw.length) { if (!B.disc.length) break; B.draw = shuffle(run, B.disc); B.disc = []; }
    B.hand.push(B.draw.pop());
  }
}
export function redraw(B, run) {
  if (B.over || B.redraws >= (B.P.mod.redraw || 0)) return false;
  B.redraws++; drawHand(B, run); return true;
}
export function startTurn(B, run) {
  B.turn++; B.P.turn = B.turn; B.E.turn = B.turn; B.P.shield = 0; B.redraws = 0;
  drawHand(B, run);
  B.emove = choose(B.E, B.P, { smart: B.def.smart, ai: B.def.ai }, run).id;
  B.tell = readTell(B.P, B.E, B.emove, B.def, run);
}
// 이번 합에 낼 수 있는 것: 손패 + 운기조식 + (기세 100) 절초
export function options(B) {
  const sc = SCHOOL[B.P.school];
  const o = B.hand.map((c) => ({ card: c, art: cardArt(c) }));
  o.push({ card: null, art: { ...ART.jo, key: 'jo' } });
  const ult = ART[sc?.ult || 'hwa_ult'];
  o.push({ card: null, art: { ...ult, key: 'ult' } });
  return o;
}
export function optionArt(B, key) { return options(B).find((o) => o.art.key === key)?.art; }

// 단약: 합을 쓰지 않는다
export function usePotion(B, run, i) {
  const id = run.pots[i]; if (!id || B.over) return null;
  run.pots.splice(i, 1);
  const P = B.P, E = B.E;
  if (id === 'geumchang') P.hp = Math.min(P.maxhp, P.hp + 22);
  if (id === 'daehwan') P.qi = P.maxqi;
  if (id === 'bunno') P.mo = Math.min(100, P.mo + 50);
  if (id === 'tusi') B.tell = { ...B.tell, level: 2, lie: false, type: ART[B.emove].t, lines: ART[B.emove].ln || ART[B.emove].cov || null, stun: true };
  if (id === 'cheolpi') P.shield = 1;
  if (id === 'dokdan') E.bleed.push({ d: 4, n: 3 });
  return id;
}

// 한 합을 치른다. key: 손패 카드 u, 'jo', 'ult'
export function playTurn(B, run, key) {
  if (B.over) return null;
  const base = optionArt(B, key);
  if (!base || !usable(B.P, base)) return null;
  const P = B.P, E = B.E;
  const pa = withCombo(P, base), ea = withCombo(E, ART[B.emove]);
  const r = resolve(P, pa, E, ea, run);
  apply(P, pa, r.ra, E, r.rb, r.win === 'A', r.win === 'B'); apply(E, ea, r.rb, P, r.ra, r.win === 'B', r.win === 'A');
  // 쓴 카드는 버린 더미로
  const hi = B.hand.findIndex((c) => c.u === key); if (hi >= 0) B.disc.push(...B.hand.splice(hi, 1));
  const res = { pid: pa, eid: ea, pkey: key, ...r, tick: [], chain: [P.chain, E.chain], combo: [pa.comboN || null, ea.comboN || null] };
  B.log.push((pa.comboN ? `〔${pa.comboN}〕 ` : '') + (ea.comboN ? `〔${E.n}: ${ea.comboN}〕 ` : '') + r.txt);
  for (const f of [P, E]) {
    let d = 0; for (const b of f.bleed) { d += b.d; b.n--; }
    f.bleed = f.bleed.filter((b) => b.n > 0);
    if (d) { f.hp -= d; res.tick.push([f.side, d]); }
  }
  const ph = B.def.phase2;
  if (ph && B.phase === 1 && E.hp > 0 && E.hp <= E.maxhp * ph.at) {
    B.phase = 2; E.st.str += ph.str; E.st.agi += ph.agi; E.qi = Math.min(E.maxqi, E.qi + ph.gain); E.mo = Math.min(100, E.mo + 40);
    res.phase = ph.say; B.log.push(`${E.n}: "${ph.say}"`);
  }
  if (E.hp <= 0 || P.hp <= 0) {
    B.over = true;
    if (E.hp <= 0 && P.hp <= 0) { P.hp = 1; res.close = true; }
    B.won = P.hp > 0;
    B.log.push(B.won ? `${E.n}: "${B.def.die}"` : `${P.n}의 눈앞이 캄캄해진다…`);
  } else startTurn(B, run);
  res.tell = B.tell;
  return res;
}
export function botMove(B, smart = 0.9) {
  const opts = options(B).map((o) => o.art);
  const a = choose(B.P, B.E, { smart, read: B.tell, ai: { atk: 3, def: 2, ctr: 2, qi: 2 } }, { rs: B.turn * 7919 + B.P.hp * 31 + B.E.hp }, opts);
  return a.key;
}

// ── 한 판(강호행) ──
const card = (run, id, up = 0, en = null) => ({ u: 'c' + (run.nu++), id, up, en });
export function newRun(school, seed = 1) {
  const sc = SCHOOL[school];
  const st = { ...sc.stats };
  const run = { v: 2, seed, rs: seed | 0, nu: 1, school, name: sc.who, st, hpBonus: 0, qiBonus: 0, xp: 0, realm: 0, points: 0,
    silver: 40, deck: [], relics: [], pots: [], removeCost: PRICE.remove, chapter: 0, map: null, at: null, over: false, won: false,
    stats: { fights: 0, turns: 0, counters: 0, ults: 0, combos: 0 }, heat: 0, seenAnc: [], seen: [] };
  run.deck = sc.deck.map((id) => card(run, id));
  run.maxhp = maxHpOf(st); run.maxqi = maxQiOf(st); run.hp = run.maxhp;
  run.map = genMap(run);
  run.ancient = ancientOffer(run);
  return run;
}
export function refresh(run) {
  const ohp = run.maxhp;
  run.maxhp = Math.max(20, maxHpOf(run.st, run.hpBonus)); run.maxqi = maxQiOf(run.st, run.qiBonus);
  if (run.maxhp > ohp) run.hp += run.maxhp - ohp;
  run.hp = Math.max(1, Math.min(run.hp, run.maxhp));
}

// 지도: 6줄 × 3칸 + 숙적. 이웃 칸으로만 이어진다.
export function genMap(run) {
  const rows = [];
  const W = { fight: 42, event: 22, elite: 10, rest: 12, shop: 9, master: 5 };
  const roll = () => { let r = rnd(run) * 100; for (const [k, w] of Object.entries(W)) { r -= w; if (r <= 0) return k; } return 'fight'; };
  for (let r = 0; r < 6; r++) {
    const row = [];
    for (let c = 0; c < 3; c++) {
      let t = r === 0 ? (c === 1 ? 'event' : 'fight') : roll();
      if (r <= 1 && (t === 'elite' || t === 'rest')) t = 'fight';
      row.push({ id: `${r}-${c}`, r, c, t, done: false });
    }
    if (r === 2 && !row.some((n) => n.t === 'elite')) row[ri(run, 3)].t = 'elite';
    if (r === 3 && !row.some((n) => n.t === 'shop')) row[ri(run, 3)].t = 'shop';
    if (r === 5) { row.forEach((n) => (n.t = 'rest')); row[ri(run, 3)].t = pickOf(run, ['shop', 'master', 'event']); }
    rows.push(row);
  }
  rows.push([{ id: '6-1', r: 6, c: 1, t: 'boss', done: false }]);
  return { rows, ch: run.chapter };
}
export function nodeById(run, id) { const [r, c] = id.split('-').map(Number); return run.map.rows[r].find((n) => n.c === c); }
export function nextNodes(run) {
  const rows = run.map.rows;
  if (!run.at) return rows[0];
  const cur = nodeById(run, run.at);
  if (cur.r === 5) return rows[6];
  if (cur.r === 6) return [];
  return rows[cur.r + 1].filter((n) => Math.abs(n.c - cur.c) <= 1);
}
export function foeFor(run, kind) {
  const ch = CHAPTERS[run.chapter];
  if (kind === 'boss') return ch.boss;
  if (kind === 'elite') return pickOf(run, ch.elite);
  const row = run.at ? nodeById(run, run.at).r : 0;
  const pool = row < 2 ? ch.foes.slice(0, Math.max(1, ch.foes.length - 1)) : ch.foes;
  return pickOf(run, pool);
}
export function enter(run, id) {
  const n = nodeById(run, id);
  if (!nextNodes(run).includes(n)) return null;
  run.at = id; n.done = true;
  if (n.t === 'fight' || n.t === 'elite' || n.t === 'boss') return { battle: newBattle(run, foeFor(run, n.t), { kind: n.t }) };
  if (n.t === 'event') {
    const pool = EVENTS.filter((e) => !run.seen.includes(e.id));
    const ev = pickOf(run, pool.length ? pool : EVENTS); run.seen.push(ev.id);
    return { event: ev };
  }
  if (n.t === 'shop') return { shop: shopStock(run) };
  if (n.t === 'rest') return { rest: true };
  if (n.t === 'master') return { master: cardOffer(run, 3, 0.6) };
  return null;
}

// ── 덱 다루기 ──
export function addCard(run, id, up = 0, en = null) { if (!ART[id]) return null; const c = card(run, id, up, en); run.deck.push(c); return c; }
export const learn = (run, id) => !!addCard(run, id);
export function removeCard(run, u) { const i = run.deck.findIndex((c) => c.u === u); if (i < 0 || run.deck.length <= 5) return false; run.deck.splice(i, 1); return true; }
export function upgradeCard(run, u) { const c = run.deck.find((c) => c.u === u); if (!c || c.up) return false; c.up = 1; return true; }
export function enchantable(c) { const t = ART[c.id].t; return Object.keys(ENCH).filter((k) => ENCH[k].for.includes(t)); }
export function enchantCard(run, u, en) {
  const c = run.deck.find((c) => c.u === u); if (!c) return null;
  const ok = enchantable(c); if (!ok.length) return null;
  c.en = en && ok.includes(en) ? en : pickOf(run, ok); return c.en;
}
const rarityOf = (id) => (RARE.includes(id) ? 'rare' : ART[id].s === '' ? 'common' : 'school');
// 무공 보상: 문파 무공 위주, 가끔 희귀
export function cardOffer(run, n = 3, rare = 0.12) {
  const sc = SCHOOL[run.school];
  const commons = ['jjireum', 'makgi', 'heulgi', 'ssul'];
  const out = [];
  let guard = 0;
  while (out.length < n && guard++ < 50) {
    const r = rnd(run);
    const id = r < rare ? pickOf(run, RARE) : r < rare + 0.12 ? pickOf(run, commons) : pickOf(run, sc.learn);
    if (!out.includes(id)) out.push(id);
  }
  return out;
}
export function relicOffer(run, n = 1) {
  const pool = RELICS.filter((r) => !run.relics.includes(r.id)).map((r) => r.id);
  shuffle(run, pool); return pool.slice(0, n);
}
export function gainRelic(run, id) {
  if (!id || run.relics.includes(id)) return false;
  run.relics.push(id);
  return true;
}
export function gainPotion(run, id) { if (run.pots.length >= 3) return false; run.pots.push(id || pickOf(run, POTIONS).id); return true; }

// 경험치·경지
export function gainXp(run, xp) {
  run.xp += xp; let up = 0;
  while (run.realm < REALMS.length - 1 && run.xp >= REALMS[run.realm + 1].xp) { run.realm++; run.points += 2; up++; }
  return up;
}
export function addStat(run, k, n = 1) { run.st[k] += n; refresh(run); }
export function spendPoint(run, k) { if (run.points <= 0) return false; run.points--; addStat(run, k); return true; }

// 전투가 끝난 뒤: 은자·경험·무공 보상(셋 중 하나, 건너뛰기 가능)·단약·법보
export function endBattle(run, B) {
  run.stats.fights++; run.stats.turns += B.turn;
  run.hp = Math.max(0, Math.min(run.maxhp, B.P.hp));
  if (!B.won) { run.over = true; run.won = false; return { lost: true }; }
  const kind = B.kind;
  const base = { fight: [16, 12], elite: [36, 30], boss: [70, 60], ambush: [16, 12], normal: [16, 12], drunk: [25, 8] }[kind] || [16, 12];
  const silver = Math.round((base[0] + ri(run, 8)) * (1 + runMod(run, 'silverMul'))) + (B.bonusSilver || 0);
  const xp = base[1] + run.chapter * 4;
  run.silver += silver;
  run.hp = Math.min(run.maxhp, run.hp + runMod(run, 'postHeal'));
  const up = gainXp(run, xp);
  const rew = { silver, xp, up, kind, cards: cardOffer(run, 3, kind === 'boss' ? 0.5 : kind === 'elite' ? 0.3 : 0.1), relics: null, relic: null, pot: null };
  if (rnd(run) < (kind === 'elite' ? 0.6 : 0.3) && run.pots.length < 3) { rew.pot = pickOf(run, POTIONS).id; run.pots.push(rew.pot); }
  if (kind === 'elite') { rew.relic = relicOffer(run, 1)[0]; gainRelic(run, rew.relic); }
  if (kind === 'boss') {
    run.hp = Math.min(run.maxhp, run.hp + Math.round(run.maxhp * 0.5));
    run.points++;
    rew.relics = relicOffer(run, 3);
    if (run.chapter >= CHAPTERS.length - 1) { run.over = true; run.won = true; rew.win = true; }
  }
  return rew;
}
export function nextChapter(run) {
  run.chapter++; run.at = null; run.map = genMap(run);
  run.hp = Math.min(run.maxhp, run.hp + Math.round(run.maxhp * 0.3));
  run.ancient = ancientOffer(run);
}

// ── 기인: 장 시작에 셋 중 한 명 → 선물 둘 중 하나 ──
export function ancientOffer(run) {
  let pool = ANCIENTS.filter((a) => !run.seenAnc.includes(a.id)).map((a) => a.id);
  if (pool.length < 3) { const lastSeen = run.seenAnc.slice(-3); pool = ANCIENTS.map((a) => a.id).filter((id) => !lastSeen.includes(id)); }
  shuffle(run, pool); const out = pool.slice(0, 3); run.seenAnc.push(...out);
  return out;
}
// 선물을 받는다 → 남은 할 일(todo): { upgrade:n } { remove:n } { enchant:n } { rare:[ids] }
export function takeGift(run, g) {
  const G = g.give, todo = {}, got = [];
  if (G.relic) for (const id of relicOffer(run, G.relic)) { gainRelic(run, id); got.push(`법보 「${RELIC[id].n}」`); }
  if (G.maxhp) { run.hpBonus += G.maxhp; refresh(run); got.push(`최대 체력 ${G.maxhp > 0 ? '+' : ''}${G.maxhp}`); }
  if (G.heal) run.hp = run.maxhp;
  if (G.hp) { run.hp = Math.max(1, run.hp + G.hp); got.push(`체력 ${G.hp}`); }
  if (G.potions) for (let i = 0; i < G.potions; i++) if (gainPotion(run)) got.push('단약');
  if (G.points) { run.points += G.points; got.push(`능력치 ${G.points}점`); }
  if (G.silver) { run.silver += G.silver; got.push(`은자 +${G.silver}`); }
  if (G.enchantAll) { for (const c of run.deck) if (ENCH[G.enchantAll].for.includes(ART[c.id].t)) c.en = G.enchantAll; got.push(`공격 무공 모두 「${ENCH[G.enchantAll].n}」 각인`); }
  if (G.upgradeType) { for (const c of run.deck) if (G.upgradeType.includes(ART[c.id].t)) c.up = 1; got.push('수비·반격 무공 모두 강화'); }
  if (G.upgrade) todo.upgrade = G.upgrade;
  if (G.remove) todo.remove = G.remove;
  if (G.enchant) todo.enchant = G.enchant;
  if (G.rare) todo.rare = cardOffer(run, 3, 1);
  return { todo, got };
}

// 기연: 고른 선택지를 굴린다
export function doEvent(run, ev, i) {
  const c = ev.ch[i];
  if (c.cost && run.silver < c.cost) return null;
  if (c.cost) run.silver -= c.cost;
  let roll = null, ok = true;
  if (c.chk) {
    const st = effStats(run);
    const dice = [d6(run), d6(run)], total = dice[0] + dice[1] + st[c.chk.st];
    ok = total >= c.chk.dc; roll = { dice, total, dc: c.chk.dc, st: c.chk.st };
  }
  const res = ok ? c.ok : c.no;
  const out = { roll, ok, txt: res.txt, gain: [] };
  if (res.hp) { run.hp = clamp(run.hp + res.hp, 1, run.maxhp); out.gain.push(`체력 ${res.hp > 0 ? '+' : ''}${res.hp}`); }
  if (res.maxqi) { run.qiBonus += res.maxqi; refresh(run); out.gain.push(`최대 내공 +${res.maxqi}`); }
  if (res.maxhp) { run.hpBonus += res.maxhp; refresh(run); out.gain.push(`최대 체력 +${res.maxhp}`); }
  if (res.stat) for (const [k, v] of Object.entries(res.stat)) { addStat(run, k, v); out.gain.push(`${({ str: '근골', agi: '신법', ins: '안력', nei: '내공' })[k]} +${v}`); }
  if (res.xp) { const up = gainXp(run, res.xp); out.gain.push(`경험 +${res.xp}`); out.up = up; }
  let art = null;
  if (res.art) art = res.art === 'rare' ? pickOf(run, RARE) : res.art === 'school' ? cardOffer(run, 1, 0)[0] : (run.deck.some((c) => c.id === res.art) ? res.alt : res.art);
  if (res.fight) {
    const kind = res.fight === 'elite' ? 'elite' : res.fight === 'drunk' ? 'drunk' : res.fight === 'ambush' ? 'ambush' : 'normal';
    const id = res.fight === 'drunk' ? 'drunk' : res.fight === 'elite' ? foeFor(run, 'elite') : foeFor(run, 'fight');
    out.battle = newBattle(run, id, { kind, ambush: res.fight === 'ambush' });
    out.battle.bonusSilver = res.silver || 0;
    out.battle.prize = art;
  } else {
    if (res.silver) { run.silver += res.silver; out.gain.push(`은자 +${res.silver}`); }
    if (art && learn(run, art)) out.gain.push(`무공 「${ART[art].n}」`);
  }
  return out;
}

// ── 객잔(상점) ──
export function shopStock(run) {
  const cards = cardOffer(run, 4, 0.25).map((id) => ({ id, price: PRICE[rarityOf(id)] + ri(run, 10) }));
  const relics = relicOffer(run, 2).map((id) => ({ id, price: PRICE.relic + ri(run, 30) }));
  const pots = shuffle(run, POTIONS.slice()).slice(0, 2).map((p) => ({ id: p.id, price: p.price }));
  return { cards, relics, pots, removed: false, enchanted: false, rested: false };
}
export function buy(run, stock, kind, i, arg) {
  if (kind === 'card') { const it = stock.cards[i]; if (!it || it.sold || run.silver < it.price) return false; run.silver -= it.price; it.sold = 1; addCard(run, it.id); return true; }
  if (kind === 'relic') { const it = stock.relics[i]; if (!it || it.sold || run.silver < it.price) return false; run.silver -= it.price; it.sold = 1; gainRelic(run, it.id); refresh(run); return true; }
  if (kind === 'pot') { const it = stock.pots[i]; if (!it || it.sold || run.silver < it.price || run.pots.length >= 3) return false; run.silver -= it.price; it.sold = 1; run.pots.push(it.id); return true; }
  if (kind === 'remove') { if (stock.removed || run.silver < run.removeCost || !removeCard(run, arg)) return false; run.silver -= run.removeCost; run.removeCost += PRICE.removeUp; stock.removed = true; return true; }
  if (kind === 'enchant') { if (stock.enchanted || run.silver < PRICE.enchant) return false; const e = enchantCard(run, arg); if (!e) return false; run.silver -= PRICE.enchant; stock.enchanted = e; return e; }
  if (kind === 'rest') { if (stock.rested || run.silver < PRICE.rest) return false; run.silver -= PRICE.rest; run.hp = run.maxhp; stock.rested = true; return true; }
  return false;
}
// 수련터: 쉬거나(체력 30%) 무공 하나를 강화
export function rest(run) { const n = Math.round(run.maxhp * 0.3); run.hp = Math.min(run.maxhp, run.hp + n); return n; }

// ── 봇: 지도·기연·보상까지 혼자 한 판 (테스트용) ──
const VAL = (run, id) => { const a = ART[id]; return (a.s === run.school ? 3 : RARE.includes(id) ? 4 : 0) + (a.pow || 0) / 5 + (a.tag?.evade ? 2 : 0) + (a.cov ? a.cov.length : 0); };
function botCard(run, ids) { if (!ids?.length || run.deck.length > 20) return null; const best = ids.slice().sort((a, b) => VAL(run, b) - VAL(run, a))[0]; return VAL(run, best) >= 4 ? best : null; }
function botUpgrade(run) { const c = run.deck.filter((c) => !c.up).sort((a, b) => VAL(run, b.id) - VAL(run, a.id))[0]; if (c) upgradeCard(run, c.u); }
function botRemove(run) { const c = run.deck.filter((c) => ART[c.id].s === '').sort((a, b) => VAL(run, a.id) - VAL(run, b.id))[0]; if (c) return c.u; return null; }
export function botRun(school, seed, o = {}) {
  const run = newRun(school, seed);
  const log = [];
  let guard = 0;
  const ancient = () => {
    const id = run.ancient[0]; const an = ANCIENTS.find((a) => a.id === id);
    const r = takeGift(run, an.gifts[ri(run, 2)]);
    for (let i = 0; i < (r.todo.upgrade || 0); i++) botUpgrade(run);
    for (let i = 0; i < (r.todo.remove || 0); i++) { const u = botRemove(run); if (u) removeCard(run, u); }
    for (let i = 0; i < (r.todo.enchant || 0); i++) { const c = run.deck.filter((c) => !c.en && enchantable(c).length)[0]; if (c) enchantCard(run, c.u); }
    if (r.todo.rare) { const c = botCard(run, r.todo.rare); if (c) addCard(run, c); }
  };
  const fight = (B) => {
    let n = 0;
    while (!B.over && n++ < 200) {
      if (run.pots.length && B.P.hp < B.P.maxhp * 0.35) usePotion(B, run, 0);
      const res = playTurn(B, run, botMove(B, o.smart ?? 0.9));
      if (res.win === 'A' && res.pid.t === 'ctr') run.stats.counters++;
      if (res.pid.t === 'ult') run.stats.ults++;
      if (res.combo[0]) run.stats.combos++;
    }
    const rew = endBattle(run, B);
    log.push(`${CHAPTERS[run.chapter]?.n || ''} ${B.def.n} ${B.won ? '승' : '패'} ${B.turn}합 hp${run.hp}/${run.maxhp} 덱${run.deck.length}`);
    if (rew.lost) return false;
    if (B.prize) learn(run, B.prize);
    while (run.points > 0) { const k = ['str', 'ins', 'agi', 'nei'].sort((a, b) => run.st[a] - run.st[b])[0]; spendPoint(run, k); }
    const c = botCard(run, rew.cards); if (c) addCard(run, c);
    if (rew.relics) gainRelic(run, rew.relics[0]);
    refresh(run);
    return true;
  };
  ancient();
  while (!run.over && guard++ < 200) {
    const nx = nextNodes(run);
    if (!nx.length) { nextChapter(run); ancient(); continue; }
    const pref = run.hp < run.maxhp * 0.6 ? ['rest', 'shop', 'event', 'master', 'fight', 'elite', 'boss'] : ['elite', 'fight', 'master', 'event', 'rest', 'shop', 'boss'];
    const n = nx.slice().sort((a, b) => pref.indexOf(a.t) - pref.indexOf(b.t))[0];
    const e = enter(run, n.id);
    if (e.battle) { if (!fight(e.battle)) break; if (n.t === 'boss' && !run.over) { nextChapter(run); ancient(); } }
    else if (e.event) { const r = doEvent(run, e.event, 0) || doEvent(run, e.event, e.event.ch.length - 1); if (r?.battle && !fight(r.battle)) break; }
    else if (e.shop) {
      const s = e.shop;
      if (run.hp < run.maxhp * 0.6) buy(run, s, 'rest');
      const u = botRemove(run); if (u) buy(run, s, 'remove', 0, u);
      s.relics.forEach((_, i) => buy(run, s, 'relic', i));
      const best = s.cards.map((c, i) => [i, VAL(run, c.id)]).sort((a, b) => b[1] - a[1])[0]; if (best && best[1] >= 5) buy(run, s, 'card', best[0]);
    }
    else if (e.rest) { if (run.hp < run.maxhp * 0.65) rest(run); else botUpgrade(run); }
    else if (e.master) { const c = botCard(run, e.master); if (c) addCard(run, c); }
  }
  return { run, log };
}
