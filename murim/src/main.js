// 합(合) — 흐름·입력·화면 글자. 규칙은 sim.js, 그림은 render.js.
import * as S from './sim.js?v=mxlgindd';
import { ART, TYPES, LINES, SCHOOLS, SCHOOL, CHAPTERS, NODES, SHOP, REALMS, STATS } from './data.js?v=mxlgindd';
import { makeRenderer, W, H } from './render.js?v=mxlgindd';
import { Sfx } from './audio.js?v=mxlgindd';

const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const AUTO = Q.has('auto'), MUTE = Q.has('mute'), FAST = Q.has('fast');
window.addEventListener('error', (e) => { $('err').textContent += e.message + '\n'; });

// ── 화면 크기: 240x135 도트를 정수 배율로, UI(480x270)는 같은 비율로 ──
const view = $('view'), ui = $('ui'), stage = $('stage');
function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H), k = Math.max(1, Math.round(s));
  view.width = W * k; view.height = H * k;
  view.style.width = W * s + 'px'; view.style.height = H * s + 'px';
  stage.style.width = W * s + 'px'; stage.style.height = H * s + 'px';
  ui.style.transform = `scale(${s / 2})`;
}
addEventListener('resize', fit); fit();

const R = makeRenderer(view);
const sfx = new Sfx(); sfx.setMuted(MUTE);
addEventListener('pointerdown', () => sfx.ensure(), { once: false });
addEventListener('keydown', () => sfx.ensure());

let run = null, B = null, hover = null, busy = false;
const save = {
  put() { if (run && !run.over && !AUTO) try { localStorage.setItem('murim.run', JSON.stringify(run)); } catch {} },
  get() { try { return JSON.parse(localStorage.getItem('murim.run')); } catch { return null; } },
  clear() { try { localStorage.removeItem('murim.run'); } catch {} },
};

const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + ((c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28) ? a : b); };
const show = (id, on) => $(id).classList.toggle('hide', !on);
function scene(k) {
  R.scene = k === 'duel' ? 'duel' : k === 'map' ? 'map' : k === 'title' ? 'title' : 'blank';
  show('title', k === 'title'); show('duel', k === 'duel'); show('map', k === 'map');
  sfx.music(k === 'map' || k === 'title');
}
function banner(t, s = '', ms = 1800) {
  $('bannerT').textContent = t; $('bannerS').textContent = s; $('banner').classList.add('on');
  clearTimeout(banner.t); banner.t = setTimeout(() => $('banner').classList.remove('on'), FAST ? 400 : ms);
}
const wait = (ms) => new Promise((r) => setTimeout(r, FAST ? ms / 6 : ms));

