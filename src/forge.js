// forge.js — 검 강화. 판을 거듭하며 모은 검혼(劍魂)으로 검을 +0 → +15까지 강화한다.
// 3강마다 검의 모양(형태)이 바뀌고 새 능력이 붙는다. 진행은 브라우저(localStorage)에 남는다.
//
// 검 모양은 여러 게임의 "단계별 무기" 관례를 참고해 만든 원형(archetype)이다:
//   시작 무기의 녹슨 단검 → 기사의 장검 → 무협의 청강검(술 장식) → 다크 판타지의 대검(룬) → 용 무기(곡도·비늘) → 마지막 빛의 검(떠 있는 조각)
// 특정 게임의 무기를 옮긴 것이 아니라, 아래 수치(길이·폭·코등이 모양·장식)로 픽셀을 절차적으로 찍는다.

import { ELEMS } from './data.js?v=mxdlann0';

const mix = (a, b, t) => { const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t, g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t, c = (a & 255) + ((b & 255) - (a & 255)) * t; return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(c); };

export const MAX_LV = 15;
const STORE = 'oneSword.forge.v1';

/** 검 모양 9가지. 강화 단계(stage) 0~5 = +0·+3·+6·+9·+12·+15. +9부터는 길(path)이 갈라진다: 천도(天道) → 천검, 마도(魔道) → 악검 */
export const FORMS = [
  { stage: 0, lv: 0, name: '녹슨 철검', en: 'Rusted Blade', perk: '—',
    L: 18, hw: 1, tip: 'point', guard: 'cross', gh: 3, grip: 5, pommel: 1, rust: true,
    pal: { b: 0x8a8174, e: 0xb4aa98, d: 0x5c5448, f: 0x8a8174, R: 0x8a4a22, g: 0x6a5a48, G: 0x4a3e32, h: 0x5a3a22, H: 0x7a5230, p: 0x6a5a48, o: 0x14100c, w: 0xd8d0c0 },
    game: { len: 11, w: 2, blade: 0xa89e8c, edge: 0xc8c0b0, guard: 0x6a5a48, gw: 2, glow: 0, trail: 0x9ab4ff } },
  { stage: 1, lv: 3, name: '강철 장검', en: 'Steel Longsword', perk: '4타째 찌르기가 검기를 날린다',
    L: 24, hw: 1, tip: 'point', guard: 'cross', caps: true, gh: 4, grip: 6, pommel: 2, fuller: true,
    pal: { b: 0xa8b4c4, e: 0xe8f0ff, d: 0x5a6478, f: 0x7a869a, g: 0xb08a40, G: 0x7a5a24, h: 0x3a2a24, H: 0x5a3a2a, p: 0xb08a40, o: 0x0c0e14, w: 0xffffff },
    game: { len: 13, w: 2, blade: 0xc8d4e4, edge: 0xffffff, guard: 0xd0a040, gw: 3, glow: 0, trail: 0xcfe0ff } },
  { stage: 2, lv: 6, name: '청강검', en: 'Azure Jian', perk: '치명타 15% (피해 2배)',
    L: 26, hw: 1, tip: 'point', guard: 'disk', gh: 3, grip: 6, pommel: 2, tassel: true, fuller: true, glint: true,
    pal: { b: 0x5aa8e0, e: 0xd8f6ff, d: 0x24508a, f: 0x8ad0ff, g: 0x3a5a7a, G: 0x1e3450, h: 0x1a2a3a, H: 0x2e4a66, p: 0x3a5a7a, t: 0xd83a3a, T: 0x8a1e24, o: 0x060a12, w: 0xffffff },
    game: { len: 14, w: 2, blade: 0x7ac0f0, edge: 0xe0f8ff, guard: 0x4a7aa0, gw: 3, glow: 0x5ad0ff, trail: 0x6ad8ff } },
  // ---- 천도: 빛의 길
  { stage: 3, lv: 9, path: 'light', name: '성은검', en: 'Silver Oath', perk: '패링하면 주변 반격 + 체력 4 회복, 패링 판정 넓어짐',
    L: 28, hw: 2, tip: 'point', guard: 'cross', caps: true, gh: 5, grip: 7, pommel: 2, fuller: true, gem: true, glint: true,
    pal: { b: 0xd8dce8, e: 0xffffff, d: 0x8a90a8, f: 0xffd060, g: 0xffd060, G: 0xb08a20, j: 0x5ac8ff, h: 0xf0ece0, H: 0xc0a060, p: 0xffd060, o: 0x10141c, w: 0xffffff },
    game: { len: 15, w: 3, blade: 0xe0e6f4, edge: 0xffffff, guard: 0xffd060, gw: 4, glow: 0xfff0b0, trail: 0xfff4c6 } },
  { stage: 4, lv: 12, path: 'light', name: '용린검', en: 'Dragonscale Saber', perk: '평타가 근처 다른 적에게 연쇄 검영',
    L: 28, hw: 2, tip: 'point', curve: -3, guard: 'wing', gh: 5, grip: 6, pommel: 2, scales: true, gem: true,
    pal: { b: 0x2aa888, e: 0xb8ffe8, d: 0x0e5a48, f: 0x46c8a4, s: 0x147a62, g: 0xe0b040, G: 0x9a6a1a, j: 0xff4a6a, h: 0x3a2018, H: 0x6a3a24, p: 0xe0b040, o: 0x02100c, w: 0xffffff },
    game: { len: 15, w: 3, blade: 0x3ac8a0, edge: 0xc8fff0, guard: 0xe0b040, gw: 4, glow: 0x40ffc0, trail: 0x60ffd0 } },
  { stage: 5, lv: 15, path: 'light', name: '천검', en: 'Heavenblade', perk: '모든 평타가 검기를 날리고, 히든 게이지 +50%',
    L: 30, hw: 2, tip: 'point', guard: 'halo', gh: 6, grip: 6, pommel: 2, float: true, fuller: true, gem: true, glint: true,
    pal: { b: 0xffe9a8, e: 0xffffff, d: 0xd8a040, f: 0xfff6d8, g: 0xffd060, G: 0xc08a20, j: 0x6ae8ff, h: 0xe8e0d0, H: 0xffd060, p: 0xffd060, o: 0x2a1a04, w: 0xffffff },
    game: { len: 16, w: 3, blade: 0xfff0c0, edge: 0xffffff, guard: 0xffd060, gw: 5, glow: 0xffe890, trail: 0xffe890 } },
  // ---- 마도: 어둠의 길
  { stage: 3, lv: 9, path: 'dark', name: '흑요 대검', en: 'Obsidian Greatsword', perk: '패링하면 주변을 베는 반격 + 패링 판정 넓어짐',
    L: 28, hw: 2, tip: 'clip', guard: 'spiky', gh: 5, grip: 7, pommel: 2, runes: true,
    pal: { b: 0x2e2836, e: 0x7a6a8a, d: 0x16121c, f: 0x2e2836, r: 0xff3a3a, g: 0x3a3040, G: 0x1e1824, h: 0x2a1a1a, H: 0x5a1e1e, p: 0x3a3040, o: 0x020104, w: 0xb8a8c8 },
    game: { len: 15, w: 3, blade: 0x3a3244, edge: 0x8a7a9a, guard: 0x4a3a50, gw: 4, glow: 0xff3030, trail: 0xff5050, runes: 0xff3030 } },
  { stage: 4, lv: 12, path: 'dark', name: '혈귀도', en: 'Bloodfiend Blade', perk: '평타가 피를 빤다 (타격마다 체력 0.7 회복)',
    L: 28, hw: 2, tip: 'point', curve: -3, guard: 'spiky', gh: 4, grip: 6, pommel: 2, serrate: 1, gem: true, fuller: true,
    pal: { b: 0xa01830, e: 0xff6a7a, d: 0x4a0612, f: 0x6a0a1c, r: 0xff2040, g: 0x2a1018, G: 0x14060a, j: 0xff2040, h: 0x1a0a0c, H: 0x5a0c18, p: 0x2a1018, o: 0x0a0204, w: 0xffc0c8 },
    game: { len: 15, w: 3, blade: 0xb01c34, edge: 0xff7a8a, guard: 0x3a1420, gw: 4, glow: 0xff2040, trail: 0xff3a50 } },
  { stage: 5, lv: 15, path: 'dark', name: '악검 멸천', en: 'Ruinblade', perk: '평타 피해 +25%, 쓰러진 적이 검은 불꽃으로 터지고 빈사의 적을 처형. 대신 받는 피해 +15%',
    L: 30, hw: 2, tip: 'clip', guard: 'horn', gh: 6, grip: 6, pommel: 2, serrate: 2, cracks: true, gem: true,
    pal: { b: 0x16121e, e: 0x5a3a7a, d: 0x06040a, f: 0x16121e, r: 0xc040ff, g: 0x2a1a34, G: 0x140a1a, j: 0xff2050, h: 0x0e0a12, H: 0x4a1a5a, p: 0x2a1a34, o: 0x3a0a4a, w: 0xe0a0ff },
    game: { len: 16, w: 3, blade: 0x1e1828, edge: 0x8a4ac0, guard: 0x3a2448, gw: 5, glow: 0xa040ff, trail: 0xb04aff, runes: 0xc040ff, smoke: true } },
  // ---- 히든 검: 여러 판을 거듭하며 조건을 채우면 열린다. 강화 수치·길의 능력은 그대로 받고 고유 능력이 더해진다
  { hidden: 'nameless', name: '무명검', en: 'The Nameless', perk: '연타 피해·속도 상한이 사라진다 (연타가 쌓일수록 끝없이 강해진다)',
    L: 26, hw: 1, tip: 'point', guard: 'cross', gh: 2, grip: 7, pommel: 1, glint: true,
    pal: { b: 0xe8e8ec, e: 0xffffff, d: 0xa8a8b4, f: 0xe8e8ec, g: 0xc8c8d0, G: 0x8a8a96, h: 0xf4f0e8, H: 0xd0c8b8, p: 0xc8c8d0, o: 0x1a1a22, w: 0xffffff },
    game: { len: 14, w: 2, blade: 0xf0f0f4, edge: 0xffffff, guard: 0xc8c8d0, gw: 2, glow: 0xffffff, trail: 0xffffff } },
  { hidden: 'pasa', name: '파사검', en: 'Breaker of Evil', perk: '패링 판정 0.22초, 패링 피해 3배',
    L: 30, hw: 1, tip: 'point', guard: 'disk', gh: 4, grip: 6, pommel: 2, fuller: true, gem: true, glint: true,
    pal: { b: 0x9ac8f0, e: 0xffffff, d: 0x3a6a9a, f: 0xd8f0ff, g: 0xc8d8f0, G: 0x6a8ab0, j: 0xffe06a, h: 0x2a3a5a, H: 0x6a8ab0, p: 0xc8d8f0, o: 0x060a14, w: 0xffffff },
    game: { len: 16, w: 2, blade: 0xb0d8ff, edge: 0xffffff, guard: 0xc8d8f0, gw: 4, glow: 0x9ae6ff, trail: 0x9ae6ff } },
  { hidden: 'manggeom', name: '만검귀종', en: 'All Blades Return', perk: '장착한 모든 스킬의 속성이 한꺼번에 깃들고, 평타 속성 효과가 더 자주 터진다',
    L: 30, hw: 2, tip: 'point', guard: 'halo', gh: 5, grip: 6, pommel: 2, rainbow: true, float: true, gem: true,
    pal: { b: 0xffffff, e: 0xffffff, d: 0x6a6a7a, f: 0xffffff, g: 0xe8e8f4, G: 0x9a9ab0, j: 0xffffff, h: 0x2a2a3a, H: 0x8a8aa0, p: 0xe8e8f4, o: 0x0a0a12, w: 0xffffff,
      ...Object.fromEntries(ELEMS.map((E, i) => [String(i), E.ramp[2]])) },
    game: { len: 16, w: 3, blade: 0xffffff, edge: 0xffffff, guard: 0xe8e8f4, gw: 5, glow: 0xffffff, trail: 0xffffff, rainbow: true } },
  { hidden: 'blood', name: '혈해마검', en: 'Sea of Blood', perk: '체력이 30% 아래면 평타 피해 2배, 타격마다 체력 0.5 흡혈',
    L: 30, hw: 2, tip: 'clip', curve: -2, guard: 'horn', gh: 5, grip: 6, pommel: 2, serrate: 1, runes: true, gem: true,
    pal: { b: 0x5a0a16, e: 0xe62a44, d: 0x1a0206, f: 0x5a0a16, r: 0xff4a5a, g: 0x1a0a0e, G: 0x0a0406, j: 0xffe06a, h: 0x2a0a0e, H: 0x8a1024, p: 0x1a0a0e, o: 0x2a0008, w: 0xff8a98 },
    game: { len: 16, w: 3, blade: 0x6a0c1c, edge: 0xff4a5a, guard: 0x2a0a10, gw: 5, glow: 0xe62a44, trail: 0xff3048, runes: 0xff4a5a } },
  { hidden: 'void', name: '시공검', en: 'Riftblade', perk: '히든 스킬 위력 1.5배, 히든 게이지 1.5배',
    L: 28, hw: 2, tip: 'point', guard: 'wing', gh: 5, grip: 6, pommel: 2, cracks: true, float: true, gem: true,
    pal: { b: 0x14164a, e: 0xa6b2ff, d: 0x06061a, f: 0x14164a, r: 0x5a6aec, g: 0x2a3088, G: 0x0e1036, j: 0xeef0ff, h: 0x0e1036, H: 0x2a3088, p: 0x2a3088, o: 0x02020a, w: 0xeef0ff },
    game: { len: 15, w: 3, blade: 0x1a1e5a, edge: 0xa6b2ff, guard: 0x2a3088, gw: 4, glow: 0x5a6aec, trail: 0xa6b2ff, runes: 0x5a6aec } },
  { hidden: 'first', name: '천하제일검', en: 'First Under Heaven', perk: '천도와 마도의 능력을 모두 갖고 치명타 30%, 평타 피해 +20%',
    L: 32, hw: 2, tip: 'point', guard: 'wing', gh: 6, grip: 7, pommel: 2, fuller: true, gem: true, glint: true, tassel: true,
    pal: { b: 0xf4f4f8, e: 0xffffff, d: 0xb0a070, f: 0xffd060, g: 0xffd060, G: 0xb08a20, j: 0xff3a3a, h: 0x1a1a22, H: 0xffd060, p: 0xffd060, t: 0xd83a3a, T: 0x8a1e24, o: 0x1a1204, w: 0xffffff },
    game: { len: 17, w: 3, blade: 0xf8f8ff, edge: 0xffffff, guard: 0xffd060, gw: 5, glow: 0xffe890, trail: 0xffe06a } },
];
// ---- 스킬 조합으로 판 중에 고를 수 있는 검: 태극검(천도·마도 속성이 섞임), 속성검 10종(같은 속성 스킬 2개 이상)
FORMS.push({ run: 'taiji', name: '태극검', en: 'Taiji Blade', perk: '천도의 회복과 마도의 흡혈을 함께: 패링 반격 + 체력 4 회복, 타격마다 0.5 흡혈, 치명타 20%',
  L: 28, hw: 2, tip: 'point', guard: 'disk', gh: 4, grip: 6, pommel: 2, taiji: true, gem: true, glint: true,
  pal: { b: 0xe8e8f0, e: 0xffffff, d: 0x14121c, f: 0x2a2836, g: 0x2a2836, G: 0x14121c, j: 0xffffff, h: 0x1a1a22, H: 0xe8e8f0, p: 0xe8e8f0, o: 0x06060a, w: 0xffffff },
  game: { len: 15, w: 3, blade: 0x8a8a9a, edge: 0xffffff, guard: 0x2a2836, gw: 4, glow: 0xe8e8f0, trail: 0xe8e8f0 } });
