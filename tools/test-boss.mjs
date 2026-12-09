// node tools/test-boss.mjs — 보스 10명(5장 × 중간·최종)의 고유 패턴과 광폭화를 하나씩 돌려 본다.
// 서 있기만 하는 플레이어는 위험 지대에 맞아야 하고, 대시를 계속하는 플레이어는 충격파·내려찍기를 넘길 수 있어야 한다.
import { createSim, Enemy, STAGES } from '../src/sim.js';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const ramp = [0x111111, 0x333333, 0x777777, 0xaaaaaa, 0xffffff];
function run(type, stage, o = {}) {
  let enr = 0, hurt = 0, hz = new Set(), kinds = new Set();
  const g = createSim({ dress(e) { e.ramp = ramp; }, event(n) { if (n === 'enrage') enr++; if (n === 'hurt') hurt++; } });
  g.startRun(); g.state = 'play'; g.timers = []; g.phase = 'test'; g.stage = stage;
  const b = new Enemy(type, 192, 60, stage, { name: 'test' }); b.ramp = ramp; g.enemies.push(b); g.boss = b;
  const p = g.player; p.x = 192; p.y = 150;
  for (let f = 0; f < 60 * 25; f++) {
    if (f === 60 * 12) b.hp = b.maxHp * 0.45; // 절반 아래로 → 광폭화
    if (o.forceSig) b.hp = Math.max(b.hp, 1);
    g.update(1 / 60, { skill: [], dashPressed: !!o.dash && f % 20 === 0, left: !!o.dash && (f / 40 | 0) % 2 === 0, right: !!o.dash && (f / 40 | 0) % 2 === 1 });
    for (const x of g.fx) if (x.kind === 'hz') { hz.add(x); kinds.add(x.shape); }
    p.hp = 100; g.state = 'play';
  }
  return { enr, hurt, hz: hz.size, kinds: [...kinds].sort().join(',') };
}
for (let s = 1; s <= 5; s++) for (const type of ['mid', 'lord']) {
  const name = STAGES[s - 1][type === 'mid' ? 'mid' : 'boss'];
  let r; try { r = run(type, s); } catch (err) { ok(false, `${name}: ${err.stack}`); continue; }
  ok(r.enr === 1 && r.hz > 0 && r.hurt > 0, `${s}장 ${name.padEnd(9)} 광폭화 ${r.enr} · 위험 지대 ${r.hz}개 (${r.kinds}) · 서 있으면 맞음 ${r.hurt}`);
}
// 대시를 계속 쓰면 덜 맞는다
const still = run('lord', 4), dash = run('lord', 4, { dash: true });
ok(dash.hurt < still.hurt, `폭군 상대로 대시하며 움직이면 덜 맞는다 (${still.hurt} → ${dash.hurt})`);
