// 천 번 베기 — 도트. 글자 한 개 = 픽셀 한 개. build()가 외곽선·윗빛·아랫그늘을 자동으로 넣고,
// 빛나는 글자(emis)는 따로 떼어 조명 뒤에 그린다(어둠 속에서도 눈·등불이 보이게).

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (c, t, k) => c.map((v, i) => Math.round(v + (t[i] - v) * k));

export function build(rows, pal, opt = {}) {
  const H = rows.length, W = Math.max(...rows.map((r) => r.length));
  const w = W + 2, h = H + 2;
  const emis = opt.emis || '';
  const at = (x, y) => (y >= 0 && y < H && x >= 0 && x < W ? rows[y][x] || '.' : '.');
  const filled = (x, y) => { const ch = at(x, y); return ch !== '.' && ch !== ' '; };
  const c = canvas(w, h), e = canvas(w, h), wh = canvas(w, h);
  const cx = c.getContext('2d'), ex = e.getContext('2d'), wx = wh.getContext('2d');
  const id = cx.createImageData(w, h), ed = ex.createImageData(w, h), wd = wx.createImageData(w, h);
  const out = hex(opt.outline || '#0b0812');
  const px = []; let hasE = false;
  const put = (d, x, y, [r, g, b], a = 255) => { const i = ((y + 1) * w + x + 1) * 4; d.data[i] = r; d.data[i + 1] = g; d.data[i + 2] = b; d.data[i + 3] = a; };
  for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {
    if (filled(x, y)) {
      const ch = at(x, y); let col = hex(pal[ch] || '#ff00ff');
      if (emis.includes(ch)) { put(ed, x, y, col); hasE = true; put(id, x, y, col); }
      else {
        // 위가 비면 밝게(달빛), 아래가 비면 어둡게
        if (opt.shade !== false) {
          if (!filled(x, y - 1)) col = mix(col, [255, 245, 230], 0.18);
          else if (!filled(x, y + 1) || !filled(x + 1, y)) col = mix(col, [10, 6, 20], 0.22);
        }
        put(id, x, y, col);
      }
      put(wd, x, y, [255, 255, 255]);
      px.push([x + 1, y + 1, `rgb(${col})`]);
    } else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) {
      put(id, x, y, out); put(wd, x, y, [255, 255, 255]);
    }
  }
  cx.putImageData(id, 0, 0); ex.putImageData(ed, 0, 0); wx.putImageData(wd, 0, 0);
  const flip = (src) => { const f = canvas(w, h), fx = f.getContext('2d'); fx.translate(w, 0); fx.scale(-1, 1); fx.drawImage(src, 0, 0); return f; };
  return { w, h, c, e: hasE ? e : null, wh, cf: flip(c), ef: hasE ? flip(e) : null, whf: flip(wh), px };
}

// ── 주인공 셋: 검객·후드 사냥꾼·가면 낫잡이를 작은 실루엣에서도 구별한다 ──
const BODY = [
  '.....hhh....',
  '...hhHHhh...',
  '..hHHhhhhh..',
  '..hhhhssss..',
  '..hhhsssesh.',
  '...hhssssS..',
  '....rrrrR...',
  '..RrrrrrrrR.',
  '..ccllcgccC.',
  '..clllcgcCC.',
  '.sCclccgcCs.',
  '...Cbbbgbb..',
  '...ccccCcC..',
];
const LEGS = {
  idle: ['...pp..pp...', '...pp..pp...', '..kkk..kkk..'],
  a: ['...pp..pp...', '..pp....pp..', '.kkk....kkk.'],
  b: ['....pppp....', '....pp.p....', '....kkkk....'],
  c: ['...pp.pp....', '..pp...pp...', '.kk....kkk..'],
};
export const HERO_PAL = {
  hwi: { h: '#2b2440', H: '#4b3f6b', s: '#f2c9a0', S: '#c48f6a', e: '#1a1024', r: '#e8383d', R: '#9c1d33', c: '#33476e', C: '#222f4c', l: '#5a78a8', g: '#e8b64a', b: '#6b4226', p: '#2a2a3c', k: '#17121c' },
  yeon: { h: '#1f4a44', H: '#2f7a6a', s: '#e8c09a', S: '#b88a66', e: '#10201c', r: '#e8b64a', R: '#a0701f', c: '#3d3a2a', C: '#28261a', l: '#6c6a4a', g: '#c8ccd8', b: '#4a3020', p: '#24261e', k: '#141410' },
  muhon: { h: '#1a1420', H: '#342a40', s: '#e8e4dc', S: '#a8a49c', e: '#d03040', r: '#7a3ab0', R: '#4a1f70', c: '#221c2a', C: '#15101c', l: '#3e3450', g: '#8a8aa0', b: '#2a2030', p: '#1a1620', k: '#0e0a12' },
};
export const SCARF = { hwi: ['#e8383d', '#9c1d33'], yeon: ['#e8b64a', '#a0701f'], muhon: ['#7a3ab0', '#4a1f70'] };
export function heroFrames(char) {
  const pal = HERO_PAL[char], out = {};
  const body = char === 'yeon' ? [
    '....hhh.....', '...hHHhhh...', '..hHhhhhhh..', '..hhHssss...', '..hhhssesS..',
    '..hhhsssSS..', '..hhrrrR....', '.hhccllcC...', '..ccllcgccC.', '..clllcgcCC.',
    '..CclccgcCs.', '...Cbbbgbb..', '...ccccCcC..',
  ] : char === 'muhon' ? [
    '..h......h..', '..hhHHHhhh..', '..hHHhhhhh..', '..hHssssSh..', '..hhseSesh..',
    '..hhsSSsSh..', '...hrrrRh...', '..RrrrrrrrR.', '..cClcgcCC..', '..cClcgcCC..',
    '..cClcgcCC..', '..CbbbgbbC..', '..CcccCCcC..',
  ] : BODY;
  for (const k in LEGS) out[k] = build([...body, ...LEGS[k]], pal, { emis: char === 'muhon' ? 'e' : '' });
  return out;
}

