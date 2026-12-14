// 합(合) 점검: 주고받기 상성, 기색(허초), 상대 버릇 읽기, 세 문파 봇이 강호행을 끝까지 가는지.
import { resolve, fighter, readTell, choose, botRun, newRun, newBattle, playTurn, botMove, usable, options, comboFor, withCombo, cardArt, upgradeArt, addCard, shopStock, buy, takeGift, endBattle, modsOf } from '../murim/src/sim.js';
import { ART, ARTS, FOES, SCHOOLS, EVENTS, COMBOS, RELICS, ANCIENTS, ENCH } from '../murim/src/data.js';

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('✗', m); } else console.log('✓', m); };
const F = (o = {}) => fighter({ n: o.n || '갑', look: 'hwa', w: 'sword', st: { str: 3, agi: 3, ins: 3, nei: 3 }, hp: 100, qi: 50, deck: ['jo'], ...o });
const A = F({ n: '갑' }), B = F({ n: '을' });

// 상성
let r = resolve(A, 'jjireum', B, 'heulgi', null);
ok(r.win === 'B' && r.ra.taken > 0 && r.rb.taken === 0, '중단 공격 vs 중단 반격 → 반격이 이기고 공격자가 맞는다');
r = resolve(A, 'ssul', B, 'heulgi', null);
ok(r.win === 'A' && r.rb.taken > 0, '하단 공격 vs 중단 반격 → 헛친 반격, 1.4배로 맞는다');
r = resolve(A, 'jjireum', B, 'makgi', null);
ok(r.win === 'B' && r.rb.taken > 0 && r.rb.taken < 6 && r.rb.qi === 6, '막은 선 공격 → 수비 승, 피해 줄고 내공 +6');
r = resolve(A, 'ssul', B, 'makgi', null);
ok(r.win === 'A' && r.rb.taken > resolve(A, 'ssul', B, 'jo', null).rb.taken * 0.8, '막지 않은 선(하단) → 수비가 뚫린다');
r = resolve(A, 'jjireum', B, 'jo', null);
ok(r.win === 'A' && r.rb.lost && r.rb.qi === 0, '운기 중 맞으면 모은 기가 흩어진다');
r = resolve(A, 'heulgi', B, 'jo', null);
ok(r.win === 'B' && r.rb.qi > 0 && r.ra.mo < 0, '반격 vs 운기 → 헛손질, 운기 쪽이 내공을 모은다');
r = resolve(A, 'isipsa', B, 'makgi', null);
ok(r.win === 'B', '연격(상·중) vs 상·중 수비 → 다 막는다');
r = resolve(A, 'isipsa', B, 'cheolpo', null);
ok(r.win === 'A' && r.rb.taken > 0, '연격(상·중) vs 중·하 수비 → 반만 막는다');
r = resolve(A, 'geumgang', B, 'geumjong', null);
ok(r.win === 'A' && r.rb.taken > 0, '파쇄는 수비를 반쯤 뚫는다');
const U = F({ mo: 100 });
r = resolve(U, 'hwa_ult', B, 'amhyang', null);
ok(r.win === 'B' && r.rb.taken === 0, '절초 vs 회피 → 빗나간다');
r = resolve(U, 'hwa_ult', B, 'geumjong', null);
const full = resolve(U, 'hwa_ult', B, 'heulgi', null).rb.taken;
ok(r.win === 'A' && r.rb.taken < full && r.rb.taken > full * 0.5, '절초 vs 수비 → 절반쯤만 막는다');
// 공격끼리: 빠르기 차가 크면 느린 쪽은 못 친다
const fast = F({ st: { str: 3, agi: 8, ins: 3, nei: 3 } }), slow = F({ st: { str: 3, agi: 0, ins: 3, nei: 3 } });
r = resolve(fast, 'ilyang', slow, 'dokki', { rs: 1 });
ok(r.win === 'A' && r.ra.taken === 0, '일양지(빠르기 5) vs 도끼(빠르기 1) → 선수를 빼앗는다');
// 모든 초식 쌍이 예외 없이 판정된다
let pairs = 0;
const M = F({ mo: 100, qi: 99 });
for (const a of ARTS) for (const b of ARTS) { const o = resolve(M, a.id, M, b.id, { rs: 3 }); if (!o.txt) throw new Error(a.id + ' vs ' + b.id); pairs++; }
ok(pairs === ARTS.length ** 2, `초식 ${ARTS.length}개, ${pairs}쌍 판정 문장 있음`);

