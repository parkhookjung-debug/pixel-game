// 합(合) — 도트. 글자 한 개 = 픽셀 한 개. build()가 외곽선·윗빛·아랫그늘을 넣는다.
// 무사는 머리·몸통·다리를 따로 굽고, 팔과 무기는 자세마다 render가 선으로 긋는다(초식마다 팔 궤적이 달라야 해서).

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (c, t, k) => c.map((v, i) => Math.round(v + (t[i] - v) * k));
export const OUT = '#120c10';

export function build(rows, pal, opt = {}) {
  const H = rows.length, W = Math.max(...rows.map((r) => r.length));
  const w = W + 2, h = H + 2;
  const at = (x, y) => (y >= 0 && y < H && x >= 0 && x < W ? rows[y][x] || '.' : '.');
  const filled = (x, y) => at(x, y) !== '.';
  const c = canvas(w, h), cx = c.getContext('2d'), id = cx.createImageData(w, h);
  const out = hex(opt.outline || OUT);
  const put = (x, y, [r, g, b]) => { const i = ((y + 1) * w + x + 1) * 4; id.data[i] = r; id.data[i + 1] = g; id.data[i + 2] = b; id.data[i + 3] = 255; };
  for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {
    if (filled(x, y)) {
      let col = hex(pal[at(x, y)] || '#ff00ff');
      if (opt.shade !== false) {
        if (!filled(x, y - 1)) col = mix(col, [255, 240, 220], 0.2);
        else if (!filled(x, y + 1) || !filled(x - 1, y)) col = mix(col, [16, 8, 20], 0.25);
      }
      put(x, y, col);
    } else if (opt.outline !== false && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) put(x, y, out);
  }
  cx.putImageData(id, 0, 0);
  const f = canvas(w, h), fx = f.getContext('2d'); fx.translate(w, 0); fx.scale(-1, 1); fx.drawImage(c, 0, 0);
  // 흰 실루엣(맞을 때 번쩍)
  const wh = canvas(w, h), wx = wh.getContext('2d'); wx.drawImage(c, 0, 0); wx.globalCompositeOperation = 'source-in'; wx.fillStyle = '#fff'; wx.fillRect(0, 0, w, h);
  const whf = canvas(w, h), wfx = whf.getContext('2d'); wfx.translate(w, 0); wfx.scale(-1, 1); wfx.drawImage(wh, 0, 0);
  return { w, h, c, f, wh, whf };
}

// ── 머리 (오른쪽을 본다) ──
const HEADS = {
  hwa: [ // 상투와 머리띠
    '....hh....',
    '...hHHh...',
    '..hhhhhh..',
    '.gggggggg.',
    '.hhhsssss.',
    '.hhsssseS.',
    '.hhsssssS.',
    '..hssSSS..',
    '...SSSS...',
  ],
  so: [ // 민머리, 계인
    '..........',
    '...ssss...',
    '..ssssss..',
    '.sssSsSss.',
    '.ssssssss.',
    '.sssssseS.',
    '.ssssssss.',
    '..sssSSS..',
    '...SSSS...',
  ],
  gae: [ // 헝클어진 머리
    '.h.hh.h...',
    'hhhHHhhh..',
    '.hhhhhhhh.',
    'hhhhhhhhh.',
    '.hhhsssss.',
    'hhhsssseS.',
    '.hhsssssS.',
    '..hsSSSSs.',
    '...SSSS...',
  ],
  bandit: [ // 두건
    '..........',
    '...mmmm...',
    '..mmMmmmm.',
    '.mmmmmmmmm',
    '.mmmsssss.',
    '..msssseS.',
    '..hssssSS.',
    '..hhhhhh..',
    '...hhhh...',
  ],
  brute: [
    '..........',
    '..ssssss..',
    '.ssssssss.',
    '.ssssssss.',
    '.sssSSSeS.',
    '.ssssssss.',
    '.hhsssssS.',
    '.hhhhhhhh.',
    '..hhhhhh..',
  ],
  ronin: [ // 삿갓
    '.....mm.......',
    '...mmMMmm.....',
    '.mmmmmmmmmmm..',
    'mmmmmmmmmmmmmm',
    '...hssssss....',
    '...hssssseS...',
    '...hhsssssS...',
    '....hssSSS....',
    '.....SSSS.....',
  ],
  chief: [ // 곤두선 머리, 수염
    'h.h.h.h...',
    'hhhhhhhh..',
    '.hhHhhhhh.',
    '.hhhhhhhh.',
    '.hhhsssss.',
    '.hhsssseS.',
    '.hhsshhhh.',
    '..hhhhhhh.',
    '...hhhhh..',
  ],
  cult: [ // 붉은 두건
    '...mmmm...',
    '..mmMMmm..',
    '.mmmmmmmm.',
    '.mmmmmmmmm',
    '.mmmsssss.',
    '.mmsssseS.',
    '.mmsssssS.',
    '.mmmsSSS..',
    '..mmSSSS..',
  ],
  assassin: [ // 복면
    '...mmmm...',
    '..mmmmmm..',
    '.mmmmmmmm.',
    '.mmmmmmmm.',
    '.mmmsssss.',
    '.mmmsseee.',
    '.mmmmmmmm.',
    '..mmmmmm..',
    '...mmmm...',
  ],
  elder: [ // 흰 머리, 긴 수염
    '...hhhh...',
    '..hhHHhh..',
    '.hhhhhhhh.',
    '.hhhsssss.',
    '.hhsssseS.',
    '.hhsssssS.',
    '.hhshhhhh.',
    '..hhhhhhh.',
    '...hhhhh..',
    '....hhh...',
    '.....h....',
  ],
  bloodlord: [ // 붉은 관, 긴 머리
    '..g.g.g...',
    '..ggggg...',
    '.hhhhhhhh.',
    'hhhhhhhhh.',
    'hhhhsssss.',
    'hhhsssseS.',
    'hhhsssssS.',
    'hhhhsSSS..',
    'hhh.SSSS..',
  ],
  demon: [ // 뿔 투구
    'm.......m.',
    'mm.MMM.mm.',
    '.mmMMMMm..',
    '.MMMMMMMM.',
    '.MMMsssss.',
    '.MMsssseS.',
    '.MMsssssS.',
    '..MsSSSS..',
    '...SSSS...',
  ],
  heavenly: [ // 천마: 금관, 흘러내린 검은 머리
    '...g.g....',
    '..ggggg...',
    '.hhhhhhhh.',
    'hhhHhhhhh.',
    'hhhhsssss.',
    'hhhsssseS.',
    'hhhsssssS.',
    'hhhhsSSS..',
    'hhhhSSSS..',
    'hhh.......',
  ],
};

