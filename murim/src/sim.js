// 합(合) — 규칙. 주고받기 전투(공격·수비·반격·운기·절초), 기색 읽기(2d6 판정), 상대 버릇을 읽는 AI, 강호 지도·기연·성장.
// 화면 없이 돌아간다(node 테스트). 상태는 평범한 객체라 JSON으로 저장된다.
import { ART, ARTS, RARE, SCHOOL, FOES, CHAPTERS, EVENTS, REALMS, LINES, TYPES, SHOP, DRUNK } from './data.js?v=mxlgindd';

// ── 난수: 상태를 run.rs에 둔다 ──
export function rnd(o) {
  let t = (o.rs = (o.rs + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (o, n) => Math.floor(rnd(o) * n);
const pickOf = (o, a) => a[ri(o, a.length)];
const d6 = (o) => 1 + ri(o, 6);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28) ? a : b; };
const 이 = (w) => w + josa(w, '이', '가'), 을 = (w) => w + josa(w, '을', '를'), 은 = (w) => w + josa(w, '은', '는'), 와 = (w) => w + josa(w, '과', '와'), 로 = (w) => { const c = w.charCodeAt(w.length - 1), j = (c - 0xac00) % 28; return w + (c >= 0xac00 && j && j !== 8 ? '으로' : '로'); };

export const maxHpOf = (st, bonus = 0) => 50 + st.str * 10 + bonus;
export const maxQiOf = (st, bonus = 0) => 20 + st.nei * 10 + bonus;
const lnText = (ln) => ln.map((l) => LINES[l]).join('·');

// ── 전투원 ──
export function fighter(o) {
  return { n: o.n, look: o.look, w: o.w, st: { ...o.st }, hp: o.hp, maxhp: o.maxhp ?? o.hp, qi: o.qi, maxqi: o.maxqi ?? o.qi,
    mo: o.mo || 0, deck: o.deck.slice(), bleed: [], stun: 0, hist: { atk: 1, def: 1, ctr: 1, qi: 1, ult: 0 }, lh: [1, 1, 1], last: [], side: o.side };
}
export function usable(f, id) {
  const a = ART[id];
  if (!a || f.qi < a.cost) return false;
  if (a.t === 'ult' && f.mo < 100) return false;
  if (f.stun && a.t === 'ctr') return false;
  return true;
}
const powOf = (f, a, k = 1) => Math.round(a.pow * (1 + f.st.str * 0.07) * k);
const gainOf = (f, a) => Math.round(a.gain + f.st.nei * 1.5);
const lnsOf = (a) => a.ln || [];

// ── 한 합 판정 ──
// 둘 다 같은 순간 수를 낸다. X의 결과 rx, Y의 결과 ry: taken 받은 피해, qi 내공 변화, mo 기세 변화, 그 밖의 효과.
const blank = () => ({ taken: 0, qi: 0, mo: 0, bleed: 0, stun: 0, drain: 0, heal: 0, self: 0, lost: false, ok: false, why: '' });
const RANK = { ult: 0, atk: 1, ctr: 2, def: 3, qi: 4 };

export function resolve(A, aId, B, bId, rng) {
  let X = A, x = ART[aId], Y = B, y = ART[bId], swap = false;
  if (RANK[x.t] > RANK[y.t]) { [X, x, Y, y] = [B, ART[bId], A, ART[aId]]; swap = true; }
  const rx = blank(), ry = blank(), out = { fx: [], txt: '', win: 'draw', init: null };
  const hit = (att, art, def, r, k, onHit = true) => {
    const d = powOf(att, art, k);
    r.taken += d;
    if (d > 0 && onHit) {
      const t = art.tag || {};
      if (t.bleed) r.bleed = Math.max(r.bleed, t.bleed);
      if (t.stun) r.stun = 1;
      if (t.drain) r.drain += t.drain;
    }
    return d;
  };
  const N = (f) => f.n, gainX = x.t === 'qi' ? gainOf(X, x) : 0, gainY = y.t === 'qi' ? gainOf(Y, y) : 0;
  const tx = x.t, ty = y.t;
  const covered = (atk, df) => { const l = lnsOf(atk); if (!l.length) return 0; return l.filter((v) => df.cov.includes(v)).length / l.length; };
  let win = 'draw';

  if (tx === 'ult' && ty === 'ult') {
    hit(X, x, Y, ry, 1); hit(Y, y, X, rx, 1); out.fx.push('clash', 'ult');
    out.txt = `${N(X)}의 ${와(x.n)} ${N(Y)}의 ${이(y.n)} 천지를 가르며 맞부딪혔다! 둘 다 피를 토한다.`;
  } else if (tx === 'ult') {
    if (ty === 'def' && y.tag?.evade) {
      ry.mo += 30; win = 'Y'; out.fx.push('ult', 'evade');
      out.txt = `${N(X)}의 ${이(x.n)} 하늘을 덮었으나, ${N(Y)}의 몸은 이미 ${로(y.n)} 그 자리에 없었다!`;
    } else {
      const k = ty === 'qi' ? 1.3 : ty === 'def' ? 1 - y.blk * 0.5 : 1;
      hit(X, x, Y, ry, k); if (ty === 'def') out.fx.push('block'); if (ty === 'qi') ry.lost = true; win = 'X'; out.fx.push('ult', 'hitY');
      out.txt = ty === 'atk' ? `${N(Y)}의 ${은(y.n)} 펼치기도 전에 꺾였다. ${N(X)}의 ${이(x.n)} 모든 것을 휩쓴다!`
        : ty === 'ctr' ? `${N(Y)}의 ${y.n}, 절초 앞에서는 받아칠 틈조차 없다! ${x.n}!`
        : ty === 'def' ? `${N(Y)}의 ${y.n}마저 금이 간다. 막아도 절반은 뚫고 들어오는 절초, ${x.n}!`
        : `운기하던 ${N(Y)}에게 ${N(X)}의 ${이(x.n)} 떨어졌다!`;
    }
  } else if (tx === 'atk' && ty === 'atk') {
    const ix = x.spd * 2 + X.st.agi + (rng ? d6(rng) : 3.5), iy = y.spd * 2 + Y.st.agi + (rng ? d6(rng) : 3.5), diff = ix - iy;
    out.init = swap ? [iy, ix] : [ix, iy];
    if (Math.abs(diff) <= 1) {
      hit(X, x, Y, ry, 1); hit(Y, y, X, rx, 1); out.fx.push('clash', 'hitX', 'hitY');
      out.txt = pickOf(rng || { rs: 1 }, [`${N(X)}의 ${와(x.n)} ${N(Y)}의 ${이(y.n)} 동시에 꽂혔다! 서로 피를 뿌린다.`, `검광이 교차한다. ${N(X)}도 ${N(Y)}도 물러서지 않았다!`]);
    } else {
      const [F, f, rf, S, s, rs] = diff > 0 ? [X, x, rx, Y, y, ry] : [Y, y, ry, X, x, rx];
      hit(F, f, S, rs, 1);
      const late = Math.abs(diff) < 5 ? 0.5 : 0;
      if (late) hit(S, s, F, rf, late);
      win = diff > 0 ? 'X' : 'Y'; out.fx.push('clash', diff > 0 ? 'hitY' : 'hitX');
      if (late) out.fx.push(diff > 0 ? 'hitX' : 'hitY');
      out.txt = late ? `${N(F)}의 ${이(f.n)} 한발 빨랐다! ${N(S)}의 ${은(s.n)} 반쯤 빗나간다.`
        : `${N(F)}의 ${이(f.n)} 번개처럼 먼저 닿았다. ${N(S)}는 선수를 빼앗겨 초식을 거둔다.`;
    }
  } else if (tx === 'atk' && ty === 'ctr') {
    if (covered(x, y) === 1) {
      hit(Y, y, X, rx, 1 + powOf(X, x) / Math.max(1, powOf(Y, y)) * 0.4);
      ry.mo += 10; win = 'Y'; out.fx.push('counter', 'hitX');
      out.txt = pickOf(rng || { rs: 2 }, [`${N(Y)}가 ${N(X)}의 ${을(x.n)} 흘려내더니 ${로(y.n)} 되받아쳤다!`, `읽혔다! ${N(X)}의 ${x.n}, 그 힘이 고스란히 ${N(Y)}의 ${로(y.n)} 돌아온다.`]);
    } else {
      hit(X, x, Y, ry, 1.4); ry.mo -= 10; win = 'X'; out.fx.push('whiff', 'hitY');
      out.txt = `${N(Y)}는 ${로(y.n)} ${lnText(y.cov)}을 노렸으나, ${N(X)}의 ${은(x.n)} ${lnText(lnsOf(x))}으로 파고들었다!`;
    }
  } else if (tx === 'atk' && ty === 'def') {
    if (y.tag?.evade) {
      ry.qi += 4; ry.mo += 12; win = 'Y'; out.fx.push('evade');
      out.txt = `${N(Y)}의 몸이 흐릿해진다. ${N(X)}의 ${이(x.n)} 허공을 갈랐다.`;
    } else {
      const f = covered(x, y);
      if (f === 0) {
        hit(X, x, Y, ry, 1.25); win = 'X'; out.fx.push('hitY', 'open');
        out.txt = `${N(Y)}는 ${로(y.n)} ${lnText(y.cov)}을 굳혔으나, ${N(X)}의 ${은(x.n)} ${lnText(lnsOf(x))}을 파고들었다!`;
      } else {
        let eff = y.blk * f; if (x.tag?.brk) eff *= 0.5;
        hit(X, x, Y, ry, 1 - eff); ry.qi += 6; out.fx.push('block');
        if (f === 1 && !x.tag?.brk) { win = 'Y'; out.txt = `${N(Y)}의 ${이(y.n)} ${N(X)}의 ${을(x.n)} 막아냈다. 손목이 저릿하다.`; }
        else { win = 'X'; out.fx.push('hitY'); out.txt = x.tag?.brk ? `${N(X)}의 ${이(x.n)} ${N(Y)}의 ${을(y.n)} 짓눌러 부순다!` : `${N(Y)}의 ${이(y.n)} 반만 막았다. ${x.n}의 한 갈래가 몸을 스친다!`; }
      }
    }
  } else if (tx === 'atk' && ty === 'qi') {
    hit(X, x, Y, ry, 1.4); ry.lost = true; win = 'X'; out.fx.push('hitY', 'scatter');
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
  // 운기: 맞지 않았으면 모은다
  if (x.t === 'qi' && !rx.lost) { rx.qi += gainX; if (x.tag?.heal) rx.heal += x.tag.heal; }
  if (y.t === 'qi' && !ry.lost) { ry.qi += gainY; if (y.tag?.heal) ry.heal += y.tag.heal; }
  if (x.tag?.self) rx.self += x.tag.self;
  if (y.tag?.self) ry.self += y.tag.self;
  // 기세: 이긴 쪽 +25, 맞은 쪽 +5
  if (win === 'X') { rx.mo += 25; rx.ok = true; } else if (win === 'Y') { ry.mo += 25; ry.ok = true; } else { rx.mo += 8; ry.mo += 8; }
  if (rx.taken > 0) rx.mo += 5; if (ry.taken > 0) ry.mo += 5;
  out.win = win === 'draw' ? 'draw' : (win === 'X') !== swap ? 'A' : 'B';
  out.ra = swap ? ry : rx; out.rb = swap ? rx : ry;
  return out;
}

// 결과를 전투원에게 반영
function apply(f, art, r, other, ro) {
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
  if (ro.drain) other.qi = clamp(other.qi + ro.drain, 0, other.maxqi);
}

// ── AI: 상대가 낼 법한 수의 분포를 버릇(hist)으로 추정하고, 그 분포에 대해 기대 이득이 큰 수를 고른다 ──
function oppDist(me, opp, smart, read) {
  const arts = opp.deck.filter((id) => usable(opp, id));
  if (!arts.length) return [['jo', 1]];
  const tot = Object.values(opp.hist).reduce((s, v) => s + v, 0) || 1;
  const byT = {}; for (const id of arts) (byT[ART[id].t] ||= []).push(id);
  const out = [];
  for (const id of arts) {
    const t = ART[id].t;
    let w = (smart * (opp.hist[t] || 0.2) / tot + (1 - smart) / Object.keys(byT).length) / byT[t].length;
    if (t === 'atk' && smart > 0.3) { const lt = opp.lh[0] + opp.lh[1] + opp.lh[2]; w *= 0.4 + 1.8 * smart * ART[id].ln.reduce((s, l) => s + opp.lh[l] / lt, 0) / ART[id].ln.length * 1.5; }
    if (read && read.level >= 1 && !read.lie) {
      if (t !== read.type) w *= 0.02;
      else if (read.level >= 2 && read.lines && t === 'atk') { const l = ART[id].tag?.feint ? [ART[id].fake] : ART[id].ln; if (l.join() !== read.lines.join()) w *= 0.1; }
    }
    if (t === 'ult') w = 3; // 절초가 차 있으면 늘 경계
    out.push([id, w]);
  }
  return out;
}
const valueOf = (r, me) => (r.rb.taken - r.ra.taken - r.ra.self) + (r.ra.qi - r.rb.qi) * 0.25 + (r.ra.mo - r.rb.mo) * 0.12 + (r.ra.bleed ? -4 : 0) + (r.rb.bleed ? 4 : 0) - (r.ra.lost ? 2 : 0);

export function choose(me, opp, o = {}, rng) {
  const smart = o.smart ?? 0.5, ai = o.ai || { atk: 3, def: 2, ctr: 2, qi: 2 };
  const mine = me.deck.filter((id) => usable(me, id));
  const dist = oppDist(me, opp, smart, o.read);
  const W = dist.reduce((s, d) => s + d[1], 0);
  const sc = mine.map((id) => {
    let v = 0;
    for (const [oid, w] of dist) v += valueOf(resolve(me, id, opp, oid, null), me) * w / W;
    const a = ART[id];
    v -= a.cost * 0.12;
    if (a.t === 'qi' && me.qi < me.maxqi * 0.35) v += 3;
    if (a.t === 'qi' && me.qi >= me.maxqi - 4) v -= 6;
    // 상대 체력을 끝낼 수 있으면 공격 가산
    if ((a.t === 'atk' || a.t === 'ult') && powOf(me, a) >= opp.hp) v += 4;
    return v;
  });
  const temp = 0.12 + smart * 0.55;
  const lg = mine.map((id, i) => sc[i] * temp + Math.log((ai[ART[id].t] ?? 2) + 0.4) + (ART[id].t === 'ult' ? 2 : 0));
  // 같은 수를 너무 자주 내면 읽힌다: 직전 수와 같으면 살짝 깎는다
  const m = Math.max(...lg), ex = lg.map((l, i) => Math.exp(l - m) * (me.last.at(-1) === ART[mine[i]].t ? 0.75 : 1));
  if (o.greedy) return mine[ex.indexOf(Math.max(...ex))];
  let r = (rng ? rnd(rng) : Math.random()) * ex.reduce((s, v) => s + v, 0);
  for (let i = 0; i < mine.length; i++) { r -= ex[i]; if (r <= 0) return mine[i]; }
  return mine[mine.length - 1];
}

// ── 기색 읽기: 2d6 + 안력 ≥ 6 + 은형×2 이면 종류, +3 넘기면 선까지 ──
export function readTell(P, E, id, foe, rng) {
  const a = ART[id];
  const dice = [d6(rng), d6(rng)], dc = 6 + (foe.hide || 0) * 2, total = dice[0] + dice[1] + P.st.ins;
  let level = total >= dc + 3 ? 2 : total >= dc ? 1 : 0, lie = false;
  if (E.stun) level = 2;
  let type = a.t, lines = null;
  if (dice[0] + dice[1] === 2 && (foe.hide || 0) >= 2 && !E.stun) { // 뱀눈: 노련한 적이 거짓 기색을 흘린다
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

// ── 전투 ──
export function playerFighter(run) {
  const sc = SCHOOL[run.school];
  return fighter({ n: run.name, look: sc.look, w: sc.w, st: run.st, hp: run.hp, maxhp: run.maxhp, qi: Math.round(run.maxqi * 0.5), maxqi: run.maxqi,
    deck: ['jo', ...run.deck, sc.ult], side: 'P' });
}
export function foeFighter(def, run) {
  const sc = 1 + (run.heat || 0) * 0.1;
  const f = fighter({ n: def.n, look: def.look, w: def.w, st: def.st, hp: Math.round(def.hp * sc), qi: Math.round(def.qi * 0.5), maxqi: def.qi, deck: def.deck.includes('jo') ? def.deck : ['jo', ...def.deck], side: 'E' });
  return f;
}
export function newBattle(run, foeId, opt = {}) {
  const def = foeId === 'drunk' ? DRUNK : FOES[foeId];
  const B = { foeId, def, P: playerFighter(run), E: foeFighter(def, run), turn: 0, log: [], over: false, won: false, kind: opt.kind || 'fight', phase: 1, events: [] };
  if (opt.ambush) { B.E.mo = 50; B.P.qi = 0; B.log.push('기습이다! 내공을 끌어올릴 틈도 없었다.'); }
  B.log.push(`${def.title ? def.title + ' ' : ''}${def.n}: "${def.say[0]}"`);
  startTurn(B, run);
  return B;
}
export function startTurn(B, run) {
  B.turn++;
  B.emove = choose(B.E, B.P, { smart: B.def.smart, ai: B.def.ai }, run);
  B.tell = readTell(B.P, B.E, B.emove, B.def, run);
}
// 한 합을 치른다. 반환: 화면 연출용 결과
export function playTurn(B, run, pid) {
  if (B.over || !usable(B.P, pid)) return null;
  const eid = B.emove, P = B.P, E = B.E;
  const r = resolve(P, pid, E, eid, run);
  apply(P, ART[pid], r.ra, E, r.rb); apply(E, ART[eid], r.rb, P, r.ra);
  const res = { pid, eid, ...r, tick: [] };
  B.log.push(r.txt);
  // 출혈
  for (const f of [P, E]) {
    let d = 0; for (const b of f.bleed) { d += b.d; b.n--; }
    f.bleed = f.bleed.filter((b) => b.n > 0);
    if (d) { f.hp -= d; res.tick.push([f.side, d]); }
  }
  // 천마 2단계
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
  return choose(B.P, B.E, { smart, read: B.tell, ai: { atk: 3, def: 2, ctr: 2, qi: 2 }, greedy: false }, { rs: B.turn * 7919 + B.P.hp * 31 + B.E.hp });
}

// ── 한 판(강호행) ──
export function newRun(school, seed = 1) {
  const sc = SCHOOL[school];
  const st = { ...sc.stats };
  const run = { v: 1, seed, rs: seed | 0, school, name: sc.who, st, hpBonus: 0, qiBonus: 0, xp: 0, realm: 0, points: 0,
    silver: 20, arts: sc.deck.slice(), deck: sc.deck.slice(), chapter: 0, map: null, at: null, over: false, won: false,
    stats: { fights: 0, turns: 0, counters: 0, ults: 0, reads: 0 }, heat: 0 };
  run.maxhp = maxHpOf(st); run.maxqi = maxQiOf(st); run.hp = run.maxhp;
  run.map = genMap(run);
  return run;
}
export function refresh(run) {
  const ohp = run.maxhp;
  run.maxhp = maxHpOf(run.st, run.hpBonus); run.maxqi = maxQiOf(run.st, run.qiBonus);
  if (run.maxhp > ohp) run.hp += run.maxhp - ohp;
  run.hp = Math.min(run.hp, run.maxhp);
}
export const slotsOf = (run) => REALMS[run.realm].slots;

// 지도: 6줄 × 3칸, 이웃 칸으로만 이어진다. 마지막은 숙적 하나.
export function genMap(run) {
  const rows = [];
  const W = { fight: 40, event: 30, elite: 11, inn: 11, master: 8 };
  const roll = () => { let r = rnd(run) * 100; for (const [k, w] of Object.entries(W)) { r -= w; if (r <= 0) return k; } return 'fight'; };
  for (let r = 0; r < 6; r++) {
    const row = [];
    for (let c = 0; c < 3; c++) {
      let t = r === 0 ? (c === 1 ? 'event' : 'fight') : roll();
      if (r === 0 && t === 'elite') t = 'fight';
      row.push({ id: `${r}-${c}`, r, c, t, done: false });
    }
    if (r === 3 && !row.some((n) => n.t === 'inn')) row[ri(run, 3)].t = 'inn';
    if (r === 5) { const k = ri(run, 3); row.forEach((n, i) => { if (n.t === 'inn' && i !== k) n.t = 'event'; }); row[k].t = 'inn'; if (!row.some((n) => n.t === 'master')) row[(k + 1) % 3].t = 'master'; }
    if (r === 2 && !row.some((n) => n.t === 'elite')) row[ri(run, 3)].t = 'elite';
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
  // 장 안에서 앞쪽은 약한 적
  const row = run.at ? nodeById(run, run.at).r : 0;
  const pool = row < 2 ? ch.foes.slice(0, Math.max(1, ch.foes.length - 1)) : ch.foes;
  return pickOf(run, pool);
}

// 노드에 들어간다 → 화면이 처리할 것: { battle } | { event } | { inn } | { master }
export function enter(run, id) {
  const n = nodeById(run, id);
  if (!nextNodes(run).includes(n)) return null;
  run.at = id; n.done = true;
  if (n.t === 'fight' || n.t === 'elite' || n.t === 'boss') return { battle: newBattle(run, foeFor(run, n.t), { kind: n.t }) };
  if (n.t === 'event') {
    run.seen ||= [];
    const pool = EVENTS.filter((e) => !run.seen.includes(e.id));
    const ev = pickOf(run, pool.length ? pool : EVENTS); run.seen.push(ev.id);
    return { event: ev };
  }
  if (n.t === 'inn') return { inn: true };
  if (n.t === 'master') return { master: masterOffer(run) };
  return null;
}

// 무공 익히기
export function learn(run, id) {
  if (!ART[id] || run.arts.includes(id)) return false;
  run.arts.push(id);
  if (run.deck.length < slotsOf(run)) run.deck.push(id);
  return true;
}
export function toggleEquip(run, id) {
  const i = run.deck.indexOf(id);
  if (i >= 0) { if (run.deck.length > 3) run.deck.splice(i, 1); return; }
  if (run.arts.includes(id) && run.deck.length < slotsOf(run)) run.deck.push(id);
}
function unlearned(run, pool) { return pool.filter((id) => !run.arts.includes(id)); }
export function artOffer(run, n = 3, rareOnly = false) {
  const sc = SCHOOL[run.school];
  let pool = rareOnly ? unlearned(run, RARE) : [...unlearned(run, sc.learn), ...unlearned(run, sc.learn), ...unlearned(run, RARE)];
  const out = [];
  while (out.length < n && pool.length) { const id = pickOf(run, pool); out.push(id); pool = pool.filter((x) => x !== id); }
  return out;
}
export function masterOffer(run) { return artOffer(run, 3); }

// 경험치·경지
export function gainXp(run, xp) {
  run.xp += xp; let up = 0;
  while (run.realm < REALMS.length - 1 && run.xp >= REALMS[run.realm + 1].xp) { run.realm++; run.points += 2; up++; }
  return up;
}
export function addStat(run, k, n = 1) { run.st[k] += n; refresh(run); }
export function spendPoint(run, k) { if (run.points <= 0) return false; run.points--; addStat(run, k); return true; }

// 전투가 끝난 뒤
export function endBattle(run, B) {
  run.stats.fights++; run.stats.turns += B.turn;
  run.hp = Math.max(0, Math.min(run.maxhp, B.P.hp));
  if (!B.won) { run.over = true; run.won = false; return { lost: true }; }
  const kind = B.kind;
  const base = { fight: [14, 12], elite: [36, 30], boss: [60, 60], ambush: [14, 12], normal: [14, 12], drunk: [25, 8] }[kind] || [14, 12];
  const silver = base[0] + ri(run, 8), xp = base[1] + run.chapter * 4;
  run.silver += silver + (B.bonusSilver || 0);
  const up = gainXp(run, xp);
  const rew = { silver: silver + (B.bonusSilver || 0), xp, up, offer: null, kind };
  if (kind === 'boss') {
    run.hp = Math.min(run.maxhp, run.hp + Math.round(run.maxhp * 0.5));
    run.points++;
    rew.offer = artOffer(run, 3);
    if (run.chapter >= CHAPTERS.length - 1) { run.over = true; run.won = true; rew.win = true; }
  } else if (kind === 'elite') rew.offer = artOffer(run, 3, false);
  else rew.choice = rewardChoice(run);
  return rew;
}
// 보통 결투 뒤: 셋 중 하나 (무공·능력치·회복)
export function rewardChoice(run) {
  const out = [];
  const a = artOffer(run, 1)[0];
  if (a && rnd(run) < 0.55) out.push({ k: 'art', id: a });
  const sk = pickOf(run, ['str', 'agi', 'ins', 'nei']);
  if (rnd(run) < 0.35) out.push({ k: 'stat', st: sk });
  out.push({ k: 'heal', n: 22 });
  out.push({ k: 'silver', n: 20 });
  return out.slice(0, 3);
}
export function takeReward(run, c) {
  if (c.k === 'art') learn(run, c.id);
  else if (c.k === 'stat') addStat(run, c.st);
  else if (c.k === 'heal') run.hp = Math.min(run.maxhp, run.hp + c.n);
  else if (c.k === 'silver') run.silver += c.n;
}
export function nextChapter(run) {
  run.chapter++; run.at = null; run.map = genMap(run);
  run.hp = Math.min(run.maxhp, run.hp + Math.round(run.maxhp * 0.3)); // 장 사이: 상처를 추스른다
}

// 기연: 고른 선택지를 굴린다 → { roll, ok, res, fight? }
export function doEvent(run, ev, i) {
  const c = ev.ch[i];
  if (c.cost && run.silver < c.cost) return null;
  if (c.cost) run.silver -= c.cost;
  let roll = null, ok = true;
  if (c.chk) {
    const dice = [d6(run), d6(run)], total = dice[0] + dice[1] + run.st[c.chk.st];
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
  if (res.art) {
    art = res.art === 'rare' ? artOffer(run, 1, true)[0] : res.art === 'school' ? artOffer(run, 1)[0] : (!run.arts.includes(res.art) ? res.art : res.alt);
  }
  if (res.fight) {
    const kind = res.fight === 'elite' ? 'elite' : res.fight === 'drunk' ? 'drunk' : res.fight === 'ambush' ? 'ambush' : 'normal';
    const id = res.fight === 'drunk' ? 'drunk' : res.fight === 'elite' ? foeFor(run, 'elite') : foeFor(run, 'fight');
    out.battle = newBattle(run, id, { kind, ambush: res.fight === 'ambush' });
    out.battle.bonusSilver = res.silver || 0;
    out.battle.prize = art; // 이기면 익힌다
  } else {
    if (res.silver) { run.silver += res.silver; out.gain.push(`은자 +${res.silver}`); }
    if (art && learn(run, art)) out.gain.push(`무공 「${ART[art].n}」`);
  }
  return out;
}

// 객잔
export function buy(run, id) {
  const it = SHOP.find((s) => s.id === id);
  if (!it || run.silver < it.price) return null;
  run.silver -= it.price;
  if (id === 'rest') run.hp = run.maxhp;
  if (id === 'salve') run.hp = Math.min(run.maxhp, run.hp + 30);
  if (id === 'pill') { run.hpBonus += 10; refresh(run); }
  if (id === 'book') return { offer: artOffer(run, 3) };
  return {};
}

// ── 봇: 지도·기연·보상까지 혼자 한 판 (테스트용) ──
export function botRun(school, seed, o = {}) {
  const run = newRun(school, seed);
  const log = [];
  let guard = 0;
  const fight = (B) => {
    let n = 0;
    while (!B.over && n++ < 200) { const res = playTurn(B, run, botMove(B, o.smart ?? 0.9)); if (res?.ra && res.win === 'A' && ART[res.pid].t === 'ctr') run.stats.counters++; if (ART[res.pid].t === 'ult') run.stats.ults++; }
    const rew = endBattle(run, B);
    log.push(`${CHAPTERS[run.chapter]?.n || ''} ${B.def.n} ${B.won ? '승' : '패'} ${B.turn}합 hp${run.hp}/${run.maxhp}`);
    if (rew.lost) return false;
    if (B.prize) learn(run, B.prize);
    while (run.points > 0) { const k = ['str', 'ins', 'agi', 'nei'].sort((a, b) => run.st[a] - run.st[b])[0]; spendPoint(run, k); }
    if (rew.offer?.length) learn(run, rew.offer[0]);
    if (rew.choice) takeReward(run, run.hp < run.maxhp * 0.5 ? rew.choice.find((c) => c.k === 'heal') : rew.choice[0]);
    if (rew.win) return true;
    return true;
  };
  while (!run.over && guard++ < 200) {
    const nx = nextNodes(run);
    if (!nx.length) { nextChapter(run); continue; }
    const pref = run.hp < run.maxhp * 0.75 ? ['inn', 'event', 'master', 'fight', 'elite', 'boss'] : ['master', 'elite', 'fight', 'event', 'inn', 'boss'];
    const n = nx.slice().sort((a, b) => pref.indexOf(a.t) - pref.indexOf(b.t))[0];
    const e = enter(run, n.id);
    if (e.battle) { if (!fight(e.battle)) break; if (n.t === 'boss' && !run.over) nextChapter(run); }
    else if (e.event) { const r = doEvent(run, e.event, 0) || doEvent(run, e.event, e.event.ch.length - 1); if (r?.battle && !fight(r.battle)) break; }
    else if (e.inn) { if (run.hp < run.maxhp * 0.8) buy(run, 'rest'); while (run.silver >= 45 + 30 && buy(run, 'pill')); const b = run.silver >= 55 && buy(run, 'book'); if (b?.offer?.length) learn(run, b.offer[0]); }
    else if (e.master) { if (e.master.length) learn(run, e.master[0]); }
  }
  return { run, log };
}