// ── 무공 카드 ──
function lnBoxes(a) {
  const on = a.t === 'atk' ? a.ln : a.cov || [];
  if (a.t === 'qi' || a.t === 'ult') return '';
  return `<span class="ln">${[0, 1, 2].map((l) => `<i class="${on.includes(l) ? 'on' : a.tag?.feint && a.fake === l ? 'fake' : ''}" title="${LINES[l]}"></i>`).join('')}</span>`;
}
function tagText(a) {
  const t = a.tag || {}, o = [];
  if (t.feint) o.push('허초'); if (t.brk) o.push('파쇄'); if (t.evade) o.push('회피'); if (t.multi) o.push('연격');
  if (t.bleed) o.push('출혈'); if (t.stun) o.push('간파'); if (t.drain) o.push('흡수'); if (t.heal) o.push('회복'); if (t.self) o.push('반동');
  return o.join(' ');
}
function statLine(a, f) {
  const o = [];
  if (a.pow) o.push(`위력 ${f ? Math.round(a.pow * (1 + f.st.str * 0.07)) : a.pow}`);
  if (a.t === 'def' && !a.tag?.evade) o.push(`막기 ${Math.round(a.blk * 100)}%`);
  if (a.t === 'qi') o.push(`내공 +${f ? Math.round(a.gain + f.st.nei * 1.5) : a.gain}`);
  if (a.cost) o.push(`내공 ${a.cost}`);
  if (a.t === 'atk') o.push(`빠르기 ${a.spd}`);
  if (a.t === 'ult') o.push('기세 100');
  return o;
}
function cardHTML(id, o = {}) {
  const a = ART[id], st = statLine(a, o.f);
  return `<button class="card t-${a.t} ${o.off ? 'off' : ''} ${o.eq ? 'eq' : ''}" data-id="${id}" ${o.off ? 'disabled' : ''}>
    ${o.key ? `<span class="key">${o.key}</span>` : ''}<span class="k serif">${TYPES[a.t].k}</span>
    <div class="nm">${a.n}</div><div class="tg">${tagText(a)}</div>
    <div class="st">${st.slice(0, 2).join('<br>')}</div>${lnBoxes(a)}</button>`;
}
function tipFor(el) {
  const id = el.dataset.id; if (!id || !ART[id]) return;
  const a = ART[id], tp = $('tip');
  const lines = a.t === 'atk' ? `노리는 곳: ${a.ln.map((l) => LINES[l]).join('·')}${a.tag?.feint ? ` (기색은 ${LINES[a.fake]})` : ''}` : a.cov ? `${a.t === 'def' ? '막는 곳' : '받아치는 곳'}: ${a.cov.map((l) => LINES[l]).join('·')}` : '';
  tp.innerHTML = `<b style="color:${TYPES[a.t].c}">${a.n}</b> <span style="color:#a89878">${TYPES[a.t].n}</span><br>${lines ? lines + '<br>' : ''}${statLine(a, B?.P).join(' · ')}<br><span style="color:#d8c8a8">${a.d || ''}</span>`;
  const r = el.getBoundingClientRect(), u = ui.getBoundingClientRect(), k = u.width / 480;
  tp.style.display = 'block';
  const inDuel = el.closest('#cards');
  tp.style.left = (inDuel ? 155 : Math.min(480 - 180, Math.max(4, (r.left - u.left) / k - 50))) + 'px';
  tp.style.top = (inDuel ? 96 : Math.max(4, (r.top - u.top) / k - 64)) + 'px';
}
ui.addEventListener('pointerover', (e) => { const c = e.target.closest('.card'); if (c) tipFor(c); else $('tip').style.display = 'none'; });

// ── 제목 ──
function title() {
  scene('title'); closeModal();
  const box = $('schools'); box.innerHTML = '';
  for (const s of SCHOOLS) {
    const d = document.createElement('div'); d.className = 'school';
    d.innerHTML = `<b class="serif">${s.n}</b><div class="who">${s.title} ${s.who}</div><div class="d">${s.d}</div><div class="st">근골 ${s.stats.str} · 신법 ${s.stats.agi}<br>안력 ${s.stats.ins} · 내공 ${s.stats.nei}</div>`;
    d.prepend(R.portrait(s.look, s.w));
    d.onclick = () => { sfx.ensure(); sfx.play('gong'); start(s.id); };
    box.appendChild(d);
  }
  const sv = save.get();
  show('bCont', !!sv);
  $('bCont').onclick = () => { run = sv; toMap(); };
}
$('bRules').onclick = () => rules();
$('bHelp').onclick = () => rules();
$('bLog').onclick = () => { if (!B) return; modal(`<h2 class="serif">결투 기록</h2><div class="txt">${B.log.map((l) => `<div>· ${l}</div>`).join('')}</div><button class="btn" id="mOk">닫기</button>`); $('mOk').onclick = closeModal; };

