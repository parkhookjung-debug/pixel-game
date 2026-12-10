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
export const xpNeed = (l) => Math.floor(5 + (l - 1) * 7 + Math.max(0, l - 20) * 6 + Math.max(0, l - 40) * 10);
