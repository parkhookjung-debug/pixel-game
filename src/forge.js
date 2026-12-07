// forge.js — 검 강화. 판을 거듭하며 모은 검혼(劍魂)으로 검을 +0 → +15까지 강화한다.
// 3강마다 검의 모양(형태)이 바뀌고 새 능력이 붙는다. 진행은 브라우저(localStorage)에 남는다.
//
// 검 모양은 여러 게임의 "단계별 무기" 관례를 참고해 만든 원형(archetype)이다:
//   시작 무기의 녹슨 단검 → 기사의 장검 → 무협의 청강검(술 장식) → 다크 판타지의 대검(룬) → 용 무기(곡도·비늘) → 마지막 빛의 검(떠 있는 조각)
// 특정 게임의 무기를 옮긴 것이 아니라, 아래 수치(길이·폭·코등이 모양·장식)로 픽셀을 절차적으로 찍는다.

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
    L: 30, hw: 2, tip: 'point', guard: 'halo', gh: 6, grip: 6, pommel: 2, segments: true, fuller: true, gem: true, glint: true,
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
];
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
export function swordStats(lv, path = 'light', dye = 'base') {
  const tier = tierOf(lv), dark = path === 'dark';
  return { lv, tier, path, dye, form: formOf(lv, path), dmg: (1 + 0.07 * lv) * (dark && tier >= 5 ? 1.25 : 1), reach: lv * 0.5,
    wave: tier >= 1, crit: tier >= 2 ? 0.15 : 0, counter: tier >= 3, holy: !dark && tier >= 3,
    shadow: !dark && tier >= 4, leech: dark && tier >= 4 ? 0.7 : 0, heaven: !dark && tier >= 5, ruin: dark && tier >= 5 };
}

