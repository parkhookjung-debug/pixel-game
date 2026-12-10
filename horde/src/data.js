// 천 번 베기 — 수치와 표. 규칙은 sim.js, 그림은 art.js/render.js.
export const VIEW = { w: 480, h: 270 };

// 강화 수치 글자: 레벨업 카드에 그대로 나온다
const LABEL = {
  dmg: (v) => `피해 +${v}`, n: (v) => `횟수 +${v}`, area: (v) => `범위 +${Math.round(v * 100)}%`,
  cdr: (v) => `재사용 -${Math.round(v * 100)}%`, pierce: (v) => `관통 +${v}`, dur: (v) => `지속 +${v}초`,
  spd: (v) => `속도 +${Math.round(v * 100)}%`, chain: (v) => `연쇄 +${v}`, slow: (v) => `둔화 +${Math.round(v * 100)}%`,
  frz: (v) => `얼림 +${v}초`,
};
export const upText = (u) => Object.keys(u).filter((k) => k !== 'note').map((k) => LABEL[k](u[k])).concat(u.note ? [u.note] : []).join(' · ');

export const WEAPONS = {
  blade: { name: '초승검', desc: '바라보는 쪽을 초승달처럼 벤다. 연격이 늘수록 무겁다.',
    base: { dmg: 16, cd: 1.05, area: 1, n: 1, range: 48 },
    up: [{ dmg: 5 }, { n: 1 }, { area: 0.2 }, { dmg: 8 }, { n: 1, note: '마지막 일격이 검기를 날린다' }, { dmg: 10, area: 0.2 }],
    evo: { with: 'might', to: 'moon' } },
  orbit: { name: '회전검', desc: '검이 몸 주위를 돈다.',
    base: { dmg: 10, cd: 4.2, dur: 2.6, n: 2, area: 1, spd: 1 },
    up: [{ n: 1 }, { dmg: 4 }, { dur: 0.6, spd: 0.2 }, { n: 1 }, { area: 0.25 }, { n: 1 }, { dmg: 7 }],
    evo: { with: 'amount', to: 'orbit2' } },
  knife: { name: '비수', desc: '가까운 적에게 비수를 던진다.',
    base: { dmg: 9, cd: 0.95, n: 1, pierce: 1, spd: 1 },
    up: [{ n: 1 }, { dmg: 4 }, { n: 1 }, { pierce: 1 }, { n: 1 }, { dmg: 5 }, { cdr: 0.2 }],
    evo: { with: 'crit', to: 'knife2' } },
  bolt: { name: '벼락부', desc: '화면 안의 적에게 벼락을 떨어뜨린다.',
    base: { dmg: 24, cd: 2.4, n: 2, area: 1, chain: 0 },
    up: [{ n: 1 }, { dmg: 10 }, { chain: 1 }, { n: 1 }, { area: 0.4 }, { chain: 1 }, { dmg: 16 }],
    evo: { with: 'area', to: 'bolt2' } },
  aura: { name: '잿불 고리', desc: '몸 주위를 태워 가까운 적을 지지고 늦춘다.',
    base: { dmg: 6, cd: 0.45, area: 1, slow: 0.25 },
    up: [{ area: 0.2 }, { dmg: 2 }, { area: 0.2 }, { dmg: 3, slow: 0.1 }, { area: 0.2 }, { dmg: 3 }, { area: 0.25 }],
    evo: { with: 'heart', to: 'aura2' } },
  frost: { name: '서리꽃', desc: '서리를 터뜨려 둘레의 적을 얼린다. 언 적은 더 아프게 맞는다.',
    base: { dmg: 12, cd: 3.4, area: 1, frz: 1.0 },
    up: [{ dmg: 6 }, { area: 0.2 }, { cdr: 0.12 }, { frz: 0.4 }, { dmg: 10 }, { area: 0.25 }, { cdr: 0.15 }],
    evo: { with: 'haste', to: 'frost2' } },
  scythe: { name: '그림자 낫', desc: '낫을 던지면 멀리 날아갔다가 돌아온다. 오가며 모두 벤다.',
    base: { dmg: 18, cd: 2.2, n: 1, area: 1, spd: 1 },
    up: [{ dmg: 6 }, { n: 1 }, { area: 0.25 }, { dmg: 8 }, { n: 1 }, { spd: 0.25 }, { dmg: 12, area: 0.2 }],
    evo: { with: 'speed', to: 'scythe2' } },

  // 진화: 최대 레벨 무기 + 짝 강화를 가진 채 보물 상자를 열면
  moon: { name: '만월참', evolved: true, desc: '네 번 베고 마지막에 한 바퀴 돌며 사방으로 검기를 날린다.',
    base: { dmg: 44, cd: 0.9, area: 1.6, n: 4, range: 48 } },
  orbit2: { name: '검의 윤무', evolved: true, desc: '검들이 쉬지 않고 돈다.',
    base: { dmg: 24, cd: 1, dur: 1e9, n: 7, area: 1.4, spd: 1.6 } },
  knife2: { name: '천비수', evolved: true, desc: '비수가 끊임없이 쏟아진다. 모두 꿰뚫는다.',
    base: { dmg: 20, cd: 0.22, n: 2, pierce: 4, spd: 1.3 } },
  bolt2: { name: '뇌신강림', evolved: true, desc: '벼락이 사슬처럼 번지고 땅을 태운다.',
    base: { dmg: 60, cd: 1.6, n: 5, area: 2, chain: 4 } },
  aura2: { name: '태양심장', evolved: true, desc: '넓게 불타오른다. 타 죽는 적마다 체력을 되찾는다.',
    base: { dmg: 22, cd: 0.35, area: 2.4, slow: 0.45 } },
  frost2: { name: '영원한 겨울', evolved: true, desc: '자주, 넓게 얼린다. 언 적은 두 배로 맞는다.',
    base: { dmg: 40, cd: 1.9, area: 2, frz: 2.2 } },
  scythe2: { name: '사신의 원무', evolved: true, desc: '큰 낫 다섯이 원을 그리며 날아갔다 돌아온다.',
    base: { dmg: 46, cd: 1.6, n: 5, area: 1.8, spd: 1.4 } },
};
export const maxLv = (id) => (WEAPONS[id] ? (WEAPONS[id].up ? WEAPONS[id].up.length + 1 : 1) : PASSIVES[id].max);

