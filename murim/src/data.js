// 합(合) — 무림 대결록. 수치·무공·적·사건. 순수 데이터(브라우저·node 둘 다).
// 초식 종류 t: atk 공격 · def 수비 · ctr 반격기 · qi 운기 · ult 절초
// 높이(선): 0 상단 · 1 중단 · 2 하단. 공격은 ln(한 선, multi면 두 선), 수비·반격은 cov(막는 선들).

export const LINES = ['상단', '중단', '하단'];
export const TYPES = {
  atk: { n: '공격', k: '攻', c: '#e8483d' },
  def: { n: '수비', k: '守', c: '#4a8fe0' },
  ctr: { n: '반격', k: '反', c: '#e8b64a' },
  qi: { n: '운기', k: '氣', c: '#5fc27a' },
  ult: { n: '절초', k: '絶', c: '#b469e8' },
};

// 경지: 경험이 차면 오른다. 오를 때마다 능력치 1점, 무공 칸이 늘어난다.
export const REALMS = [
  { n: '삼류', xp: 0, slots: 5 },
  { n: '이류', xp: 40, slots: 6 },
  { n: '일류', xp: 110, slots: 6 },
  { n: '절정', xp: 220, slots: 7 },
  { n: '초절정', xp: 380, slots: 7 },
  { n: '화경', xp: 600, slots: 8 },
];

export const STATS = {
  str: { n: '근골', d: '초식의 위력, 최대 체력' },
  agi: { n: '신법', d: '빠르기(공격끼리 맞부딪힐 때 선수)' },
  ins: { n: '안력', d: '상대의 기색을 읽는 판정' },
  nei: { n: '내공', d: '최대 내공, 운기조식으로 모이는 양' },
};

