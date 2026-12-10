// 박자 주먹 — 규칙 수치 (게임성). 판정 크기·피해·박자 위치는 여기서만 바꾼다.

// 판정 창 (초). 가장 가까운 박과의 차이로 등급을 매긴다.
export const WIN = { PERFECT: 0.05, GREAT: 0.09, GOOD: 0.14 };
export const GRADE = {
  PERFECT: { mult: 1.5, groove: 7, score: 300, col: '#ffe14a' },
  GREAT:   { mult: 1.2, groove: 4, score: 200, col: '#4ae0ff' },
  GOOD:    { mult: 1.0, groove: 2, score: 100, col: '#7cff6a' },
  MISS:    { mult: 0,   groove: -14, score: 0, col: '#ff5a6a' },
};

// 화면 384x216, 싸울 수 있는 바닥
export const ARENA = { x0: 30, x1: 354, y0: 142, y1: 192 };

export const MOVES = {
  P: { name: '주먹', dmg: 10, reach: 24 },
  K: { name: '발차기', dmg: 14, reach: 30 },
};

// 연속 박에 누른 순서. '-'는 한 박 쉼. 긴 것부터 맞춘다.
export const COMBOS = [
  { seq: 'PPPK', name: '마무리 돌려차기', fx: 'blast', mult: 2.6, aoe: 40 },
  { seq: 'KPKP', name: '장단 난타', fx: 'flurry', mult: 2.0, aoe: 36 },
  { seq: 'P-P', name: '엇박 강타', fx: 'stun', mult: 2.2 },
  { seq: 'K-K', name: '내려찍기', fx: 'slam', mult: 1.8, aoe: 34 },
  { seq: 'PPK', name: '솟구쳐 차기', fx: 'launch', mult: 1.6 },
  { seq: 'PPP', name: '삼박 연타', fx: 'push', mult: 1.5 },
  { seq: 'KK', name: '회오리 차기', fx: 'spin', mult: 1.3, aoe: 32 },
].sort((a, b) => b.seq.length - a.seq.length);

// 잡몹. lead = 예고 박 수, off = 0.5면 엇박(뒷박)에 친다, rest = 친 뒤 쉬는 박.
export const ETYPES = {
  thug:  { name: '잡음이', hp: 34, speed: 38, reach: 24, lead: 2, off: 0,   rest: 3, dmg: 8, h: 11 },
  off:   { name: '엇박이', hp: 28, speed: 48, reach: 22, lead: 1, off: 0.5, rest: 3, dmg: 8,  h: 11 },
  heavy: { name: '북치기', hp: 80, speed: 26, reach: 34, lead: 2, off: 0,   rest: 4, dmg: 18, h: 14, armor: true },
};

// 보스: 한 마디 예고(박자 줄에 미리 보임) → 다음 마디에 패턴 → 다시 예고 마디(숨 고르기, 받는 피해 1.5배).
// at = 패턴 마디 안의 박 위치(0~3.5), k = melee(앞) / wave(가로 한 줄) / disc(내 자리에 떨어짐)
export const BOSSES = {
  horn: {
    name: '확성기 형님', hp: 360, speed: 26, reach: 36, dmg: 10, h: 14,
    phases: [
      { below: 1, pats: [[[0, 'melee'], [2, 'melee']], [[1, 'wave'], [3, 'wave']], [[0, 'melee'], [1, 'melee'], [3, 'wave']]] },
      { below: 0.5, pats: [[[0, 'wave'], [1, 'melee'], [2, 'wave'], [3, 'melee']], [[0, 'melee'], [1, 'melee'], [2, 'melee'], [3, 'wave']]] },
    ],
  },
  twin: {
    name: '쌍북이', hp: 560, speed: 28, reach: 36, dmg: 13, h: 14,
    phases: [
      { below: 1, pats: [[[0, 'melee'], [0.5, 'melee'], [2, 'melee'], [2.5, 'melee']], [[1, 'wave'], [3, 'wave']], [[0, 'disc'], [1, 'disc'], [2, 'disc']]] },
      { below: 0.5, pats: [[[0, 'melee'], [0.5, 'melee'], [1, 'wave'], [2, 'melee'], [2.5, 'melee'], [3, 'wave']], [[0, 'disc'], [1, 'disc'], [1.5, 'disc'], [2.5, 'disc'], [3, 'wave']]] },
    ],
  },
  king: {
    name: '소음왕', hp: 900, speed: 30, reach: 40, dmg: 14, h: 16,
    phases: [
      { below: 1, pats: [[[0, 'melee'], [1, 'melee'], [2, 'wave']], [[0, 'disc'], [1, 'disc'], [2, 'disc'], [3, 'disc']], [[1, 'wave'], [2, 'wave'], [3, 'melee']]] },
      { below: 0.6, pats: [[[0.5, 'disc'], [1.5, 'disc'], [2.5, 'disc'], [3, 'melee']], [[0, 'wave'], [1, 'wave'], [2, 'wave'], [3, 'wave']], [[0, 'melee'], [0.5, 'melee'], [1.5, 'wave'], [3, 'melee']]] },
      { below: 0.25, pats: [[[0, 'melee'], [0.5, 'melee'], [1, 'melee'], [2, 'wave'], [2.5, 'disc'], [3.5, 'disc']], [[0, 'wave'], [0.5, 'disc'], [1.5, 'wave'], [2, 'disc'], [3, 'melee'], [3.5, 'melee']]] },
    ],
  },
};

// 무대. 음악 key/진행은 music.js가 seed로 만든다.
export const STAGES = [
  { name: '네온 야시장', sub: '1무대', bpm: 112, maxPending: 2,
    waves: [['thug', 'thug'], ['thug', 'thug', 'thug'], ['thug', 'heavy'], ['thug', 'thug', 'heavy', 'thug'], ['boss:horn']] },
  { name: '막차 승강장', sub: '2무대', bpm: 124, maxPending: 2,
    waves: [['thug', 'off'], ['off', 'off', 'thug'], ['heavy', 'thug', 'off'], ['thug', 'thug', 'off', 'off'], ['boss:twin']] },
  { name: '옥상 클럽', sub: '마지막 무대', bpm: 136, maxPending: 3,
    waves: [['off', 'heavy', 'thug'], ['thug', 'thug', 'off', 'off'], ['heavy', 'heavy', 'off'], ['off', 'off', 'off', 'thug', 'heavy'], ['boss:king']] },
];

export const DROP_BEATS = 8;