function rules() {
  modal(`<div class="seal serif">法</div><h2 class="serif">주고받기 규칙</h2>
  <div class="txt">매 합마다 둘이 동시에 초식을 하나씩 낸다. 상대의 <b>기색</b>(안력 2d6 판정)을 보고 수를 읽어라. 같은 수만 내면 상대도 내 버릇을 읽는다.</div>
  <table class="rules">
  <tr><th>내 수</th><th>이기는 상대</th><th>지는 상대</th></tr>
  <tr><td style="color:#c0242a">공격 攻</td><td>운기(1.4배) · 엉뚱한 선을 지킨 수비·반격</td><td>그 선을 지킨 반격(내 힘까지 돌아온다)</td></tr>
  <tr><td style="color:#2a6ac0">수비 守</td><td>막은 선의 공격(내공 +6) · 헛친 반격</td><td>막지 않은 선 공격(1.25배) · 파쇄</td></tr>
  <tr><td style="color:#a07010">반격 反</td><td>그 선의 공격</td><td>수비·운기(헛손질, 기세 −10)</td></tr>
  <tr><td style="color:#2a8a3a">운기 氣</td><td>수비·반격하는 상대 앞에서 내공을 모은다</td><td>공격(모은 기가 흩어진다)</td></tr>
  <tr><td style="color:#8a40c0">절초 絶</td><td>기세 100. 무엇이든 꺾는다. 수비는 절반만 막는다</td><td>회피(보법)</td></tr>
  </table>
  <div class="txt" style="margin-top:4px">· <b>상단·중단·하단</b>: 공격은 선을 노리고, 수비·반격은 선을 지킨다. 연격은 여러 선을 한꺼번에 노린다.<br>
  · 공격끼리 부딪히면 <b>빠르기×2 + 신법 + 1d6</b>. 차이가 작으면 서로 맞고, 크면 느린 쪽은 반만 혹은 아예 못 친다.<br>
  · <b>허초</b>는 기색에 거짓 선을 보인다. <b>간파</b>당하면 다음 합에 수가 다 보이고 반격을 못 쓴다.<br>
  · 이기면 기세 +25. 기세가 100이 되면 절초를 쓸 수 있다.</div>
  <button class="btn" id="mOk">알겠다</button>`);
  $('mOk').onclick = closeModal;
}

function start(school) {
  const seed = +(Q.get('seed') || (Date.now() & 0xffffff));
  run = S.newRun(school, seed);
  save.clear();
  chapterIntro();
}
function chapterIntro() {
  const ch = CHAPTERS[run.chapter];
  scene('blank');
  modal(`<div class="seal serif">${['一', '二', '三'][run.chapter]}</div><h2 class="serif">${ch.n} — ${ch.sub}</h2><div class="txt serif">${ch.intro}</div><button class="btn red" id="mOk">길을 나선다</button>`);
  $('mOk').onclick = () => { closeModal(); toMap(); };
  if (AUTO) setTimeout(() => $('mOk')?.click(), 1200);
}