// ── 무공 ──
// pow 위력 · cost 내공 · spd 빠르기(1~5) · blk 막는 비율 · tag: feint 허초(기색에 거짓 선) · brk 파쇄(수비를 반쯤 뚫음)
// evade 회피(절초까지 피함) · bleed 출혈 · stun 간파(다음 합 상대 수가 다 보임) · drain 내공 흡수 · heal 회복 · self 반동
const T = (id, n, s, t, o) => ({ id, n, s, t, pow: 0, cost: 0, spd: 3, ...o });
export const ARTS = [
  // 누구나
  T('jo', '운기조식', '', 'qi', { gain: 18, d: '숨을 고르고 내공을 모은다. 맞으면 흩어진다.' }),
  T('jjireum', '찌르기', '', 'atk', { ln: [1], pow: 6, spd: 3, d: '기본 찌르기.' }),
  T('makgi', '막기', '', 'def', { cov: [0, 1], blk: 0.6, d: '상단·중단을 막는다. 하단은 빈다.' }),
  T('heulgi', '흘려내기', '', 'ctr', { cov: [1], pow: 7, cost: 4, d: '중단 공격을 흘리고 되친다.' }),
  T('ssul', '쓸어베기', '', 'atk', { ln: [2], pow: 6, spd: 3, d: '발목을 노리는 기본 베기.' }),

  // 화산파 — 빠른 검, 허초
  T('nakmae', '낙매', 'hwa', 'atk', { ln: [0], pow: 9, cost: 5, spd: 4, d: '떨어지는 매화처럼 머리 위를 벤다.' }),
  T('isipsa', '이십사수매화검', 'hwa', 'atk', { ln: [0, 1], pow: 13, cost: 11, spd: 3, tag: { multi: 1 }, d: '상단·중단을 함께 덮는 연검. 두 선을 다 막아야 한다.' }),
  T('mangae', '매화만개', 'hwa', 'atk', { ln: [2], fake: 0, pow: 12, cost: 9, spd: 4, tag: { feint: 1 }, d: '허초. 기색은 상단으로 보이나 하단을 찌른다.' }),
  T('amhyang', '암향표', 'hwa', 'def', { cov: [0, 1, 2], blk: 1, cost: 12, tag: { evade: 1 }, d: '향기처럼 사라진다. 모든 공격과 절초를 피한다.' }),
  T('nagyeong', '매화낙영', 'hwa', 'ctr', { cov: [0, 1], pow: 12, cost: 9, d: '상단·중단 공격을 받아 꽃잎처럼 흩어 되친다.' }),
  T('chilmae', '칠매검', 'hwa', 'atk', { ln: [1], pow: 7, cost: 2, spd: 4, d: '가볍고 빠른 일곱 번의 찌르기.' }),
  T('cheongpung', '청풍일검', 'hwa', 'atk', { ln: [0], pow: 15, cost: 10, spd: 4, d: '맑은 바람처럼 정수리를 가른다.' }),
  T('geommak', '매화검막', 'hwa', 'def', { cov: [0, 1], blk: 0.75, cost: 3, d: '검막을 친다. 상단·중단.' }),
  T('nakhwa', '낙화유수', 'hwa', 'ctr', { cov: [2], pow: 12, cost: 6, d: '하단 공격을 흘려 물처럼 되친다.' }),
  T('hwa_ult', '매화향만리', 'hwa', 'ult', { pow: 34, d: '절초. 천지에 매화가 핀다. 수비는 절반만 막고, 회피만이 피한다.' }),

  // 소림사 — 단단한 수비와 반격
  T('nahan', '나한권', 'so', 'atk', { ln: [1], pow: 10, cost: 3, spd: 3, d: '묵직한 정권.' }),
  T('sotoe', '나한소퇴', 'so', 'atk', { ln: [2], pow: 8, cost: 3, spd: 3, d: '낮게 쓸어 차는 발차기.' }),
  T('geumgang', '대력금강장', 'so', 'atk', { ln: [0], pow: 16, cost: 12, spd: 1, tag: { brk: 1 }, d: '느리지만 수비를 부수는 장력.' }),
  T('geumjong', '금종조', 'so', 'def', { cov: [0, 1, 2], blk: 0.8, cost: 6, d: '몸을 종처럼 덮는다. 모든 선을 막는다.' }),
  T('cheolpo', '철포삼', 'so', 'def', { cov: [1, 2], blk: 0.9, cost: 4, d: '중단·하단을 쇠처럼 막는다.' }),
  T('budong', '금강부동', 'so', 'ctr', { cov: [0, 1, 2], pow: 8, cost: 12, d: '어느 선으로 오든 받아친다. 위력은 낮다.' }),
  T('bantan', '반탄강기', 'so', 'ctr', { cov: [0, 1], pow: 14, cost: 10, d: '상단·중단 공격을 그대로 튕겨 돌려준다.' }),
  T('bokho', '복호권', 'so', 'atk', { ln: [0], pow: 11, cost: 4, spd: 2, d: '호랑이를 엎는 위에서 아래로의 주먹.' }),
  T('yongjo', '용조수', 'so', 'atk', { ln: [2], pow: 13, cost: 8, spd: 3, tag: { brk: 1 }, d: '용의 발톱. 하단을 할퀴며 수비를 찢는다.' }),
  T('nahanjin', '나한진', 'so', 'def', { cov: [0, 1, 2], blk: 0.6, cost: 2, d: '어느 선이든 덮는 가벼운 수비.' }),
  T('dalma', '달마검', 'so', 'ctr', { cov: [1, 2], pow: 12, cost: 8, d: '중단·하단을 받아치는 선종의 검.' }),
  T('so_ult', '여래신장', 'so', 'ult', { pow: 38, d: '절초. 하늘에서 거대한 손바닥이 내려온다.' }),

  // 개방 — 봉과 장력, 상대를 읽는다
  T('bongta', '봉타쌍견', 'gae', 'atk', { ln: [2], pow: 9, cost: 4, spd: 4, d: '타구봉으로 두 다리를 친다.' }),
  T('hangryong', '항룡유회', 'gae', 'atk', { ln: [1], pow: 18, cost: 12, spd: 2, tag: { brk: 1 }, d: '항룡십팔장. 수비째 밀어붙인다.' }),
  T('gyeonryong', '견룡재전', 'gae', 'atk', { ln: [0], fake: 2, pow: 11, cost: 8, spd: 3, tag: { feint: 1 }, d: '허초. 기색은 하단으로 보이나 머리를 친다.' }),
  T('soyo', '소요보', 'gae', 'def', { cov: [0, 1, 2], blk: 1, cost: 11, tag: { evade: 1 }, d: '취한 듯 비틀거리며 모든 공격을 피한다.' }),
  T('jeonja', '전자결', 'gae', 'ctr', { cov: [1, 2], pow: 12, cost: 8, tag: { stun: 1 }, d: '봉으로 감아 묶는다. 성공하면 다음 합에 상대 수가 다 보인다.' }),
  T('gyeongu', '견구식', 'gae', 'atk', { ln: [1], pow: 9, cost: 3, spd: 3, d: '개를 쫓는 봉. 단순하지만 끈질기다.' }),
  T('ssangryong', '쌍룡취수', 'gae', 'atk', { ln: [0, 2], pow: 12, cost: 10, spd: 3, tag: { multi: 1 }, d: '위아래를 함께 친다. 상단·하단을 다 막아야 한다.' }),
  T('banja', '반자결', 'gae', 'ctr', { cov: [0, 1], pow: 11, cost: 7, d: '타구봉 반자결. 상단·중단 공격을 되감아 친다.' }),
  T('chwibo', '취팔선보', 'gae', 'def', { cov: [1, 2], blk: 0.7, cost: 2, d: '술 취한 걸음. 중단·하단.' }),
  T('gae_ult', '비룡재천', 'gae', 'ult', { pow: 36, d: '절초. 용이 하늘로 솟구친다.' }),

  // 기연으로 얻는 무공(문파 무관)
  T('ilyang', '일양지', 'rare', 'atk', { ln: [1], pow: 11, cost: 9, spd: 5, d: '번개처럼 빠른 손가락. 거의 늘 선수를 잡는다.' }),
  T('tanji', '탄지신통', 'rare', 'atk', { ln: [0], fake: 1, pow: 10, cost: 8, spd: 5, tag: { feint: 1 }, d: '허초. 기색은 중단, 실제는 상단.' }),
  T('dokryong', '독룡조', 'rare', 'atk', { ln: [2], pow: 7, cost: 6, spd: 3, tag: { bleed: 3 }, d: '맞으면 세 합 동안 독이 퍼진다.' }),
  T('heupseong', '흡성대법', 'rare', 'ctr', { cov: [1], pow: 9, cost: 6, tag: { drain: 20 }, d: '중단 공격을 받아 상대 내공을 빨아들인다.' }),
  T('neungpa', '능파미보', 'rare', 'def', { cov: [0, 1, 2], blk: 1, cost: 8, tag: { evade: 1 }, d: '물결 위를 걷는 보법. 모든 공격을 피한다.' }),
  T('geongon', '건곤대나이', 'rare', 'ctr', { cov: [0, 1, 2], pow: 14, cost: 18, d: '어느 선이든 받아 되돌린다.' }),
  T('guyang', '구양신공', 'rare', 'qi', { gain: 28, tag: { heal: 8 }, d: '내공을 크게 모으고 상처를 다스린다.' }),
  T('saja', '사자후', 'rare', 'atk', { ln: [0], pow: 6, cost: 7, spd: 2, tag: { stun: 1 }, d: '포효. 맞으면 다음 합에 상대 수가 다 보인다.' }),
  T('hyeolyeong', '혈영검', 'rare', 'atk', { ln: [1], pow: 20, cost: 12, spd: 3, tag: { bleed: 2, self: 4 }, d: '마공. 강하지만 쓸 때 제 피를 흘린다.' }),
  T('cheonggang', '천강검기', 'rare', 'atk', { ln: [0, 1, 2], pow: 12, cost: 16, spd: 3, tag: { multi: 1 }, d: '세 선을 다 덮는 검기. 금종조 같은 수비만 막는다.' }),

  // 적 전용
  T('dokki', '도끼 내려찍기', 'foe', 'atk', { ln: [0], pow: 12, cost: 0, spd: 1, tag: { brk: 1 } }),
  T('makhwi', '마구 휘두르기', 'foe', 'atk', { ln: [1], pow: 7, spd: 2 }),
  T('balgeol', '발 걸기', 'foe', 'ctr', { cov: [2], pow: 9, cost: 3 }),
  T('baldo', '발도술', 'foe', 'atk', { ln: [1], pow: 14, cost: 8, spd: 5 }),
  T('chiljeol', '칠절도', 'foe', 'atk', { ln: [0, 1], pow: 14, cost: 10, spd: 2, tag: { multi: 1 } }),
  T('hyeolsu', '혈수인', 'foe', 'atk', { ln: [1], pow: 13, cost: 8, spd: 3, tag: { drain: 10 } }),
  T('hyeolsa', '혈사장막', 'foe', 'def', { cov: [0, 1, 2], blk: 0.7, cost: 6 }),
  T('amgi', '암기 비침', 'foe', 'atk', { ln: [2], fake: 0, pow: 8, cost: 4, spd: 5, tag: { feint: 1, bleed: 2 } }),
  T('gwiyeong', '귀영보', 'foe', 'def', { cov: [0, 1, 2], blk: 1, cost: 9, tag: { evade: 1 } }),
  T('hyeolma_ult', '혈마강림', 'foe', 'ult', { pow: 32 }),
  T('cheonma', '천마혈검', 'foe', 'atk', { ln: [0, 1], pow: 17, cost: 10, spd: 4, tag: { multi: 1, bleed: 2 } }),
  T('cheonma_ctr', '천마반혼', 'foe', 'ctr', { cov: [0, 1, 2], pow: 14, cost: 12 }),
  T('cheonma_ult', '천마군림', 'foe', 'ult', { pow: 40 }),
  T('bandit_ult', '흑풍난도', 'foe', 'ult', { pow: 26 }),
];
export const ART = Object.fromEntries(ARTS.map((a) => [a.id, a]));
export const RARE = ARTS.filter((a) => a.s === 'rare').map((a) => a.id);

