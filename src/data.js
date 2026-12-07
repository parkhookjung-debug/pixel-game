// data.js — 속성 10 × 검술 10 = 스킬 100개, 그리고 5개 조합에서 히든 스킬을 절차적으로 만드는 생성기.
// DOM과 렌더러를 모르는 순수 모듈이라 Node에서도 테스트할 수 있다 (tools/test-data.mjs).

/** 속성: 스킬 이름의 앞부분, 적중 효과, 색. ramp는 어두움 → 밝음 5단계 (팔레트와 이펙트에 같이 쓴다). */
export const ELEMS = [
  { key: 'fire', name: '홍련', kr: '화염', title: '겁화', ramp: [0x4a1206, 0xa0280c, 0xff5a1e, 0xffa040, 0xffe6a0], desc: '3초간 불태운다' },
  { key: 'ice', name: '빙화', kr: '빙결', title: '설월', ramp: [0x0c2a44, 0x1e6496, 0x4ab4e6, 0x9ae6ff, 0xeafcff], desc: '2초간 둔화시킨다' },
  { key: 'thunder', name: '뇌명', kr: '뇌전', title: '천뢰', ramp: [0x3a3008, 0x8c7410, 0xf0cc1e, 0xffee6a, 0xfffde0], desc: '주변 적 2명에게 번개가 튄다' },
  { key: 'wind', name: '질풍', kr: '바람', title: '광풍', ramp: [0x0c3a26, 0x1e8456, 0x46d08a, 0x96f6c0, 0xe6fff2], desc: '범위 +30%, 적을 밀쳐낸다' },
  { key: 'earth', name: '굉지', kr: '대지', title: '태산', ramp: [0x3a220c, 0x7a4e22, 0xc08a4a, 0xe6c088, 0xfff0d6], desc: '적을 잠시 기절시킨다' },
  { key: 'poison', name: '독아', kr: '맹독', title: '만독', ramp: [0x1e3008, 0x4a7414, 0x8cc828, 0xc6f064, 0xf2ffc8], desc: '중첩되는 독을 남긴다' },
  { key: 'light', name: '성광', kr: '신성', title: '성휘', ramp: [0x5a4a1e, 0xb09a4a, 0xf0dc8c, 0xfff4c6, 0xffffff], desc: '적중할 때마다 체력을 회복한다' },
  { key: 'dark', name: '흑야', kr: '암흑', title: '흑야', ramp: [0x1a0c36, 0x46227e, 0x8a4ae6, 0xc09aff, 0xf0e6ff], desc: '빈사의 적을 처형, 보스 피해 +40%' },
  { key: 'blood', name: '혈월', kr: '혈기', title: '혈해', ramp: [0x3a0610, 0x8c1024, 0xe62a44, 0xff8a98, 0xffe0e4], desc: '피해 +40%, 시전 시 체력 3 소모' },
  { key: 'void', name: '허공', kr: '공허', title: '무극', ramp: [0x0e1036, 0x2a3088, 0x5a6aec, 0xa6b2ff, 0xeef0ff], desc: '재사용 대기시간 -25%' },
];

/** 검술: 스킬 이름의 뒷부분, 동작과 발동 방식(how). cd = 기본 재사용 대기(초).
 *  look = 속성이 이 검술을 어떤 모양으로 바꾸는지 (wave 날리기 · drop 떨어지기/솟기 · ring 몸 주위 · orb 도는 비검) */
export const ARCHS = [
  { key: 'wave', name: '참월파', suffix: '참', cd: 3, look: 'wave', how: '모으기', howDesc: '누르고 있으면 힘을 모으고, 놓으면 날린다 (가득 모으면 크기 1.6배·피해 2배)', desc: '전방으로 검기를 날린다' },
  { key: 'spin', name: '선풍참', suffix: '선', cd: 4, look: 'ring', how: '유지', howDesc: '누르고 있는 동안 계속 돈다 (최대 2초, 도는 동안 천천히 움직인다)', desc: '몸을 회전시켜 주변을 벤다' },
  { key: 'dash', name: '섬광보', suffix: '섬', cd: 4, look: 'drop', how: '연속', howDesc: '0.8초 안에 다시 누르면 최대 세 번까지 이어서 돌진한다', desc: '전방으로 돌진하며 경로의 적을 벤다 (무적)' },
  { key: 'strike', name: '천강검', suffix: '강', cd: 5, look: 'drop', how: '표식', howDesc: '누르면 가까운 적 5명에게 표식, 다시 누르면(또는 3초 뒤) 한꺼번에 내리꽂는다', desc: '표식한 적들 위로 검을 내리꽂는다' },
  { key: 'shield', name: '검막', suffix: '벽', cd: 9, look: 'ring', how: '반격', howDesc: '막아 낸 공격이 많을수록 끝날 때 크게 터진다', desc: '2.5초간 모든 공격을 자동으로 패링·반사한다' },
  { key: 'orbit', name: '비검진', suffix: '륜', cd: 8, look: 'orb', how: '사출', howDesc: '도는 동안 다시 누르면 비검을 적에게 날려 보낸다', desc: '5초간 비검 세 자루가 주위를 돈다' },
  { key: 'cross', name: '십자참', suffix: '십', cd: 4, look: 'wave', how: '설치', howDesc: '발밑에 검인을 새긴다. 적이 밟거나 3초가 지나면 네 방향으로 터진다', desc: '검인에서 네 방향으로 검기가 터진다' },
  { key: 'rain', name: '검우', suffix: '우', cd: 6, look: 'drop', how: '조준', howDesc: '누르고 있으면 떨어질 자리가 앞으로 밀려 나가고, 놓으면 쏟아진다', desc: '조준한 자리에 검의 비를 내린다' },
  { key: 'chain', name: '연환섬', suffix: '연', cd: 7, look: 'drop', how: '즉발', howDesc: '바로 나간다. 마지막 일격은 크게 터진다', desc: '적 최대 6명 사이를 순간이동하며 벤다' },
  { key: 'buff', name: '검심', suffix: '심', cd: 12, look: 'drop', how: '즉발', howDesc: '바로 나간다. 검심 동안 평타 네 번째마다 속성 일격이 함께 터진다', desc: '5초간 평타 속도 +60%, 피해 +50%' },
];