// ── 몸통 (12칸 폭) ──
const TORSO = {
  robe: [
    '...rrrrr....',
    '..rrrrrrr...',
    '.rrrRrrrrr..',
    '.rrrRrrrrr..',
    '.rrrRrrrrr..',
    '.bbbbbbbbb..',
    '.rrrRrrrrr..',
    '.rrrRRrrrr..',
    'rrrrR.Rrrrr.',
  ],
  monk: [ // 가사 띠
    '...rrrrr....',
    '..rrrrrgr...',
    '.rrrRrgrrr..',
    '.rrrRgrrrr..',
    '.rrrgrrrrr..',
    '.bbbbbbbbb..',
    '.rrrRrrrrr..',
    '.rrrRRrrrr..',
    'rrrrR.Rrrrr.',
  ],
  rags: [ // 누더기
    '...rrrrr....',
    '..rrRrrrr...',
    '.rrrRrrgrr..',
    '.rgrRrrrrr..',
    '.rrrRrrrRr..',
    '.bbbbbbbbb..',
    '.rrRrrgrrr..',
    '.rrrRRrrRr..',
    'rRrrR.RrrRr.',
  ],
  heavy: [ // 덩치
    '..rrrrrrr...',
    '.rrrrrrrrr..',
    'rrrrRrrrrrr.',
    'rrrrRrrrrrr.',
    'rrrrRrrrrrr.',
    'rbbbbbbbbbr.',
    '.rrrRrrrrr..',
    '.rrrRRrrrr..',
    'rrrrR.Rrrrr.',
  ],
  cape: [ // 망토
    '...rrrrr....',
    '.grrrrrrrg..',
    'grrrRrrrrrg.',
    'RrrrRrrrrrR.',
    'RrrrRrrrrrR.',
    'RbbbbbbbbbR.',
    'RrrrRrrrrrR.',
    'RrrrRRrrrrR.',
    'RrrrR.RrrrRR',
  ],
};
const LEGS = {
  stand: [
    '.rrrR.Rrrr..',
    '.ppp...ppp..',
    '.ppp...ppp..',
    '.pp.....pp..',
    '.pp.....pp..',
    'kkk.....kkk.',
  ],
  lunge: [
    '.rrR...Rrr..',
    '.pp.....ppp.',
    'pp.......pp.',
    'pp........pp',
    'p.........pp',
    'kk.......kkk',
  ],
  crouch: [
    '.rrrR.Rrrr..',
    'ppp...pppp..',
    'pp......pp..',
    'kkk.....kkk.',
  ],
};
// 생김새: 머리·몸통·팔레트
export const LOOKS = {
  hwa: { head: 'hwa', torso: 'robe', pal: { h: '#20202c', H: '#3a3a50', s: '#f0c8a0', S: '#c08c68', e: '#1a1018', g: '#e04a6a', r: '#e8e4dc', R: '#b8b0a8', b: '#d0405a', p: '#3a3a4c', k: '#1c1820' }, arm: '#e8e4dc', trim: '#e04a6a', ribbon: 1 },
  so: { head: 'so', torso: 'monk', pal: { h: '#20202c', s: '#e8b888', S: '#b88458', e: '#1a1018', g: '#b8341c', r: '#e89a2a', R: '#b06a14', b: '#7a3a14', p: '#c87a20', k: '#4a2a14' }, arm: '#e8b888', trim: '#b8341c' },
  gae: { head: 'gae', torso: 'rags', pal: { h: '#3a2a1c', H: '#5a4630', s: '#e0b48c', S: '#a87c5c', e: '#1a1018', g: '#8a9a5a', r: '#9a8a6a', R: '#6a5c44', b: '#5a3a1c', p: '#6a6048', k: '#2a2018' }, arm: '#9a8a6a', trim: '#8a9a5a' },
  bandit: { head: 'bandit', torso: 'robe', pal: { h: '#2a1c14', m: '#3c3c34', M: '#56564a', s: '#d8a47c', S: '#a87450', e: '#1a1018', r: '#5a4a3a', R: '#3c3024', b: '#8a2a1c', p: '#3a3428', k: '#1c1610' }, arm: '#5a4a3a', trim: '#8a2a1c', ribbon: 1 },
  brute: { head: 'brute', torso: 'heavy', pal: { h: '#2a1c14', s: '#c8946c', S: '#98643c', e: '#1a1018', r: '#4a3a30', R: '#30241c', b: '#6a1c14', p: '#3a3024', k: '#1c1610' }, arm: '#c8946c', trim: '#6a1c14' },
  ronin: { head: 'ronin', torso: 'robe', pal: { h: '#1c1c24', m: '#b89a5a', M: '#8a6c3a', s: '#e0b48c', S: '#a87c5c', e: '#1a1018', r: '#4a5a6c', R: '#30404c', b: '#2a2a34', p: '#2c3440', k: '#1c1820' }, arm: '#4a5a6c', trim: '#2a2a34' },
  chief: { head: 'chief', torso: 'heavy', pal: { h: '#1c1410', H: '#3a2a20', s: '#d09c74', S: '#a06c48', e: '#e02a2a', r: '#2c2c2c', R: '#1a1a1a', b: '#a02a1c', p: '#3a2a20', k: '#141010' }, arm: '#2c2c2c', trim: '#a02a1c' },
  cult: { head: 'cult', torso: 'cape', pal: { h: '#1c1418', m: '#8a1c24', M: '#b02a34', s: '#e0b8a0', S: '#a8806c', e: '#1a1018', g: '#e0b04a', r: '#2a1418', R: '#6a1418', b: '#b02a34', p: '#1c1014', k: '#100a0c' }, arm: '#2a1418', trim: '#b02a34', ribbon: 1 },
  assassin: { head: 'assassin', torso: 'robe', pal: { m: '#24242c', s: '#d8b090', S: '#a88060', e: '#e8e04a', r: '#2a2c34', R: '#1a1c22', b: '#3c6a3a', p: '#1c1e24', k: '#101014' }, arm: '#2a2c34', trim: '#3c6a3a' },
  elder: { head: 'elder', torso: 'cape', pal: { h: '#e0dcd4', H: '#ffffff', s: '#d8b090', S: '#a88060', e: '#c0202a', g: '#e0b04a', r: '#5a1420', R: '#3a0c14', b: '#e0b04a', p: '#2a0c10', k: '#140608' }, arm: '#5a1420', trim: '#e0b04a' },
  bloodlord: { head: 'bloodlord', torso: 'cape', pal: { h: '#140c10', H: '#2a1c22', s: '#e8c8b8', S: '#b8988c', e: '#ff2a3a', g: '#e0b04a', r: '#8a0c1c', R: '#4a0610', b: '#e0b04a', p: '#2a0610', k: '#100406' }, arm: '#8a0c1c', trim: '#e0b04a' },
  demon: { head: 'demon', torso: 'heavy', pal: { m: '#5a5a6a', M: '#3a3a48', s: '#c8a090', S: '#987060', e: '#e02a2a', r: '#2a2434', R: '#1a1622', b: '#8a6a2a', p: '#1c1824', k: '#0c0a10' }, arm: '#2a2434', trim: '#8a6a2a' },
  heavenly: { head: 'heavenly', torso: 'cape', pal: { h: '#0c0a10', H: '#2a2234', s: '#ece0d8', S: '#bcaca4', e: '#ff3040', g: '#f0c040', r: '#1c1424', R: '#7a1020', b: '#f0c040', p: '#140e1a', k: '#08060a' }, arm: '#1c1424', trim: '#f0c040' },
};

const cache = {};
export function parts(look) {
  if (cache[look]) return cache[look];
  const L = LOOKS[look] || LOOKS.bandit;
  const p = {
    head: build(HEADS[L.head], L.pal),
    torso: build(TORSO[L.torso], L.pal),
    legs: Object.fromEntries(Object.entries(LEGS).map(([k, v]) => [k, build(v, L.pal)])),
    L,
  };
  return (cache[look] = p);
}

// 지도 위 작은 말(머리만)
export function headIcon(look) { return parts(look).head; }
