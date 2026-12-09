// node tools/test-sim.mjs — 봇이 한 판을 끝까지 돌려 진행·해금·히든 발동이 막히지 않는지 본다
import { createSim, STAGES } from '../src/sim.js';
import { swordOptions, FORMS } from '../src/forge.js';
const log = [];
let offer = null, choiceEv = null; const choices = {}, relicsTaken = [];
const g = createSim({ dress(e) { e.ramp = [0x111111, 0x333333, 0x777777, 0xaaaaaa, 0xffffff]; }, event(n, d) { if (n === 'offer') offer = d; if (n === 'choice') choiceEv = d; if (n === 'relic') relicsTaken.push(d.name); if (n === 'skill') casts[d.archKey] = (casts[d.archKey] ?? 0) + 1; if (['stage', 'victory', 'dead', 'hiddenUnlocked', 'hidden', 'parry', 'deflect', 'enrage', 'afterglow', 'eliteKill', 'event', 'lastStand'].includes(n)) log.push(n + (n === 'stage' ? d : '')); } });
g.setSword(+(process.argv[2] ?? 0), process.argv[3] ?? 'light', 'base', process.argv[4] ?? null); // node tools/test-sim.mjs 15 → +15 천검으로
g.startRun();
let t = 0, hiddenCasts = 0;
const swaps = [];
const counts = {}, casts = {}, hold = [0, 0, 0, 0, 0];
const ENDLESS = +(process.env.ENDLESS ?? 0); // ENDLESS=5 → 천하 평정 뒤 무한 모드 5분
let endlessDone = false;
while (t < 60 * 60 * 40 && g.state !== 'dead') {
  if (g.state === 'victory') { if (!ENDLESS || endlessDone) break; endlessDone = true; g.startEndless(true); }
  if (g.endless && g.endless.t > ENDLESS * 60) break;
  if (choiceEv) { // 문·비급·상점·갈림길: 봇은 무작위 (상점에선 살 수 있으면 사고 아니면 나간다)
    const c = choiceEv; choiceEv = null; const ok = c.options.map((o, i) => [o, i]).filter(([o]) => !o.disabled);
    const pick = c.kind === 'shop' && Math.random() < 0.4 ? ok.find(([o]) => o.key === 'leave') : ok[Math.floor(Math.random() * ok.length)];
    const key = `${c.kind}:${pick[0].key}`; choices[key] = (choices[key] ?? 0) + 1; g.pickChoice(pick[1]); continue;
  }
  if (offer) {
    const o = offer; offer = null; g.choose(o.cards[0], o.full ? Math.floor(Math.random() * 5) : undefined);
    // 스킬 조합에 따른 검 선택지 중 하나를 무작위로 든다
    const sw = g.sword, cur = { path: sw.path, variant: sw.variant, hidden: sw.hidden }, opts = swordOptions(g.player.skills, sw.lv, cur);
    if (opts.length && Math.random() < 0.7) { const c = { ...cur, ...opts[Math.floor(Math.random() * opts.length)].choice }; g.setSword(sw.lv, c.path, 'base', c.hidden, c.variant); swaps.push(FORMS[g.sword.form].name); }
  }
  const p = g.player; p.hp = Math.max(p.hp, 60); // 봇은 피하지 않으니 체력을 받쳐 준다
  const e = g.nearest(p.x, p.y);
  const press = [0, 1, 2, 3, 4].map(() => Math.random() < 0.02);
  press.forEach((v, i) => { if (v && hold[i] <= 0) hold[i] = Math.floor(Math.random() * 70); else hold[i]--; }); // 스킬 키를 무작위 시간 동안 누르고 있다
  const I = { skill: press, skillDown: hold.map((h) => h > 0), aim: e ? [e.x, e.y] : null, attackPressed: Math.random() < 0.3, attackHeld: true, dashPressed: false, hiddenPressed: p.gauge >= 100 };
  // 봇의 마우스 클릭: 가까이 날아오는 적 탄을 가끔 정확히 클릭한다 (튕겨내기)
  const shot = g.projs.find((b) => b.hostile && Math.hypot(b.x - p.x, b.y - p.y) < 60);
  if (shot && Math.random() < 0.08) I.click = [shot.x, shot.y - 6];
  if (e) { const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy); I.right = dx > 10; I.left = dx < -10; I.down = dy > 10; I.up = dy < -10; if (d < 16) I.right = I.left = I.up = I.down = false; }
  if (I.hiddenPressed && g.hiddenSpec) hiddenCasts++;
  g.update(1 / 60, I); t++;
}
for (const l of log) counts[l] = (counts[l] ?? 0) + 1;
console.log('state', g.state, 'stage', g.stage, 'phase', g.phase, 'minutes', (t / 3600).toFixed(1), 'kills', g.kills, 'slots', g.player.slots, 'skills', g.player.skills.filter(Boolean).length, 'sword', '+' + g.sword.lv, 'souls', g.runSouls);
console.log('casts', casts);
console.log('choices', JSON.stringify(choices), 'relics', relicsTaken.join(','), 'route', (g.visited ?? []).join('→'));
console.log(counts, 'hidden casts', hiddenCasts, 'hidden', g.hiddenSpec?.name, 'sword swaps', swaps.join(' → '));
if (g.endless) console.log('endless', g.endless.t.toFixed(0) + 's', 'bosses', g.endless.bosses, 'stage', g.stage, 'enemies', g.enemies.length, 'slots', g.player.slots);
if (!(g.state === 'victory' || (ENDLESS && g.endless))) process.exitCode = 1;
