// sprites.js — 캐릭터 픽셀 스프라이트. 글자 지도(한 글자 = 한 픽셀)로 그리고, 외곽선은 자동으로 두른다.
// 색은 그리는 쪽이 글자 → 색 표(pal)로 넘긴다: 같은 그림을 스테이지·종류마다 다른 색으로 쓴다.
// 오른쪽을 보는 그림이고, 왼쪽은 좌우 반전. 발밑 가운데가 기준점.

// 다리 3줄 (걷기 두 프레임 + 서 있기). p = 바지, k = 신
const LEGS = {
  idle: ['...pp..pp...', '...pp..pp...', '..kkk..kkk..'],
  a: ['..pp....pp..', '.pp......pp.', '.kk......kkk'],
  b: ['....pppp....', '....p.pp....', '...kk.kkk...'],
  atk: ['.pp.....pp..', 'pp.......pp.', 'kk.......kkk'],
};
const BIG_LEGS = {
  idle: ['...ppp..ppp...', '...ppp..ppp...', '..kkkk..kkkk..'],
  a: ['..ppp....ppp..', '.ppp......ppp.', '.kkk......kkkk'],
  b: ['....pppppp....', '....ppp.ppp...', '...kkk.kkkk...'],
};

// 주인공: 상투, 붉은 머리띠(뒤로 날리는 끈), 흰 깃의 남색 도포, 금빛 띠와 붉은 매듭
const PLAYER = [
  '.....hh.......',
  '....hmhhhh....',
  '...hhhhhhhhh..',
  '...bbbbbbbbb..',
  '...hhssssess..',
  '...hhsssss....',
  '....hssss.....',
  '....lwwccc....',
  '...dcwwwcccd..',
  '..dccdcwwcss..',
  '..sdcddcwd...',
  '...yyymyyyy...',
  '...dccrcccd...',
  '..dcclrdcccd..',
  '..dcclcdcccd..',
];
// 머리띠 끈: 3~6번째 줄 왼쪽 두 칸에 프레임마다 다르게 날린다
const TAILS = {
  idle: ['.b.', 'bb.', 'b..', '...'],
  a: ['bbb', '.b.', '...', '...'],
  b: ['.bb', 'b..', 'b..', '...'],
  atk: ['bbb', 'bb.', '...', '...'],
};
function playerFrame(f) {
  const rows = PLAYER.map((row, y) => {
    const t = y >= 3 && y <= 6 ? TAILS[f][y - 3] : null;
    if (!t) return row;
    return [...row].map((ch, x) => (x < 3 && t[x] !== '.' && ch === '.' ? t[x] : ch)).join('');
  });
  // 발과 같은 박자로 도포 끝이 열리고 닫힌다. 발밑 기준점과 손 위치는 유지한다.
  if (f === 'a') { rows[13] = '.dccclrdcccd..'; rows[14] = '.dccl..dcccd..'; }
  if (f === 'b') { rows[13] = '..dcclrdccd...'; rows[14] = '...dccldcccd..'; }
  if (f === 'atk') { rows[13] = '.dccclrcccd...'; rows[14] = '.dccl..dcccd..'; }
  return [...rows, ...LEGS[f].map((l) => '.' + l + '.')];
}

const BODIES = {
  // 졸개: 삿갓 쓴 산적, 붉은 목수건, 가죽 띠
  grunt: [
    '.....tt.....',
    '...tttttt...',
    '.tttytttttt.',
    'tyttttttttyt',
    '...hsssess..',
    '...hssssss..',
    '...rrrrrr...',
    '..dccrrccc..',
    '.dcddccdccd.',
    '.sdcccccccs.',
    '..dcccccd...',
    '..yyymyyy...',
    '..ccdcccc...',
    '.dcccdcccd..',
  ],
  // 궁수: 깊은 두건과 망토, 등에 전통(화살통)
  archer: [
    '....hhhh....',
    '..whhhhhhh..',
    '.wyhhhdhhhh.',
    '.yyhhssessh.',
    '.yhhhsssss..',
    '.yhhhhsss...',
    '.y.ddhhcc...',
    '..dcddcccc..',
    '.dcddcyccss.',
    '.sdccccccd..',
    '..dcccccd...',
    '..yymyyyy...',
    '..cddcccc...',
    '.dcccdcccd..',
  ],
  // 술사: 넓은 챙의 뾰족 모자, 바닥까지 끌리는 로브, 가슴의 부적
  caster: [
    '......h.....',
    '.....hh.....',
    '....hhhh....',
    '....hyrh....',
    '...hhhhhh...',
    '.hhhhhhhhhh.',
    '...hsssess..',
    '....sssss...',
    '..dccwyccd..',
    '.dccdwwcccd.',
    '.sdccwycccs.',
    '..dccyyccd..',
    '..dcdccdccd.',
    '.dccdcldccd.',
    '.dcdcl.dccd.',
  ],
  // 허수아비
  dummy: [
    '....hhh.....',
    '...hssss....',
    '...sessss...',
    '....sss.....',
    '.yyyyyyyyy..',
    '...cccc.....',
    '...cccc.....',
    '...dccd.....',
  ],
};
const BIG_BODIES = {
  // 거한: 뿔 달린 쇠 투구, 맨 어깨, 가슴을 가로지르는 띠
  brute: [
    '.m..........m.',
    '.mm........mm.',
    '..mmmyyymmmm..',
    '..mlmmmmmmlm..',
    '..mllsseessl..',
    '...lssssssl...',
    '...sssyyss....',
    '.sssccyccssss.',
    'sssdcycdccdsss',
    'ssdccyccmcdss.',
    'ss.dcyccccd.ss',
    'ss.dycccccd.ss',
    '...yyymmyyy...',
    '...ccdccccc...',
    '..ccccdccccd..',
  ],
};