// ── 지도 ──
function toMap() {
  scene('map'); closeModal(); B = null;
  const ch = CHAPTERS[run.chapter];
  $('chName').textContent = ch.n; $('chSub').textContent = ch.sub;
  drawNodes(); status(); save.put();
  if (AUTO) setTimeout(autoMap, 700);
}
function drawNodes() {
  const box = $('nodes'); box.innerHTML = '';
  const nx = new Set(S.nextNodes(run).map((n) => n.id));
  for (const n of run.map.rows.flat()) {
    const [x, y] = R.mapPos(n);
    const d = document.createElement('div');
    d.className = `node serif ${n.t === 'boss' ? 'boss' : ''} ${nx.has(n.id) ? 'can' : ''} ${n.done ? 'done' : ''}`;
    d.style.left = x * 2 + 'px'; d.style.top = y * 2 + 'px';
    d.textContent = NODES[n.t].k;
    d.title = NODES[n.t].n;
    d.onpointerenter = () => (hover = n.id); d.onpointerleave = () => (hover = null);
    d.onclick = () => go(n.id);
    box.appendChild(d);
  }
}
function status() {
  const sc = SCHOOL[run.school], rl = REALMS[run.realm], nx = REALMS[run.realm + 1];
  const pct = nx ? Math.round((run.xp - rl.xp) / (nx.xp - rl.xp) * 100) : 100;
  $('status').innerHTML = `<div class="nm serif">${run.name} <span class="realm">${rl.n}</span></div><div style="color:#a89878">${sc.n}</div>
  <div class="bar mo" style="margin:2px 0 3px"><i style="width:${pct}%"></i><span>경험 ${run.xp}${nx ? '/' + nx.xp : ''}</span></div>
  <div class="bar hp"><i style="width:${run.hp / run.maxhp * 100}%"></i><span>체력 ${run.hp}/${run.maxhp}</span></div>
  <div class="row" style="margin-top:3px"><span>최대 내공 ${run.maxqi}</span><span style="color:#e8d08a">은자 ${run.silver}</span></div><hr>
  ${run.points ? `<div class="pts">능력치 ${run.points}점을 올릴 수 있다</div>` : ''}
  ${Object.entries(STATS).map(([k, s]) => `<div class="row" title="${s.d}"><span>${s.n}</span><span>${run.st[k]}${run.points ? `<button class="btn plus" data-st="${k}">+</button>` : ''}</span></div>`).join('')}
  <hr><div>무공 ${run.deck.length}/${S.slotsOf(run)}칸 · 익힌 무공 ${run.arts.length}</div>
  <button class="btn" id="bDeck">무공 편성</button><button class="btn" id="bRules2">규칙</button>`;
  for (const b of $('status').querySelectorAll('[data-st]')) b.onclick = () => { S.spendPoint(run, b.dataset.st); sfx.play('pick'); status(); save.put(); };
  $('bDeck').onclick = deck; $('bRules2').onclick = rules;
}
function deck() {
  const n = S.slotsOf(run);
  const render = () => {
    modal(`<h2 class="serif">무공 편성 <small style="font-size:9px;color:#6a4a2a">${run.deck.length}/${n}칸 · 운기조식과 절초는 늘 쓸 수 있다</small></h2>
      <div class="txt">눌러서 넣고 뺀다. 상대에 따라 선(상·중·하)을 고루 덮도록 짜는 것이 요령이다.</div>
      <div class="cards">${run.arts.map((id) => cardHTML(id, { eq: run.deck.includes(id) })).join('')}</div><button class="btn" id="mOk">닫기</button>`);
    for (const c of $('paper').querySelectorAll('.card')) c.onclick = () => { S.toggleEquip(run, c.dataset.id); sfx.play('pick'); render(); };
    $('mOk').onclick = () => { closeModal(); status(); save.put(); };
  };
  render();
}

async function go(id) {
  if (busy || $('modal').classList.contains('hide') === false) return;
  const e = S.enter(run, id); if (!e) return;
  sfx.play('pick');
  drawNodes();
  if (e.battle) return duel(e.battle);
  if (e.event) return eventScreen(e.event);
  if (e.inn) return inn();
  if (e.master) return master(e.master);
}

// ── 기연 ──
function eventScreen(ev) {
  const stn = (k) => STATS[k].n;
  modal(`<div class="seal serif">奇</div><h2 class="serif">${ev.t}</h2><div class="txt serif">${ev.d}</div>
    ${ev.ch.map((c, i) => `<button class="ch" data-i="${i}" ${c.cost && run.silver < c.cost ? 'disabled' : ''}>${c.n}${c.chk ? `<small>${stn(c.chk.st)} 판정 · 2d6+${run.st[c.chk.st]} ≥ ${c.chk.dc}</small>` : ''}</button>`).join('')}`);
  for (const b of $('paper').querySelectorAll('.ch')) b.onclick = () => choose(+b.dataset.i);
  async function choose(i) {
    const r = S.doEvent(run, ev, i); if (!r) return;
    let dice = '';
    if (r.roll) {
      sfx.play('dice');
      $('paper').querySelectorAll('.ch').forEach((b) => (b.disabled = true));
      const box = document.createElement('div'); box.className = 'bigdice'; $('paper').appendChild(box);
      for (let k = 0; k < 8; k++) { box.innerHTML = `<b>${1 + (Math.random() * 6 | 0)}</b><b>${1 + (Math.random() * 6 | 0)}</b>`; await wait(60); }
      dice = `<div class="bigdice"><b>${r.roll.dice[0]}</b><b>${r.roll.dice[1]}</b> + ${stn(r.roll.st)} ${run.st[r.roll.st]} = ${r.roll.total} <span class="${r.ok ? 'ok' : 'no'}">${r.ok ? '성공' : '실패'} (목표 ${r.roll.dc})</span></div>`;
      sfx.play(r.ok ? 'ok' : 'no');
    }
    modal(`<div class="seal serif">奇</div><h2 class="serif">${ev.t}</h2>${dice}<div class="res serif">${r.txt}</div>${r.gain.length ? `<div class="gain">${r.gain.join(' · ')}</div>` : ''}${r.up ? `<div class="gain">경지가 올랐다! ${REALMS[run.realm].n}</div>` : ''}<button class="btn red" id="mOk" style="margin-top:6px">${r.battle ? '검을 뽑는다' : '계속'}</button>`);
    $('mOk').onclick = () => { closeModal(); if (r.battle) duel(r.battle); else toMap(); };
    if (AUTO) setTimeout(() => $('mOk')?.click(), 900);
  }
  if (AUTO) setTimeout(() => choose(0), 900);
}

