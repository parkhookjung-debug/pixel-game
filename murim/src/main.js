// 합(合) — 흐름·입력·화면 글자. 규칙은 sim.js, 그림은 render.js.
import * as S from './sim.js?v=mxli4hzb';
import { ART, TYPES, LINES, SCHOOLS, SCHOOL, CHAPTERS, NODES, REALMS, STATS, COMBOS, ENCH, RELIC, RELICS, POTION, ANCIENTS, PRICE } from './data.js?v=mxli4hzb';
import { makeRenderer, W, H } from './render.js?v=mxli4hzb';
import { Sfx } from './audio.js?v=mxli4hzb';

const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const AUTO = Q.has('auto'), MUTE = Q.has('mute'), FAST = Q.has('fast');
window.addEventListener('error', (e) => { $('err').textContent += e.message + '\n'; });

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
addEventListener('pointerdown', () => sfx.ensure());
addEventListener('keydown', () => sfx.ensure());

let run = null, B = null, hover = null, busy = false;
const save = {
  put() { if (run && !run.over && !AUTO) try { localStorage.setItem('murim.run2', JSON.stringify(run)); } catch {} },
  get() { try { const r = JSON.parse(localStorage.getItem('murim.run2')); return r?.v === 2 ? r : null; } catch { return null; } },
  clear() { try { localStorage.removeItem('murim.run2'); } catch {} },
};
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + ((c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28) ? a : b); };
const show = (id, on) => $(id).classList.toggle('hide', !on);
function scene(k) {
  R.transition?.();
  R.scene = k === 'duel' ? 'duel' : k === 'map' ? 'map' : k === 'title' ? 'title' : 'blank';
  show('title', k === 'title'); show('duel', k === 'duel'); show('map', k === 'map');
  sfx.music(k === 'map' || k === 'title');
}
function banner(t, s = '', ms = 1800) {
  $('bannerT').textContent = t; $('bannerS').textContent = s; $('banner').classList.add('on');
  clearTimeout(banner.t); banner.t = setTimeout(() => $('banner').classList.remove('on'), FAST ? 400 : ms);
}
const wait = (ms) => new Promise((r) => setTimeout(r, FAST ? ms / 6 : ms));
const auto = (fn, ms = 900) => { if (AUTO) setTimeout(fn, FAST ? ms / 3 : ms); };