/** 속성검 평타 효과 설명 */
const ELEM_HIT = ['불태운다', '둔화시킨다', '번개가 주변 적 2명에게 튄다', '적을 밀쳐낸다', '적을 잠시 기절시킨다', '독을 쌓는다', '체력을 회복한다', '빈사의 적을 처형한다', '피해 +25%', '스킬 재사용 대기 0.15초 감소'];
const ELEM_SHAPE = [
  { curve: -2, serrate: 1, guard: 'wing' }, { hw: 1, L: 28, guard: 'halo', glint: true, fuller: true }, { cracks: true, guard: 'spiky' }, { hw: 1, L: 30, curve: -1, guard: 'wing' },
  { tip: 'clip', runes: true, guard: 'cross', caps: true }, { serrate: 2, curve: -2, guard: 'horn' }, { fuller: true, glint: true, guard: 'halo' }, { cracks: true, guard: 'horn' },
  { curve: -3, serrate: 1, guard: 'spiky' }, { float: true, cracks: true, guard: 'wing' },
];
ELEMS.forEach((E, i) => { const R = E.ramp; FORMS.push({ elemSword: i, name: `${E.name}검`, en: `${E.key[0].toUpperCase()}${E.key.slice(1)} Blade`,
  perk: `평타마다 ${ELEM_HIT[i]}, ${E.name} 스킬 피해 +30%`,
  L: 26, hw: 2, tip: 'point', guard: 'cross', gh: 4, grip: 6, pommel: 2, gem: true, ...ELEM_SHAPE[i],
  pal: { b: R[2], e: R[4], d: R[0], f: R[3], r: R[4], s: R[1], R: R[1], g: R[1], G: R[0], j: R[4], h: 0x1a1218, H: R[1], p: R[1], o: mix(0x000000, R[0], 0.4), w: 0xffffff },
  game: { len: 15, w: 3, blade: R[2], edge: R[4], guard: R[1], gw: 4, glow: R[3], trail: R[3] } }); });
