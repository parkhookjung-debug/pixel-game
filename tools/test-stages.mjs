// node tools/test-stages.mjs — 이야기 모드의 길: 문 고르기·방 보상·상점·갈림길·시간의 문·비급·땅의 기믹
import { createSim, STAGES, DOORS } from '../src/sim.js';
import { RELICS } from '../src/data.js';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
function mk(wallet = 1000) {
  const ev = []; let bank = wallet;
  const g = createSim({ dress(e) { e.ramp = [0, 0, 0, 0, 0]; }, event(n, d) { ev.push([n, d]); }, wallet: () => bank, spend: (n) => { bank -= n; } });
  g.ev = ev; g.bank = () => bank; g.last = (n) => [...ev].reverse().find((x) => x[0] === n)?.[1];
  g.run = (sec, I = {}) => { for (let i = 0; i < sec * 60 && g.state === 'play'; i++) { const p = g.player; p.hp = Math.max(p.hp, 50); const e = g.nearest(p.x, p.y); g.update(1 / 60, { skill: [], aim: e ? [e.x, e.y] : null, attackHeld: true, attackPressed: i % 4 === 0, ...I }); } };
  return g;
}
const firstSkill = (g) => { const o = g.last('offer'); g.choose(o.cards[0]); };
// 시작 → 첫 전투 방 → 문 고르기
{ const g = mk(); g.startRun(); g.run(1); firstSkill(g); g.run(30);
  const c = g.last('choice'); ok(g.phase !== 'intro' && c?.kind === 'door' && c.options.length >= 2 && c.options.every((o) => DOORS[o.key]), `1장 첫 방을 버티면 문 ${c?.options.map((o) => o.name).join(' / ')}`);
  ok(!c.options.some((o) => o.key === 'shop' || o.key === 'cursed'), '1장 첫 고르기에는 상점·저주가 없다'); }
// 문마다 보상
function door(key, setup) {
  const g = mk(); g.startRun(); g.run(1); firstSkill(g); g.run(30); setup?.(g);
  const c = g.last('choice'); c.options[0] = { key, name: key }; g.pickChoice(0); return g;
}
{ const g = door('skill'); g.run(30); ok(g.state === 'pick' && g.last('offer'), '검술의 문: 정리하면 스킬 보상'); }
{ const g = door('souls'); const s0 = g.runSouls; g.run(30); ok(g.runSouls - s0 >= 12, `검혼의 문: 검혼 +${g.runSouls - s0}`); }
{ const g = door('relic'); g.run(30); const c = g.last('choice'); ok(c.kind === 'relic' && c.options.length === 3, '비급의 문: 비급 셋 중 하나'); g.pickChoice(0); ok(g.relics.size === 1, `비급을 얻는다 (${[...g.relics]})`); }
{ const g = door('cursed'); g.run(25); const el = g.ev.filter(([n]) => n === 'eliteKill').length; const c = g.last('choice'); ok(c.kind === 'relic', `저주의 문: 비급 (방에서 정예 처치 ${el})`); g.pickChoice(0); ok(g.state === 'pick' && g.last('offer'), '저주의 문: 이어서 스킬 보상'); }
{ const g = door('trial'); g.run(30); const c = g.last('banner'); ok(/시련 (성공|실패)/.test(c.title), `시련의 문: ${c.title} ${c.sub}`); }
{ const g = door('rest', (q) => { q.player.hp = 30; }); g.run(2); ok(g.player.hp >= 70 && g.last('choice').kind === 'door', `쉼터: 체력 30 → ${Math.round(g.player.hp)}, 다음 문으로`); }
{ const g = door('shop'); g.run(1); let c = g.last('choice'); const b0 = g.bank(), heal = c.options.findIndex((o) => o.key === 'heal'); g.player.hp = 20; g.pickChoice(heal);
  c = g.last('choice'); ok(c.kind === 'shop' && g.bank() < b0 && g.player.hp > 60 && !c.options.some((o) => o.key === 'heal'), `상점: 회복을 사면 검혼 ${b0} → ${g.bank()}, 진열에서 빠진다`);
  g.pickChoice(c.options.findIndex((o) => o.key === 'leave')); g.run(1); ok(g.last('choice').kind === 'door' || g.phase === 'room', '상점: 나가면 다음으로'); }
{ const g = mk(0); g.startRun(); g.run(1); firstSkill(g); g.run(30); const c0 = g.last('choice'); c0.options[0] = { key: 'shop' }; g.pickChoice(0); g.run(1); const c = g.last('choice'); ok(c.options.filter((o) => o.key !== 'leave').every((o) => o.disabled), '상점: 검혼이 없으면 못 산다'); }
// 한 장 끝까지 → 시간의 문·갈림길
{ const g = mk(); g.startRun(); g.run(1); firstSkill(g); let land = null, guard = 0;
  while (!land && guard++ < 400) { g.run(2); const c = g.state === 'pick' ? g.last('choice') : null; const o = g.state === 'pick' ? g.last('offer') : null;
    if (g.state === 'pick' && g.choiceThen) { if (c.kind === 'land') { land = c; break; } g.pickChoice(c.options.findIndex((x) => !x.disabled)); }
    else if (g.state === 'pick' && g.offerThen) g.choose(o.cards[0], o.full ? 0 : undefined);
    if (g.boss && !g.boss.dead) g.boss.hp = Math.min(g.boss.hp, 5); }
  ok(land && land.options.map((o) => o.key).join() === '2,6', `1장 끝 갈림길: ${land?.options.map((o) => `${o.name}(${o.tag})`).join(' / ')}`);
  ok(g.ev.some(([n, d]) => n === 'banner' && /시간의 문이 (열렸다|닫혔다)/.test(d.title)), '시간의 문 결과가 나온다');
  g.pickChoice(1); g.run(4); ok(g.depth === 2 && g.stage === 6 && g.phase !== 'intro', `폐광을 고르면 2장 = 폐광 (${STAGES[g.stage - 1].name}, 그림 ${STAGES[g.stage - 1].look})`); }