// ── 객잔 ──
function inn() {
  const render = (msg = '') => {
    modal(`<div class="seal serif">店</div><h2 class="serif">객잔</h2><div class="txt serif">점소이가 수건을 어깨에 걸치고 다가온다. "어서 옵쇼, 대협!"</div>
      ${SHOP.map((s) => `<button class="ch" data-id="${s.id}" ${run.silver < s.price ? 'disabled' : ''}>${s.n} <small>${s.d} · 은자 ${s.price}</small></button>`).join('')}
      <div class="gain">은자 ${run.silver} · 체력 ${run.hp}/${run.maxhp} ${msg}</div><button class="btn" id="mOk" style="margin-top:5px">떠난다</button>`);
    for (const b of $('paper').querySelectorAll('.ch')) b.onclick = () => {
      const r = S.buy(run, b.dataset.id); if (!r) return; sfx.play('coin');
      if (r.offer) return offer(r.offer, '낡은 비급', '먼지 쌓인 책장 사이에서 세 권을 골랐다. 하나만 익힐 시간이 있다.', () => render());
      render(`· ${SHOP.find((s) => s.id === b.dataset.id).n}`);
    };
    $('mOk').onclick = toMap;
  };
  render();
  if (AUTO) setTimeout(() => { if (run.hp < run.maxhp * 0.8) S.buy(run, 'rest'); toMap(); }, 900);
}
function master(list) {
  offer(list, '은거고수', '초막의 노인이 찻잔을 내려놓는다. "그 검에 살기가 너무 많구나. 한 수만 가르쳐 주마."', toMap);
}
// 무공 셋 중 하나
function offer(list, t, txt, after) {
  if (!list.length) { modal(`<h2 class="serif">${t}</h2><div class="txt">더 배울 것이 없다.</div><button class="btn" id="mOk">계속</button>`); $('mOk').onclick = after; return; }
  modal(`<div class="seal serif">師</div><h2 class="serif">${t}</h2><div class="txt serif">${txt}</div><div class="cards">${list.map((id) => cardHTML(id)).join('')}</div><button class="btn" id="mOk">사양한다</button>`);
  const pick = (id) => {
    S.learn(run, id); sfx.play('ok');
    const full = !run.deck.includes(id);
    modal(`<h2 class="serif">「${ART[id].n}」${josa(ART[id].n, '을', '를').slice(-1)} 익혔다</h2><div class="txt">${ART[id].d || ''}</div>${full ? '<div class="gain">무공 칸이 꽉 찼다. 지도에서 「무공 편성」으로 바꿔 넣을 수 있다.</div>' : ''}<button class="btn" id="mOk">계속</button>`);
    $('mOk').onclick = after;
    if (AUTO) setTimeout(() => $('mOk')?.click(), 700);
  };
  for (const c of $('paper').querySelectorAll('.card')) c.onclick = () => pick(c.dataset.id);
  $('mOk').onclick = after;
  if (AUTO) setTimeout(() => pick(list[0]), 900);
}