// ── 적 ──
export const ENEMY_ART = {
  shade: { pal: { a: '#6a7a9a', A: '#a6b6d6', d: '#3c4866', E: '#8fffe0' }, emis: 'E', frames: [[
    '...aaaa...', '..aAAAAa..', '.aAAaaaaa.', '.aAEaaEaa.', '.aaaaaaad.', '.aaadddad.', '.aaaaaaad.', '..aaaaaad.', '..adaadad.', '..a.da.d..', '.d...a....',
  ], [
    '...aaaa...', '..aAAAAa..', '.aAAaaaaa.', '.aAEaaEaa.', '.aaaaaaad.', '.aaadddad.', '.aaaaaaad.', '..aaaaaad.', '..daadaad.', '...d.a.d..', '....d...d.',
  ]] },
  bat: { pal: { k: '#3a2a4a', K: '#6a4c84', E: '#ff4060' }, emis: 'E', frames: [[
    'k..........k', 'kk........kk', 'kKk.kkkk.kKk', '.kKkKEEKkKk.', '..kkkkkkkk..', '....k..k....',
  ], [
    '....kkkk....', '...kKEEKk...', '.kkKkkkkKkk.', 'kKk.kkkk.kKk', 'kk..k..k..kk', 'k..........k',
  ]] },
  ghoul: { pal: { g: '#6e8a5a', G: '#9cba7c', D: '#46593c', r: '#5a4a3a', R: '#7a6450', E: '#ffdd55', b: '#d8d0b0' }, emis: 'E', frames: [[
    '...gggg...', '..gGGggg..', '..gEggEg..', '..ggbbgg..', '...gggg...', '.rrRrrrrr.', 'grrRrrrrrg', 'g.rrDrrr.g', 'G.rrrrrr.G', '..rrrrrr..', '..gg..gg..', '..gg...gg.', '.DD....DD.',
  ], [
    '...gggg...', '..gGGggg..', '..gEggEg..', '..ggbbgg..', '...gggg...', '.rrRrrrrr.', 'grrRrrrrrg', 'G.rrDrrr.g', '..rrrrrr.G', '..rrrrrr..', '...gg.gg..', '..gg..gg..', '..DD.DD...',
  ]] },
  caster: { pal: { p: '#5a3a7a', P: '#8a62b0', d: '#3a2452', E: '#ffe06a', L: '#ffb040', l: '#ffe8a0', w: '#6a4a2a' }, emis: 'ELl', frames: [[
    '....ppp.....', '...pPPpp....', '..pPpppppp..', '..pdEddEdp..', '..pddddddp..', '...pppppp...', '..pPpppppp.w', '.pPppppppp.w', '.pPppppppd.w', '.pppppppdd.L', '.pppppppddLlL', '..pppppdd.LLL', '..p.pp.pd....',
  ], [
    '....ppp.....', '...pPPpp....', '..pPpppppp..', '..pdEddEdp..', '..pddddddp..', '...pppppp...', '..pPpppppp.w', '.pPppppppp.w', '.pPppppppd.w', '.pppppppdd.L', '.pppppppddLlL', '..pppppdd.LLL', '...pp.p.pd...',
  ]] },
  knight: { pal: { m: '#8a90a0', M: '#cdd3e0', n: '#525768', E: '#ff5a30', c: '#8a2a2a', C: '#b04040', w: '#7a5a3a', s: '#d8dce8' }, emis: 'E', frames: [[
    '.............s', '.....mmmm....s', '....mMMmmn...w', '....mnEEnn...w', '....mmmmmn...w', '...cCmmmmcc..w', '..mMMmmmmmnn.w', '..mMmmmmmmnnmw', '.mmmmCcccmmn.w', '.mMm.cccc.mn.w', '.mm..cccc..n.w', '.....nnnn....w', '.....m..m....w', '....nn..nn...w',
  ], [
    '.............s', '.....mmmm....s', '....mMMmmn...w', '....mnEEnn...w', '....mmmmmn...w', '...cCmmmmcc..w', '..mMMmmmmmnn.w', '..mMmmmmmmnnmw', '.mmmmCcccmmn.w', '.mMm.cccc.mn.w', '.mm..cccc..n.w', '.....nnnn....w', '......mm.m...w', '.....nn.nn...w',
  ]] },
  bloat: { pal: { b: '#7a4a8a', B: '#b07ac0', d: '#4a2a5a', G: '#a6ff5a', E: '#fff27a' }, emis: 'GE', frames: [[
    '....bbbbbb....', '..bbBBbbbbbb..', '.bBBbbbGbbbbb.', '.bBbbbGbbbbbd.', 'bbbbEbbbbEbbbd', 'bbbbbbbGbbbbdd', 'bbbGbbbbbbbbdd', 'bbbbGbbbbbGbdd', '.bbbbbbbbbbbd.', '.bbbbbGbbbbdd.', '..bbbbbbbbdd..', '...bdddddd....', '....dd..dd....',
  ], [
    '..............', '...bbbbbbbb...', '.bbBBbbbGbbbb.', 'bBBbbbbGbbbbbd', 'bBbbEbbbbEbbbd', 'bbbbbbbGbbbbdd', 'bbbGbbbbbbbbdd', 'bbbbGbbbbbGbdd', 'bbbbbbbbbbbbdd', '.bbbbbGbbbbdd.', '..bbbbbbbbdd..', '...bdddddd....', '...dd....dd...',
  ]] },
  brute: { pal: { u: '#7a5a6a', U: '#a87e90', v: '#4a3442', x: '#e8dcc4', E: '#ff3a20', a: '#55555e', A: '#80808c' }, emis: 'E', frames: [[
    '..x..............x..', '..xx............xx..', '...xx..uuuuuu..xx...', '....xxuUUuuuuxx.....', '.....uUuuuuuuu......', '.....uEEuuuEEu......', '.....uuuvvvuuu......', '...aauuuuuuuuuaa....', '..aAUUuuuuuuuuvaa...', '.uuaUuuuuuuuuuvauu..', 'uUuuUuuuuuuuuuvuuUu.', 'uUu.uuuuuuuuuvv.uUu.', 'uuu.aAaaaaaaaaa.uuu.', '.uv.avvvvvvvvva.vu..', '....uuuu...uuuu.....', '....uuuv...uuuv.....', '...vvvv....vvvv.....',
  ], [
    '..x..............x..', '..xx............xx..', '...xx..uuuuuu..xx...', '....xxuUUuuuuxx.....', '.....uUuuuuuuu......', '.....uEEuuuEEu......', '.....uuuvvvuuu......', '...aauuuuuuuuuaa....', '..aAUUuuuuuuuuvaa...', '.uuaUuuuuuuuuuvauu..', 'uUuuUuuuuuuuuuvuuUu.', 'uUu.uuuuuuuuuvv.uUu.', 'uuu.aAaaaaaaaaa.uuu.', '.uv.avvvvvvvvva.vu..', '.....uuuu..uuuu.....', '.....uuuv..uuuv.....', '....vvvv..vvvv......',
  ]] },
  lamp: { pal: { m: '#9a7a4a', M: '#d8b070', d: '#5a4428', F: '#ffd860', f: '#fff6c0', w: '#f0e8d8' }, emis: 'Ff', frames: [[
    '.F.F.F.', '.f.f.f.', '.w.w.w.', 'mMmMmMm', '.d.m.d.', '...m...', '...M...', '...m...', '...m...', '..mMm..', '.mmmmm.', 'ddddddd',
  ], [
    'F..F..F', '.f.f.f.', '.w.w.w.', 'mMmMmMm', '.d.m.d.', '...m...', '...M...', '...m...', '...m...', '..mMm..', '.mmmmm.', 'ddddddd',
  ]] },
  bell: { pal: { k: '#2a2436', K: '#4a3f5e', j: '#1a1524', E: '#7affe0', y: '#c8963a', Y: '#f0c860', z: '#7a5420', s: '#c8c0b0' }, emis: 'E', frames: [[
    '.........kkkkkk...........', '.......kkKKKKkkkk.........', '......kKKkkkkkkkkk........', '......kKjjjjjjjjkk........', '......kjjEEjjEEjjk........', '......kjjjjjjjjjjk........', '.....kkkjjjjjjjjkkk.......', '....kkKkkkkkkkkkkkkk......', '...kkKkkkkkzzzzkkkkkk.....', '..kkKkkkkkzyYYyzkkkkkk....', '..kKkkkksszYYYYzsskkkk....', '..kKkkkkszyYYYYyzskkkkk...', '.kkKkkkkzyYYYYYYyzkkkkk...', '.kKkkkkzyYYYyyYYYyzkkkk...', '.kKkkkkzyYYyyyyYYyzkkkk...', '.kKkkkzyyyyyyyyyyyyzkkk...', '.kkkkkzzzzzzzzzzzzzzkkk...', '.kkkkkkkkkzyyzkkkkkkkkk...', '.kKkkkkkkkkzzkkkkkkkkkk...', '.kkKkkkkkkkkkkkkkkkkkkkk..', '.kkkkkkkkkkkkkkkkkkkkjjk..', '..kkjkkkjkkkkjkkkjkkjj....', '..kj.kjj.kkj.jkk.jkj.j....', '..j...j...j...j...j.......',
  ], [
    '.........kkkkkk...........', '.......kkKKKKkkkk.........', '......kKKkkkkkkkkk........', '......kKjjjjjjjjkk........', '......kjjEEjjEEjjk........', '......kjjjjjjjjjjk........', '.....kkkjjjjjjjjkkk.......', '....kkKkkkkkkkkkkkkk......', '...kkKkkkkkzzzzkkkkkk.....', '..kkKkkkkkzyYYyzkkkkkk....', '..kKkkkksszYYYYzsskkkk....', '..kKkkkkszyYYYYyzskkkkk...', '.kkKkkkkzyYYYYYYyzkkkkk...', '.kKkkkkzyYYYyyYYYyzkkkk...', '.kKkkkkzyYYyyyyYYyzkkkk...', '.kKkkkzyyyyyyyyyyyyzkkk...', '.kkkkkzzzzzzzzzzzzzzkkk...', '.kkkkkkkkkkzyyzkkkkkkkk...', '.kKkkkkkkkkkzzkkkkkkkkk...', '.kkKkkkkkkkkkkkkkkkkkkkk..', '.kkkkkkkkkkkkkkkkkkkkjjk..', '..kkjkkjkkkkjkkkjkkkjj....', '..jk.jkk.kjj.kjk.jkj.j....', '...j...j...j...j...j......',
  ]] },
  queen: { pal: { q: '#20203a', Q: '#3c3c66', w: '#d8dcf0', W: '#ffffff', c: '#9aa8ff', C: '#e0e6ff', E: '#c0f0ff', m: '#7a2a5a', s: '#b8bcd8' }, emis: 'CEc', frames: [[
    '.........C....C.........', '........CcC..CcC........', '.........cCCCCc.........', '.........qqqqqq.........', '........qwwwwwwq........', '........wwEwwEww........', '........qwwwwwwq........', '.........qwmmwq.........', '.......qqqqwwqqqq.......', '.....qqQQqqqqqqQQqq.....', '....qQQqqqssssqqqQQq....', '...qQqqqqqssssqqqqqQq...', '...qQqqqqqqssqqqqqqQq...', '..qQqqqqqqqqqqqqqqqqQq..', '..qQqqqqqqcqqcqqqqqqQq..', '.qQqqqqqqqqcqcqqqqqqqQq.', '.qQqqqqqqqqqcqqqqqqqqQq.', '.qqqqqqqqqqqqqqqqqqqqqq.', 'qQqqqqqqqqqqqqqqqqqqqqQq', 'qqqqqqqqqqqqqqqqqqqqqqqq', 'qqQqqqQqqqqQqqqqQqqqQqqq', '.q.qq.qq.qq.qq.qq.qq.q..', '..q..q..q..q..q..q..q...',
  ], [
    '.........C....C.........', '........CcC..CcC........', '.........cCCCCc.........', '.........qqqqqq.........', '........qwwwwwwq........', '........wwEwwEww........', '........qwwwwwwq........', '.........qwmmwq.........', '.......qqqqwwqqqq.......', '.....qqQQqqqqqqQQqq.....', '....qQQqqqssssqqqQQq....', '...qQqqqqqssssqqqqqQq...', '...qQqqqqqqssqqqqqqQq...', '..qQqqqqqqqqqqqqqqqqQq..', '..qQqqqqqqcqqcqqqqqqQq..', '.qQqqqqqqqqcqcqqqqqqqQq.', '.qQqqqqqqqqqcqqqqqqqqQq.', '.qqqqqqqqqqqqqqqqqqqqqq.', 'qQqqqqqqqqqqqqqqqqqqqqQq', 'qqqqqqqqqqqqqqqqqqqqqqqq', 'qqqQqqqqQqqqqQqqqqQqqqqq', '..q.qq.qq.qq.qq.qq.qq.q.', '.q..q..q..q..q..q..q..q.',
  ]] },
};
const enemyCache = {};
export function enemyFrames(type) {
  if (!enemyCache[type]) { const a = ENEMY_ART[type]; enemyCache[type] = a.frames.map((f) => build(f, a.pal, { emis: a.emis })); }
  return enemyCache[type];
}

