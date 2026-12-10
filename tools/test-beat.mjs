// node tools/test-beat.mjs — 박자 주먹: 봇이 세 무대를 정박으로 끝내는지, 박을 무시하고 누르면 MISS가 나는지
import { newGame, step, bot, rank, gradeOf } from '../beat/src/sim.js';
import { STAGES } from '../beat/src/data.js';
let fail = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };

ok(gradeOf(0.01) === 'PERFECT' && gradeOf(-0.07) === 'GREAT' && gradeOf(0.12) === 'GOOD' && gradeOf(0.2) === 'MISS', '판정 창');

for (let s = 0; s < STAGES.length; s++) {
  const g = newGame(s, { seed: 3 });
  const dt = 1 / 60; let t = 0; const seen = new Set();
  while (!g.clear && !g.over && t < 400) {
    t += dt;
    const inp = bot(g, t, (Math.random() - 0.5) * 0.06);
    step(g, t, inp);
    for (const e of g.events) seen.add(e.k === 'combo' ? 'combo:' + e.name : e.k);
  }
  const r = rank(g);
  ok(g.clear && !g.over, `${STAGES[s].name}: 봇 클리어 ${t.toFixed(0)}초, 체력 ${g.p.hp.toFixed(0)}, 최대콤보 ${g.p.maxCombo}, 받아치기 ${g.stats.parry}, 맞음 ${g.stats.hurt}, 랭크 ${r.r}`);
  console.log('     ', [...seen].filter((k) => k.startsWith('combo:')).join(' '), seen.has('drop') ? '드롭' : '');
}

// 박 무시 연타: MISS가 많고 콤보가 안 쌓인다
{
  const g = newGame(0, { seed: 1 }); let t = 0;
  for (let i = 0; i < 1200; i++) {
    t += 1 / 60;
    const presses = i % 13 === 0 ? [{ k: 'P', t: t - 0.001 + 0.17 * ((i / 13) % 2) }] : [];
    const b = bot(g, t); b.presses = presses;
    step(g, t, b);
  }
  ok(g.stats.MISS > g.stats.PERFECT, `박 무시 연타: MISS ${g.stats.MISS} / PERFECT ${g.stats.PERFECT}`);
}
// 받아치기 없이 때리기만: 적의 박 공격에 맞아야 한다
for (let s = 0; s < STAGES.length; s++) {
  const g = newGame(s, { seed: 4 }); let t = 0;
  while (!g.clear && !g.over && t < 400) { t += 1 / 60; const b = bot(g, t); b.presses = b.presses.filter((p) => p.k !== 'D'); step(g, t, b); }
  ok(g.stats.hurt >= 5, `${STAGES[s].name}: 받아치기 안 하면 ${g.stats.hurt}번 맞음, ${g.over ? '쓰러짐' : '체력 ' + g.p.hp.toFixed(0)}`);
}
process.exit(fail ? 1 : 0);