export const PASSIVES = {
  might: { name: '힘', max: 5, desc: '모든 피해 +10%' },
  area: { name: '숫돌', max: 5, desc: '공격 범위 +10%' },
  haste: { name: '가속', max: 5, desc: '재사용 대기 -7%' },
  speed: { name: '날쌘발', max: 5, desc: '이동 속도 +10%' },
  heart: { name: '심장', max: 5, desc: '최대 체력 +20, 초당 회복 +0.2' },
  magnet: { name: '자석', max: 5, desc: '줍는 거리 +40%' },
  amount: { name: '쌍수', max: 2, desc: '모든 무기 횟수 +1' },
  crit: { name: '눈썰미', max: 5, desc: '치명타 확률 +6%' },
  armor: { name: '갑주', max: 5, desc: '받는 피해 -1' },
  growth: { name: '성장', max: 5, desc: '경험치 +10%' },
};

export const CHARS = {
  hwi: { name: '휘', title: '붉은 목도리 검객', start: 'blade', cost: 0, bonus: { might: 0.1 }, desc: '초승검으로 시작. 피해 +10%' },
  yeon: { name: '연', title: '비수 쓰는 사냥꾼', start: 'knife', cost: 400, bonus: { crit: 0.08, speed: 0.1 }, desc: '비수로 시작. 치명타 +8%, 이동 +10%' },
  muhon: { name: '무혼', title: '가면 쓴 낫잡이', start: 'scythe', cost: 800, bonus: { maxHp: 40, armor: 1 }, desc: '그림자 낫으로 시작. 체력 +40, 방어 +1' },
};