// ── 무공 카드 ──
function lnBoxes(a) {
  const on = a.t === 'atk' ? a.ln : a.cov || [];
  if (a.t === 'qi' || a.t === 'ult') return '';
  return `<span class="ln">${[0, 1, 2].map((l) => `<i class="${on.includes(l) ? 'on' : a.tag?.feint && a.fake === l ? 'fake' : ''}"></i>`).join('')}</span>`;
}
function tagText(a) {
  const t = a.tag || {}, o = [];
  if (t.feint) o.push('허초'); if (t.brk) o.push('파쇄'); if (t.evade) o.push('회피'); if (t.multi) o.push('연격');
  if (t.bleed) o.push('출혈'); if (t.stun) o.push('간파'); if (t.drain) o.push('흡수'); if (t.heal) o.push('회복'); if (t.self) o.push('반동');
  return o.join(' ');
}
function statLine(a, f) {
  const o = [];
  if (a.pow) o.push(`위력 ${f ? Math.round(a.pow * (1 + f.st.str * 0.07) * (a.mul || 1)) : a.pow}`);
  if (a.t === 'def' && !a.tag?.evade) o.push(`막기 ${Math.round(a.blk * 100)}%`);
  if (a.t === 'qi') o.push(`내공 +${f ? Math.round(a.gain + f.st.nei * 1.5 + (f.mod?.qiGain || 0)) : a.gain}`);
  if (a.cost) o.push(`내공 ${a.cost}`);
  if (a.t === 'atk') o.push(`빠르기 ${a.spd}`);
  if (a.t === 'ult') o.push('기세 100');
  return o;
}
// a: art 객체(카드 강화·각인 반영) 또는 id
function cardHTML(a, o = {}) {
  a = typeof a === 'string' ? ART[a] : a;
  const st = statLine(a, o.f);
  const key = o.key ?? a.key ?? a.id;
  return `<button class="card t-${a.t} ${o.off ? 'off' : ''} ${o.sel ? 'eq' : ''} ${o.combo ? 'combo' : ''} ${a.up ? 'up' : ''}" data-k="${key}" data-id="${a.base || a.id}" ${a.up ? 'data-up="1"' : ''} ${a.en ? `data-en="${a.en}"` : ''} ${o.off ? 'disabled' : ''}>
    ${o.combo ? `<span class="cb">${o.combo}</span>` : ''}<span class="k serif">${TYPES[a.t].k}</span>
    <div class="nm">${a.n}${a.en ? ` <b class="en">${ENCH[a.en].k}</b>` : ''}</div><div class="tg">${tagText(a)}</div>
    <div class="st">${st.slice(0, 2).join('<br>')}</div>${lnBoxes(a)}${o.price != null ? `<span class="pr">${o.price}냥</span>` : ''}</button>`;
}
const cardA = (c) => S.cardArt(c);
function tipFor(el) {
  const tp = $('tip');
  if (el.dataset.relic) { const r = RELIC[el.dataset.relic]; tp.innerHTML = `<b style="color:#e8b64a">${r.n}</b> <span style="color:#a89878">법보</span><br>${r.d}`; }
  else if (el.dataset.pot) { const p = POTION[el.dataset.pot]; tp.innerHTML = `<b style="color:#7ae08a">${p.n}</b> <span style="color:#a89878">단약</span><br>${p.d}${B ? '<br><span style="color:#a89878">눌러서 먹는다 (합을 쓰지 않는다)</span>' : ''}`; }
  else {
    const id = el.dataset.id; if (!id || !ART[id]) return;
    let a = ART[id]; if (el.dataset.up) a = S.upgradeArt(a);
    const lines = a.t === 'atk' ? `노리는 곳: ${a.ln.map((l) => LINES[l]).join('·')}${a.tag?.feint ? ` (기색은 ${LINES[a.fake]})` : ''}` : a.cov ? `${a.t === 'def' ? '막는 곳' : '받아치는 곳'}: ${a.cov.map((l) => LINES[l]).join('·')}` : '';
    const en = el.dataset.en ? `<br><span style="color:#e8b64a">각인 「${ENCH[el.dataset.en].n}」 ${ENCH[el.dataset.en].d}</span>` : '';
    const cb = el.querySelector('.cb') ? `<br><span style="color:#ffd060">연환초식 〔${el.querySelector('.cb').textContent}〕 ${COMBOS.find((c) => c.n === el.querySelector('.cb').textContent)?.d || ''}</span>` : '';
    tp.innerHTML = `<b style="color:${TYPES[a.t].c}">${a.n}</b> <span style="color:#a89878">${TYPES[a.t].n}</span><br>${lines ? lines + '<br>' : ''}${statLine(a).join(' · ')}<br><span style="color:#d8c8a8">${a.d || ''}</span>${en}${cb}`;
  }
  const r = el.getBoundingClientRect(), u = ui.getBoundingClientRect(), k = u.width / 480;
  tp.style.display = 'block';
  const inDuel = el.closest('#cards');
  tp.style.left = (inDuel ? 155 : Math.min(480 - 180, Math.max(4, (r.left - u.left) / k - 50))) + 'px';
  tp.style.top = (inDuel ? 92 : Math.max(4, (r.top - u.top) / k - 70)) + 'px';
}
ui.addEventListener('pointerover', (e) => { const c = e.target.closest('.card,[data-relic],[data-pot]'); if (c) tipFor(c); else $('tip').style.display = 'none'; });
const relicIcons = () => (run.relics || []).map((id) => `<span class="relic serif" data-relic="${id}">${RELIC[id].k}</span>`).join('');

// ── 제목 ──
function title() {
  scene('title'); closeModal(); B = null;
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
  <div class="txt">매 합마다 덱에서 <b>손패 5장</b>을 뽑고, 그중 하나(또는 늘 쓸 수 있는 운기조식·절초)를 낸다. 상대도 동시에 낸다. 상대의 <b>기색</b>(안력 2d6 판정)을 보고 수를 읽어라. 같은 수만 내면 상대도 내 버릇을 읽는다.</div>
  <table class="rules">
  <tr><th>내 수</th><th>이기는 상대</th><th>지는 상대</th></tr>
  <tr><td style="color:#c0242a">공격 攻</td><td>운기(1.4배) · 엉뚱한 선을 지킨 수비·반격</td><td>그 선을 지킨 반격(내 힘까지 돌아온다)</td></tr>
  <tr><td style="color:#2a6ac0">수비 守</td><td>막은 선의 공격(내공 +6) · 헛친 반격</td><td>막지 않은 선 공격(1.25배) · 파쇄</td></tr>
  <tr><td style="color:#a07010">반격 反</td><td>그 선의 공격</td><td>수비·운기(헛손질, 기세 −10)</td></tr>
  <tr><td style="color:#2a8a3a">운기 氣</td><td>수비·반격하는 상대 앞에서 내공을 모은다</td><td>공격(모은 기가 흩어진다)</td></tr>
  <tr><td style="color:#8a40c0">절초 絶</td><td>기세 100. 무엇이든 꺾는다. 수비는 절반만 막는다</td><td>회피(보법)</td></tr>
  </table>
  <div class="txt" style="margin-top:4px">· <b>연환</b>: 합을 이길 때마다 연환 +1, 지면 0. 연환 하나마다 피해 +8%.<br>
  · <b>연환초식</b>: 정해진 순서로 이어 내면 마지막 초식이 강해진다. 손패에서 금빛 띠가 붙은 카드가 이어지는 카드다.<br>
  ${COMBOS.filter((c) => !c.s || c.s === run?.school).map((c) => `&nbsp;&nbsp;〔${c.n}〕 ${c.d}`).join('<br>')}<br>
  · 공격끼리 부딪히면 <b>빠르기×2 + 신법 + 1d6</b>. 허초는 기색에 거짓 선을 보인다. 간파당하면 다음 합에 수가 다 보이고 반격을 못 쓴다.</div>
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
  $('mOk').onclick = () => ancient();
  auto(() => $('mOk')?.click(), 1200);
}