// ── 문파(시작 선택) ──
export const SCHOOLS = [
  {
    id: 'hwa', n: '화산파', w: 'sword', look: 'hwa',
    who: '청명', title: '화산파 이대제자',
    d: '빠른 검과 허초. 먼저 베고, 속여서 벤다.',
    stats: { str: 3, agi: 5, ins: 3, nei: 4 },
    deck: ['jjireum', 'jjireum', 'ssul', 'makgi', 'makgi', 'heulgi', 'nakmae', 'mangae', 'nagyeong'],
    learn: ['isipsa', 'amhyang', 'chilmae', 'cheongpung', 'geommak', 'nakhwa', 'nakmae', 'mangae', 'nagyeong'], ult: 'hwa_ult',
  },
  {
    id: 'so', n: '소림사', w: 'fist', look: 'so',
    who: '혜광', title: '소림 나한당 속가제자',
    d: '금강불괴의 몸. 막고, 받아치고, 한 방으로 끝낸다.',
    stats: { str: 5, agi: 3, ins: 2, nei: 5 },
    deck: ['nahan', 'nahan', 'sotoe', 'cheolpo', 'makgi', 'geumjong', 'bantan', 'heulgi', 'jjireum'],
    learn: ['geumgang', 'budong', 'bokho', 'yongjo', 'nahanjin', 'dalma', 'nahan', 'sotoe', 'cheolpo', 'bantan'], ult: 'so_ult',
  },
  {
    id: 'gae', n: '개방', w: 'staff', look: 'gae',
    who: '취개', title: '개방 오결제자',
    d: '눈치와 봉술. 상대를 읽고, 묶고, 장력으로 민다.',
    stats: { str: 4, agi: 4, ins: 5, nei: 3 },
    deck: ['bongta', 'bongta', 'gyeongu', 'ssul', 'makgi', 'chwibo', 'gyeonryong', 'jeonja', 'heulgi'],
    learn: ['hangryong', 'soyo', 'gyeongu', 'ssangryong', 'banja', 'chwibo', 'bongta', 'gyeonryong', 'jeonja'], ult: 'gae_ult',
  },
];
export const SCHOOL = Object.fromEntries(SCHOOLS.map((s) => [s.id, s]));