// ── 줍는 것·바닥 소품 ──
const PICK = {
  chest: { pal: { w: '#7a4a24', W: '#a86a34', d: '#4a2a14', g: '#f0c040', G: '#fff2a0' }, emis: 'G', rows: ['.wwwwwwwwww.', 'wWWWWWWWWWWw', 'wWwwwwwwwwWw', 'ggggggGgggggg'.slice(0, 12), 'wwwwwgGgwwww', 'wWWWWgggWWWw', 'wWwwwwwwwwWw', 'wwwwwwwwwwww', 'dddddddddddd'] },
  heal: { pal: { g: '#3a8a3a', G: '#7ad06a', b: '#8a6a3a', B: '#b89060', r: '#e04050' }, emis: '', rows: ['..GgG..', '.gGgGg.', '..bBb..', '.bBBBb.', 'bBBrBBb', 'bBrrrBb', '.bBBBb.'] },
  magnet: { pal: { r: '#e04050', R: '#ff8090', s: '#c8d0e0', S: '#ffffff' }, emis: '', rows: ['.rr.rr.', 'rRr.rRr', 'rr...rr', 'rr...rr', 'rr...rr', 'Sr...rS', 'ss...ss'] },
  bomb: { pal: { g: '#9ad0ff', G: '#e0f4ff', c: '#c8a060', b: '#3a6ab0' }, emis: 'gG', rows: ['..cc..', '..cc..', '.gGGg.', 'gGgggg', 'gGgbgg', 'ggbbbg', 'gggbgg', '.gggg.'] },
  coin: { pal: { o: '#ff8a2a', O: '#ffd060', y: '#fff4b0' }, emis: 'oOy', rows: ['.oOo.', 'oOyOo', 'OyyyO', 'oOyOo', '.oOo.'] },
  silver: { pal: { s: '#a8b4c8', S: '#e8f0ff', d: '#6a7488' }, emis: '', rows: ['.sSs.', 'sSSds', 'sSdds', '.sdd.'] },
  purse: { pal: { b: '#7a5a3a', B: '#a8805a', s: '#e8f0ff', c: '#c8a060' }, emis: '', rows: ['..cc..', '.bccb.', 'bBBbbb', 'bBsbbb', 'bBbbbb', '.bbbb.'] },
};
// 떠돌이 상인과 성소
export const NPC = {
  merchant: { pal: { h: '#4a3a5a', H: '#6a5a80', s: '#d8b090', e: '#1a1020', b: '#7a5a3a', B: '#a8805a', g: '#e8b64a', L: '#ffd070', l: '#fff6c0', c: '#3a3048', k: '#1a1420' }, emis: 'Ll', rows: [
    '....hhhh.......', '...hHHhhh......', '..hHhhhhhh.....', '..hhsssshh.bb..', '..hhsesesh.bBb.', '...hssssh..bBb.', '..cccccccc.bbb.', '.ccCccccccbBBb.', '.cccgccccc.bbb.', 'scccgcccccs....', '.cccgccccc.g...', '.cccccccccLlL..', '..cc...cc.LLL..', '..kk...kk......'] },
  trial: { pal: { s: '#5a5e72', S: '#8a90a8', d: '#3a3e4e', R: '#ff4050', r: '#ff9a9a' }, emis: 'Rr', rows: [
    '...ssss...', '..sSSSSs..', '.sSssssds.', '.sSsRRsds.', '.sSRrrRds.', '.sSsRRsds.', '.sSssssds.', '.sSsRssds.', '.sSRrRsds.', '.sSsRssds.', '.sSssssds.', 'ssSssssdss', 'dddddddddd'] },
  spring: { pal: { s: '#5a6a72', S: '#8aa8b0', d: '#3a4a4e', C: '#60f0ff', c: '#c0ffff', w: '#3a8ac0' }, emis: 'Cc', rows: [
    '....cC....', '...CccC...', '....cC....', '..........', 'sSSSSSSSSs', 'sCwwwwwwCd', 'swCcwwcCwd', 'sSSSSSSSdd', '.sSsssssd.', '.sSsssssd.', 'ssSssssdds', 'dddddddddd'] },
};
const npcCache = {};
export function npcArt(k) { if (!npcCache[k]) { const a = NPC[k]; npcCache[k] = build(a.rows, a.pal, { emis: a.emis }); } return npcCache[k]; }
const pickCache = {};
export function pickArt(k) { if (!pickCache[k]) { const a = PICK[k]; pickCache[k] = build(a.rows, a.pal, { emis: a.emis }); } return pickCache[k]; }