// ── 기인: 장 시작의 선물 ──
function ancient() {
  if (!run.ancient?.length) return toMap();
  modal(`<div class="seal serif">仙</div><h2 class="serif">길목의 기인</h2><div class="txt serif">길을 나서려는데, 세 사람이 저마다 손짓한다. 한 사람만 따라갈 수 있다.</div>
    ${run.ancient.map((id, i) => { const a = ANCIENTS.find((x) => x.id === id); return `<button class="ch" data-i="${i}"><b>${a.n}</b> <small>${a.d}</small><br><small>${a.gifts.map((g) => `${g.n}: ${g.d}`).join(' / ')}</small></button>`; }).join('')}`);
  const pickA = (i) => {
    const a = ANCIENTS.find((x) => x.id === run.ancient[i]);
    modal(`<div class="seal serif">仙</div><h2 class="serif">${a.n}</h2><div class="txt serif">${a.d}</div>${a.gifts.map((g, j) => `<button class="ch" data-j="${j}">${g.n} <small>${g.d}</small></button>`).join('')}`);
    const pickG = (j) => {
      run.ancient = [];
      const r = S.takeGift(run, a.gifts[j]); sfx.play('ok');
      todoChain(r.todo, r.got, () => toMap());
    };
    for (const b of $('paper').querySelectorAll('[data-j]')) b.onclick = () => pickG(+b.dataset.j);
    auto(() => pickG(0));
  };
  for (const b of $('paper').querySelectorAll('[data-i]')) b.onclick = () => pickA(+b.dataset.i);
  auto(() => pickA(0));
}
// 선물의 남은 할 일을 차례로
function todoChain(todo, got, done) {
  const steps = [];
  for (let i = 0; i < (todo.upgrade || 0); i++) steps.push((next) => pickCard('강화할 무공', (c) => !c.up, (c) => { S.upgradeCard(run, c.u); next(); }, next));
  for (let i = 0; i < (todo.remove || 0); i++) steps.push((next) => pickCard('버릴 무공', () => run.deck.length > 5, (c) => { S.removeCard(run, c.u); next(); }, next));
  for (let i = 0; i < (todo.enchant || 0); i++) steps.push((next) => pickCard('각인할 무공', (c) => !c.en && S.enchantable(c).length, (c) => { const e = S.enchantCard(run, c.u); banner(`「${ENCH[e].n}」 각인`, ENCH[e].d, 1200); next(); }, next));
  if (todo.rare) steps.push((next) => cardChoice(todo.rare, '희귀 무공', '하나를 익힌다.', next));
  const go2 = () => { const s = steps.shift(); if (s) s(go2); else done(); };
  if (got.length) { modal(`<h2 class="serif">얻은 것</h2><div class="gain">${got.join(' · ')}</div><button class="btn" id="mOk">계속</button>`); $('mOk').onclick = go2; auto(go2, 700); }
  else go2();
}
// 덱에서 카드 고르기
function pickCard(t, filter, onPick, onSkip) {
  const list = run.deck.filter(filter);
  if (!list.length) return onSkip();
  modal(`<h2 class="serif">${t}</h2><div class="cards">${list.map((c) => cardHTML(cardA(c), { key: c.u })).join('')}</div><button class="btn" id="mOk">그만둔다</button>`);
  for (const el of $('paper').querySelectorAll('.card')) el.onclick = () => { sfx.play('pick'); onPick(run.deck.find((c) => c.u === el.dataset.k)); };
  $('mOk').onclick = onSkip;
  auto(() => onPick(list[0]), 700);
}
// 무공 보상: 셋 중 하나 또는 건너뛰기
function cardChoice(ids, t, txt, after) {
  if (!ids?.length) return after();
  modal(`<div class="seal serif">書</div><h2 class="serif">${t}</h2><div class="txt serif">${txt}</div><div class="cards">${ids.map((id) => cardHTML(id)).join('')}</div><button class="btn" id="mOk">건너뛴다</button>`);
  const pick = (id) => { S.addCard(run, id); sfx.play('ok'); after(); };
  for (const c of $('paper').querySelectorAll('.card')) c.onclick = () => pick(c.dataset.id);
  $('mOk').onclick = after;
  auto(() => pick(ids[0]), 900);
}