// 보스는 2배로 늘리지 않고 1배로 크게 그린다 (작은 픽셀로 더 자세하게)
const BOSS_LEGS = {
  idle: ['......ppp....ppp......', '......ppp....ppp......', '.....kkkk....kkkkk....'],
  a: ['.....ppp......ppp.....', '....ppp........ppp....', '...kkkk........kkkkk..'],
  b: ['.......pppppppp.......', '.......ppp..ppp.......', '......kkkk..kkkkk.....'],
};
// 중간 보스: 투구에 깃털, 비늘 갑옷, 어깨 갑옷의 장수
const MID = [
  '..........rr..........',
  '.........rrr..........',
  '..........m...........',
  '........mmmmmm........',
  '.......mmmmmmmm.......',
  '......mmmmmmmmmm......',
  '......mmyyyyyyyym.....',
  '......mlsssseesl......',
  '.......lsssssssl......',
  '........lssssss.......',
  '...mmmm..ssss..mmmm...',
  '..mmmymmcccccmmymmm..',
  '..mmymmdcclccdmmymmm..',
  '..mmmmddcclccddmmmm...',
  '...ss.dlmcmlccld.ss...',
  '...ss.dcclmccmld.ss...',
  '...ss.dlmcmlccld.ss...',
  '......yyyyyyyyyy......',
  '......dccmyycccd......',
  '.....dcmcdmmdcmcd.....',
  '.....dccmcllcmcccd....',
  '....dccmcl..lcmccd....',
];
// 최종 보스: 금관과 긴 뿔, 붉은 눈, 갑옷 위 붉은 망토
const LORD = [
  '..nn..............nn..',
  '..nn..............nn..',
  '...nn............nn...',
  '...nnn...y..y...nnn...',
  '....nnnyyyyyyyynnn....',
  '......hyyyyyyyyh......',
  '......hhhhhhhhhh......',
  '......hlleelleelh.....',
  '......hllllllllh......',
  '.......hllllllh.......',
  '..rrrmmm.hllh.mmmrrr..',
  '.rrrmmmmmccccmmmmmrrr.',
  '.rrmymmdcceeccdmmymrr.',
  'rrrmmmmdccllccdmmmmrrr',
  'rrr.ss.dccyyccd.ss.rrr',
  'rrr.ss.dclmmlcd.ss.rrr',
  'rrd.ss.dccmlccd.ss.drr',
  'rrr....yyyyyyyy....rrr',
  'rrr...dcccyycccd...rrr',
  'rrd..dccmcllcmccd..drr',
  'rd...dccmcllcmccd...dr',
  'r...dccmcl..lcmccd...r',
];

// 명암: 위가 비어 있으면 빛 받는 면(밝게), 아래가 비었거나 등 쪽 가장자리면 그늘(어둡게). 눈·신은 그대로.
const NO_SHADE = new Set(['e', 'k']);
function build(rows) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const grid = rows.map((r) => r.padEnd(w, '.'));
  const has = (x, y) => x >= 0 && y >= 0 && x < w && y < h && grid[y][x] !== '.';
  const shade = (x, y) => {
    if (NO_SHADE.has(grid[y][x])) return 0;
    if (!has(x, y - 1)) return 1;
    if (!has(x, y + 1)) return -1;
    if (!has(x - 1, y) && has(x + 1, y) && has(x + 2, y)) return -1;
    return 0;
  };
  // 같은 글자·같은 명암의 가로 연속 픽셀은 한 사각형으로 (그리기 호출 수를 줄인다)
  const runs = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w;) {
    const k = grid[y][x]; if (k === '.') { x++; continue; }
    const sh = shade(x, y);
    let n = 1; while (x + n < w && grid[y][x + n] === k && shade(x + n, y) === sh) n++;
    runs.push([x, y, n, k, sh]); x += n;
  }
  const outline = [];
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    if (has(x, y)) continue;
    if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) outline.push([x, y]);
  }
  const px = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (grid[y][x] !== '.') px.push([x, y, grid[y][x]]);
  return { w, h, runs, outline, px };
}