// 영구 강화: 판이 끝날 때 받은 잿불로 산다 (localStorage)
export const META = {
  might: { name: '날 벼리기', max: 5, cost: 40, desc: '피해 +5%' },
  maxHp: { name: '단련', max: 5, cost: 40, desc: '최대 체력 +10' },
  regen: { name: '숨 고르기', max: 3, cost: 60, desc: '초당 회복 +0.15' },
  speed: { name: '가벼운 발', max: 3, cost: 50, desc: '이동 속도 +5%' },
  magnet: { name: '끌림', max: 3, cost: 40, desc: '줍는 거리 +15%' },
  growth: { name: '깨달음', max: 5, cost: 50, desc: '경험치 +5%' },
  armor: { name: '굳은살', max: 2, cost: 120, desc: '받는 피해 -1' },
  reroll: { name: '다시 뽑기', max: 3, cost: 80, desc: '레벨업 카드 다시 뽑기 +1회' },
  luck: { name: '행운', max: 1, cost: 300, desc: '레벨업 카드 4장' },
  revive: { name: '되살아남', max: 1, cost: 400, desc: '한 번 쓰러져도 일어난다' },
  banish: { name: '끊어내기', max: 3, cost: 60, desc: '레벨업 카드 추방 +1회' },
  ult: { name: '기력', max: 3, cost: 70, desc: '궁극기 기력이 10% 빨리 찬다' },
};

export const ENEMIES = {
  shade: { name: '잿빛 망령', hp: 9, spd: 30, dmg: 5, r: 5, xp: 1 },
  bat: { name: '피박쥐', hp: 6, spd: 56, dmg: 4, r: 4, xp: 1, ai: 'bat' },
  ghoul: { name: '시체귀', hp: 24, spd: 24, dmg: 8, r: 6, xp: 2 },
  caster: { name: '등불 주술사', hp: 30, spd: 22, dmg: 6, r: 6, xp: 4, ai: 'caster' },
  knight: { name: '녹슨 기사', hp: 85, spd: 18, dmg: 11, r: 8, xp: 6, kbRes: 0.7 },
  bloat: { name: '부풀이', hp: 50, spd: 20, dmg: 4, r: 9, xp: 5, ai: 'bloat', kbRes: 0.3 },
  brute: { name: '뿔 거인', hp: 420, spd: 16, dmg: 16, r: 12, xp: 25, ai: 'brute', kbRes: 0.9 },
  lamp: { name: '촛대', hp: 1, spd: 0, dmg: 0, r: 6, xp: 0, ai: 'lamp', passive: true },
  bell: { name: '종지기', hp: 2600, spd: 20, dmg: 18, r: 19, xp: 150, ai: 'bell', boss: true, kbRes: 1 },
  queen: { name: '달그림자 여왕', hp: 7000, spd: 30, dmg: 22, r: 17, xp: 300, ai: 'queen', boss: true, kbRes: 1 },
};

// 분마다 무리: 초당 등장 수, 한 화면 최대, 섞임 비율
export const WAVES = [
  { rate: 2.5, max: 80, mix: { shade: 1 } },
  { rate: 4.4, max: 144, mix: { shade: 3, bat: 1 } },
  { rate: 6.1, max: 192, mix: { shade: 2, ghoul: 2, bat: 1 } },
  { rate: 7.8, max: 240, mix: { ghoul: 3, bat: 1, caster: 1, shade: 1 } },
  { rate: 9.5, max: 288, mix: { ghoul: 3, knight: 1, bloat: 1, shade: 2 } },
  { rate: 6.8, max: 240, mix: { shade: 3, ghoul: 2, knight: 1 } },
  { rate: 11.6, max: 352, mix: { ghoul: 2, knight: 2, caster: 1, bat: 2 } },
  { rate: 13.3, max: 400, mix: { knight: 2, bloat: 2, ghoul: 2, brute: 0.3 } },
  { rate: 15.0, max: 420, mix: { knight: 3, caster: 2, brute: 0.5, bat: 2 } },
  { rate: 17.0, max: 420, mix: { knight: 3, bloat: 2, brute: 1, ghoul: 3, caster: 1 } },
  { rate: 11.0, max: 416, mix: { knight: 2, ghoul: 3, brute: 0.5, bat: 1 } },
];