// ── 지도 ──
function toMap() {
  scene('map'); closeModal(); B = null;
  const ch = CHAPTERS[run.chapter];
  $('chName').textContent = ch.n; $('chSub').textContent = ch.sub;
  drawNodes(); status(); save.put();
  if (AUTO) setTimeout(autoMap, FAST ? 250 : 700);
}
function drawNodes() {
  const box = $('nodes'); box.innerHTML = '';
  const nx = new Set(S.nextNodes(run).map((n) => n.id));
  for (const n of run.map.rows.flat()) {
    const [x, y] = R.mapPos(n);
    const d = document.createElement('div');
    d.className = `node serif ${n.t === 'boss' ? 'boss' : ''} ${nx.has(n.id) ? 'can' : ''} ${n.done ? 'done' : ''}`;
    d.style.left = x * 2 + 'px'; d.style.top = y * 2 + 'px';
    d.textContent = NODES[n.t].k; d.title = NODES[n.t].n;
    d.onpointerenter = () => (hover = n.id); d.onpointerleave = () => (hover = null);
    d.onclick = () => go(n.id);
    box.appendChild(d);
  }
}
function status() {
  const sc = SCHOOL[run.school], rl = REALMS[run.realm], nx = REALMS[run.realm + 1];
  const pct = nx ? Math.round((run.xp - rl.xp) / (nx.xp - rl.xp) * 100) : 100;
  const st = S.effStats(run);
  $('status').innerHTML = `<div class="nm serif">${run.name} <span class="realm">${rl.n}</span></div><div style="color:#a89878">${sc.n}</div>
  <div class="bar mo" style="margin:2px 0 3px"><i style="width:${pct}%"></i><span>경험 ${run.xp}${nx ? '/' + nx.xp : ''}</span></div>
  <div class="bar hp"><i style="width:${run.hp / run.maxhp * 100}%"></i><span>체력 ${run.hp}/${run.maxhp}</span></div>
  <div class="row" style="margin-top:3px"><span>최대 내공 ${run.maxqi}</span><span style="color:#e8d08a">은자 ${run.silver}</span></div><hr>
  ${run.points ? `<div class="pts">능력치 ${run.points}점을 올릴 수 있다</div>` : ''}
  ${Object.entries(STATS).map(([k, s]) => `<div class="row" title="${s.d}"><span>${s.n}</span><span>${st[k]}${run.points ? `<button class="btn plus" data-st="${k}">+</button>` : ''}</span></div>`).join('')}
  <hr><div class="relics">${relicIcons() || '<span style="color:#6a5a50">법보 없음</span>'}</div>
  <div class="pots">${run.pots.map((p) => `<span class="pot serif" data-pot="${p}">${POTION[p].k}</span>`).join('')}${'<span class="pot empty"></span>'.repeat(3 - run.pots.length)}</div>
  <button class="btn" id="bDeck">무공 ${run.deck.length}장 보기</button><button class="btn" id="bRules2">규칙</button>`;
  for (const b of $('status').querySelectorAll('[data-st]')) b.onclick = () => { S.spendPoint(run, b.dataset.st); sfx.play('pick'); status(); save.put(); };
  $('bDeck').onclick = deckView; $('bRules2').onclick = rules;
}
function deckView() {
  const order = { atk: 0, def: 1, ctr: 2, qi: 3, ult: 4 };
  const list = run.deck.slice().sort((a, b) => order[ART[a.id].t] - order[ART[b.id].t]);
  modal(`<h2 class="serif">무공 ${run.deck.length}장</h2><div class="txt">매 합 이 덱에서 손패 5장을 뽑는다. 운기조식과 문파 절초(${ART[SCHOOL[run.school].ult].n})는 덱과 상관없이 늘 쓸 수 있다. 덱이 얇을수록 좋은 카드가 자주 온다.</div>
    <div class="cards">${list.map((c) => cardHTML(cardA(c), { key: c.u })).join('')}</div><button class="btn" id="mOk">닫기</button>`);
  $('mOk').onclick = closeModal;
}

