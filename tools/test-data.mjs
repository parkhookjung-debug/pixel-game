// node tools/test-data.mjs — 스킬 100개와 히든 스킬 생성기 점검
import { SKILLS, genHidden, comboIndex, C100_5 } from '../src/data.js';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
ok(SKILLS.length === 100 && new Set(SKILLS.map((s) => s.name)).size === 100, '스킬 100개, 이름 모두 다름');
ok(comboIndex([0, 1, 2, 3, 4]) === 0, '첫 조합 번호 0');
ok(comboIndex([95, 96, 97, 98, 99]) === C100_5 - 1, `마지막 조합 번호 ${C100_5 - 1}`);
const a = genHidden([3, 14, 25, 36, 47]), b = genHidden([47, 36, 25, 14, 3]);
ok(a.seed === b.seed && a.name === b.name, '순서가 달라도 같은 조합 = 같은 히든');
const seen = new Map(); let n = 0;
for (let i = 0; i < 20000; i++) { const s = new Set(); while (s.size < 5) s.add(Math.floor(Math.random() * 100)); const h = genHidden([...s]); seen.set(h.index, h.name); n++; }
ok(seen.size > 19900, `무작위 2만 조합 → 서로 다른 번호 ${seen.size}`);
console.log(a.name, '|', a.form, '|', a.blurb);
for (const ids of [[0, 10, 20, 30, 40], [0, 1, 2, 3, 4], [2, 12, 22, 32, 42], [5, 16, 27, 38, 99]]) { const h = genHidden(ids); console.log(ids.join(','), '→', h.name, '|', h.form, '| power', h.power, '| layers', h.layers.map((l) => l.key).join('+')); }