// 땅의 기믹
for (const L of [2, 4, 5, 6, 7]) { const g = mk(); g.startRun(); g.timers = []; g.state = 'play'; g.stage = L; g.depth = 2; g.chapter = { i: 0, t: 0, limit: 999, timedOk: true }; g.room = { type: 'normal', kills0: 0, goal: 0, hz: 0.5 }; g.phase = 'room'; g.hordeT = g.hordeMax = 99;
  let n = 0; for (let i = 0; i < 600; i++) { g.update(1 / 60, { skill: [] }); g.player.hp = 100; g.state = 'play'; n = Math.max(n, g.fx.filter((f) => f.kind === 'hz' || f.kind === 'bog').length); }
  ok(n > 0, `${STAGES[L - 1].name}: 바닥 기믹 ${n}개`); }
{ const g = mk(); g.startRun(); g.timers = []; g.state = 'play'; g.stage = 3; g.chapter = { i: 0, t: 0, limit: 999 }; g.phase = 'test'; const p = g.player;
  for (let i = 0; i < 30; i++) g.update(1 / 60, { skill: [], right: true }); const x0 = p.x; for (let i = 0; i < 30; i++) g.update(1 / 60, { skill: [] }); ok(p.x - x0 > 8, `설령 빙판: 손을 떼도 ${Math.round(p.x - x0)}px 미끄러진다`); }
// 비급 효과 몇 가지
{ const g = mk(); g.startRun(); g.timers = []; g.state = 'play'; g.phase = 'test'; const p = g.player; g.relics.add('diamond'); g.relics.add('greed'); const s0 = g.runSouls; g.addSouls(10); p.invuln = 0; const h0 = p.hp; g.hurtPlayer?.(10);
  ok(g.runSouls - s0 === 14 && RELICS.length === 18, `비급 ${RELICS.length}개, 탐랑경 검혼 10 → ${g.runSouls - s0}`); }