async function go(id) {
  if (busy || !$('modal').classList.contains('hide')) return;
  const e = S.enter(run, id); if (!e) return;
  sfx.play('pick');
  drawNodes();
  if (e.battle) return duel(e.battle);
  if (e.event) return eventScreen(e.event);
  if (e.shop) return shop(e.shop);
  if (e.rest) return restScreen();
  if (e.master) return cardChoice(e.master, '은거고수', '초막의 노인이 찻잔을 내려놓는다. "그 검에 살기가 너무 많구나. 한 수만 가르쳐 주마."', toMap);
}

// ── 기연 ──
function eventScreen(ev) {
  const stn = (k) => STATS[k].n, st = S.effStats(run);
  modal(`<div class="seal serif">奇</div><h2 class="serif">${ev.t}</h2><div class="txt serif">${ev.d}</div>
    ${ev.ch.map((c, i) => `<button class="ch" data-i="${i}" ${c.cost && run.silver < c.cost ? 'disabled' : ''}>${c.n}${c.chk ? `<small>${stn(c.chk.st)} 판정 · 2d6+${st[c.chk.st]} ≥ ${c.chk.dc}</small>` : ''}</button>`).join('')}`);
  for (const b of $('paper').querySelectorAll('.ch')) b.onclick = () => choose(+b.dataset.i);
  async function choose(i) {
    const r = S.doEvent(run, ev, i); if (!r) return;
    let dice = '';
    if (r.roll) {
      sfx.play('dice');
      $('paper').querySelectorAll('.ch').forEach((b) => (b.disabled = true));
      const box = document.createElement('div'); box.className = 'bigdice'; $('paper').appendChild(box);
      for (let k = 0; k < 8; k++) { box.innerHTML = `<b>${1 + (Math.random() * 6 | 0)}</b><b>${1 + (Math.random() * 6 | 0)}</b>`; await wait(60); }
      dice = `<div class="bigdice"><b>${r.roll.dice[0]}</b><b>${r.roll.dice[1]}</b> + ${stn(r.roll.st)} ${st[r.roll.st]} = ${r.roll.total} <span class="${r.ok ? 'ok' : 'no'}">${r.ok ? '성공' : '실패'} (목표 ${r.roll.dc})</span></div>`;
      sfx.play(r.ok ? 'ok' : 'no');
    }
    modal(`<div class="seal serif">奇</div><h2 class="serif">${ev.t}</h2>${dice}<div class="res serif">${r.txt}</div>${r.gain.length ? `<div class="gain">${r.gain.join(' · ')}</div>` : ''}${r.up ? `<div class="gain">경지가 올랐다! ${REALMS[run.realm].n}</div>` : ''}<button class="btn red" id="mOk" style="margin-top:6px">${r.battle ? '검을 뽑는다' : '계속'}</button>`);
    $('mOk').onclick = () => { closeModal(); if (r.battle) duel(r.battle); else toMap(); };
    auto(() => $('mOk')?.click());
  }
  auto(() => choose(0));
}