/** 종류 → { idle, a, b } 세 프레임 (주인공은 베는 프레임 atk가 하나 더) */
export const SPRITES = {};
// 떼거리 졸개: 작은 뿔 달린 도깨비. 무리 지어 몸으로 부딪혀 온다
const SWARM = ['.m.....m.', '.mm...mm.', '..ccccc..', '.ccrcrcc.', '.ccccccc.', '..ddcdd..', '.sdcccds.', '..ddddd..'];
SPRITES.swarm = { idle: build([...SWARM, '..kk.kk..']), a: build([...SWARM, '.kk...kk.']), b: build([...SWARM, '...kkk...']) };
SPRITES.player = Object.fromEntries(Object.keys(LEGS).map((f) => [f, build(playerFrame(f))]));
const legs3 = (f) => LEGS[f === 'atk' ? 'a' : f];
for (const [k, body] of Object.entries(BODIES)) SPRITES[k] = Object.fromEntries(['idle', 'a', 'b'].map((f) => [f, build(k === 'dummy' ? [...body, '....dd......', '....dd......'] : k === 'caster' ? [...body, ...legs3(f).slice(1)] : [...body, ...legs3(f)])]));
for (const [k, body] of Object.entries(BIG_BODIES)) SPRITES[k] = Object.fromEntries(Object.entries(BIG_LEGS).map(([f, legs]) => [f, build([...body, ...legs])]));
SPRITES.mid = Object.fromEntries(Object.entries(BOSS_LEGS).map(([f, legs]) => [f, build([...MID, ...legs])]));
SPRITES.lord = Object.fromEntries(Object.entries(BOSS_LEGS).map(([f, legs]) => [f, build([...LORD, ...legs])]));

const INK = 0x06060c;
const mixc = (c, t, k) => { const f = (s) => Math.round(((c >> s) & 255) + ((((t >> s) & 255) - ((c >> s) & 255)) * k)); return (f(16) << 16) | (f(8) << 8) | f(0); };
const SHADES = new WeakMap();
/** 글자 → [그늘, 기본, 밝은 면] 색. 팔레트 표마다 한 번만 만든다 */
function shadesOf(pal) {
  let t = SHADES.get(pal);
  if (!t) { t = {}; for (const [k, c] of Object.entries(pal)) if (typeof c === 'number') t[k] = [mixc(c, 0x06060c, 0.32), c, mixc(c, 0xffffff, 0.26)]; SHADES.set(pal, t); }
  return t;
}
/**
 * 스프라이트 한 장. (x, y) = 발밑 가운데. s = 배율(정수), flip = 왼쪽 보기, pal = 글자 → 색, white = 피격 번쩍임.
 * r.batch에 그리므로 pixelcore(조명 계산)와 간이 렌더러 둘 다 같은 그림이 나온다.
 */
export function drawSprite(r, spr, x, y, s, flip, pal, white, style) {
  const b = r.batch, ox = Math.round(x - (spr.w * s) / 2), oy = Math.round(y - spr.h * s), T = shadesOf(pal);
  b.style(style);
  const X = (px, n = 1) => (flip ? ox + (spr.w - px - n) * s : ox + px * s);
  for (const [px, py] of spr.outline) b.rect(X(px), oy + py * s, s, s, INK);
  for (const [px, py, n, k, sh] of spr.runs) b.rect(X(px, n), oy + py * s, n * s, s, white ? 0xffffff : T[k]?.[sh + 1] ?? 0xff00ff);
}

/** 사망 연출용: 스프라이트의 모든 픽셀 위치와 색 (화면 좌표) */
export function spritePixels(spr, x, y, s, flip, pal) {
  const ox = Math.round(x - (spr.w * s) / 2), oy = Math.round(y - spr.h * s), out = [];
  for (const [px, py, k] of spr.px) out.push([(flip ? ox + (spr.w - 1 - px) * s : ox + px * s), oy + py * s, pal[k] ?? 0xffffff]);
  return out;
}
