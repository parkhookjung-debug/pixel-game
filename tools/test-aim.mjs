// node tools/test-aim.mjs — 마우스 조준과 클릭 튕겨내기 점검
import { createSim, Enemy } from '../src/sim.js';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const g = createSim({ dress(e) { e.ramp = [0, 0, 0, 0, 0]; } });
const lab = (ids) => { g.startLab(ids); g.timers = []; g.enemies = []; g.lab = false; const p = g.player; p.x = 192; p.y = 120; return p; };
const add = (x, y) => { const e = new Enemy('grunt', x, y, 1, { hpMul: 99 }); e.ramp = [0, 0, 0, 0, 0]; e.plan = []; e.step = { d: 999 }; g.enemies.push(e); return e; };
const tick = (I = {}, n = 1) => { for (let i = 0; i < n; i++) { g.update(1 / 60, I); g.player.hp = 100; } };
// 1) 참월파(뇌전 = 번개 줄기)는 마우스 쪽으로
let p = lab([2, 1, 3, 4, 5]); const up = add(192, 50), right = add(290, 120);
tick({ aim: [192, 40], skill: [true], skillDown: [false] }, 1); tick({ aim: [192, 40] }, 20);
ok(up.hp < up.maxHp && right.hp === right.maxHp, '참월파가 마우스(위쪽)로 나간다');
// 2) 천강검은 마우스에 가까운 적부터 표식
p = lab([33, 1, 2, 4, 5]); const near = add(215, 120), far = add(330, 60);
tick({ aim: [325, 60], skill: [true] }, 1);
const marks = g.fx.find((f) => f.kind === 'marks');
ok(marks && marks.list[0] === far, '천강검 표식은 마우스에 가까운 적이 먼저');
// 3) 검우는 마우스 자리에
p = lab([70, 1, 2, 3, 4]);
tick({ aim: [100, 180], skill: [true], skillDown: [false] }, 2);
const pil = g.fx.filter((f) => f.kind === 'pillar');
const cx = pil.reduce((a, f) => a + f.x, 0) / pil.length, cy = pil.reduce((a, f) => a + f.y, 0) / pil.length;
ok(pil.length && Math.hypot(cx - 100, cy - 180) < 30, `검우가 마우스 자리 근처에 떨어진다 (${cx.toFixed(0)},${cy.toFixed(0)})`);
// 4) 튕겨내기: 정확히 클릭해야만
const arrow = (x) => { const b = { x, y: 120, vx: -112, vy: 0, r: 2, dmg: 7, hostile: true, life: 4, kind: 'arrow', owner: add(380, 120) }; g.projs.push(b); return b; };
p = lab([1, 2, 3, 4, 5]); let b = arrow(230);
tick({ aim: [230, 114], attackPressed: true, attackHeld: true }, 1); tick({}, 3);
ok(b.hostile, '키보드 평타·빗나간 클릭으로는 튕겨 내지 못한다');
p = lab([1, 2, 3, 4, 5]); b = arrow(230);
tick({ aim: [230, 114], click: [230, 114] }, 1); tick({}, 2);
ok(!b.hostile && b.reflected, '화살을 정확히 클릭하면 튕겨 낸다');
p = lab([1, 2, 3, 4, 5]); b = arrow(230);
tick({ aim: [230, 140], click: [230, 140] }, 1); tick({}, 2);
ok(b.hostile, '화살에서 20px 빗나간 클릭은 실패');