// 정해진 시각의 사건
export const EVENTS = [
  { t: 120, k: 'ring', type: 'shade', n: 44, text: '포위당했다' },
  { t: 165, k: 'stream', type: 'bat', n: 36, text: '박쥐 떼' },
  { t: 240, k: 'ring', type: 'ghoul', n: 40, text: '포위당했다' },
  { t: 300, k: 'boss', type: 'bell', text: '종지기' },
  { t: 380, k: 'stream', type: 'bat', n: 60, text: '박쥐 떼' },
  { t: 450, k: 'ring', type: 'knight', n: 26, text: '철벽 포위' },
  { t: 510, k: 'ring', type: 'bloat', n: 22, text: '부풀이 떼' },
  { t: 545, k: 'stream', type: 'bat', n: 70, text: '박쥐 떼' },
  { t: 600, k: 'boss', type: 'queen', text: '달그림자 여왕' },
];

export const GOAL = 600; // 10분: 여왕이 나온다. 여왕을 베면 승리

// 다음 레벨까지 필요한 경험치
export const xpNeed = (l) => Math.floor(5 + (l - 1) * 7 + Math.max(0, l - 20) * 9 + Math.max(0, l - 40) * 20);

// ── 같은 장르에서 가져온 시스템 ──
// 저주(강화): 적이 많고 세지는 대신 경험치·잿불이 는다
PASSIVES.curse = { name: '저주', max: 5, desc: '적 수·체력·속도 +10%, 경험치 +12%, 잿불 +15%' };

// 카드 등급: 가진 것을 올리는 카드는 등급이 붙어 한 번에 여러 레벨이 오른다
export const RARITY = [
  { id: 'common', name: '', lv: 1, w: 84 },
  { id: 'rare', name: '희귀', lv: 2, w: 13 },
  { id: 'legend', name: '전설', lv: 3, w: 3 },
];

// 비전: 시작할 때 하나, 종지기를 쓰러뜨리면 하나 더. 판 전체 규칙을 바꾼다
export const ARCANA = {
  bloodmoon: { name: '피의 달', desc: '처치할 때마다 체력 0.3 회복. 최대 체력 -20%' },
  storm: { name: '폭풍의 눈', desc: '치명타가 터지면 그 자리가 작게 폭발한다 (피해 60%)' },
  greed: { name: '탐욕', desc: '경험치 ×1.5. 적이 30% 더 나온다' },
  rift: { name: '시간 균열', desc: '모든 재사용 대기 -18%. 이동 속도 -8%' },
  giant: { name: '거인의 뼈', desc: '모든 범위 +40%. 재사용 대기 +10%' },
  ember: { name: '잔불의 맹세', desc: '구르면 지나간 길이 불탄다. 구르기 대기 -35%' },
  echo: { name: '메아리', desc: '모든 무기 횟수 +1. 받는 피해 +30%' },
  frostheart: { name: '서리의 심장', desc: '맞으면 둘레가 얼어붙는다 (3초마다)' },
  execute: { name: '처형자', desc: '체력 15% 아래로 떨어진 적은 바로 쓰러진다 (보스 제외)' },
  star: { name: '끌어당기는 별', desc: '줍는 거리 ×2. 보석 경험치 +20%' },
};