// 기색: 허초는 거짓 선을 보인다
const sharp = F({ st: { str: 3, agi: 3, ins: 7, nei: 3 } });
let t = readTell(sharp, B, 'mangae', { hide: 0 }, { rs: 5 });
ok(t.level === 2 && t.lines[0] === 0, '매화만개(하단 공격)는 기색에 상단으로 보인다');
t = readTell(F({ st: { str: 3, agi: 3, ins: 9, nei: 3 } }), B, 'mangae', { hide: 0 }, { rs: 5 });
ok(t.lines[0] === 2, '안력 8 이상이면 허초를 꿰뚫어 진짜 선(하단)이 보인다');
const seer = F({ st: { str: 3, agi: 3, ins: 0, nei: 3 } });
let miss = 0; for (let i = 0; i < 200; i++) if (readTell(seer, B, 'jjireum', { hide: 3 }, { rs: i * 17 }).level === 0) miss++;
ok(miss > 150, `안력 0 vs 은형 3: 기색을 거의 못 읽는다 (${miss}/200)`);

// 버릇 읽기: 중단만 찌르는 상대에겐 중단 반격이 늘어난다
const foe = F({ n: '적', deck: ['jo', 'jjireum', 'makgi', 'heulgi', 'ssul'] });
const habit = F({ n: '나', deck: ['jo', 'jjireum', 'ssul', 'makgi', 'heulgi'] });
const cnt = () => { let n = 0; for (let i = 0; i < 400; i++) if (choose(foe, habit, { smart: 0.9, ai: { atk: 3, def: 2, ctr: 2, qi: 2 } }, { rs: i * 31 + 7 }).id === 'heulgi') n++; return n; };
const before = cnt();
for (let i = 0; i < 8; i++) { habit.hist.atk += 1; habit.lh[1] += 1; habit.last.push('atk'); }
const after = cnt();
ok(after > before * 1.3 || (before === 0 && after > 40), `중단 찌르기 버릇을 읽고 흘려내기가 늘어난다 (${before} → ${after} / 400)`);

// 데이터: 적 덱·기연
for (const [id, f] of Object.entries(FOES)) for (const a of f.deck) if (!ART[a]) { fail++; console.log('✗ 없는 초식', id, a); }
ok(EVENTS.every((e) => e.ch.every((c) => c.ok)), `기연 ${EVENTS.length}개 선택지 결과 있음`);

// 세 문파 봇이 강호행을 끝까지
const N = +(process.argv[2] || 30);
for (const s of SCHOOLS) {
  let w = 0, turns = 0, fights = 0;
  for (let i = 1; i <= N; i++) { const { run } = botRun(s.id, i * 101); if (run.won) w++; turns += run.stats.turns; fights += run.stats.fights; }
  const avg = turns / fights;
  ok(w >= N * 0.25, `${s.n} 봇 ${N}판 중 ${w}판 천마를 꺾음 (평균 ${avg.toFixed(1)}합/결투)`);
  ok(avg > 3 && avg < 12, `${s.n} 결투 길이 적당함`);
}
// 아무렇게나 두면 진다: 고수에게는 수 읽기가 필요하다
let rw = 0, bw = 0;
for (let i = 0; i < 100; i++) {
  for (const mode of ['rand', 'bot']) {
    const run = newRun('hwa', i * 7 + 1); const Bt = newBattle(run, 'magwang'); let n = 0;
    while (!Bt.over && n++ < 100) { const u = options(Bt).map((o) => o.art).filter((a) => usable(Bt.P, a)); playTurn(Bt, run, mode === 'bot' ? botMove(Bt) : u[(i * 13 + n * 7) % u.length].key); }
    if (Bt.won) mode === 'bot' ? bw++ : rw++;
  }
}
ok(bw > rw + 25, `흑풍채주 상대 — 읽고 두면 ${bw}%, 아무렇게나 두면 ${rw}%`);