export function loadForge() {
  try { const s = JSON.parse(localStorage.getItem(STORE) || 'null'); if (s && typeof s.lv === 'number') return { lv: s.lv, souls: s.souls | 0, fails: s.fails | 0, total: s.total | 0, path: s.path === 'dark' ? 'dark' : 'light', dye: s.dye ?? 'base' }; } catch { /* 저장소 없음 */ }
  return { lv: 0, souls: 0, fails: 0, total: 0, path: 'light', dye: 'base' };
}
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
// 글자 격자 하나 = 픽셀 하나. 칼끝이 오른쪽. 글자는 팔레트(pal) 키.
const cache = new Map();
export function swordPixels(form) {
  if (cache.has(form)) return cache.get(form);
  const T = FORMS[form];
  const curveMax = Math.abs(T.curve ?? 0);
  const pad = 2, gt = 3;
  const Wd = pad + 3 + T.grip + gt + T.L + pad + 2;
  const top = Math.max(T.gh, T.hw + curveMax) + pad;
  const Ht = top + Math.max(T.gh, T.hw) + pad + (T.tassel ? 6 : 0) + 1;
  const cy = top;
  const grid = Array.from({ length: Ht }, () => Array(Wd).fill('.'));
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < Wd && y < Ht) grid[y][x] = c; };
  // 손잡이 끝 → 손잡이 → 코등이 → 검신
  const px = pad + 1, hx0 = px + 2, gx = hx0 + T.grip, bx = gx + gt;
  for (let dy = -T.pommel; dy <= T.pommel; dy++) for (let dx = 0; dx < 2; dx++) if (!(T.pommel > 1 && Math.abs(dy) === T.pommel && dx === 0)) set(px + dx - (Math.abs(dy) < T.pommel ? 0 : 0), cy + dy, dy > 0 ? 'G' : 'p');
  if (T.guard === 'spiky') set(px - 1, cy, 'p');
  for (let x = hx0; x < gx; x++) { set(x, cy - 1, (x - hx0) % 2 ? 'H' : 'h'); set(x, cy, 'h'); set(x, cy + 1, (x - hx0) % 2 ? 'h' : 'H'); }
  // 코등이
  const gcol = (dy) => (dy > 0 ? 'G' : 'g');
  if (T.guard === 'cross' || T.guard === 'spiky') {
    for (let dy = -T.gh; dy <= T.gh; dy++) for (let dx = 0; dx < 2; dx++) set(gx + dx, cy + dy, gcol(dy));
    if (T.caps) for (const s of [-1, 1]) { set(gx - 1, cy + s * T.gh, gcol(s)); set(gx + 2, cy + s * T.gh, gcol(s)); }
    if (T.guard === 'spiky') for (const s of [-1, 1]) { set(gx + 2, cy + s * T.gh, gcol(s)); set(gx + 3, cy + s * (T.gh - 1), gcol(s)); set(gx - 1, cy + s * (T.gh - 1), gcol(s)); set(gx + 2, cy, 'r'); }
  } else if (T.guard === 'disk') {
    for (let dy = -T.gh; dy <= T.gh; dy++) for (let dx = -1; dx < 3; dx++) { if (Math.abs(dy) === T.gh && (dx === -1 || dx === 2)) continue; set(gx + dx, cy + dy, gcol(dy)); }
  } else if (T.guard === 'wing' || T.guard === 'halo' || T.guard === 'horn') {
    // wing·halo: 끝이 칼끝 쪽으로 휜 날개, horn: 손잡이 쪽으로 휜 뿔
    const sweep = T.guard === 'halo' ? 0.9 : T.guard === 'horn' ? -0.8 : 0.6, thick = T.guard === 'halo' ? 3 : 2;
    for (let dy = -T.gh; dy <= T.gh; dy++) {
      const k = Math.abs(dy), x0 = gx + Math.round(k * sweep) - (k ? 1 : 0);
      for (let dx = 0; dx < (k < 2 ? 3 : thick); dx++) set(x0 + dx, cy + dy, gcol(dy));
      if (T.guard === 'halo' && k >= 2 && k % 2 === 0) set(x0 - 1, cy + dy, 'g'); // 깃털 끝
    }
  }
  if (T.gem) { set(gx + 1, cy, 'j'); }
  // 검신
  const taper = T.tip === 'clip' ? T.hw + 2 : T.hw + 3;
  for (let i = 0; i < T.L; i++) {
    const t = i / (T.L - 1), x = bx + i;
    if (T.segments && t > 0.12 && t < 0.92 && i % 7 === 6) continue; // 떠 있는 조각 사이 틈
    const off = Math.round((T.curve ?? 0) * t * t), left = T.L - 1 - i;
    let up = T.hw, dn = T.hw;
    if (left < taper) {
      const k = left / taper; // 1 → 0
      if (T.tip === 'clip') { up = Math.round(T.hw * k * 2 - T.hw); dn = T.hw; if (left === 0) dn = Math.max(0, T.hw - 1); }
      else { up = dn = Math.floor(T.hw * k + 0.35); }
    }
    for (let dy = -up; dy <= dn; dy++) {
      let c = 'b';
      if (dy === -up && up >= 0 && (up > 0 || dn > 0)) c = 'e';
      else if (dy === dn && dn > 0) c = 'd';
      else if (dy === 0 && T.fuller && t < 0.75) c = 'f';
      if (dy === 0 && T.runes && t > 0.08 && t < 0.82 && i % 4 === 1) c = 'r';
      if (T.scales && dy !== -up && dy !== dn && (i + (dy + 9) * 2) % 3 === 0) c = 's';
      if (T.rust && c !== 'e' && ((i * 37 + dy * 11) % 9 === 0)) c = 'R';
      if (T.cracks && t > 0.06 && t < 0.86 && dy === Math.round(Math.sin(i * 0.9) * (T.hw - 1))) c = 'r';
      set(x, cy + off + dy, c);
    }
    // 톱날: 등(위)에, serrate 2면 배(아래)에도
    if (T.serrate && t > 0.1 && t < 0.88 && i % 3 === 0) { set(x, cy + off - up - 1, 'e'); if (T.serrate > 1) set(x + 1, cy + off + dn + 1, 'd'); }
    if (T.glint && left === taper + 2) set(x, cy + off - up, 'w');
  }
  // 술 장식(청강검)
  if (T.tassel) {
    for (let k = 2; k <= 4; k++) set(px, cy + T.pommel + k - 1, 't');
    for (const dx of [-1, 0, 1]) for (let k = 5; k <= 6; k++) set(px + dx, cy + T.pommel + k - 1, (dx + k) % 2 ? 'T' : 't');
  }
  // 외곽선
  const out = grid.map((row) => row.slice());
  for (let y = 0; y < Ht; y++) for (let x = 0; x < Wd; x++) {
    if (grid[y][x] !== '.') continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => grid[y + b]?.[x + a] && grid[y + b][x + a] !== '.')) out[y][x] = 'o';
  }
  const res = { w: Wd, h: Ht, rows: out.map((r) => r.join('')), pal: T.pal, tip: [bx + T.L, cy] };
  cache.set(form, res);
  return res;
}

/** DOM 미리보기: 캔버스에 큰 픽셀로 */
export function paintSword(canvas, form, scale = 6, dye = 'base') {
  const S = swordPixels(form), D = dyeOf(dye);
  const pal = D.key === 'base' ? S.pal : { ...S.pal, b: D.b, e: D.e, d: D.d, f: FORMS[form].fuller || FORMS[form].cracks || FORMS[form].runes ? S.pal.f === S.pal.b ? D.b : D.f : D.b, s: D.d, R: D.d };
  canvas.width = S.w * scale; canvas.height = S.h * scale;
  canvas.style.width = canvas.width + 'px'; canvas.style.height = canvas.height + 'px';
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
    const ch = S.rows[y][x]; if (ch === '.') continue;
    const c = pal[ch] ?? pal.b;
    ctx.fillStyle = '#' + c.toString(16).padStart(6, '0'); ctx.fillRect(x * scale, y * scale, scale, scale);
  }
  return S;
}