/** 속성이 검술의 모양을 바꾸는 방식 (색만 다른 게 아니라 움직임·뒤끝이 다르다) */
export const LOOKS = {
  fire: { wave: '불꽃 초승달이 지나간 자리에 불길이 남는다', drop: '불타는 운석이 비스듬히 떨어져 불바다를 남긴다', ring: '불꽃 고리가 겹겹이 퍼져 나간다', orb: '불덩이' },
  ice: { wave: '얼음창 세 자루가 날아가 부서지며 파편을 흩뿌린다', drop: '고드름이 떨어지고 바닥이 얼어 적이 느려진다', ring: '얼음 가시가 둥글게 솟는다', orb: '얼음 결정' },
  thunder: { wave: '번개 줄기가 순식간에 전방을 꿰뚫는다', drop: '하늘에서 벼락이 곧바로 내리친다', ring: '전격 구체가 주변 적에게 번개를 뻗는다', orb: '번개 구슬' },
  wind: { wave: '회오리가 천천히 나아가며 적을 빨아들인다', drop: '작은 회오리가 내려앉아 적을 한데 모은다', ring: '회오리가 적을 끌어당겼다가 날려 보낸다', orb: '바람 칼날' },
  earth: { wave: '땅에서 바위 가시가 차례로 솟구친다', drop: '땅속에서 바위 기둥이 솟고 충격파가 퍼진다', ring: '땅을 내려찍어 충격파가 퍼진다', orb: '돌덩이' },
  poison: { wave: '독 덩어리를 던져 독 웅덩이를 남긴다', drop: '독액이 떨어져 웅덩이가 된다', ring: '독안개가 몸 주위에 퍼진다', orb: '독 거품' },
  light: { wave: '빛의 광선을 길게 내뿜는다', drop: '하늘에서 빛기둥이 내려온다', ring: '빛살이 사방으로 뻗는다', orb: '빛의 별' },
  dark: { wave: '검은 구체가 적을 끌어당기다 터진다', drop: '그림자에서 검은 가시가 솟고 잠시 뒤 한 번 더 터진다', ring: '소용돌이가 적을 빨아들인다', orb: '검은 구슬' },
  blood: { wave: '피의 낫이 날아갔다 되돌아오며 체력을 채운다', drop: '바닥에서 피의 가시가 솟고 체력을 빨아온다', ring: '피의 소용돌이가 벤 만큼 체력을 흡수한다', orb: '핏방울' },
  void: { wave: '검기가 공간을 건너뛰며 나아가고, 지난 자리가 한 번 더 베인다', drop: '허공에 균열이 열려 X자로 벤 뒤 한 번 더 벤다', ring: '주위 허공 여기저기서 검이 튀어나와 벤다', orb: '허공 조각' },
};

/** 스킬 100개: id = 검술 × 10 + 속성 */
export const SKILLS = [];
for (let a = 0; a < ARCHS.length; a++) for (let e = 0; e < ELEMS.length; e++) {
  const A = ARCHS[a], E = ELEMS[e];
  SKILLS.push({
    id: a * 10 + e, arch: a, elem: e, archKey: A.key, elemKey: E.key,
    name: `${E.name} ${A.name}`,
    cd: Math.round(A.cd * (E.key === 'void' ? 0.75 : 1) * 100) / 100,
    ramp: E.ramp, color: E.ramp[2], hi: E.ramp[4],
    how: A.how, howDesc: A.howDesc,
    desc: A.look === 'orb' ? `5초간 ${LOOKS[E.key].orb} 세 개가 주위를 돈다.` : `${A.desc}. ${LOOKS[E.key][A.look]}.`, edesc: `${E.kr}: ${E.desc}.`,
  });
}