// ── 결투 ──
function duel(b) {
  B = b; R.B = B; R.bgKind = CHAPTERS[run.chapter].bg; R.clearFx();
  scene('duel'); closeModal();
  $('narr').textContent = B.log.slice(-1)[0];
  $('reveal').innerHTML = '';
  hud(); cards(); tell();
  banner(`${B.def.title ? B.def.title + ' ' : ''}${B.def.n}`, B.kind === 'boss' ? '숙적' : B.kind === 'elite' ? '고수' : '', 1600);
  if (B.kind === 'boss') sfx.play('gong');
  if (AUTO) setTimeout(autoTurn, 1400);
}
function bar(id, v, m, txt) { $(id).style.width = Math.max(0, v / m * 100) + '%'; $(id + 'T').textContent = txt ?? `${Math.max(0, Math.round(v))}/${m}`; }
function hud() {
  const P = B.P, E = B.E;
  $('pName').innerHTML = `${P.n}<small>${REALMS[run.realm].n}</small>`;
  $('eName').innerHTML = `<small>${B.def.title || ''}</small>${E.n}`;
  bar('pHp', P.hp, P.maxhp); bar('pQi', P.qi, P.maxqi, `내공 ${Math.round(P.qi)}/${P.maxqi}`); bar('pMo', P.mo, 100, P.mo >= 100 ? '기세 — 절초!' : `기세 ${P.mo}`);
  bar('eHp', E.hp, E.maxhp); bar('eQi', E.qi, E.maxqi, `내공 ${Math.round(E.qi)}/${E.maxqi}`); bar('eMo', E.mo, 100, E.mo >= 100 ? '기세 — 절초!' : `기세 ${E.mo}`);
  $('pMoB').classList.toggle('full', P.mo >= 100); $('eMoB').classList.toggle('full', E.mo >= 100);
  const tags = (f) => [f.bleed.length ? `<em>출혈 ${f.bleed.reduce((s, b) => s + b.d, 0)}</em>` : '', f.stun ? '<em>간파당함</em>' : ''].join('');
  $('pTags').innerHTML = tags(P); $('eTags').innerHTML = tags(E);
}
function tell() {
  $('turnNo').textContent = B.over ? '' : `제 ${B.turn} 합`;
  if (B.over) { $('tell').classList.add('hide'); return; }
  $('tell').classList.remove('hide');
  const t = B.tell, tt = S.tellText(t);
  const kind = t.level ? t.type : '';
  $('tell').innerHTML = `<div class="h"><span class="dice"><b>${t.dice[0]}</b><b>${t.dice[1]}</b></span>안력 ${t.total} / 목표 ${t.dc}${t.stun ? ' · 간파' : ''}</div><div class="t serif ${kind}">${t.level ? '기색: ' + tt.short : '기색을 읽지 못했다'}</div><div>${tt.txt}</div>`;
}
function cards() {
  const P = B.P;
  const ids = P.deck;
  $('cards').style.setProperty('--cw', Math.min(52, Math.floor((472 - ids.length * 3) / ids.length)) + 'px');
  $('cards').innerHTML = ids.map((id, i) => cardHTML(id, { off: B.over || busy || !S.usable(P, id), key: i + 1, f: P })).join('');
  for (const c of $('cards').querySelectorAll('.card')) c.onclick = () => turn(c.dataset.id);
}
addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') { sfx.ensure(); sfx.setMuted(!sfx.muted); }
  if (!B || R.scene !== 'duel') return;
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= B.P.deck.length) turn(B.P.deck[n - 1]);
});