export const formIndex = (pred) => FORMS.findIndex(pred);
/** 속성이 기우는 쪽: 천도(빙결·뇌전·바람·신성·공허) / 마도(화염·대지·맹독·암흑·혈기) */
export const ELEM_SIDE = ['dark', 'light', 'light', 'light', 'dark', 'dark', 'light', 'dark', 'dark', 'light'];
/** 지금 스킬 조합으로 고를 수 있는 검들. cur = { path, variant, hidden } (지금 든 검) */
export function swordOptions(skills, lv, cur) {
  const list = skills.filter(Boolean), tier = tierOf(lv), cnt = new Map();
  let L = 0, Dk = 0;
  for (const sk of list) { cnt.set(sk.elem, (cnt.get(sk.elem) ?? 0) + 1); if (ELEM_SIDE[sk.elem] === 'light') L++; else Dk++; }
  const opts = [], same = (c) => (c.variant ?? null) === (cur.variant ?? null) && (c.variant || ((c.path ?? cur.path) === cur.path && (c.hidden ?? null) === (cur.hidden ?? null)));
  const add = (choice, form, why) => { if (!same(choice)) opts.push({ choice, form, why }); };
  if (tier >= 3 && L >= 1) add({ path: 'light', variant: null, hidden: null }, formOf(lv, 'light'), `천도 속성 스킬 ${L}개`);
  if (tier >= 3 && Dk >= 1) add({ path: 'dark', variant: null, hidden: null }, formOf(lv, 'dark'), `마도 속성 스킬 ${Dk}개`);
  if (L >= 2 && Dk >= 2) add({ path: cur.path, variant: 'taiji', hidden: null }, formIndex((f) => f.run === 'taiji'), `천도 ${L} · 마도 ${Dk} — 두 길이 섞였다`);
  for (const [el, n] of cnt) if (n >= 2) add({ path: cur.path, variant: 'e' + el, hidden: null }, formIndex((f) => f.elemSword === el), `${ELEMS[el].name} 스킬 ${n}개`);
  return opts;
}
/** 히든 검 해금 조건. st = 대장간 기록, dex = 발견한 히든 스킬 수. [현재, 목표] */
export const HIDDEN_SWORDS = [
  { key: 'nameless', hint: '천하를 3번 평정하라', prog: (st) => [st.stats.clears, 3] },
  { key: 'pasa', hint: '패링을 누적 300번 성공하라', prog: (st) => [st.stats.parries, 300] },
  { key: 'manggeom', hint: '검에 10가지 속성을 모두 깃들여 보라', prog: (st) => [st.stats.elems.length, 10] },
  { key: 'blood', hint: '10번 쓰러져라 — 패배도 검을 벼린다', prog: (st) => [st.stats.deaths, 10] },
  { key: 'void', hint: '히든 스킬을 30개 발견하라', prog: (st, dex) => [dex, 30] },
  { key: 'first', hint: '다른 히든 검 5자루를 모두 얻고 적을 누적 10,000명 쓰러뜨려라',
    prog: (st) => [st.stats.kills, 10000], extra: (st) => `히든 검 ${st.unlocked.filter((k) => k !== 'first').length}/5`,
    ok: (st) => st.unlocked.filter((k) => k !== 'first').length >= 5 && st.stats.kills >= 10000 },
].map((h) => ({ ...h, form: FORMS.findIndex((f) => f.hidden === h.key) }));
export const hiddenSword = (key) => HIDDEN_SWORDS.find((h) => h.key === key) ?? null;
/** 조건을 채운 히든 검을 연다. 새로 열린 것들의 key를 돌려준다 */
export function checkUnlocks(st, dex = 0) {
  const fresh = [];
  for (const h of HIDDEN_SWORDS) {
    if (st.unlocked.includes(h.key)) continue;
    const [cur, need] = h.prog(st, dex);
    if (h.ok ? h.ok(st) : cur >= need) { st.unlocked.push(h.key); fresh.push(h.key); }
  }
  return fresh;
}
export const PATHS = { light: { name: '천도(天道)', desc: '빛의 길 — 성은검 → 용린검 → 천검' }, dark: { name: '마도(魔道)', desc: '어둠의 길 — 흑요 대검 → 혈귀도 → 악검 멸천' } };
/** 검 색(도색). 검신(b·e·d·f·s)만 바꾼다. need = 지금까지 모은 검혼 총량으로 열림 */
export const DYES = [
  { key: 'base', name: '본래 색', need: 0 },
  { key: 'black', name: '흑철', need: 0, d: 0x050408, b: 0x141218, f: 0x221e2a, e: 0x5a5868, trail: 0x8a80a0 },
  { key: 'crimson', name: '적혈', need: 150, d: 0x3a0610, b: 0x8c1024, f: 0xc0203a, e: 0xff8a98, trail: 0xff5a6a },
  { key: 'silver', name: '백은', need: 300, d: 0x7a8090, b: 0xc8ccd8, f: 0xe8ecf4, e: 0xffffff, trail: 0xeaf0ff },
  { key: 'jade', name: '비취', need: 500, d: 0x0e4a3a, b: 0x2a9a7a, f: 0x46c8a4, e: 0xb8ffe8, trail: 0x60ffd0 },
  { key: 'amethyst', name: '자수정', need: 800, d: 0x2a0e4a, b: 0x6a2aa8, f: 0x9a5ae6, e: 0xe0c0ff, trail: 0xc09aff },
  { key: 'gold', name: '황금', need: 1200, d: 0x7a5010, b: 0xd0a030, f: 0xffd060, e: 0xfff4c0, trail: 0xffe06a },
];
export const dyeOf = (key) => DYES.find((d) => d.key === key) ?? DYES[0];
/** 이전 이름 호환 */
export const TIERS = FORMS;