// ── 덱빌딩·연환 ──
{
  const run = newRun('hwa', 99);
  ok(run.deck.length === 9 && run.deck.every((c) => c.u && ART[c.id]), '시작 덱 9장, 카드마다 고유 번호');
  const Bt = newBattle(run, 'jol');
  ok(Bt.hand.length === 5, '손패 5장');
  const opts = options(Bt).map((o) => o.art.key);
  ok(opts.includes('jo') && opts.includes('ult'), '운기조식·절초는 늘 고를 수 있다');
  const total = () => Bt.draw.length + Bt.disc.length + Bt.hand.length;
  let n = 0; while (!Bt.over && n++ < 30) playTurn(Bt, run, botMove(Bt));
  ok(total() === 9, `카드는 뽑을·버린·손패 더미를 돌며 사라지지 않는다 (${total()}장)`);
  run.relics.push('seochal');
  ok(newBattle(run, 'jol').hand.length === 6, '사부의 서찰: 손패 6장');
  const up = upgradeArt(ART.nakmae);
  ok(up.pow > ART.nakmae.pow && up.cost < ART.nakmae.cost && up.n.endsWith('+'), '강화: 위력↑ 내공↓');
  const c = addCard(run, 'jjireum', 0, 'ye');
  ok(cardArt(c).pow === ART.jjireum.pow + 3, '각인 「예」: 위력 +3');
}
{
  const f = F({ n: '연', school: 'hwa' });
  f.seq = [{ t: 'def', id: 'makgi' }, { t: 'ctr', id: 'heulgi' }];
  ok(comboFor(f, 'jjireum')?.id === 'hubal', '수비 → 반격 → 공격 = 후발제인');
  ok(withCombo(f, 'jjireum').mul === 1.6, '후발제인: 위력 ×1.6');
  f.seq = [{ t: 'atk', id: 'nakmae' }];
  ok(comboFor(f, 'mangae')?.id === 'maehwa', '화산파: 낙매 → 매화만개 = 매화이절');
  const g = F({ n: '타', school: 'so' }); g.seq = [{ t: 'atk', id: 'nakmae' }];
  ok(comboFor(g, 'mangae')?.id !== 'maehwa', '다른 문파는 매화이절을 못 쓴다');
  // 연환 수: 이기면 오르고 피해가 커진다
  const X = F({ n: 'X' }), Y = F({ n: 'Y' });
  const base = resolve(X, 'jjireum', Y, 'jo', null).rb.taken; X.chain = 5;
  const more = resolve(X, 'jjireum', Y, 'jo', null).rb.taken;
  ok(more > base * 1.3, `연환 5: 피해 ${base} → ${more}`);
  ok(COMBOS.every((c) => c.seq.every((t) => ['atk', 'def', 'ctr', 'qi', 'feint'].includes(t) || ART[t])), `연환초식 ${COMBOS.length}개 모두 있는 초식으로 이어진다`);
}
{
  const run = newRun('so', 5); run.silver = 999;
  const st = shopStock(run);
  ok(st.cards.length === 4 && st.relics.length === 2 && st.pots.length === 2, '객잔: 무공 4 · 법보 2 · 단약 2');
  ok(buy(run, st, 'relic', 0) && run.relics.length === 1, '법보를 산다');
  const n0 = run.deck.length; ok(buy(run, st, 'remove', 0, run.deck[0].u) && run.deck.length === n0 - 1, '무공 하나 잊기');
  for (const a of ANCIENTS) for (const gft of a.gifts) { const r2 = newRun('gae', 7); takeGift(r2, gft); }
  ok(true, `기인 ${ANCIENTS.length}명 선물 ${ANCIENTS.length * 2}개 오류 없음`);
  ok(Object.keys(modsOf({ relics: RELICS.map((r) => r.id) })).length > 10, `법보 ${RELICS.length}개 효과 모음`);
}

console.log(fail ? `\n${fail}개 실패` : '\n모두 통과');
process.exit(fail ? 1 : 0);