// ── 적 ──
// ai: 종류별 기본 성향(가중치) · smart 0~1 상대의 버릇을 읽는 정도 · hide 은형(기색 감추기)
export const FOES = {
  jol: { n: '흑풍채 졸개', look: 'bandit', w: 'saber', hp: 34, qi: 20, st: { str: 2, agi: 2, ins: 1, nei: 2 }, hide: 0,
    deck: ['makhwi', 'jjireum', 'makgi', 'ssul', 'balgeol'], ai: { atk: 5, def: 2, ctr: 0, qi: 1 }, smart: 0.1,
    say: ['어이, 가진 것 다 내놔라!', '흐흐, 겁먹었냐?'], die: '크윽… 채주님께서 가만두지 않을 거다…' },
  dobu: { n: '흑풍채 도부수', look: 'brute', w: 'axe', hp: 52, qi: 20, st: { str: 4, agi: 1, ins: 1, nei: 2 }, hide: 0,
    deck: ['dokki', 'makhwi', 'makgi', 'jo'], ai: { atk: 5, def: 2, ctr: 0, qi: 2 }, smart: 0.15,
    say: ['도끼 맛을 보여주마!'], die: '이, 이럴 수가…' },
  nangin: { n: '낭인 검객', look: 'ronin', w: 'sword', hp: 56, qi: 30, st: { str: 3, agi: 4, ins: 3, nei: 3 }, hide: 1,
    deck: ['baldo', 'jjireum', 'makgi', 'heulgi', 'ssul'], ai: { atk: 4, def: 2, ctr: 2, qi: 2 }, smart: 0.4,
    say: ['검을 뽑았으면 하나는 쓰러져야지.'], die: '좋은 검이었다…' },
  magwang: { n: '흑풍채주 마광', title: '철혈도', look: 'chief', w: 'saber', hp: 95, qi: 40, st: { str: 4, agi: 3, ins: 2, nei: 4 }, hide: 1,
    deck: ['chiljeol', 'dokki', 'makhwi', 'makgi', 'heulgi', 'balgeol', 'jo', 'bandit_ult'], ai: { atk: 5, def: 2, ctr: 2, qi: 2 }, smart: 0.45, boss: 1,
    say: ['흑풍채를 건드린 대가는 목숨이다!'], die: '강호는… 넓구나…' },

  hyeolmu: { n: '혈교 무사', look: 'cult', w: 'sword', hp: 66, qi: 34, st: { str: 4, agi: 3, ins: 3, nei: 4 }, hide: 1,
    deck: ['hyeolsu', 'jjireum', 'hyeolsa', 'heulgi', 'jo'], ai: { atk: 4, def: 3, ctr: 2, qi: 2 }, smart: 0.45,
    say: ['혈마님께 바칠 피가 하나 더 늘었군.'], die: '혈마님… 만세…' },
  jagaek: { n: '독문 자객', look: 'assassin', w: 'dagger', hp: 58, qi: 34, st: { str: 3, agi: 5, ins: 4, nei: 3 }, hide: 2,
    deck: ['amgi', 'dokryong', 'gwiyeong', 'jjireum', 'heulgi'], ai: { atk: 5, def: 2, ctr: 1, qi: 1 }, smart: 0.55,
    say: ['……'], die: '……(독침이 바닥에 떨어진다)' },
  jangro: { n: '혈교 장로', look: 'elder', w: 'palm', hp: 104, qi: 50, st: { str: 5, agi: 3, ins: 4, nei: 6 }, hide: 2,
    deck: ['hyeolsu', 'geumgang', 'hyeolsa', 'heupseong', 'budong', 'jo'], ai: { atk: 3, def: 3, ctr: 3, qi: 2 }, smart: 0.6,
    say: ['애송이가 겁도 없이.'], die: '내 백 년 공력이…!' },
  hyeolma: { n: '혈마 사도천', title: '혈교주', look: 'bloodlord', w: 'sword', hp: 175, qi: 60, st: { str: 5, agi: 4, ins: 5, nei: 6 }, hide: 2,
    deck: ['hyeolyeong', 'hyeolsu', 'chiljeol', 'hyeolsa', 'heupseong', 'jo', 'hyeolma_ult'], ai: { atk: 4, def: 2, ctr: 3, qi: 2 }, smart: 0.7, boss: 1,
    say: ['피는 거짓말을 하지 않는다. 네 피도 그렇겠지.'], die: '피가… 식는다…' },

  hobeop: { n: '마교 호법', look: 'demon', w: 'saber', hp: 98, qi: 50, st: { str: 6, agi: 4, ins: 4, nei: 5 }, hide: 2,
    deck: ['chiljeol', 'geumgang', 'geumjong', 'bantan', 'jo', 'makhwi'], ai: { atk: 4, def: 3, ctr: 2, qi: 2 }, smart: 0.6,
    say: ['천마신교의 문턱은 높다.'], die: '교주님… 송구…' },
  gwiyeongja: { n: '귀영자', look: 'assassin', w: 'dagger', hp: 80, qi: 50, st: { str: 4, agi: 5, ins: 5, nei: 4 }, hide: 3,
    deck: ['tanji', 'amgi', 'gwiyeong', 'heulgi', 'ilyang', 'jo'], ai: { atk: 5, def: 3, ctr: 2, qi: 1 }, smart: 0.7,
    say: ['그림자는 베어지지 않는다.'], die: '그림자가… 걷히는가…' },
  jwasa: { n: '천마 좌사 묵령', look: 'demon', w: 'palm', hp: 125, qi: 70, st: { str: 5, agi: 5, ins: 6, nei: 7 }, hide: 3,
    deck: ['hangryong', 'cheonma', 'geongon', 'geumjong', 'heupseong', 'jo'], ai: { atk: 3, def: 3, ctr: 3, qi: 2 }, smart: 0.8,
    say: ['교주님을 뵐 자격이 있는지 보자.'], die: '자격은… 있었군.' },
  cheonma: { n: '천마', title: '천마신교 교주', look: 'heavenly', w: 'sword', hp: 180, qi: 80, st: { str: 5, agi: 5, ins: 7, nei: 8 }, hide: 3,
    deck: ['cheonma', 'ilyang', 'cheonma_ctr', 'geumjong', 'gwiyeong', 'heupseong', 'jo', 'cheonma_ult'], ai: { atk: 4, def: 2, ctr: 3, qi: 2 }, smart: 0.85, boss: 1,
    phase2: { at: 0.5, say: '재미있구나. 천마신공 십이성을 보여주마.', str: 2, agi: 1, gain: 50 },
    say: ['천하에 나를 막을 자, 아직 없다.'], die: '하늘 밖에… 하늘이 있었구나.' },
};