const STAGE_LV = [0, 3, 6, 9, 12, 15];
/** 강화 단계 0~5 */
export const tierOf = (lv) => { let t = 0; for (let i = 0; i < STAGE_LV.length; i++) if (lv >= STAGE_LV[i]) t = i; return t; };
/** 강화 수치 + 길 → 검 모양 번호 (FORMS) */
export const formOf = (lv, path = 'light') => { const t = tierOf(lv); return t < 3 ? t : (path === 'dark' ? 6 : 3) + t - 3; };
/** 다음 강화 비용(검혼) */
export const costOf = (lv) => Math.round(12 * Math.pow(1.3, lv));
/** 다음 강화 성공 확률 (0~1). +5까지는 확정. 실패해도 단계는 내려가지 않고 '장인의 기운'이 쌓인다 */
export const rateOf = (lv) => [1, 1, 1, 1, 1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.45, 0.4, 0.35, 0.3, 0.25][lv] ?? 0;
/** 실패할 때마다 다음 시도 확률 +(기본 확률의 절반), 100%면 확정 */
export const bonusOf = (st) => Math.min(1, rateOf(st.lv) + st.fails * rateOf(st.lv) * 0.5);

/** 검 능력치: 평타 피해 배율, 사거리 보너스, 단계·모양, 능력 */
export function swordStats(lv, path = 'light', dye = 'base', hidden = null, variant = null) {
  const tier = tierOf(lv), dark = path === 'dark';
  const st = { lv, tier, path, dye, hidden, form: formOf(lv, path), dmg: (1 + 0.07 * lv) * (dark && tier >= 5 ? 1.25 : 1), reach: lv * 0.5,
    wave: tier >= 1, crit: tier >= 2 ? 0.15 : 0, counter: tier >= 3, holy: !dark && tier >= 3,
    shadow: !dark && tier >= 4, leech: dark && tier >= 4 ? 0.7 : 0, heaven: !dark && tier >= 5, ruin: dark && tier >= 5,
    comboCap: 300, speedCap: 150, parryWin: tier >= 3 ? 0.18 : 0.14, parryMul: 1, hiddenMul: 1, gaugeMul: !dark && tier >= 5 ? 1.5 : 1, allElem: false, berserk: false };
  st.variant = variant; st.elemSword = null;
  if (variant === 'taiji') { Object.assign(st, { form: formIndex((f) => f.run === 'taiji'), holy: true, counter: true, leech: Math.max(st.leech, 0.5), crit: Math.max(st.crit, 0.2), parryWin: Math.max(st.parryWin, 0.18) }); return st; }
  if (variant && variant[0] === 'e') { const el = +variant.slice(1); st.elemSword = el; st.form = formIndex((f) => f.elemSword === el); return st; }
  const H = hidden ? hiddenSword(hidden) : null;
  if (!H) return st;
  st.form = H.form;
  switch (hidden) {
    case 'nameless': st.comboCap = 1500; st.speedCap = 300; break;
    case 'pasa': st.parryWin = 0.22; st.parryMul = 3; break;
    case 'manggeom': st.allElem = true; break;
    case 'blood': st.berserk = true; st.leech = Math.max(st.leech, 0.5); break;
    case 'void': st.hiddenMul = 1.5; st.gaugeMul *= 1.5; break;
    case 'first': Object.assign(st, { crit: 0.3, counter: true, holy: true, shadow: true, leech: 0.5, heaven: true, gaugeMul: 1.5, dmg: st.dmg * 1.2, parryWin: 0.18 }); break;
  }
  return st;
}