// ── 객잔(상점) ──
function shop(stock) {
  const render = () => {
    modal(`<div class="seal serif">店</div><h2 class="serif">객잔 <small style="font-size:9px;color:#6a4a2a">은자 ${run.silver}</small></h2><div class="txt serif">점소이가 수건을 어깨에 걸치고 다가온다. "어서 옵쇼, 대협! 비급도, 법보도, 단약도 다 있습지요."</div>
      <div class="cards">${stock.cards.map((c, i) => cardHTML(c.id, { key: 'c' + i, price: c.price, off: c.sold || run.silver < c.price })).join('')}</div>
      <div class="shoprow">${stock.relics.map((r, i) => `<button class="ch sh" data-r="${i}" ${r.sold || run.silver < r.price ? 'disabled' : ''}><span class="relic serif" data-relic="${r.id}">${RELIC[r.id].k}</span> ${RELIC[r.id].n} <small>${RELIC[r.id].d} · ${r.price}냥</small></button>`).join('')}</div>
      <div class="shoprow">${stock.pots.map((p, i) => `<button class="ch sh" data-p="${i}" ${p.sold || run.silver < p.price || run.pots.length >= 3 ? 'disabled' : ''}><span class="pot serif" data-pot="${p.id}">${POTION[p.id].k}</span> ${POTION[p.id].n} <small>${POTION[p.id].d} · ${p.price}냥</small></button>`).join('')}</div>
      <div class="shoprow">
        <button class="ch sh" id="sRemove" ${stock.removed || run.silver < run.removeCost ? 'disabled' : ''}>무공 하나 잊기 <small>${run.removeCost}냥</small></button>
        <button class="ch sh" id="sEnch" ${stock.enchanted || run.silver < PRICE.enchant ? 'disabled' : ''}>각인 새기기 <small>${PRICE.enchant}냥</small></button>
        <button class="ch sh" id="sRest" ${stock.rested || run.silver < PRICE.rest ? 'disabled' : ''}>하룻밤 묵기 <small>체력 모두 · ${PRICE.rest}냥</small></button>
      </div>
      <button class="btn" id="mOk" style="margin-top:5px">떠난다</button>`);
    for (const el of $('paper').querySelectorAll('.cards .card')) el.onclick = () => { if (S.buy(run, stock, 'card', +el.dataset.k.slice(1))) { sfx.play('coin'); render(); } };
    for (const el of $('paper').querySelectorAll('[data-r]')) el.onclick = () => { if (S.buy(run, stock, 'relic', +el.dataset.r)) { sfx.play('coin'); render(); } };
    for (const el of $('paper').querySelectorAll('[data-p]')) el.onclick = () => { if (S.buy(run, stock, 'pot', +el.dataset.p)) { sfx.play('coin'); render(); } };
    $('sRemove').onclick = () => pickCard('잊을 무공', () => true, (c) => { S.buy(run, stock, 'remove', 0, c.u); sfx.play('coin'); render(); }, render);
    $('sEnch').onclick = () => pickCard('각인할 무공', (c) => !c.en && S.enchantable(c).length, (c) => { const e = S.buy(run, stock, 'enchant', 0, c.u); sfx.play('coin'); if (e) banner(`「${ENCH[e].n}」 각인`, ENCH[e].d, 1200); render(); }, render);
    $('sRest').onclick = () => { if (S.buy(run, stock, 'rest')) { sfx.play('coin'); render(); } };
    $('mOk').onclick = toMap;
  };
  render();
  auto(() => { if (run.hp < run.maxhp * 0.6) S.buy(run, stock, 'rest'); stock.relics.forEach((_, i) => S.buy(run, stock, 'relic', i)); toMap(); });
}
// ── 수련터 ──
function restScreen() {
  const n = Math.round(run.maxhp * 0.3);
  modal(`<div class="seal serif">修</div><h2 class="serif">수련터</h2><div class="txt serif">폭포 아래 너럭바위. 하룻밤을 머물 수 있다.</div>
    <button class="ch" id="rHeal">운기조식으로 몸을 다스린다 <small>체력 +${n} (${run.hp}/${run.maxhp})</small></button>
    <button class="ch" id="rUp">초식을 갈고닦는다 <small>무공 하나 강화 (위력↑ 내공↓)</small></button>`);
  $('rHeal').onclick = () => { S.rest(run); sfx.play('qi'); toMap(); };
  $('rUp').onclick = () => pickCard('강화할 무공', (c) => !c.up, (c) => { S.upgradeCard(run, c.u); sfx.play('ok'); banner(`「${S.cardName(c)}」`, '초식이 한층 깊어졌다', 1200); toMap(); }, restScreen);
  auto(() => (run.hp < run.maxhp * 0.65 ? $('rHeal') : $('rUp'))?.click());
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
  if (AUTO) setTimeout(autoTurn, FAST ? 500 : 1400);
}
function bar(id, v, m, txt) { $(id).style.width = Math.max(0, v / m * 100) + '%'; $(id + 'T').textContent = txt ?? `${Math.max(0, Math.round(v))}/${m}`; }
function hud() {
  const P = B.P, E = B.E;
  $('pName').innerHTML = `${P.n}<small>${REALMS[run.realm].n}</small>${P.chain ? `<span class="chain">연환 ${P.chain}</span>` : ''}`;
  $('eName').innerHTML = `${E.chain ? `<span class="chain">연환 ${E.chain}</span>` : ''}<small>${B.def.title || ''}</small>${E.n}`;
  bar('pHp', P.hp, P.maxhp); bar('pQi', P.qi, P.maxqi, `내공 ${Math.round(P.qi)}/${P.maxqi}`); bar('pMo', P.mo, 100, P.mo >= 100 ? '기세 — 절초!' : `기세 ${P.mo}`);
  bar('eHp', E.hp, E.maxhp); bar('eQi', E.qi, E.maxqi, `내공 ${Math.round(E.qi)}/${E.maxqi}`); bar('eMo', E.mo, 100, E.mo >= 100 ? '기세 — 절초!' : `기세 ${E.mo}`);
  $('pMoB').classList.toggle('full', P.mo >= 100); $('eMoB').classList.toggle('full', E.mo >= 100);
  const tags = (f) => [f.bleed.length ? `<em>출혈 ${f.bleed.reduce((s, b) => s + b.d, 0)}</em>` : '', f.stun ? '<em>간파당함</em>' : '', f.shield ? '<em class="b">철피</em>' : ''].join('');
  $('pTags').innerHTML = tags(P) + relicIcons(); $('eTags').innerHTML = tags(E);
  $('pots').innerHTML = run.pots.map((p, i) => `<button class="pot serif" data-pot="${p}" data-i="${i}">${POTION[p].k}</button>`).join('') + '<span class="pot empty"></span>'.repeat(3 - run.pots.length);
  for (const el of $('pots').querySelectorAll('button')) el.onclick = () => {
    if (busy) return; const id = S.usePotion(B, run, +el.dataset.i); if (!id) return;
    sfx.play('qi'); banner(POTION[id].n, POTION[id].d, 1000); R.potion?.(id); hud(); tell(); cards();
  };
  $('piles').innerHTML = `뽑을 ${B.draw.length} · 버린 ${B.disc.length}${B.P.mod.redraw ? ` <button class="btn" id="bRedraw" ${B.redraws >= B.P.mod.redraw ? 'disabled' : ''}>다시 뽑기</button>` : ''}`;
  if ($('bRedraw')) $('bRedraw').onclick = () => { if (!busy && S.redraw(B, run)) { sfx.play('pick'); hud(); cards(); } };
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
  const P = B.P, opts = S.options(B);
  const n = opts.length;
  $('cards').style.setProperty('--cw', Math.min(54, Math.floor((400 - n * 3) / n)) + 'px');
  $('cards').innerHTML = opts.map((o, i) => {
    const a = o.art, combo = S.comboFor(P, a);
    return cardHTML(a, { off: B.over || busy || !S.usable(P, a), f: P, combo: combo?.n, key: a.key });
  }).join('');
  for (const c of $('cards').querySelectorAll('.card')) c.onclick = () => turn(c.dataset.k);
}
addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') { sfx.ensure(); sfx.setMuted(!sfx.muted); }
  if (!B || R.scene !== 'duel') return;
  const n = parseInt(e.key, 10), opts = S.options(B);
  if (n >= 1 && n <= opts.length) turn(opts[n - 1].art.key);
});