// 무기 특화: 무기가 4레벨이 되면 둘 중 하나를 고르는 카드가 나온다 (진화·합체 뒤에도 남는다)
export const SPECS = {
  blade: { a: { name: '양날', desc: '벨 때마다 등 뒤도 함께 벤다 (피해 70%)' }, b: { name: '처형 베기', desc: '체력이 절반 아래인 적에게 피해 +80%' } },
  orbit: { a: { name: '넓은 궤도', desc: '도는 반경 +40%, 검 크기 +30%' }, b: { name: '칼바람', desc: '두 배 빠르게 돌고 피해 +25%' } },
  knife: { a: { name: '부채 던지기', desc: '던질 때마다 양옆으로 한 자루씩 더 (피해 60%)' }, b: { name: '튕김', desc: '맞히면 가까운 적에게 두 번 튕긴다' } },
  bolt: { a: { name: '감전', desc: '맞은 적이 0.8초 굳는다' }, b: { name: '연쇄 폭주', desc: '연쇄 +2, 연쇄 피해 감소 없음' } },
  aura: { a: { name: '불씨', desc: '고리 안에서 죽은 적이 터져 불씨를 뿌린다' }, b: { name: '열기', desc: '둔화 +25%, 피해 +40%' } },
  frost: { a: { name: '얼음 가시', desc: '터질 때 얼음 가시 8개가 사방으로 날아간다' }, b: { name: '깊은 겨울', desc: '얼림 +1초, 범위 +25%' } },
  scythe: { a: { name: '쌍낫', desc: '낫 +1' }, b: { name: '흡혈 낫', desc: '낫이 벨 때마다 체력 0.2 회복' } },
};
// 진화·합체한 무기가 어느 무기의 특화를 이어받는지
export const FAMILY = { blade: 'blade', moon: 'blade', frostmoon: 'blade', orbit: 'orbit', orbit2: 'orbit', sunwheel: 'orbit', knife: 'knife', knife2: 'knife', thunderknife: 'knife', bolt: 'bolt', bolt2: 'bolt', aura: 'aura', aura2: 'aura', frost: 'frost', frost2: 'frost', scythe: 'scythe', scythe2: 'scythe' };

// 합체: 최대 레벨(또는 진화한) 무기 둘을 가진 채 보물 상자를 열면 하나로 합쳐지고 칸이 빈다
export const FUSIONS = [
  { a: ['blade', 'moon'], b: ['frost', 'frost2'], to: 'frostmoon' },
  { a: ['knife', 'knife2'], b: ['bolt', 'bolt2'], to: 'thunderknife' },
  { a: ['orbit', 'orbit2'], b: ['aura', 'aura2'], to: 'sunwheel' },
];
WEAPONS.frostmoon = { name: '빙월참', evolved: true, fused: true, desc: '베인 적이 얼고, 마지막 일격마다 얼음 초승달이 사방으로 난다.', base: { dmg: 52, cd: 0.85, area: 1.7, n: 4, range: 48, frz: 1.2 } };
WEAPONS.thunderknife = { name: '뇌전비수', evolved: true, fused: true, desc: '쏟아지는 비수가 맞힐 때마다 벼락이 근처 적으로 번진다.', base: { dmg: 26, cd: 0.2, n: 2, pierce: 3, spd: 1.4, chain: 3 } };
WEAPONS.sunwheel = { name: '불꽃 윤무', evolved: true, fused: true, desc: '불타는 검들이 쉬지 않고 돌고, 둘레가 함께 불탄다.', base: { dmg: 30, cd: 0.4, dur: 1e9, n: 8, area: 1.6, spd: 1.7, slow: 0.4 } };

// 궁극기: 처치로 기력을 모아 Q(또는 E)로 터뜨린다
export const ULTS = {
  hwi: { name: '천 번 베기', desc: '1.6초 동안 화면의 적을 수없이 벤다. 그동안 무적' },
  yeon: { name: '비수 폭풍', desc: '1.2초 동안 사방으로 비수 90자루' },
  muhon: { name: '사신강림', desc: '거대한 낫 여덟 자루가 나선을 그리며 휩쓴다' },
};
export const ULT_NEED = 150; // 처치 1 = 1, 정예 15, 보스 60

// 정예 변이
export const AFFIX = {
  swift: { name: '신속', col: '#7affe0' },
  split: { name: '분열', col: '#c080ff' },
  shield: { name: '보호막', col: '#80b0ff' },
  frenzy: { name: '광폭', col: '#ff5040' },
};

// 핏빛 달: 이기면 한 단계씩 열린다. 단계마다 쌓인다. 잿불 ×(1 + 0.25×단계)
export const HEAT = [
  { name: '보통', desc: '' },
  { name: '핏빛 달 I', desc: '적 체력 +25%' },
  { name: '핏빛 달 II', desc: '적 속도 +12%' },
  { name: '핏빛 달 III', desc: '정예가 두 배로 자주' },
  { name: '핏빛 달 IV', desc: '적 공격력 +30%' },
  { name: '핏빛 달 V', desc: '보스가 처음부터 격노' },
];