async function turn(id) {
  if (busy || B.over || !S.usable(B.P, id)) return;
  busy = true; cards(); $('tip').style.display = 'none';
  const res = S.playTurn(B, run, id);
  if (!res) { busy = false; cards(); return; }
  if (ART[id].t === 'ctr' && res.win === 'A') run.stats.counters++;
  if (ART[id].t === 'ult') run.stats.ults++;
  // 둘이 낸 수를 드러낸다
  const lab = (aid, x) => { const a = ART[aid]; const l = a.t === 'atk' ? ' ' + a.ln.map((v) => LINES[v][0]).join('') : a.cov ? ' ' + a.cov.map((v) => LINES[v][0]).join('') : ''; return `<div style="left:${x}px;color:${TYPES[a.t].c};border-color:${TYPES[a.t].c}">${a.n} · ${TYPES[a.t].n}${l}</div>`; };
  $('reveal').innerHTML = lab(res.pid, 104) + lab(res.eid, 376);
  sfx.play('whoosh');
  R.onImpact = (r) => {
    const fx = r.fx;
    if (fx.includes('ult')) { sfx.play('ult'); const u = ART[r.pid].t === 'ult' ? r.pid : r.eid; $('stampN').textContent = ART[u].n; $('stamp').classList.remove('on'); void $('stamp').offsetWidth; $('stamp').classList.add('on'); }
    if (fx.includes('counter')) sfx.play('counter'); else if (fx.includes('clash')) sfx.play('clash');
    if (fx.includes('block')) sfx.play('block'); if (fx.includes('evade')) sfx.play('evade');
    if (r.ra.taken > 0 || r.rb.taken > 0) sfx.play('hit');
    if (r.ra.qi > 8 || r.rb.qi > 8) sfx.play('qi');
    $('narr').textContent = r.txt;
    for (const [side, d] of r.tick) R.nums.push({ x: side === 'P' ? 26 : 94, y: 14, s: '-' + d, col: '#c0303a', life: 1.2 });
    hud();
  };
  R.play(res, B);
  await new Promise((ok) => (R.onDone = ok));
  if (res.phase) { banner('천마신공 십이성', res.phase, 2200); sfx.play('gong'); await wait(1200); }
  $('reveal').innerHTML = '';
  if (B.over) {
    hud(); tell();
    $('narr').textContent = B.log.slice(-1)[0];
    if (B.won) { sfx.play('win'); banner(B.kind === 'boss' ? '숙적을 베었다' : '승리', res.close ? '가까스로 버텼다' : ''); }
    else { sfx.play('lose'); banner('패배', '강호는 넓고 고수는 많다'); }
    await wait(1800);
    busy = false;
    return afterBattle();
  }
  busy = false; hud(); tell(); cards();
  if (AUTO) setTimeout(autoTurn, 500);
}

