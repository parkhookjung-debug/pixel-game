// node tools/test-data.mjs — 스킬 140개와 히든 스킬 생성기 점검
import { SKILLS, ARCHS, genHidden, comboIndex, COMBOS, RANKS } from '../src/data.js';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const N = SKILLS.length;
ok(N === 140 && new Set(SKILLS.map((s) => s.name)).size === N, `스킬 ${N}개, 이름 모두 다름`);
ok(SKILLS.every((s, i) => s.id === i), 'id = 배열 순번');
ok(COMBOS === 416965528, `히든 스킬 수 ${COMBOS.toLocaleString()}`);
ok(comboIndex([0, 1, 2, 3, 4]) === 0, '첫 조합 번호 0');
ok(comboIndex([N - 5, N - 4, N - 3, N - 2, N - 1]) === COMBOS - 1, `마지막 조합 번호 ${COMBOS - 1}`);
const a = genHidden([3, 14, 25, 36, 47]), b = genHidden([47, 36, 25, 14, 3]);
ok(a.seed === b.seed && a.name === b.name && a.verse === b.verse, '순서가 달라도 같은 조합 = 같은 히든');
const seen = new Map(), names = new Set(), ranks = {}; let bad = 0;
for (let i = 0; i < 20000; i++) {
  const s = new Set(); while (s.size < 5) s.add(Math.floor(Math.random() * N)); const h = genHidden([...s]);
  seen.set(h.index, h.name); names.add(h.name); ranks[h.rank] = (ranks[h.rank] ?? 0) + 1;
  if (!h.name || !h.verse || !h.form || h.after == null || !SKILLS[h.after] || h.layers.some((l) => !l.key)) bad++;
}
ok(seen.size > 19900, `무작위 2만 조합 → 서로 다른 번호 ${seen.size}`);
ok(names.size > 4000, `이름 가짓수 ${names.size}`);
ok(!bad, '모든 히든에 이름·구결·등급·여운');
ok(ARCHS.filter((A) => A.hidden).every((A) => ARCHS.some((B) => B.key === A.hidden)), '새 검술의 히든 그림은 있는 그림을 빌린다');
console.log('등급 분포', RANKS.map((r) => `${r.name} ${ranks[r.name] ?? 0}`).join(' · '));
const show = (ids) => { const h = genHidden(ids); console.log(`${ids.join(',')} → ${h.name} | ${h.form} | ${h.verse} | 여운 ${h.afterName} | power ${h.power} | ${h.layers.map((l) => l.key).join('+')}`); return h; };
show([3, 14, 25, 36, 47]);
ok(show([0, 1, 2, 3, 4]).rank === '극의', '같은 검술 5개(극) = 극의');
ok(show([2, 12, 22, 32, 42]).rank === '극의', '같은 속성 5개(순) = 극의');
show([5, 16, 27, 38, 99]); show([100, 111, 122, 133, 9]); show([101, 102, 111, 112, 131]);