export function loadForge() {
  try { const s = JSON.parse(localStorage.getItem(STORE) || 'null'); if (s && typeof s.lv === 'number') return { lv: s.lv, souls: s.souls | 0, fails: s.fails | 0, total: s.total | 0, path: s.path === 'dark' ? 'dark' : 'light', dye: s.dye ?? 'base',
    hidden: s.hidden ?? null, unlocked: Array.isArray(s.unlocked) ? s.unlocked : [], stats: { ...newStats(), ...(s.stats ?? {}) } }; } catch { /* 저장소 없음 */ }
  return { lv: 0, souls: 0, fails: 0, total: 0, path: 'light', dye: 'base', hidden: null, unlocked: [], stats: newStats() };
}
/** 여러 판에 걸친 기록 (히든 검 조건) */
function newStats() { return { runs: 0, clears: 0, deaths: 0, parries: 0, kills: 0, elems: [] }; }
export function saveForge(st) { try { localStorage.setItem(STORE, JSON.stringify(st)); } catch { /* 저장 불가 */ } }

/** 강화 한 번. 결과: { ok, cost, rate } — st를 고친다 */
export function enhance(st, rnd = Math.random) {
  if (st.lv >= MAX_LV) return { ok: false, max: true };
  const cost = costOf(st.lv), rate = bonusOf(st);
  if (st.souls < cost) return { ok: false, poor: true, cost };
  st.souls -= cost;
  const ok = rnd() < rate;
  if (ok) { st.lv++; st.fails = 0; } else st.fails++;
  return { ok, cost, rate };
}