function afterBattle() {
  const rew = S.endBattle(run, B);
  if (rew.lost) return gameOver();
  if (B.prize) S.learn(run, B.prize);
  const head = `<div class="seal serif">勝</div><h2 class="serif">${josa(B.def.n, '을', '를')} 꺾었다</h2>
    <div class="gain">은자 +${rew.silver} · 경험 +${rew.xp}${B.prize ? ` · 무공 「${ART[B.prize].n}」` : ''}</div>
    ${rew.up ? `<div class="res serif">경지가 <b>${REALMS[run.realm].n}</b>에 이르렀다! 능력치 ${rew.up * 2}점${S.slotsOf(run) > REALMS[run.realm - rew.up].slots ? ', 무공 칸 +1' : ''}.</div>` : ''}`;
  const next = () => {
    closeModal();
    if (rew.win) return ending();
    if (B.kind === 'boss') { S.nextChapter(run); return chapterIntro(); }
    toMap();
  };
  if (rew.offer && !rew.offer.length) rew.offer = null;
  if (rew.offer || (B.kind === 'boss' || B.kind === 'elite')) {
    rew.offer ||= [];
    modal(`${head}<div class="txt">${!rew.offer.length ? (B.kind === 'boss' ? '숙적을 넘어서며 깨달음을 얻었다. (능력치 1점)' : '더 배울 무공이 없다.') : B.kind === 'boss' ? '숙적의 품에서 비급이 나왔다. 하나를 익힌다. (능력치 1점도 얻었다)' : '고수의 초식을 몸으로 겪었다. 하나를 익힌다.'}</div><div class="cards">${rew.offer.map((id) => cardHTML(id)).join('')}</div><button class="btn" id="mOk">${rew.offer.length ? '지나친다' : '계속'}</button>`);
    for (const c of $('paper').querySelectorAll('.card')) c.onclick = () => { S.learn(run, c.dataset.id); sfx.play('ok'); next(); };
    $('mOk').onclick = next;
    if (AUTO) setTimeout(() => { if (rew.offer[0]) S.learn(run, rew.offer[0]); next(); }, 1000);
  } else {
    const lab = (c) => c.k === 'art' ? `무공 「${ART[c.id].n}」을 익힌다 <small>${TYPES[ART[c.id].t].n} · ${ART[c.id].d || ''}</small>` : c.k === 'stat' ? `${STATS[c.st].n} +1 <small>${STATS[c.st].d}</small>` : c.k === 'heal' ? `상처를 싸맨다 <small>체력 +${c.n}</small>` : `전리품을 챙긴다 <small>은자 +${c.n}</small>`;
    modal(`${head}<div class="txt">무엇을 얻을까.</div>${rew.choice.map((c, i) => `<button class="ch" data-i="${i}">${lab(c)}</button>`).join('')}`);
    for (const b of $('paper').querySelectorAll('.ch')) b.onclick = () => { S.takeReward(run, rew.choice[+b.dataset.i]); sfx.play('pick'); next(); };
    if (AUTO) setTimeout(() => { S.takeReward(run, rew.choice[0]); next(); }, 1000);
  }
  if (AUTO) while (run.points > 0) S.spendPoint(run, ['str', 'agi', 'ins', 'nei'].sort((a, b) => run.st[a] - run.st[b])[0]);
}
function gameOver() {
  save.clear(); scene('blank');
  modal(`<div class="seal serif">敗</div><h2 class="serif">강호는 넓고 고수는 많다</h2><div class="txt serif">${run.name}의 이름은 바람에 흩어졌다. ${CHAPTERS[run.chapter].n}에서 쓰러졌다.</div>
    <div class="gain">결투 ${run.stats.fights}번 · ${run.stats.turns}합 · 반격 성공 ${run.stats.counters} · 절초 ${run.stats.ults} · 경지 ${REALMS[run.realm].n}</div><button class="btn red" id="mOk" style="margin-top:6px">다시 강호로</button>`);
  $('mOk').onclick = title;
}
function ending() {
  save.clear(); scene('title');
  modal(`<div class="seal serif">終</div><h2 class="serif">천하제일인</h2><div class="txt serif">천마가 무릎을 꿇은 십만대산 꼭대기, 붉은 달이 구름 뒤로 숨는다. 사문의 원수는 갚았다. 그러나 ${run.name}는 알고 있다. 하늘 밖에 또 하늘이 있다는 것을. 검을 거두고 산을 내려간다. 강호에 새 전설이 하나 남았다.</div>
    <div class="gain">${SCHOOL[run.school].n} ${run.name} · ${REALMS[run.realm].n} · 결투 ${run.stats.fights}번 · ${run.stats.turns}합 · 반격 성공 ${run.stats.counters} · 절초 ${run.stats.ults}</div><button class="btn red" id="mOk" style="margin-top:6px">처음으로</button>`);
  $('mOk').onclick = title;
}

// ── 모달 ──
function modal(html) { $('paper').innerHTML = html; show('modal', true); $('paper').scrollTop = 0; $('tip').style.display = 'none'; }
function closeModal() { show('modal', false); }

// ── 봇(?auto=1): 시연·스크린샷용 ──
function autoTurn() { if (!B || B.over || busy) return; turn(S.botMove(B, 0.9)); }
function autoMap() {
  if (R.scene !== 'map' || !$('modal').classList.contains('hide')) return;
  while (run.points > 0) S.spendPoint(run, ['str', 'agi', 'ins', 'nei'].sort((a, b) => run.st[a] - run.st[b])[0]);
  const nx = S.nextNodes(run); if (!nx.length) return;
  const pref = run.hp < run.maxhp * 0.6 ? ['inn', 'event', 'master', 'fight', 'elite', 'boss'] : ['fight', 'elite', 'event', 'master', 'inn', 'boss'];
  go(nx.slice().sort((a, b) => pref.indexOf(a.t) - pref.indexOf(b.t))[0].id);
}

// ── 루프 ──
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000) * (FAST ? 3 : 1); last = now;
  R.frame(dt, { run, hover });
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.__murim = { get run() { return run; }, get B() { return B; }, S, R, start, duel, toMap };
title();
if (AUTO) setTimeout(() => start(Q.get('school') || 'hwa'), 600);
