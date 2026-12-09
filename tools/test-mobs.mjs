// node tools/test-mobs.mjs — 새 잡몹 6종·정예 변이·몰이 사건·보스 기믹(호위·최후의 결전)이 규칙대로 도는지
import { createSim, Enemy, ETYPES, ELITES, ARENA } from '../src/sim.js';
const ARENA_X0 = ARENA.x0;
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const ramp = [0x111111, 0x333333, 0x777777, 0xaaaaaa, 0xffffff];
function arena(o = {}) {
  const ev = []; const g = createSim({ dress(e) { e.ramp = ramp; }, event(n, d) { ev.push(n); } });
  g.startRun(); g.state = 'play'; g.timers = []; g.phase = 'test'; g.stage = o.stage ?? 3;
  const p = g.player; p.x = 192; p.y = 130; g.ev = ev;
  g.put = (type, x, y, oo = {}) => { const e = new Enemy(type, x, y, g.stage, oo); e.ramp = ramp; g.enemies.push(e); return e; };
  g.step = (n, I = {}) => { for (let i = 0; i < n; i++) { g.update(1 / 60, { skill: [], ...I }); if (!o.lethal) p.hp = 100; g.state = 'play'; } };
  return g;
}
// 폭탄귀: 다가와 터지고, 폭발은 근처 적도 다치게 한다
{ const g = arena(), b = g.put('bomber', 150, 130), d = g.put('grunt', 205, 140, { hpMul: 20 }); const hp0 = d.hp; let hurt = 0; g.ev.length = 0; g.step(150); hurt = g.ev.filter((n) => n === 'hurt').length;
  ok(b.dead && hurt >= 1 && d.hp < hp0, `폭탄귀: 터져서 나도(${hurt}) 옆의 적도(${Math.round(hp0 - d.hp)}) 맞는다`); }
// 방패병: 정면 평타는 막히고 등 뒤는 들어간다
{ const g = arena(), s = g.put('shield', 210, 130); s.face = Math.PI; s.plan = [{ d: 99 }]; const h0 = s.hp; g.hitEnemy(s, 20, { melee: true }); const front = h0 - s.hp;
  s.face = 0; const h1 = s.hp; g.hitEnemy(s, 20, { melee: true }); const back = h1 - s.hp; const h2 = s.hp; s.face = Math.PI; g.hitEnemy(s, 20, { elem: 0 }); const skill = h2 - s.hp;
  ok(front < 4 && back === 20 && skill >= 20, `방패병: 정면 평타 ${front} · 등 뒤 ${back} · 스킬 ${Math.round(skill)}`); }
// 무당: 다친 아군을 치유하고 강하게
{ const g = arena(), w = g.put('shaman', 260, 130), a = g.put('grunt', 230, 120, { hpMul: 10 }); a.plan = [{ d: 99 }]; a.hp = a.maxHp * 0.3; const h0 = a.hp; g.player.x = 100; g.step(300);
  ok(a.hp > h0 && (a.buffT > 0 || g.ev.includes('shoot')), `무당: 아군 체력 ${Math.round(h0)} → ${Math.round(a.hp)}`); }
// 독 둥지: 떼거리를 깐다
{ const g = arena(), n = g.put('nest', 300, 60); g.player.x = 60; g.step(60 * 5); ok(g.enemies.filter((e) => e.type === 'swarm').length >= 3, `독 둥지: 5초에 떼거리 ${g.enemies.filter((e) => e.type === 'swarm').length}마리`); }
// 부풀이: 죽으면 탄 8발
{ const g = arena(), b = g.put('bloater', 260, 130); g.step(2); g.hitEnemy(b, 9999, {}); ok(g.projs.filter((x) => x.hostile).length === 8, `부풀이: 죽으면 탄 ${g.projs.filter((x) => x.hostile).length}발`); }
// 추격귀: 갈수록 빨라지고 평타에 맞으면 느려진다
{ const g = arena(), s = g.put('stalker', 40, 40); g.player.x = 350; g.player.y = 200; g.step(60 * 3); const fast = s.spd; g.hitEnemy(s, 1, { melee: true }); g.step(1);
  ok(fast > s.baseSpd * 2 && s.spd < fast * 0.6, `추격귀: 3초 뒤 속도 ×${(fast / s.baseSpd).toFixed(1)}, 맞으면 ×${(s.spd / s.baseSpd).toFixed(1)}`); }
// 정예
{ const g = arena(); const base = g.put('grunt', 100, 60); const out = [];
  for (const k of Object.keys(ELITES)) { const e = g.put('grunt', 100, 60, { elite: k }); out.push(`${ELITES[k].name} 체력×${(e.maxHp / base.maxHp).toFixed(1)}`); }
  const v = g.put('archer', 300, 60, { elite: 'volatile' }); g.projs = []; g.hitEnemy(v, 99999, {}); const shots = g.projs.filter((x) => x.hostile).length, hz = g.fx.some((f) => f.kind === 'hz');
  const r = g.put('grunt', 300, 180, { elite: 'regen' }); r.plan = [{ d: 99 }]; r.hp = r.maxHp / 2; const h0 = r.hp; g.step(60 * 3);
  ok(shots === 10 && hz && r.hp > h0, `정예: ${out.join(' · ')} · 폭발 탄 ${shots} · 재생 ${Math.round(h0)}→${Math.round(r.hp)}`); }
// 사건
for (const k of ['ring', 'stampede', 'elites', 'bombs']) { const g = arena(); g.fireEvent(k); g.step(40); ok(g.enemies.length >= 3, `사건 ${k}: 적 ${g.enemies.length}`); }
// 중간 보스 호위: 광폭화하면 호위 둘, 호위가 있으면 피해 ×0.3
{ const g = arena({ stage: 2 }), m = g.put('mid', 192, 60, { name: 't' }); m.hp = m.maxHp * 0.45; g.step(60 * 3);
  const guards = (m.guards ?? []).length, h0 = m.hp; m.groggy = 0; g.hitEnemy(m, 100, {}); const guarded = h0 - m.hp; for (const q of m.guards ?? []) g.hitEnemy(q, 99999, {}); const h1 = m.hp; g.hitEnemy(m, 100, {});
  ok(guards === 2 && guarded === 30 && h1 - m.hp === 100, `중간 보스 호위 ${guards} · 호위 있을 때 피해 ${guarded} · 없으면 ${h1 - m.hp}`); }
// 최종 보스 최후의 결전: 체력 25%에서 땅이 줄어든다
{ const g = arena({ stage: 5 }), l = g.put('lord', 192, 60, { name: 't' }); l.enraged = true; l.hp = l.maxHp * 0.2; g.player.x = ARENA_X0 + 8; g.player.y = 30; g.step(60 * 9, {});
  const a = g.fx.find((f) => f.kind === 'arena'); ok(a && a.rad < 100 && g.ev.includes('hurt'), `최종 보스 최후의 결전: 결계 반지름 ${a ? Math.round(a.rad) : '-'}, 바깥에 서 있으면 맞음`); }
