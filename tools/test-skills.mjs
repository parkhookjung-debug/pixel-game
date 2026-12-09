// node tools/test-skills.mjs — 스킬 140개를 하나씩 실험실에서 발동 방식대로 눌러 보고, 오류 없이 적을 맞히는지 본다
import { createSim, Enemy } from '../src/sim.js';
import { SKILLS, ARCHS } from '../src/data.js';
let hits = 0, casts = 0, perfect = 0, brands = 0;
const g = createSim({ dress(e) { e.ramp = [0x111111, 0x333333, 0x777777, 0xaaaaaa, 0xffffff]; }, event(n) { if (n === 'hit') hits++; if (n === 'skill') casts++; if (n === 'parry') perfect++; if (n === 'brandPop') brands++; } });
// 검술마다 키를 누르는 방식: [누르기 시작 프레임, 누르고 있는 프레임 수]
const PLAN = { wave: [[0, 60]], rain: [[0, 1]], spin: [[0, 90]], dash: [[0, 1], [20, 1], [40, 1]], strike: [[0, 1], [40, 1]], orbit: [[0, 1], [90, 1]],
  flurry: [[0, 1], [10, 1], [20, 1], [30, 1], [40, 1], [50, 1]], iaido: [[0, 1], [43, 1]] };
const LEN = { brand: 420 }, HELD = { buff: true, brand: true };
const N = SKILLS.length;
const bad = [];
for (const sk of SKILLS) {
  const ids = [sk.id, ...[1, 2, 3, 4].map((k) => (sk.id + k * 13) % N)];
  g.startLab([...new Set(ids)].length === 5 ? ids : [sk.id, N - 2, N - 3, N - 4, N - 5].slice(0, 5));
  g.player.cds = [0, 0, 0, 0, 0];
  // 허수아비 대신 가까이 모인 일반 적 (오래 버티게)
  for (const e of g.enemies) e.dead = true; g.enemies = [];
  g.timers = [];
  for (let k = 0; k < 6; k++) { const e = new Enemy('grunt', g.player.x + 30 + (k % 3) * 14, g.player.y - 10 + Math.floor(k / 3) * 18, 1, { hpMul: 50 }); e.ramp = [0, 0, 0, 0, 0]; g.enemies.push(e); }
  const plan = PLAN[sk.archKey] ?? [[0, 1]];
  hits = 0; casts = 0; perfect = 0; brands = 0;
  try {
    for (let f = 0; f < (LEN[sk.archKey] ?? 240); f++) {
      const down = plan.some(([s, n]) => f >= s && f < s + n), pressed = plan.some(([s]) => f === s);
      const e = g.nearest(g.player.x, g.player.y);
      g.update(1 / 60, { skill: [pressed], skillDown: [down], aim: e ? [e.x, e.y] : null, attackHeld: !!HELD[sk.archKey] && f > 5 });
      g.player.hp = 100;
    }
  } catch (err) { bad.push(`${sk.name}: ${err.message}`); continue; }
  if (!hits) bad.push(`${sk.name}: 맞힌 적 없음 (state ${g.state} hidden ${!!g.hidden} en ${g.enemies.length} casts ${casts} slow ${g.slowmo.toFixed(2)} stop ${g.hitstop.toFixed(2)})`);
  if (sk.archKey === 'iaido' && !perfect) bad.push(`${sk.name}: 별이 뜬 때 눌렀는데 완벽한 발도가 아님`);
  if (sk.archKey === 'brand' && !brands) bad.push(`${sk.name}: 낙인이 터지지 않음`);
  if (sk.id % 10 === 0) console.log(ARCHS[sk.arch].name.padEnd(5), ARCHS[sk.arch].how, 'casts', casts, 'hits', hits);
}
// 히든 스킬이 끝나면 여운(주 스킬 한 번 더)이 나간다
{
  let after = null; const h = createSim({ dress(e) { e.ramp = [0, 0, 0, 0, 0]; }, event(n, d) { if (n === 'afterglow') after = d; } });
  h.startLab([3, 14, 25, 36, 47]); h.castHidden();
  for (let f = 0; f < 300; f++) h.update(1 / 60, { skill: [] });
  if (!after) bad.push('히든 스킬 여운이 나가지 않음'); else console.log('여운:', after.spec.name, '→', after.sk.name);
}
console.log(bad.length ? bad.join('\n') : `ok 스킬 ${N}개 모두 오류 없이 적중 (발도 완벽 판정·낙인 폭발·히든 여운 포함)`);
if (bad.length) process.exitCode = 1;