// ── 장(章): 지도 노드 구성과 적 무리 ──
export const CHAPTERS = [
  { n: '제1장 낙양', sub: '흑풍채의 그림자', bg: 'inn', foes: ['jol', 'jol', 'dobu'], elite: ['nangin'], boss: 'magwang',
    intro: '사문이 하룻밤에 불탔다. 불을 지른 자들은 흑풍채의 깃발을 들고 있었다고 한다. 낙양으로 가는 길, 검 끝이 떨린다.' },
  { n: '제2장 종남산', sub: '피의 교단', bg: 'bamboo', foes: ['hyeolmu', 'jagaek'], elite: ['jangro'], boss: 'hyeolma',
    intro: '흑풍채주는 죽기 전 한 이름을 흘렸다. 혈교. 대나무 숲 너머 종남산 깊은 곳에 그들의 제단이 있다.' },
  { n: '제3장 십만대산', sub: '천마신교', bg: 'peak', foes: ['hobeop', 'gwiyeongja'], elite: ['jwasa'], boss: 'cheonma',
    intro: '혈마의 품에서 나온 서찰에는 붉은 인장이 찍혀 있었다. 천마신교. 모든 일의 끝은 십만대산 꼭대기에 있다.' },
];

// 노드 종류
export const NODES = {
  fight: { n: '결투', k: '戰' },
  elite: { n: '고수', k: '強' },
  event: { n: '기연', k: '奇' },
  shop: { n: '객잔', k: '店' },
  rest: { n: '수련터', k: '修' },
  master: { n: '은거고수', k: '師' },
  boss: { n: '숙적', k: '仇' },
};

// 객잔(상점) 가격
export const PRICE = { common: 45, school: 60, rare: 90, relic: 150, remove: 50, removeUp: 25, enchant: 70, rest: 40 };
export const HAND = 5;