// ---- 시드 도구 -------------------------------------------------------------------------------------------------
export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- 히든 스킬 -----------------------------------------------------------------------------------------------
// 100C5 = 75,287,520개 조합을 손으로 만들 수 없으니, 조합 자체를 설계도로 쓴다.
//   1) 정렬한 5개 id → 해시 = 시드. 같은 조합은 언제나 같은 히든 스킬, 다른 조합은 다른 스킬.
//   2) 속성 구성 → 색 팔레트, 적중 효과(5개 속성 효과가 전부 실린다), 이름 머리.
//   3) 검술 구성 → 화면 전체를 채우는 '레이어'. 서로 다른 검술 하나마다 레이어 하나 (최대 5겹).
//      레이어마다 시드에서 뽑은 개수·속도·각도·회전 방향이 달라 같은 검술 구성이어도 모양이 다르다.
//   4) 다양성(서로 다른 속성 수, 검술 수)과 특수 조합(같은 속성 5개 = 순(純), 모두 다름 = 만상(萬象)) → 위력과 칭호.
const MID = ['천', '만', '무', '극', '멸', '섬', '귀', '황', '신', '룡', '혼', '령', '월', '성', '진', '파', '광', '류', '화', '겁', '명', '현', '태', '운'];
const FORMS = ['일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];

export const C100_5 = 75287520;

/** 5개 조합의 사전식 순번 (0 .. C(100,5)-1): '제 n 식' 번호로 쓴다 — 조합마다 하나뿐인 번호 */
export function comboIndex(ids) {
  const s = [...ids].sort((a, b) => a - b), n = 100, k = 5;
  const C = (a, b) => { if (b < 0 || b > a) return 0; let r = 1; for (let i = 1; i <= b; i++) r = (r * (a - b + i)) / i; return Math.round(r); };
  let idx = 0, prev = -1;
  for (let i = 0; i < k; i++) {
    for (let v = prev + 1; v < s[i]; v++) idx += C(n - 1 - v, k - 1 - i);
    prev = s[i];
  }
  return idx;
}

export function genHidden(ids) {
  if (!ids || ids.length !== 5) return null;
  const sorted = [...ids].sort((a, b) => a - b);
  const seed = hashStr(sorted.join(','));
  const rng = mulberry32(seed);
  const sk = sorted.map((i) => SKILLS[i]);
  const ec = new Array(10).fill(0), ac = new Array(10).fill(0);
  for (const s of sk) { ec[s.elem]++; ac[s.arch]++; }
  const byCount = (c) => c.map((n, i) => [n, i, rng()]).filter((x) => x[0] > 0).sort((a, b) => b[0] - a[0] || a[2] - b[2]).map((x) => x[1]);
  const elems = byCount(ec), archs = byCount(ac);
  const domE = elems[0], domA = archs[0];

  const layers = archs.map((a, i) => ({
    arch: a, key: ARCHS[a].key, weight: ac[a],
    n: 3 + Math.floor(rng() * 5) + ac[a] * 2,
    speed: 0.6 + rng() * 1.2, angle: rng() * Math.PI * 2, rot: rng() < 0.5 ? -1 : 1,
    p1: rng(), p2: rng(), p3: rng(), elem: elems[i % elems.length],
  }));

  const pure = elems.length === 1, all = elems.length === 5 && archs.length === 5, mono = archs.length === 1;
  const m1 = MID[Math.floor(rng() * MID.length)];
  let m2 = MID[Math.floor(rng() * MID.length)]; if (m2 === m1) m2 = MID[(MID.indexOf(m1) + 7) % MID.length];
  const head = pure ? '순(純)' : all ? '만상(萬象)' : mono ? '극(極)' : '';
  const title = elems.slice(0, 2).map((e) => ELEMS[e].title).join('');
  const name = `${head ? head + ' ' : ''}${title} · ${m1}${m2}${ARCHS[domA].suffix}`;
  const index = comboIndex(sorted);
  const form = `비오의 제${(index + 1).toLocaleString('ko-KR')}식`;
  const code = seed.toString(16).toUpperCase().padStart(8, '0');

  const power = Math.round((220 + 35 * elems.length + 35 * archs.length) * (pure || all || mono ? 1.5 : 1));
  const palette = [];
  for (const e of elems) palette.push(ELEMS[e].ramp[2], ELEMS[e].ramp[3]);
  palette.push(ELEMS[domE].ramp[4]);

  const blurb = `${layers.map((l) => ARCHS[l.arch].name).join(' + ')} — 화면 전체에 겹쳐 펼쳐진다. ` +
    `${elems.map((e) => ELEMS[e].kr).join('·')} 속성이 모든 적에게 실린다.`;
  return { ids: sorted, seed, code, index, name, form, head, elems, archs, domE, domA, layers, power, palette, blurb, duration: 3.4 };
}
