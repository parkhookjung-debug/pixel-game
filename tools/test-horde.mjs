// node tools/test-horde.mjs [seed] — 천 번 베기: 봇이 10분을 버티고 여왕을 베는지, 진화·상자·사건이 도는지
import { createGame, step, pick, bot, embersOf } from '../horde/src/sim.js';
import { WEAPONS } from '../horde/src/data.js';
let fail = 0, wins = 0, runs = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const seeds = process.argv[2] ? [+process.argv[2]] : [1, 2, 3];
for (const char of ['hwi', 'yeon', 'muhon']) for (const seed of seeds) {
  const g = createGame({ seed, char, meta: {} });
  const dt = 1 / 60, seen = new Set(), t0 = Date.now(); let maxEn = 0, lvAt = {};
  let steps = 0;
  while (!g.over && g.t < 720 && steps < 60 * 760) {
    steps++;
    if (g.choice) {
      if (g.choice.kind === 'level') {
        // 무기 먼저, 그다음 진화 짝 강화
        const cs = g.choice.cards; let i = cs.findIndex((c) => c.kind === 'weapon');
        if (i < 0) i = 0; pick(g, i);
      } else pick(g, 0);
      continue;
    }
    step(g, dt, bot(g));
    for (const e of g.ev) seen.add(e.k === 'event' ? 'event:' + e.text : e.k);
    g.ev.length = 0;
    maxEn = Math.max(maxEn, g.en.length);
    const m = Math.floor(g.t / 60); if (!(m in lvAt)) lvAt[m] = g.lvl;
  }
  const evo = g.wp.filter((w) => WEAPONS[w.id].evolved).map((w) => WEAPONS[w.id].name);
  wins += g.won ? 1 : 0; runs++;
  console.log((g.won ? 'win  ' : 'lose ') + `${char} seed ${seed}: ${g.won ? '승리' : g.over ? '쓰러짐' : '시간끝'} ${(g.t / 60).toFixed(1)}분 Lv ${g.lvl} 처치 ${g.kills} 최대 적 ${maxEn} 받은 피해 ${Math.round(g.hurtTaken)} 상자 ${g.chestsOpened} 진화 [${evo}] 잿불 ${embersOf(g)} (${Date.now() - t0}ms)`);
  console.log('      레벨/분', JSON.stringify(lvAt), '무기', g.wp.map((w) => w.id + w.lv).join(' '), '강화', JSON.stringify(g.ps));
  const dmg = Object.entries(g.dmgBy).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ':' + v).join(' ');
  console.log('      피해', dmg, '| 맞음', JSON.stringify(g.hurtBy), g.bosses.map((b) => b.type + ':' + Math.round(b.hp)).join(' '));
}
ok(wins >= runs * 0.5, `봇 승률 ${wins}/${runs} (절반 이상)`);
// 아무것도 안 하면 쓰러진다
{
  const g = createGame({ seed: 5 });
  while (!g.over && g.t < 600) { if (g.choice) pick(g, 0); else step(g, 1 / 60, {}); g.ev.length = 0; }
  ok(g.over && g.t < 400, `가만히 서 있으면 ${(g.t / 60).toFixed(1)}분에 쓰러짐`);
}
process.exit(fail ? 1 : 0);