// ── 기연(사건): 2d6 + 능력치 ≥ 목표면 성공 ──
// 결과 키: hp, maxhp, maxqi, silver, xp, stat:{}, art:'rare'|'school'|id, fight:foeId, ambush
export const EVENTS = [
  { id: 'cliff', t: '낭떠러지 아래 동굴',
    d: '추격을 피해 몸을 날린 곳은 깎아지른 절벽이었다. 정신을 차리니 덩굴 뒤로 희미한 동굴 입구가 보인다. 안에서 서늘한 기운이 흘러나온다.',
    ch: [
      { n: '동굴 깊이 들어간다', chk: { st: 'ins', dc: 9 }, ok: { txt: '석벽에 새겨진 검흔. 누군가 평생을 바쳐 남긴 무공이다.', art: 'rare' }, no: { txt: '어둠 속 독사에게 물렸다.', hp: -14 } },
      { n: '입구에서 몸만 추스른다', ok: { txt: '조용한 밤. 상처가 조금 아문다.', hp: 18 } },
    ] },
  { id: 'qi', t: '폭주하는 내공',
    d: '운기 중 기혈이 거꾸로 치솟는다. 이대로라면 주화입마. 하지만 이 고비를 넘기면 벽을 깰 수도 있다.',
    ch: [
      { n: '기를 억지로 끌어올린다', chk: { st: 'nei', dc: 10 }, ok: { txt: '막혔던 혈도가 뚫렸다. 단전이 넓어진다.', maxqi: 15, xp: 15 }, no: { txt: '피를 한 사발 토했다.', hp: -18 } },
      { n: '기를 흩는다', ok: { txt: '고비는 넘겼지만 얻은 것도 없다.', hp: -4 } },
    ] },
  { id: 'drunk', t: '객잔의 취객',
    d: '술에 취한 무사가 탁자를 걷어찬다. "거기 애송이, 내 술값 좀 내라!" 손님들이 숨을 죽인다.',
    ch: [
      { n: '버릇을 고쳐 준다', ok: { txt: '취객이 검을 뽑았다.', fight: 'drunk' } },
      { n: '술 한 병을 사 준다 (은자 10)', cost: 10, ok: { txt: '취객이 껄껄 웃더니 귓속말을 한다. 다음 숙적의 버릇이다.', stat: { ins: 1 } } },
      { n: '모른 척한다', ok: { txt: '아무 일도 없었다.' } },
    ] },
  { id: 'monk', t: '노승의 시험',
    d: '산길에 앉은 노승이 바위를 가리킨다. "이 바위를 옮기면 한 수 가르쳐 주지."',
    ch: [
      { n: '바위를 든다', chk: { st: 'str', dc: 9 }, ok: { txt: '노승이 합장한다. "근골이 좋구나."', art: 'budong', alt: 'geumjong' }, no: { txt: '허리가 삐끗했다.', hp: -10 } },
      { n: '머리를 숙이고 지나간다', ok: { txt: '노승이 미소 짓는다. 마음이 맑아진다.', stat: { ins: 1 } } },
    ] },
  { id: 'elixir', t: '공청석유',
    d: '바위틈에서 젖빛 액체가 한 방울씩 떨어진다. 전설의 영약 공청석유다.',
    ch: [
      { n: '마신다', ok: { txt: '온몸이 불타는 듯하더니 내공이 차오른다.', maxqi: 20, hp: 20 } },
      { n: '병에 담아 판다', ok: { txt: '약재상이 눈을 빛낸다.', silver: 70 } },
    ] },
  { id: 'escort', t: '표국의 의뢰',
    d: '표국 총표두가 다가온다. "산적 두목이 표물을 노린다오. 막아 주시면 사례는 넉넉히."',
    ch: [
      { n: '맡는다', ok: { txt: '고수가 길을 막았다.', fight: 'elite', silver: 60 } },
      { n: '거절한다', ok: { txt: '표두가 아쉬운 듯 돌아선다.' } },
    ] },
  { id: 'spy', t: '수상한 길동무',
    d: '같은 길을 가자는 나그네. 웃는 얼굴인데, 소매 속에서 쇳소리가 난다.',
    ch: [
      { n: '살핀다', chk: { st: 'ins', dc: 9 }, ok: { txt: '소매 속 암기를 먼저 빼앗았다. 품에서 은자가 쏟아진다.', silver: 40, xp: 10 }, no: { txt: '등 뒤로 살기가 덮쳤다!', fight: 'ambush' } },
      { n: '먼저 친다', ok: { txt: '나그네가 품에서 칼을 뽑는다.', fight: 'normal' } },
    ] },
  { id: 'duel', t: '비무 대회',
    d: '마을 광장에서 비무 대회가 열렸다. 우승자에게는 문파의 비전 한 수를 가르쳐 준다고 한다.',
    ch: [
      { n: '참가한다', ok: { txt: '상대가 올라온다.', fight: 'normal', art: 'school' } },
      { n: '구경만 한다', chk: { st: 'ins', dc: 8 }, ok: { txt: '고수들의 손속을 눈에 담았다.', xp: 20 }, no: { txt: '사람이 많아 아무것도 못 봤다.' } },
    ] },
  { id: 'village', t: '불타는 마을',
    d: '마을 하나가 불타고 있다. 아이 울음소리가 들린다.',
    ch: [
      { n: '뛰어든다', chk: { st: 'agi', dc: 9 }, ok: { txt: '아이를 안고 빠져나왔다. 촌장이 가보를 내민다.', silver: 30, stat: { agi: 1 } }, no: { txt: '아이는 구했지만 화상을 입었다.', hp: -12, xp: 10 } },
      { n: '불을 지른 자를 쫓는다', ok: { txt: '불길 뒤에 그림자가 서 있다.', fight: 'normal', xp: 10 } },
    ] },
  { id: 'tomb', t: '무너진 고수의 무덤',
    d: '이끼 낀 비석에 "후인이여, 나를 넘어서라" 라고 적혀 있다. 무덤 앞에 녹슨 검 한 자루.',
    ch: [
      { n: '절을 올린다', ok: { txt: '비석 뒤에서 기름종이에 싼 비급이 나왔다.', art: 'rare' } },
      { n: '검을 뽑는다', chk: { st: 'str', dc: 10 }, ok: { txt: '녹이 떨어지며 검날이 운다.', stat: { str: 1 }, xp: 10 }, no: { txt: '무덤의 기관이 터졌다.', hp: -16 } },
    ] },
];

export const DRUNK = { n: '취한 무사', look: 'ronin', w: 'sword', hp: 40, qi: 20, st: { str: 3, agi: 2, ins: 1, nei: 2 }, hide: 0,
  deck: ['makhwi', 'jjireum', 'makgi', 'ssul', 'jo'], ai: { atk: 5, def: 1, ctr: 1, qi: 2 }, smart: 0.05, say: ['끄윽, 덤벼라!'], die: '술이… 깬다…', reward: 25 };