// ---- 픽셀 검 만들기 --------------------------------------------------------------------------------------------
// 2배 해상도(Q=2)로 찍는다: 검신은 폭이 칼끝으로 갈수록 곡선으로 좁아지고(distal taper), 단면 명암 6단,
// 홈(fuller)은 파인 듯 위가 밝고 안이 어둡고, 비스듬한 반사광 두 줄, 금속 부품은 위 모서리 밝게·아래 어둡게,
// 손잡이는 사선으로 감고, 외곽선은 옆 색을 어둡게 한 색(sel-out)이라 덩어리가 부드럽다.
const Q = 2;
const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const cache = new Map();
/** 검 한 자루의 픽셀: { w, h, px: Int32Array(색, 빈칸 -1) } */
export function swordPixels(form, dye = 'base') {
  const key = form + ':' + dye;
  if (cache.has(key)) return cache.get(key);
  const T = FORMS[form], D = dyeOf(dye);
  const P = D.key === 'base' ? T.pal : { ...T.pal, b: D.b, e: D.e, d: D.d, f: T.pal.f === T.pal.b ? D.b : D.f, s: D.d, R: D.d };
  const hw = T.hw * Q * 0.85 + 0.6, L = Math.round(T.L * Q * 1.3), gh = T.gh * Q, curve = (T.curve ?? 0) * Q;
  const pad = 3, gripL = T.grip * Q, pr = T.pommel * Q * 0.7 + 1.2;
  const Wd = Math.ceil(pad + pr * 2 + gripL + 6 + (T.float ? 3 : 0) + L + pad + 2);
  const top = Math.ceil(Math.max(gh + 3, hw + Math.abs(curve) + 3)) + pad;
  const Ht = top + Math.ceil(Math.max(gh + 3, hw + 2)) + pad + (T.tassel ? 7 * Q : 0);
  const cy = top;
  const px = new Int32Array(Wd * Ht).fill(-1), kind = new Uint8Array(Wd * Ht); // 1 검신 2 금속 3 손잡이 4 장식
  const set = (x, y, c, k = 2) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < Wd && y < Ht) { px[y * Wd + x] = c; kind[y * Wd + x] = k; } };
  const get = (x, y) => (x >= 0 && y >= 0 && x < Wd && y < Ht ? px[y * Wd + x] : -1);
  const pcx = pad + pr, hx0 = Math.round(pcx + pr - 1), gx = hx0 + gripL, bx = gx + 4 + (T.float ? 3 : 0); // float: 검신이 코등이에서 떨어져 떠 있다

  // 손잡이: 사선 감기
  const gh2 = T.hw > 1 ? 2 : 1;
  for (let x = hx0; x < gx; x++) for (let dy = -gh2; dy <= gh2; dy++) {
    const wrap = ((x + dy * 1) % 4 + 4) % 4 < 2;
    let c = wrap ? P.H : P.h;
    if (dy === -gh2) c = mix(c, 0xffffff, 0.25); else if (dy === gh2) c = mix(c, 0x000000, 0.35);
    set(x, cy + dy, c, 3);
  }
  // 손잡이 끝(폼멜): 둥근 구슬
  for (let y = -Math.ceil(pr); y <= Math.ceil(pr); y++) for (let x = -Math.ceil(pr); x <= Math.ceil(pr); x++) {
    if (x * x + y * y > pr * pr) continue;
    set(pcx + x, cy + y, y < 0 ? P.p : (P.G ?? P.p), 2);
  }
  if (T.guard === 'spiky' || T.guard === 'horn') for (let k = 1; k <= Q + 1; k++) set(pcx - pr - k + 1, cy, P.p, 2); // 뾰족한 끝
  // 코등이
  const G = (x, y) => set(x, y, y < cy ? P.g : y > cy ? (P.G ?? P.g) : P.g, 2);
  if (T.guard === 'cross' || T.guard === 'spiky') {
    for (let dy = -gh; dy <= gh; dy++) { const end = Math.abs(dy) >= gh - 1; for (let dx = end ? 1 : 0; dx < (end ? 3 : 4); dx++) G(gx + dx, cy + dy); }
    if (T.caps) for (const sg of [-1, 1]) for (let a = 0; a < 8; a++) { const r = 1.6; G(gx + 1.5 + Math.cos(a) * r, cy + sg * (gh + 1) + Math.sin(a) * r); }
    if (T.guard === 'spiky') for (const sg of [-1, 1]) for (let k = 0; k < 2 * Q + 1; k++) { G(gx + 3 + k, cy + sg * (gh - k * 0.7)); G(gx - k * 0.6, cy + sg * (gh - 1 - k * 0.8)); }
  } else if (T.guard === 'disk') {
    const rx = 2.6, ry = gh + 1;
    for (let dy = -ry; dy <= ry; dy++) for (let dx = -3; dx <= 3; dx++) if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) G(gx + 1.5 + dx, cy + dy);
  } else {
    // wing·halo: 끝이 칼끝 쪽으로 휜 날개, horn: 손잡이 쪽으로 휜 뿔
    const sweep = T.guard === 'halo' ? 0.85 : T.guard === 'horn' ? -0.75 : 0.55, thick = T.guard === 'halo' ? 4 : 3;
    for (let dy = -gh; dy <= gh; dy++) {
      const k = Math.abs(dy), bend = sweep * k * k / gh, th = k < 3 ? 4 : Math.max(2, thick - (k > gh - 2 ? 1 : 0));
      for (let dx = 0; dx < th; dx++) G(gx + bend + dx - (sweep < 0 ? 0 : 0), cy + dy);
      if (T.guard === 'halo' && k > 3 && k % 3 === 0) for (let f = 1; f <= 2; f++) G(gx + bend - f, cy + dy + Math.sign(dy) * f * 0.5); // 깃털
    }
  }
  // 검신
  const tl = (T.hw * Q + 2) * (T.tip === 'clip' ? 1.8 : 3.4);
  const R = T.rainbow ? null : [mix(P.d, 0x000000, 0.25), P.d, mix(P.d, P.b, 0.5), P.b, mix(P.b, P.e, 0.55), P.e];
  const cols = [];
  for (let i = 0; i < L; i++) {
    const t = i / (L - 1), x = bx + i, left = L - 1 - i;
    if (T.segments && t > 0.1 && t < 0.92 && i % (7 * Q) >= 7 * Q - 2) continue; // 떠 있는 조각 사이 틈
    const c0 = cy + curve * t * t;
    let w = hw * (1 - 0.14 * t);
    if (T.segments && t > 0.1 && t < 0.92) { const sp = i % (7 * Q), d2 = Math.min(sp + 1, 7 * Q - 2 - sp); if (d2 < 3) w *= 0.55 + d2 * 0.15; } // 조각 끝은 뾰족하게
    let topY = c0 - w, botY = c0 + w;
    if (left < tl) {
      const k = left / tl;
      if (T.tip === 'clip') { topY = c0 - w + 2 * w * (1 - k); botY = c0 + w * Math.min(1, 0.35 + k * 1.2); }
      else { const s2 = Math.pow(k, 0.8); topY = c0 - w * s2; botY = c0 + w * s2; }
    }
    cols.push(i);
    for (let y = Math.floor(topY); y <= Math.ceil(botY); y++) {
      const yc = y + 0.5; if (yc < topY - 0.15 || yc > botY + 0.15) continue;
      const v = (yc - c0) / w; // -1 위(날) … +1 아래(등)
      let c;
      if (T.taiji) { const bnd = Math.sin(t * Math.PI * 2.2 + 0.4) * 0.6; c = v < bnd ? (v < -0.7 ? 0xffffff : v < bnd - 0.25 ? P.b : mix(P.b, 0x8a8a9a, 0.5)) : (v > 0.7 ? 0x06060a : v > bnd + 0.25 ? P.d : P.f); } else
      if (T.rainbow) { const f = Math.min(8.999, t * 9), i0 = Math.floor(f), E = ELEMS[i0].ramp, F = ELEMS[i0 + 1].ramp, k2 = Math.round((f - i0) * 3) / 3, ri = v < -0.6 ? 4 : v < -0.1 ? 3 : v < 0.5 ? 2 : 1; c = mix(E[ri], F[ri], k2); }
      else c = R[v < -0.72 ? 5 : v < -0.3 ? 4 : v < 0.2 ? 3 : v < 0.65 ? 2 : 1];
      if (y === Math.ceil(botY) || yc > botY - 0.6) c = T.rainbow ? c : R[0];
      // 홈: 파인 듯 — 위 테두리 밝고 안은 어둡다
      if (T.fuller && !T.rainbow && t > 0.04 && t < 0.72 && left > tl) { if (Math.abs(v) < 0.2) c = mix(P.f, R[1], 0.35); else if (v >= -0.42 && v < -0.2) c = mix(R[4], 0xffffff, 0.2); }
      // 리카소(코등이 바로 앞의 날 없는 부분)
      if (i < 2 * Q) c = mix(c, R ? R[1] : c, 0.45);
      // 무늬
      if (T.runes && t > 0.08 && t < 0.82 && Math.abs(v) < 0.34 && i % (4 * Q) < Q) c = (i + y) % 2 ? P.r : mix(P.r, 0xffffff, 0.35);
      if (T.cracks && t > 0.05 && t < 0.88 && Math.abs(yc - (c0 + Math.sin(i * 0.45) * w * 0.45)) < 0.7) c = P.r;
      if (T.scales && v > -0.6 && v < 0.6 && (((i + y) % 5 === 0) || ((i - y) % 5 === 0))) c = P.s;
      if (T.rust && v > -0.7 && hash(i >> 1, y >> 1) < 0.16) c = mix(P.R, c, hash(i, y) * 0.5);
      set(x, y, c, 1);
    }
    // 톱날
    if (T.serrate && t > 0.1 && t < 0.86 && left > tl) {
      const ph = i % (3 * Q);
      if (ph < 2) set(x, Math.floor(topY) - 1 - (ph === 0 ? 1 : 0), ph === 0 ? P.e : mix(P.e, P.b, 0.4), 1);
      if (T.serrate > 1 && ph >= 3 && ph < 5) set(x, Math.ceil(botY) + 1 + (ph === 3 ? 1 : 0), P.d, 1);
    }
  }
  // 반사광: 비스듬한 두 줄 (검신 위에만)
  if (!T.rainbow) for (const [g0, a, wd] of [[0.16, 0.3, 3], [0.22, 0.45, 1], [0.52, 0.22, 1]]) {
    const gx0 = bx + L * g0;
    for (let y = 0; y < Ht; y++) for (let k = 0; k < wd; k++) { const x = Math.round(gx0 + (y - cy) * 0.7 + k); if (kind[y * Wd + x] === 1) px[y * Wd + x] = mix(px[y * Wd + x], 0xffffff, a); }
  }
  if (T.glint) { const gx1 = bx + L - tl - 3, gy = Math.round(cy + curve * ((gx1 - bx) / L) ** 2 - hw * 0.8); set(gx1, gy, 0xffffff, 1); set(gx1 - 1, gy, mix(P.e, 0xffffff, 0.5), 1); set(gx1, gy - 1, mix(P.e, 0xffffff, 0.5), 1); }
  // 보석: 다이아몬드
  if (T.gem) { const jx = gx + 1.5, j = P.j; for (const [dx, dy, t2] of [[0, -1, 0.5], [-1, 0, 0.3], [0, 0, 0], [1, 0, -0.3], [0, 1, -0.5]]) set(jx + dx, cy + dy, t2 > 0 ? mix(j, 0xffffff, t2) : mix(j, 0x000000, -t2), 4); set(jx - 1, cy - 1, 0xffffff, 4); }
  // 술 장식
  if (T.tassel) {
    const tx = Math.round(pcx), ty = Math.round(cy + pr);
    for (let k = 1; k <= 3 * Q; k++) set(tx + (k > 3 ? 1 : 0), ty + k, P.t, 4);
    for (let k = 0; k < 3 * Q; k++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) <= 1 + k / 3) set(tx + 1 + dx, ty + 3 * Q + 1 + k, (dx + k) % 3 === 0 ? P.T : P.t, 4);
  }
  // 금속 부품 모서리: 위가 비면 밝게, 아래가 비면 어둡게
  const src = px.slice();
  for (let y = 0; y < Ht; y++) for (let x = 0; x < Wd; x++) {
    const i = y * Wd + x; if (src[i] < 0 || kind[i] !== 2) continue;
    if (y === 0 || src[i - Wd] < 0) px[i] = mix(src[i], 0xffffff, 0.4);
    else if (y === Ht - 1 || src[i + Wd] < 0) px[i] = mix(src[i], 0x000000, 0.35);
    else if (x === 0 || src[i - 1] < 0) px[i] = mix(src[i], 0xffffff, 0.15);
  }
  // 외곽선: 옆 색을 어둡게 (sel-out)
  const filled = px.slice();
  for (let y = 0; y < Ht; y++) for (let x = 0; x < Wd; x++) {
    if (filled[y * Wd + x] >= 0) continue;
    let n = -1;
    for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const c = get(x + a, y + b) >= 0 ? filled[(y + b) * Wd + x + a] : -1; if (c >= 0) { n = c; break; } }
    if (n >= 0) px[y * Wd + x] = mix(P.o, n, 0.28);
  }
  const res = { w: Wd, h: Ht, px };
  cache.set(key, res);
  return res;
}

/** DOM 미리보기: 캔버스에. scale은 예전(1배 해상도) 기준 배율 — 픽셀 하나는 scale/2 */
export function paintSword(canvas, form, scale = 6, dye = 'base') {
  const S = swordPixels(form, dye), k = Math.max(1, Math.round(scale / Q));
  canvas.width = S.w * k; canvas.height = S.h * k;
  canvas.style.width = canvas.width + 'px'; canvas.style.height = canvas.height + 'px';
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
    const c = S.px[y * S.w + x]; if (c < 0) continue;
    ctx.fillStyle = '#' + c.toString(16).padStart(6, '0'); ctx.fillRect(x * k, y * k, k, k);
  }
  return S;
}