export const PROPS = {
  grass: { pal: { g: '#3e6a4a', G: '#5e9468' }, rows: ['.g..G.', 'gG.gGg', '.gGg..'] },
  grass2: { pal: { g: '#3e6a4a', G: '#5e9468' }, rows: ['..G...g', 'g.gG.gG', '.gGgGg.'] },
  bones: { pal: { b: '#cfc6ae', B: '#efe8d4' }, rows: ['B.....b', '.bBBbb.', 'b.....B'] },
  skull: { pal: { b: '#cfc6ae', B: '#efe8d4', k: '#2a2220' }, rows: ['.bBBb.', 'bkBbkb', 'bBBBBb', '.b.b..'] },
  grave: { pal: { s: '#6a6e80', S: '#9aa0b4', d: '#44485a', m: '#4a7a54' }, rows: ['..ssss..', '.sSSSSs.', 'sSsddsSs', 'sSsssssd', 'sSddddsd', 'sSsssssd', 'sSsddssd', 'sSsssssd', 'mmsssmmd', 'mmmmmmm.'] },
  rubble: { pal: { s: '#5a5e70', S: '#8a90a4', d: '#3a3e4e' }, rows: ['..SS.....', '.sSsd.Ss.', 'sssdd.sdd', '.dd...dd.'] },
  pillar: { pal: { s: '#6a6e82', S: '#a0a6ba', d: '#45495c', m: '#4a7a54', M: '#6aa070' }, rows: ['.SSS.SS..', 'sSSSsSSs.', 'sSsssssd.', 'sSssssdd.', 'sSssssdd.', 'sSssMsdd.', 'sSmsMmdd.', 'sSsssssdd', 'ddddddddd'] },
  candle: { pal: { w: '#e8e0cc', F: '#ffd060', f: '#fff6c0', d: '#9a8a70' }, emis: 'Ff', rows: ['.F.', '.f.', 'www', 'wwd', 'wwd', 'ddd'] },
  brazier: { pal: { F: '#ff8a2a', f: '#ffd860', y: '#fff6c0', m: '#4a4a56', M: '#7a7a8a', d: '#2a2a34' }, emis: 'Ffy', rows: ['.F.F.F..', 'FfFyfFfF', '.fyyyyf.', 'MmMmMmMm', '.mmmmmm.', '..mddm..', '..m..m..', '.mm..mm.'] },
};
const propCache = {};
export function propArt(k) { if (!propCache[k]) { const a = PROPS[k]; propCache[k] = build(a.rows, a.pal, { emis: a.emis || '' }); } return propCache[k]; }