// ── 연환(콤보) ──
// 1) 연환 수: 합을 이길 때마다 +1, 지면 0. 피해 ×(1 + 0.08 × 연환), 최대 6.
// 2) 연환초식: 직전에 낸 수들과 지금 내는 수가 순서대로 맞으면 지금 초식이 강해진다.
//    seq의 각 칸: 종류('atk'·'def'·'ctr'·'qi'), 'feint'(허초 공격), 또는 초식 id.
export const CHAIN_MAX = 6, CHAIN_K = 0.08;
export const COMBOS = [
  { id: 'hubal', n: '후발제인', seq: ['def', 'ctr', 'atk'], fx: { mul: 1.6 }, d: '수비 → 반격 → 공격. 마지막 공격 위력 ×1.6' },
  { id: 'samgyeok', n: '연환삼격', seq: ['atk', 'atk', 'atk'], fx: { mul: 1.5, spd: 2 }, d: '공격 셋을 잇는다. 셋째 공격 위력 ×1.5, 빠르기 +2' },
  { id: 'chukgi', n: '축기일격', seq: ['qi', 'qi', 'atk'], fx: { mul: 1.5, brk: 1 }, d: '운기 둘 뒤 공격. 위력 ×1.5, 파쇄' },
  { id: 'yuin', n: '유인책', seq: ['def', 'def', 'ctr'], fx: { covAll: 1, mul: 1.3 }, d: '수비 둘 뒤 반격. 모든 선을 받아치고 위력 ×1.3' },
  { id: 'heosil', n: '허실상생', seq: ['feint', 'atk'], fx: { spd: 2, mul: 1.25 }, d: '허초 뒤 공격. 빠르기 +2, 위력 ×1.25' },
  { id: 'unsu', n: '운수행공', seq: ['def', 'qi'], fx: { gain: 12 }, d: '수비 뒤 운기. 내공 +12 더' },
  { id: 'maehwa', n: '매화이절', s: 'hwa', seq: ['nakmae', 'mangae'], fx: { mul: 1.8, bleed: 2 }, d: '낙매 → 매화만개. 위력 ×1.8, 출혈' },
  { id: 'cheongpung2', n: '청풍명월', s: 'hwa', seq: ['chilmae', 'cheongpung'], fx: { spd: 3, mul: 1.4 }, d: '칠매검 → 청풍일검. 빠르기 +3, 위력 ×1.4' },
  { id: 'geumgang2', n: '금강반탄', s: 'so', seq: ['cheolpo', 'bantan'], fx: { mul: 2, covAll: 1 }, d: '철포삼 → 반탄강기. 모든 선을 튕기고 위력 ×2' },
  { id: 'nahan2', n: '나한복호', s: 'so', seq: ['nahan', 'bokho'], fx: { mul: 1.6, brk: 1 }, d: '나한권 → 복호권. 위력 ×1.6, 파쇄' },
  { id: 'tagu', n: '타구항룡', s: 'gae', seq: ['jeonja', 'hangryong'], fx: { mul: 1.8 }, d: '전자결 → 항룡유회. 위력 ×1.8' },
  { id: 'tagu2', n: '봉타쌍룡', s: 'gae', seq: ['bongta', 'ssangryong'], fx: { mul: 1.5, stun: 1 }, d: '봉타쌍견 → 쌍룡취수. 위력 ×1.5, 간파' },
];

// ── 각인(카드에 새기는 문양) ──
export const ENCH = {
  ye: { n: '예', k: '銳', d: '위력 +3', for: ['atk', 'ctr'], pow: 3 },
  jil: { n: '질', k: '疾', d: '빠르기 +1', for: ['atk'], spd: 1 },
  gyeong: { n: '경', k: '輕', d: '내공 −3', for: ['atk', 'def', 'ctr'], cost: -3 },
  gyeon: { n: '견', k: '堅', d: '막기 +15%', for: ['def'], blk: 0.15 },
  heup: { n: '흡', k: '吸', d: '맞히면 체력 +3', for: ['atk', 'ctr'], vamp: 3 },
  yeon: { n: '연', k: '連', d: '이기면 연환 +1 더', for: ['atk', 'def', 'ctr'], chain: 1 },
  yeong: { n: '영', k: '影', d: '반격당해도 받는 피해 절반', for: ['atk'], ctrRes: 1 },
};