async function turn(key) {
  if (busy || B.over) return;
  const a = S.optionArt(B, key); if (!a || !S.usable(B.P, a)) return;
  busy = true; cards(); $('tip').style.display = 'none';
  const res = S.playTurn(B, run, key);
  if (!res) { busy = false; cards(); return; }
  if (res.pid.t === 'ctr' && res.win === 'A') run.stats.counters++;
  if (res.pid.t === 'ult') run.stats.ults++;
  if (res.combo[0]) run.stats.combos++;
  const lab = (a, x) => { const l = a.t === 'atk' ? ' ' + a.ln.map((v) => LINES[v][0]).join('') : a.cov ? ' ' + a.cov.map((v) => LINES[v][0]).join('') : ''; return `<div style="left:${x}px;color:${TYPES[a.t].c};border-color:${TYPES[a.t].c}">${a.comboN ? `<b class="cbn">〔${a.comboN}〕</b> ` : ''}${a.n} · ${TYPES[a.t].n}${l}</div>`; };
  $('reveal').innerHTML = lab(res.pid, 104) + lab(res.eid, 376);
  sfx.play('whoosh');
  if (res.combo[0]) sfx.play('combo');
  R.onImpact = (r) => {
    const fx = r.fx;
    if (fx.includes('ult')) { sfx.play('ult'); const u = r.pid.t === 'ult' ? r.pid : r.eid; $('stampK').textContent = '絶'; $('stampN').textContent = u.n; $('stamp').classList.remove('on'); void $('stamp').offsetWidth; $('stamp').classList.add('on'); }
    else if (r.combo[0]) { $('stampK').textContent = '連'; $('stampN').textContent = r.combo[0]; $('stamp').classList.remove('on'); void $('stamp').offsetWidth; $('stamp').classList.add('on'); }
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
  if (AUTO) setTimeout(autoTurn, FAST ? 150 : 500);
}

function afterBattle() {
  const rew = S.endBattle(run, B);
  if (rew.lost) return gameOver();
  if (B.prize) S.learn(run, B.prize);
  const gains = [`은자 +${rew.silver}`, `경험 +${rew.xp}`];
  if (B.prize) gains.push(`무공 「${ART[B.prize].n}」`);
  if (rew.pot) gains.push(`단약 「${POTION[rew.pot].n}」`);
  if (rew.relic) gains.push(`법보 「${RELIC[rew.relic].n}」 — ${RELIC[rew.relic].d}`);
  const head = `<div class="seal serif">勝</div><h2 class="serif">${josa(B.def.n, '을', '를')} 꺾었다</h2><div class="gain">${gains.join(' · ')}</div>
    ${rew.up ? `<div class="res serif">경지가 <b>${REALMS[run.realm].n}</b>에 이르렀다! 능력치 ${rew.up * 2}점 (지도에서 올린다)</div>` : ''}`;
  const next = () => {
    closeModal();
    if (rew.win) return ending();
    if (B.kind === 'boss') { S.nextChapter(run); return chapterIntro(); }
    toMap();
  };
  const cardsStep = () => cardChoice(rew.cards, '무공 보상', B.kind === 'boss' ? '숙적의 품에서 비급이 나왔다.' : '싸움에서 깨달은 초식이 있다. 하나를 덱에 넣는다.', next);
  if (rew.relics?.length) {
    modal(`${head}<div class="txt">숙적이 지니던 법보 셋. 하나만 챙길 수 있다. (능력치 1점도 얻었다)</div>${rew.relics.map((id) => `<button class="ch" data-r="${id}"><span class="relic serif">${RELIC[id].k}</span> ${RELIC[id].n} <small>${RELIC[id].d}</small></button>`).join('')}`);
    const pick = (id) => { S.gainRelic(run, id); S.refresh(run); sfx.play('ok'); cardsStep(); };
    for (const b of $('paper').querySelectorAll('[data-r]')) b.onclick = () => pick(b.dataset.r);
    auto(() => pick(rew.relics[0]));
  } else {
    modal(`${head}<button class="btn red" id="mOk" style="margin-top:6px">전리품을 살핀다</button>`);
    $('mOk').onclick = cardsStep;
    auto(cardsStep, 800);
  }
  if (AUTO) while (run.points > 0) S.spendPoint(run, ['str', 'agi', 'ins', 'nei'].sort((a, b) => run.st[a] - run.st[b])[0]);
}
function gameOver() {
  save.clear(); scene('blank');
  modal(`<div class="seal serif">敗</div><h2 class="serif">강호는 넓고 고수는 많다</h2><div class="txt serif">${run.name}의 이름은 바람에 흩어졌다. ${CHAPTERS[run.chapter].n}에서 쓰러졌다.</div>
    <div class="gain">결투 ${run.stats.fights}번 · ${run.stats.turns}합 · 반격 성공 ${run.stats.counters} · 연환초식 ${run.stats.combos} · 절초 ${run.stats.ults} · 경지 ${REALMS[run.realm].n}</div><button class="btn red" id="mOk" style="margin-top:6px">다시 강호로</button>`);
  $('mOk').onclick = title;
}
function ending() {
  save.clear(); scene('title');
  modal(`<div class="seal serif">終</div><h2 class="serif">천하제일인</h2><div class="txt serif">천마가 무릎을 꿇은 십만대산 꼭대기, 붉은 달이 구름 뒤로 숨는다. 사문의 원수는 갚았다. 그러나 ${run.name}는 알고 있다. 하늘 밖에 또 하늘이 있다는 것을. 검을 거두고 산을 내려간다. 강호에 새 전설이 하나 남았다.</div>
    <div class="gain">${SCHOOL[run.school].n} ${run.name} · ${REALMS[run.realm].n} · 결투 ${run.stats.fights}번 · ${run.stats.turns}합 · 반격 성공 ${run.stats.counters} · 연환초식 ${run.stats.combos} · 절초 ${run.stats.ults} · 무공 ${run.deck.length}장 · 법보 ${run.relics.length}</div><button class="btn red" id="mOk" style="margin-top:6px">처음으로</button>`);
  $('mOk').onclick = title;
}

function modal(html) { $('paper').innerHTML = html; show('modal', true); $('paper').scrollTop = 0; $('tip').style.display = 'none'; }
function closeModal() { show('modal', false); }

// ── 봇(?auto=1) ──
function autoTurn() { if (!B || B.over || busy) return; if (run.pots.length && B.P.hp < B.P.maxhp * 0.35) { S.usePotion(B, run, 0); hud(); } turn(S.botMove(B, 0.9)); }
function autoMap() {
  if (R.scene !== 'map' || !$('modal').classList.contains('hide')) return;
  while (run.points > 0) S.spendPoint(run, ['str', 'agi', 'ins', 'nei'].sort((a, b) => run.st[a] - run.st[b])[0]);
  const nx = S.nextNodes(run); if (!nx.length) return;
  const pref = run.hp < run.maxhp * 0.6 ? ['rest', 'shop', 'event', 'master', 'fight', 'elite', 'boss'] : ['fight', 'elite', 'event', 'master', 'rest', 'shop', 'boss'];
  go(nx.slice().sort((a, b) => pref.indexOf(a.t) - pref.indexOf(b.t))[0].id);
}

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