// ── 아이콘 (카드·HUD) ──
const IC = { w: '#e8eef8', W: '#9aa8c0', g: '#e8b64a', b: '#7a4a2a', y: '#ffe14a', Y: '#ffffff', o: '#ff7a2a', O: '#ffd04a', i: '#9fe8ff', I: '#ffffff', v: '#b48aff', V: '#e8dcff', r: '#e8383d', R: '#ff9a8a', s: '#8a90a4', S: '#d0d6e4', k: '#3a3a4a', h: '#ff5a7a', H: '#ffb0c0', m: '#d03a4a', e: '#7affe0', n: '#5ab05a', N: '#a0f08a', c: '#c8963a', C: '#f0c860', q: '#20203a', u: '#e0e6ff' };
export const ICONS = {
  blade: ['........ww', '.......wWw', '......wWw.', '.....wWw..', '....wWw...', '.g.wWw....', '..gWw.....', '..bg......', '.b..g.....', 'b.........'],
  moon: ['...uuuu...', '.uu....w..', 'u......wW.', 'u.....wWw.', 'u....wWw..', 'u.g.wWw...', '.u.gWw....', '..ubg.....', '..b.ug....', '.b....uu..'],
  orbit: ['...ww.....', '..wW......', '.wW....ww.', '.W.....Ww.', '....gg....', '....gg....', '.wW.....W.', '.ww....Ww.', '......Ww..', '.....ww...'],
  orbit2: ['..wwWww...', '.wW...Ww..', 'wW.wwww.Ww', 'w.wW..Ww.w', 'w.W.gg.W.w', 'w.W.gg.W.w', 'w.wW..Ww.w', 'wW.wwww.Ww', '.wW...Ww..', '..wwWww...'],
  knife: ['..........', '.......ww.', '......wWw.', '.....wWw..', '....wWw...', '...wWw....', '..gg......', '.bg.......', 'bb........', '..........'],
  knife2: ['......ww..', '..ww.wWw..', '.wWwwWw.ww', 'wWwwWw.wWw', 'Ww.gg.wWw.', '..gbgwWw..', '.bg.gg....', 'bb.bg.....', '..bb......', '..........'],
  bolt: ['.....yy...', '....yy....', '...yy.....', '..yyyyy...', '....yy....', '...yy.....', '..yYyyy...', '....yy....', '...y......', '..y.......'],
  bolt2: ['...yy..yy.', '..yy..yy..', '.yy..yYy..', 'yyyyyyyyy.', '..yyY.yy..', '.yy..yy...', 'yYyyyYyy..', '..yy..yy..', '.y...y....', 'y...y.....'],
  aura: ['...oOOo...', '..o....o..', '.O..oo..O.', 'o..o..o..o', 'O.o.OO.o.O', 'O.o.OO.o.O', 'o..o..o..o', '.O..oo..O.', '..o....o..', '...oOOo...'],
  aura2: ['.o.oOOo.o.', '..oOOOOo..', 'ooOOyyOOoo', '.OOyYYyOO.', 'oOyYYYYyOo', 'oOyYYYYyOo', '.OOyYYyOO.', 'ooOOyyOOoo', '..oOOOOo..', '.o.oOOo.o.'],
  frost: ['....i.....', '.i..I..i..', '..i.I.i...', '...iIi....', 'iIIIIIIIi.', '...iIi....', '..i.I.i...', '.i..I..i..', '....i.....', '..........'],
  frost2: ['i...i...i.', '.i.iIi.i..', '..iiIii...', '.iiIIIii..', 'iIIIIIIIIi', '.iiIIIii..', '..iiIii...', '.i.iIi.i..', 'i...i...i.', '..........'],
  scythe: ['..vvvv....', '.vVVVvv...', 'vV....vb..', 'v......b..', '.......b..', '......b...', '......b...', '.....b....', '.....b....', '....b.....'],
  scythe2: ['.vvvvv..vv', 'vVVVVvv.Vv', 'V.....vbv.', '.......b..', '..v...b...', '.vV..b..v.', 'vV..b...Vv', 'v..b.....v', '..b.......', '.b........'],
  might: ['....rr....', '...rRRr...', '..rRRRRr..', '.rrrRRrrr.', '...rRRr...', '...rRRr...', '...rRRr...', '...rRRr...', '...rrrr...', '..........'],
  area: ['.........S', '...ss...S.', '..sSSs....', '.sSSSSs...', 'sSSSSSSs..', 'kssssssk..', '.kkssskk..', '...kkk....', 'S.........', '.S........'],
  haste: ['...SSSS...', '..S....S..', '.S..y...S.', 'S...y....S', 'S...yyy..S', 'S........S', '.S......S.', '..S....S..', '...SSSS...', '..........'],
  speed: ['..........', '....bbb...', '....bbb...', '....bbb...', '..R.bbbb..', '.R..bbbbb.', 'R...bbbbbb', '....kkkkkk', '..........', '..........'],
  heart: ['..........', '.hh...hh..', 'hHHh.hHhh.', 'hHhhhhhhh.', 'hhhhhhhhh.', '.hhhhhhh..', '..hhhhh...', '...hhh....', '....h.....', '..........'],
  magnet: ['..........', '.rr...rr..', 'rRr...rRr.', 'rr.....rr.', 'rr.....rr.', 'rr.....rr.', 'Srr...rrS.', 'SS.....SS.', '..........', '..........'],
  amount: ['w.......w.', 'Ww.....wW.', '.Ww...wW..', '..Ww.wW...', '...WwW....', '...wWw....', '..gW.Wg...', '.bg...gb..', 'b.......b.', '..........'],
  crit: ['..........', '...kkkk...', '.kkSSSSkk.', 'kSSSmmSSSk', 'kSSmmkmSSk', 'kSSSmmSSSk', '.kkSSSSkk.', '...kkkk...', '..........', '..........'],
  armor: ['.ssssssss.', 'sSSSSSSSSs', 'sSSScSSSSs', 'sSSCCCSSSs', 'sSSScSSSSs', '.sSSSSSSs.', '.sSSSSSSs.', '..sSSSSs..', '...sSSs...', '....ss....'],
  growth: ['....N.....', '...NnN....', '..NnnnN...', '...NnN.n..', '....n.nNn.', '....nnNn..', '....n.....', '..cccccc..', '..cCCCCc..', '...cccc...'],
  heal: ['..........', '...nnN....', '..nNnnN...', '...bbb....', '..bCCCb...', '.bCrrCCb..', '.bCrrrCb..', '..bCCCb...', '...bbb....', '..........'],
  curse: ['..........', '..kkkkkk..', '.kSSSSSSk.', 'kSSmSSmSSk', 'kSmmSSmmSk', 'kSSSSSSSSk', '.kSSkkSSk.', '..kSSSSk..', '..kSkSkSk.', '...k.k.k..'],
  frostmoon: ['...iiii...', '.ii....w..', 'i......wW.', 'i.....wIw.', 'i....wIw..', 'i.g.wIw...', '.i.gIw....', '..ibg.....', '..b.ig....', '.b....ii..'],
  thunderknife: ['.....y.ww.', '....y.wWw.', '...yywWw..', '..yy.Ww...', '...yWw....', '..yWwy....', '..ggyy....', '.bg.y.....', 'bb.y......', '..........'],
  sunwheel: ['..oOyOo...', '.oW...Wo..', 'oW.oooo.Wo', 'o.oOyyOo.o', 'O.oyYYyo.O', 'O.oyYYyo.O', 'o.oOyyOo.o', 'oW.oooo.Wo', '.oW...Wo..', '..oOyOo...'],
  arcana: ['.vvvvvvvv.', 'vVVVVVVVVv', 'vV..yy..Vv', 'vV.yYYy.Vv', 'vVyYYYYyVv', 'vV.yYYy.Vv', 'vV..yy..Vv', 'vV......Vv', 'vVVVVVVVVv', '.vvvvvvvv.'],
  chest: ['..........', '.bbbbbbbb.', 'bCCCCCCCCb', 'bCbbbbbbCb', 'yyyyYyyyyy', 'bbbbyYybbb', 'bCCCyyyCCb', 'bCbbbbbbCb', 'bbbbbbbbbb', '..........'],
  charm: ['....rr....', '...rRRr...', '..wwwwww..', '..wkwwkw..', '..wwkkww..', '..wkwwkw..', '..wwwwww..', '..wwkkww..', '..wwwwww..', '...r..r...'],
  gold: ['..........', '...oOOo...', '..oOyyOo..', '.oOyYYyOo.', '.OyYYYYyO.', '.oOyYYyOo.', '..oOyyOo..', '...oOOo...', '..........', '..........'],
};
const ICON_COL = { ...IC, b: '#8a5a32', r: '#e8383d', R: '#ff9a8a', y: '#ffe14a' };
const iconCache = {};
export function iconCanvas(id, scale = 3) {
  const key = id + scale;
  if (iconCache[key]) return iconCache[key];
  const rows = ICONS[id] || ICONS.gold;
  const b = build(rows, ICON_COL, { emis: '' });
  const c = canvas(b.w * scale, b.h * scale), x = c.getContext('2d');
  x.imageSmoothingEnabled = false; x.drawImage(b.c, 0, 0, c.width, c.height);
  return (iconCache[key] = c);
}