// ── 법보(유물) ──
// 장비처럼 들고 다니며 늘 효과가 있다. mod 키는 sim의 fighter.mod로 들어간다.
export const RELICS = [
  { id: 'susil', n: '청강 수실', k: '纓', d: '공격 위력 +2', mod: { atkPow: 2 } },
  { id: 'cheonjam', n: '천잠사 장갑', k: '手', d: '반격 위력 +3', mod: { ctrPow: 3 } },
  { id: 'cheolgap', n: '철갑 팔찌', k: '甲', d: '수비가 막는 비율 +10%', mod: { blk: 0.1 } },
  { id: 'yeomju', n: '흑요석 염주', k: '珠', d: '운기조식 내공 +8', mod: { qiGain: 8 } },
  { id: 'biyeon', n: '비연보 신', k: '靴', d: '신법 +1', stat: { agi: 1 } },
  { id: 'seochal', n: '사부의 서찰', k: '書', d: '손패 +1장', mod: { hand: 1 } },
  { id: 'hyeolok', n: '혈옥', k: '血', d: '출혈 피해 +1, 내 출혈 면역', mod: { bleedAdd: 1, bleedImm: 1 } },
  { id: 'buchae', n: '묵향 부채', k: '扇', d: '기색 판정 +2', mod: { read: 2 } },
  { id: 'dongjeon', n: '낡은 엽전', k: '錢', d: '결투 은자 +50%', run: { silverMul: 0.5 } },
  { id: 'danjeon', n: '단전 옥', k: '玉', d: '결투를 내공 가득 찬 채로 시작', mod: { startQi: 1 } },
  { id: 'yongrin', n: '용린 조각', k: '鱗', d: '결투를 기세 30으로 시작', mod: { startMo: 30 } },
  { id: 'geumsa', n: '금사갑', k: '衣', d: '결투 첫 합에 받는 피해 절반', mod: { firstHalf: 1 } },
  { id: 'gurong', n: '구룡패', k: '牌', d: '연환초식을 쓰면 기세 +15', mod: { comboMo: 15 } },
  { id: 'pacheon', n: '파천 도편', k: '刀', d: '파쇄 공격 위력 +5', mod: { brkPow: 5 } },
  { id: 'hwando', n: '환단 주머니', k: '囊', d: '결투가 끝나면 체력 +6', run: { postHeal: 6 } },
  { id: 'hogu', n: '호구 목걸이', k: '虎', d: '연환이 3 이상이면 받는 피해 −20%', mod: { chainGuard: 1 } },
  { id: 'cheongi', n: '천기 산가지', k: '算', d: '매 합 손패를 1번 다시 뽑을 수 있다', mod: { redraw: 1 } },
  { id: 'jusa', n: '주사 부적', k: '符', d: '연환 최대 +3, 연환 배율 +2%씩', mod: { chainMax: 3, chainK: 0.02 } },
];
export const RELIC = Object.fromEntries(RELICS.map((r) => [r.id, r]));

// ── 단약(물약): 결투 중 언제든 한 번에 하나, 합을 쓰지 않는다. 3개까지 ──
export const POTIONS = [
  { id: 'geumchang', n: '금창약', k: '瘡', d: '체력 +22', price: 25 },
  { id: 'daehwan', n: '대환단', k: '丹', d: '내공을 가득 채운다', price: 30 },
  { id: 'bunno', n: '분노단', k: '怒', d: '기세 +50', price: 35 },
  { id: 'tusi', n: '투시단', k: '眼', d: '이번 합 상대의 수가 다 보인다', price: 30 },
  { id: 'cheolpi', n: '철피단', k: '皮', d: '이번 합 받는 피해 절반', price: 30 },
  { id: 'dokdan', n: '산공독', k: '毒', d: '상대에게 출혈 4 (3합)', price: 30 },
];
export const POTION = Object.fromEntries(POTIONS.map((p) => [p.id, p]));

// ── 기인(奇人): 장을 시작할 때 셋 중 한 명이 큰 선물을 준다 (대가가 따르기도 한다) ──
export const ANCIENTS = [
  { id: 'cheongi', n: '천기노인', d: '"운명은 정해져 있지 않다."', gifts: [
    { n: '천기를 엿본다', d: '법보 하나', give: { relic: 1 } },
    { n: '각인을 새긴다', d: '무공 둘에 각인', give: { enchant: 2 } },
  ] },
  { id: 'geomseong', n: '검성 독고', d: '"검은 손이 아니라 마음으로 쥔다."', gifts: [
    { n: '검의 이치', d: '무공 둘을 강화', give: { upgrade: 2 } },
    { n: '한 수 지도', d: '희귀 무공 셋 중 하나', give: { rare: 1 } },
  ] },
  { id: 'uiseon', n: '의선 화타', d: '"몸이 먼저다."', gifts: [
    { n: '침술', d: '최대 체력 +15, 모두 회복', give: { maxhp: 15, heal: 999 } },
    { n: '약낭', d: '단약 셋', give: { potions: 3 } },
  ] },
  { id: 'gwigok', n: '귀곡자', d: '"버려야 얻는다."', gifts: [
    { n: '군더더기를 덜어낸다', d: '무공 둘을 버린다', give: { remove: 2 } },
    { n: '세상의 이치', d: '능력치 2점', give: { points: 2 } },
  ] },
  { id: 'mado', n: '마도인', d: '"힘을 원하나? 대가는 피다."', gifts: [
    { n: '마공의 유혹', d: '법보 둘, 최대 체력 −12', give: { relic: 2, maxhp: -12 } },
    { n: '피의 맹세', d: '모든 공격 무공에 「예」 각인, 체력 −20', give: { enchantAll: 'ye', hp: -20 } },
  ] },
  { id: 'jangmun', n: '무당 장문인', d: '"부드러움이 굳셈을 이긴다."', gifts: [
    { n: '태극의 이치', d: '수비·반격 무공을 모두 강화', give: { upgradeType: ['def', 'ctr'] } },
    { n: '은자 120', d: '노자로 쓰게', give: { silver: 120 } },
  ] },
];
