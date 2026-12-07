// sprites.js — 캐릭터 픽셀 스프라이트. 글자 지도(한 글자 = 한 픽셀)로 그리고, 외곽선은 자동으로 두른다.
// 색은 그리는 쪽이 글자 → 색 표(pal)로 넘긴다: 같은 그림을 스테이지·종류마다 다른 색으로 쓴다.
// 오른쪽을 보는 그림이고, 왼쪽은 좌우 반전. 발밑 가운데가 기준점.

const LEGS = {
  idle: ['..dd.dd...', '..ll.ll...', '..kk.kk...'],
  a: ['..dd..dd..', '.ll....ll.', '.kk....kk.'],
  b: ['...dddd...', '...l.ll...', '...k.kk...'],
};
const BIG_LEGS = {
  idle: ['..ddd.ddd...', '..lll.lll...', '..kkk.kkk...'],
  a: ['..ddd..ddd..', '.lll....lll.', '.kkk....kkk.'],
  b: ['...ddddddd..', '...lll.lll..', '...kkk.kkk..'],
};

const BODIES = {
  // 주인공: 남색 도포, 흰 띠, 붉은 머리띠
  player: [
    '...hhhh...',
    '..hhhhhh..',
    '..bbbbbbbr',
    '..hssses..',
    '...ssss...',
    '..wcccc...',
    '.cwccccd..',
    '.swcccds..',
    '..wcccd...',
    '..yyyyy...',
  ],
  // 졸개: 두건 쓴 산적
  grunt: [
    '..rrrr....',
    '.rrrrrrr..',
    '.rssssr...',
    '..sesse...',
    '..mmmm....',
    '.dcccc....',
    'dccccccd..',
    'sdccccds..',
    '.dccccd...',
    '..yyyy....',
  ],
  // 궁수: 깊은 두건
  archer: [
    '...hhh....',
    '..hhhhh...',
    '.hhsssh...',
    '.hsesesh..',
    '..hssh....',
    '.dccccd...',
    'dcccccc...',
    'sdcccds...',
    '.dcccd....',
    '..yyyy....',
  ],
  // 술사: 뾰족 모자, 긴 로브
  caster: [
    '.....h....',
    '....hh....',
    '...hhhh...',
    '..hhhhhh..',
    '.rrrrrrrr.',
    '..sesess..',
    '..dccccd..',
    '.dccccccd.',
    '.sccyccs..',
    '.dccccccd.',
  ],
  // 허수아비
  dummy: [
    '...hhh....',
    '..hssss...',
    '..sesess..',
    '...sss....',
    'yyyyyyyyy.',
    '..cccc....',
    '..cccc....',
    '..dccd....',
  ],
};
const BIG_BODIES = {
  // 거한: 뿔 투구, 넓은 어깨
  brute: [
    '.m......m...',
    '.mm....mm...',
    '..hhhhhh....',
    '.hhhhhhhh...',
    '.hseesees...',
    '..ssssss....',
    '.ddccccdd...',
    'dcccccccccd.',
    'sdccccccdds.',
    'sdccccccd.s.',
    '.dccyyccd...',
    '..dccccd....',
  ],
  // 보스: 뿔, 망토, 갑옷 (2배로 그린다)
  boss: [
    'm..........m',
    'mm........mm',
    '.mm.hhhh.mm.',
    '..hhhhhhhh..',
    '..heeshees..',
    '..hssssssh..',
    '.rrdccccdrr.',
    'rrdcccyccddr',
    'rsdccyyycdsr',
    'rsdcccyccdsr',
    'rr.dccccd.rr',
    'r..dyyyyd..r',
  ],
};

function build(rows) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const grid = rows.map((r) => r.padEnd(w, '.'));
  const has = (x, y) => x >= 0 && y >= 0 && x < w && y < h && grid[y][x] !== '.';
  // 같은 글자의 가로 연속 픽셀은 한 사각형으로 (그리기 호출 수를 줄인다)
  const runs = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w;) {
    const k = grid[y][x]; if (k === '.') { x++; continue; }
    let n = 1; while (x + n < w && grid[y][x + n] === k) n++;
    runs.push([x, y, n, k]); x += n;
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

/** 종류 → { idle, a, b } 세 프레임 */
export const SPRITES = {};
// 떼거리 졸개: 작은 뿔 달린 도깨비. 무리 지어 몸으로 부딪혀 온다
const SWARM = ['.m...m.', '.mcccm.', '.crcrc.', '..ccc..', '.dcccd.', '..ddd..'];
SPRITES.swarm = { idle: build([...SWARM, '..k.k..']), a: build([...SWARM, '.k...k.']), b: build([...SWARM, '..kk...']) };
for (const [k, body] of Object.entries(BODIES)) SPRITES[k] = Object.fromEntries(Object.entries(LEGS).map(([f, legs]) => [f, build(k === 'dummy' ? [...body, '...dd.....', '...dd.....'] : [...body, ...legs])]));
for (const [k, body] of Object.entries(BIG_BODIES)) SPRITES[k] = Object.fromEntries(Object.entries(BIG_LEGS).map(([f, legs]) => [f, build([...body, ...legs])]));

const INK = 0x06060c;
/**
 * 스프라이트 한 장. (x, y) = 발밑 가운데. s = 배율(정수), flip = 왼쪽 보기, pal = 글자 → 색, white = 피격 번쩍임.
 * r.batch에 그리므로 pixelcore(조명 계산)와 간이 렌더러 둘 다 같은 그림이 나온다.
 */
export function drawSprite(r, spr, x, y, s, flip, pal, white, style) {
  const b = r.batch, ox = Math.round(x - (spr.w * s) / 2), oy = Math.round(y - spr.h * s);
  b.style(style);
  const X = (px, n = 1) => (flip ? ox + (spr.w - px - n) * s : ox + px * s);
  for (const [px, py] of spr.outline) b.rect(X(px), oy + py * s, s, s, INK);
  for (const [px, py, n, k] of spr.runs) b.rect(X(px, n), oy + py * s, n * s, s, white ? 0xffffff : pal[k] ?? 0xff00ff);
}

/** 사망 연출용: 스프라이트의 모든 픽셀 위치와 색 (화면 좌표) */
export function spritePixels(spr, x, y, s, flip, pal) {
  const ox = Math.round(x - (spr.w * s) / 2), oy = Math.round(y - spr.h * s), out = [];
  for (const [px, py, k] of spr.px) out.push([(flip ? ox + (spr.w - 1 - px) * s : ox + px * s), oy + py * s, pal[k] ?? 0xffffff]);
  return out;
}
