// hud.js — 한국어가 필요한 화면(HUD, 메뉴, 스킬 카드, 히든 스킬 이름)은 DOM으로 그린다.
// pixelcore의 비트맵 폰트는 ASCII만 있어서, 게임 화면 위 숫자·영문 알림만 캔버스에 그린다.
import { SKILLS, ELEMS, ARCHS, genHidden, C100_5 } from './data.js?v=mxhompx5';
import { STAGES } from './sim.js?v=mxhompx5';
import { FORMS, PATHS, DYES, HIDDEN_SWORDS, hiddenSword, MAX_LV, tierOf, formOf, costOf, rateOf, bonusOf, swordStats, enhance, saveForge, paintSword } from './forge.js?v=mxhompx5';

const $ = (sel) => document.querySelector(sel);
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const STORE = 'oneSword.hidden.v1';

export function loadDex() { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { return {}; } }
function saveDex(d) { try { localStorage.setItem(STORE, JSON.stringify(d)); } catch { /* 저장 불가 */ } }

export function createHud(g, actions) {
  const menu = $('#menu'), slots = $('#slots'), banner = $('#banner'), hiddenTitle = $('#hiddenTitle');
  let mode = 'title', bannerT = 0, pendingCard = null;

  // 슬롯 5칸
  slots.innerHTML = [0, 1, 2, 3, 4].map((i) => `<div class="slot" id="slot${i}"><b>${i + 1}</b><em class="hw"></em><span class="nm"></span><i class="cd"></i></div>`).join('');

  function cardHtml(s, i) {
    const E = ELEMS[s.elem];
    return `<button class="card" data-i="${i}" style="--c:${hex(E.ramp[2])};--c2:${hex(E.ramp[4])}">
      <div class="cname">${esc(s.name)}</div>
      <div class="ctag">${esc(ARCHS[s.arch].name)} · ${esc(E.kr)} · 재사용 ${s.cd}초</div>
      <div class="chow"><b>${esc(s.how)}</b> ${esc(s.howDesc)}</div>
      <div class="cdesc">${esc(s.desc)}</div><div class="cdesc e">${esc(s.edesc)}</div></button>`;
  }
  function show(html, cls = '') { menu.className = 'on ' + cls; menu.innerHTML = html; }
  function hide() { menu.className = ''; menu.innerHTML = ''; }

  const F = actions.forge; // 대장간 진행 상태 (main이 불러 둠)
  const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  const curForm = (lv = F.lv) => (F.hidden && F.unlocked.includes(F.hidden) ? hiddenSword(F.hidden).form : formOf(lv, F.path));
  const swordName = (lv) => `+${lv} ${FORMS[curForm(lv)].name}`;
  function title() {
    mode = 'title'; const dex = Object.keys(loadDex()).length;
    show(`<div class="panel title">
      <h1>검 한 자루</h1><p class="sub">ONE SWORD · 검 한 자루로 세상을 평정하라</p>
      <div class="btns"><button id="bStart" class="big">출정</button>${F.stats.clears > 0 ? '<button id="bEndless" class="big endless">무한 모드</button>' : ''}<button id="bForge">대장간</button><button id="bLab">히든 스킬 실험실</button><button id="bHelp">조작법</button></div>
      <p class="swordline">${esc(swordName(F.lv))} · 검혼 ${F.souls.toLocaleString('ko-KR')}${F.stats.bestEndless ? ` · 무한 모드 최고 ${clock(F.stats.bestEndless)}` : ''}</p>
      <p class="dim">발견한 히든 스킬 ${dex.toLocaleString('ko-KR')} / ${C100_5.toLocaleString('ko-KR')}</p>
      <nav class="other-games" aria-label="다른 게임">
        <a href="./beat/"><b>박자 주먹</b><span>박에 맞춰 싸우는 네온 리듬 격투</span></a>
        <a href="./horde/"><b>천 번 베기</b><span>새벽까지 버티는 잿불 서바이벌</span></a>
      </nav>
      ${document.body.classList.contains('lite') ? '<p class="dim small">이 기기에서는 WebGL2 엔진을 쓸 수 없어 간이 렌더러(Canvas 2D)로 실행 중</p>' : ''}
      <p class="dim small">렌더링: <a href="https://github.com/xikhar/pixelcore" target="_blank" rel="noopener">pixelcore</a> (WebGL2, MIT)</p></div>`, 'dark');
    $('#bStart').onclick = () => { hide(); mode = 'play'; actions.start(); };
    $('#bLab').onclick = () => lab();
    $('#bHelp').onclick = () => help(title);
    $('#bForge').onclick = () => forge(title);
    if ($('#bEndless')) $('#bEndless').onclick = () => { hide(); mode = 'play'; actions.endless(false); };
  }

  // ---- 대장간: 검혼으로 검 강화 ----------------------------------------------------------------------------------
  function forge(back, msg = '') {
    const prevMode = mode; mode = 'forge';
    const lv = F.lv, t = tierOf(lv), fi = curForm(lv), X = FORMS[fi], st = swordStats(lv, F.path, F.dye, F.hidden), max = lv >= MAX_LV, dexN = Object.keys(loadDex()).length;
    const cost = costOf(lv), rate = bonusOf(F), base = rateOf(lv), nf = max || F.hidden ? X : FORMS[formOf(lv + 1, F.path)];
    const c = (n) => '#' + n.toString(16).padStart(6, '0');
    const formCell = (i) => { const Y = FORMS[i], reached = t >= Y.stage, mine = !Y.path || Y.path === F.path;
      return `<div class="tier ${reached && mine ? 'on' : reached ? 'alt' : ''} ${i === fi ? 'cur' : ''}"><canvas data-t="${i}"></canvas><b>+${Y.lv} ${esc(Y.name)}</b><span>${esc(Y.perk)}</span></div>`; };
    show(`<div class="panel forge" style="--sw:${c(X.game.glow || X.game.edge)}">
      <h2>대장간</h2>
      <div class="anvil"><canvas id="fcv"></canvas></div>
      <div class="fname">${esc(swordName(lv))} <small>${esc(X.en)}</small></div>
      <div class="fstat">평타 피해 ×${st.dmg.toFixed(2)} · 사거리 +${st.reach.toFixed(1)} · 판 중에 고른 스킬의 속성이 검에 깃든다</div>
      <div class="paths">${Object.entries(PATHS).map(([k, P]) => `<button class="path ${F.path === k ? 'sel' : ''} ${k}" data-p="${k}"><b>${esc(P.name)}</b></button>`).join('')}</div>
      <div class="tiers">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(formCell).join('')}</div>
      <div class="dyes"><span>검 색</span>${DYES.map((D) => { const open = F.total >= D.need; const sw = D.b != null ? `linear-gradient(90deg,${c(D.d)},${c(D.b)},${c(D.e)})` : `linear-gradient(90deg,${c(X.pal.d)},${c(X.pal.b)},${c(X.pal.e)})`;
        return `<button class="dye ${F.dye === D.key ? 'sel' : ''}" data-d="${D.key}" ${open ? '' : 'disabled'} title="${open ? '' : `검혼을 누적 ${D.need} 모으면 열림`}"><i style="background:${sw}"></i>${esc(D.name)}${open ? '' : `<small>누적 ${D.need}</small>`}</button>`; }).join('')}</div>
      <h3 class="hsh">히든 검 <small>${F.unlocked.length} / ${HIDDEN_SWORDS.length} — 여러 판을 거듭하면 열린다</small></h3>
      <div class="tiers hsw">${HIDDEN_SWORDS.map((H) => { const Y = FORMS[H.form], open = F.unlocked.includes(H.key), [cur, need] = H.prog(F, dexN);
        return `<div class="tier ${open ? 'on' : ''} ${F.hidden === H.key ? 'cur' : ''}"><canvas data-t="${H.form}"></canvas>
          <b>${open ? esc(Y.name) : '???'}</b><span>${open ? esc(Y.perk) : `${esc(H.hint)} — ${Math.min(cur, need).toLocaleString('ko-KR')}/${need.toLocaleString('ko-KR')}${H.extra ? ' · ' + esc(H.extra(F)) : ''}`}</span>
          ${open ? `<button class="heq" data-h="${H.key}">${F.hidden === H.key ? '해제' : '장착'}</button>` : ''}</div>`; }).join('')}</div>
      <div class="fnext">${max ? '최대 강화 — 천하에 하나뿐인 검' : `다음 +${lv + 1}${nf !== X ? ` → <b>${esc(nf.name)}</b>(으)로 모습이 바뀐다` : ''}<br>
        비용 검혼 <b>${cost}</b> · 성공 <b>${Math.round(rate * 100)}%</b>${F.fails ? ` <span class="dim">(기본 ${Math.round(base * 100)}% + 장인의 기운 ${F.fails}회)</span>` : ''}`}</div>
      <div class="fsouls">보유 검혼 <b>${F.souls.toLocaleString('ko-KR')}</b> <span class="dim">(누적 ${F.total.toLocaleString('ko-KR')})</span></div>
      <div id="fres" class="fres">${msg}</div>
      <div class="btns"><button id="bEnh" class="big" ${max || F.souls < cost ? 'disabled' : ''}>강화 (${max ? '최대' : `검혼 ${cost}`})</button><button id="bBack">돌아가기</button></div>
      <p class="dim small">검혼은 적을 쓰러뜨리면 나온다 (보스는 많이). 죽어도 모은 검혼은 남는다. 실패해도 단계는 내려가지 않고, 실패할수록 다음 확률이 오른다.</p></div>`, 'dark');
    paintSword($('#fcv'), fi, 6, F.dye);
    menu.querySelectorAll('.tiers canvas').forEach((cv) => paintSword(cv, +cv.dataset.t, 2, +cv.dataset.t === fi ? F.dye : 'base'));
    menu.querySelectorAll('.heq').forEach((b) => b.onclick = () => { F.hidden = F.hidden === b.dataset.h ? null : b.dataset.h; save(); actions.sound(F.hidden ? 'parry' : 'swing'); again(F.hidden ? `<div class="ok">${esc(FORMS[hiddenSword(F.hidden).form].name)}을(를) 들었다</div>` : ''); });
    const again = (m = '') => { mode = prevMode; forge(back, m); };
    const save = () => { saveForge(F); actions.applySword(); };
    menu.querySelectorAll('.path').forEach((b) => b.onclick = () => { if (F.path === b.dataset.p) return; F.path = b.dataset.p; save(); actions.sound('swing'); again(lv >= 9 ? `<div class="ok">${esc(FORMS[formOf(lv, F.path)].name)}(으)로 다시 벼려졌다</div>` : ''); });
    menu.querySelectorAll('.dye').forEach((b) => b.onclick = () => { F.dye = b.dataset.d; save(); actions.sound('swing'); again(); });
    $('#bBack').onclick = () => { mode = prevMode === 'forge' ? 'title' : prevMode; back(); };
    $('#bEnh').onclick = () => {
      const btn = $('#bEnh'); btn.disabled = true;
      const anvil = menu.querySelector('.anvil'); anvil.classList.add('hammer');
      actions.sound('hit'); setTimeout(() => actions.sound('hit'), 220);
      setTimeout(() => {
        const was = curForm(), res = enhance(F); save();
        let m;
        if (res.ok) {
          const nt = curForm();
          m = nt !== was ? `<div class="ok big">검이 모습을 바꾼다! — ${esc(FORMS[nt].name)}</div><div>${esc(FORMS[nt].perk)}</div>` : `<div class="ok">강화 성공! +${F.lv}</div>`;
          actions.sound(nt !== was ? 'hidden' : 'parry');
        } else { m = `<div class="bad">강화 실패… 장인의 기운이 쌓였다 (다음 ${Math.round(bonusOf(F) * 100)}%)</div>`; actions.sound('hurt'); }
        again(m);
        const a2 = menu.querySelector('.anvil'); a2.classList.add(res.ok ? 'flash' : 'fail');
      }, 650);
    };
  }
  function help(back) {
    show(`<div class="panel help"><h2>조작법</h2>
      <table>
      <tr><td>이동</td><td>WASD / 방향키</td></tr>
      <tr><td>평타</td><td>마우스 왼쪽 / J — 누를수록, 꾹 누르면 끝없이 연타. 마우스 쪽으로 벤다</td></tr>
      <tr><td>패링</td><td>적 머리 위에 <b class="w">흰 별(!)</b>이 뜨는 순간 평타를 <b>새로</b> 누르면 근접 공격을 패링: 적의 공격(연속기 전체)이 끊긴다</td></tr>
      <tr><td>튕겨내기</td><td>날아오는 화살·마탄을 <b>마우스로 정확히 클릭</b>하면 쏜 적에게 되돌려 보낸다. 대신 <b>내 연타가 끊긴다</b> (검막 중에는 저절로 튕겨 내고 연타도 안 끊김)</td></tr>
      <tr><td>조준</td><td>바라보는 방향과 스킬은 <b>마우스</b>를 따른다: 검기·돌진은 마우스 쪽으로, 검우는 마우스 자리에, 천강검·연환섬·비검 사출은 마우스에 가까운 적부터</td></tr>
      <tr><td>보스 그로기</td><td>보스를 3번 패링하면 그로기: 받는 피해 2배</td></tr>
      <tr><td>보스 패턴</td><td>보스마다 고유 기술이 있다. 바닥의 <b>붉은 경고</b>(내려찍기·검선·충격파)는 패링이 안 된다 — 피하거나 대시 무적으로 넘긴다. 체력이 절반이 되면 <b>광폭화</b></td></tr>
      <tr><td>대시</td><td>Space / Shift (잠깐 무적)</td></tr>
      <tr><td>몰려오는 적</td><td>작은 도깨비 떼는 닿기만 해도 아프다 — 베어 넘기거나 대시로 빠져나간다. 정해진 시간을 버티면 보스가 온다</td></tr>
      <tr><td>스킬</td><td>1 ~ 5 — 슬롯은 스테이지를 진행하며 열린다 (1장 중간보스·최종보스, 2장 중간보스·최종보스)</td></tr>
      <tr><td>발동 방식</td><td>스킬마다 다르다: <b>모으기</b> 누르고 있다 놓기 · <b>유지</b> 누르는 동안 · <b>연속</b> 다시 눌러 이어 가기 · <b>표식</b> 찍고 다시 눌러 터뜨리기 · <b>조준</b> 누른 채 거리 정하기 · <b>설치</b> 밟으면 터지는 검인 · <b>사출</b> 다시 눌러 날리기 · <b>반격</b> 막은 만큼 터짐 · <b>연타</b> 창 안에서 마구 누르기 · <b>타이밍</b> 별이 뜰 때 다시 누르기 · <b>낙인</b> 받은 피해를 모아 터뜨리기 · <b>결계</b> 안의 적은 느려지고 나는 세진다</td></tr>
      <tr><td>길</td><td>장마다 방을 지난다. 방을 정리하면 <b>문</b>을 고른다: 검술·검혼·비급·저주(정예 가득, 큰 보상)·시련(처치 목표)·상점·쉼터. <b>시간의 문</b> 시간 안에 최종 보스를 쓰러뜨리면 비급. 장 사이 <b>갈림길</b>에서 다음 땅을 고른다 (위험한 땅은 검혼 +50%)</td></tr>
      <tr><td>땅의 기믹</td><td>청죽림 죽창 · 설령 빙판(미끄러짐) · 황도 화살 함정 · 마왕성 용암 · 폐광 낙석(적도 맞는다) · 독늪 독 웅덩이</td></tr>
      <tr><td>히든 스킬</td><td>R — 스킬 5개가 모이면 그 조합만의 풀스크린 히든 스킬이 열린다. 게이지 100에서 발동. 조합마다 이름·등급(절초·오의·비전·신기·극의)·구결이 있고, 끝나면 <b>여운</b>으로 주 스킬이 한 번 더 (피해 2배)</td></tr>
      <tr><td>일시정지</td><td>Esc</td></tr></table>
      <div class="btns"><button id="bBack">돌아가기</button></div></div>`, 'dark');
    $('#bBack').onclick = back;
  }
  function lab(ids) {
    mode = 'lab';
    ids = ids ?? pick5();
    const h = genHidden(ids);
    show(`<div class="panel lab"><h2>히든 스킬 실험실</h2>
      <p class="dim">무작위 스킬 5개 조합과 그 조합의 히든 스킬. 허수아비로 패링·튕겨내기도 연습할 수 있다.</p>
      <div class="chips">${ids.map((i) => { const s = SKILLS[i]; return `<span class="chip" style="--c:${hex(s.color)}">${esc(s.name)}</span>`; }).join('')}</div>
      ${hiddenCard(h)}
      <div class="btns"><button id="bTry" class="big">실험실 입장</button><button id="bRe">다시 뽑기</button><button id="bBack">돌아가기</button></div></div>`, 'dark');
    $('#bTry').onclick = () => { hide(); mode = 'play'; actions.lab(ids); };
    $('#bRe').onclick = () => lab();
    $('#bBack').onclick = title;
  }
  function pick5() { const s = new Set(); while (s.size < 5) s.add(Math.floor(Math.random() * SKILLS.length)); return [...s]; }
  function hiddenCard(h) {
    const cols = h.elems.map((e) => hex(ELEMS[e].ramp[2]));
    return `<div class="hcard" style="--g:linear-gradient(90deg,${cols.join(',')}${cols.length === 1 ? ',' + cols[0] : ''})">
      <div class="hform">${esc(h.form)} · #${h.code}</div><div class="hname">${esc(h.name)}</div><div class="cdesc">「${esc(h.verse)}」</div>
      <div class="cdesc">${esc(h.blurb)}</div><div class="cdesc">위력 ${h.power} · 레이어 ${h.layers.length}겹</div></div>`;
  }

  function offer(o) {
    mode = 'pick'; pendingCard = null;
    const p = g.player, head = o.slots > p.skills.filter(Boolean).length ? `스킬 슬롯 ${o.slots}/5 해금!` : '보상';
    const cards = o.cards.map(cardHtml).join('') + (o.full ? `<button class="card heal" data-i="heal"><div class="cname">회복</div><div class="ctag">스킬을 바꾸지 않는다</div><div class="cdesc">체력 50% 회복</div></button>` : '');
    show(`<div class="panel pick"><h2>${head}</h2><p class="dim">${o.full ? '하나를 골라 기존 스킬과 바꾸거나, 회복을 고른다' : '하나를 고른다 — 매 판 선택지가 바뀐다'}</p>
      <div class="cards">${cards}</div><div id="replace"></div></div>`);
    menu.querySelectorAll('.card').forEach((b) => b.onclick = () => {
      const i = b.dataset.i;
      if (i === 'heal') { finish('heal'); return; }
      const card = o.cards[+i];
      if (!o.full) { finish(card); return; }
      pendingCard = card;
      menu.querySelectorAll('.card').forEach((x) => x.classList.toggle('sel', x === b));
      const prev = genHidden(p.skills.map((s) => s.id));
      $('#replace').innerHTML = `<p>바꿀 슬롯을 고른다</p><div class="rep">${p.skills.map((s, k) => {
        const ids = p.skills.map((q) => q.id); ids[k] = card.id; const nh = genHidden(ids);
        return `<button class="rslot" data-k="${k}"><b>${k + 1}</b> ${esc(s.name)}<small>→ 히든: ${esc(nh.name)}</small></button>`;
      }).join('')}</div><p class="dim small">지금 히든: ${esc(prev?.name ?? '-')}</p>`;
      menu.querySelectorAll('.rslot').forEach((r) => r.onclick = () => finish(pendingCard, +r.dataset.k));
    });
    actions.sound('offer');
  }
  /** 문·비급·상점·갈림길 고르기 (sim이 choice 이벤트로 부르고 g.pickChoice(i)로 답한다) */
  function choiceUI(d) {
    mode = 'pick';
    const C = { door: '#c8a050', relic: '#f0dc8c', shop: '#8ac0ff', land: '#ff7a7a' }[d.kind] ?? '#888';
    show(`<div class="panel pick"><h2>${esc(d.title)}</h2><p class="dim">${esc(d.sub ?? '')}</p>
      <div class="cards">${d.options.map((o, i) => `<button class="card ${o.disabled ? 'off' : ''}" data-i="${i}" style="--c:${o.key === 'cursed' ? '#c040ff' : o.key === 'leave' ? '#888' : C}${o.disabled ? ';opacity:.45' : ''}">
        <div class="cname">${esc(o.name)}</div><div class="ctag">${esc(o.tag ?? '')}</div><div class="cdesc">${esc(o.desc ?? '')}</div></button>`).join('')}</div></div>`);
    menu.querySelectorAll('.card').forEach((b) => b.onclick = () => { const i = +b.dataset.i; if (d.options[i].disabled) return; hide(); mode = 'play'; actions.sound('offer'); g.pickChoice(i); });
    actions.sound('offer');
  }
  function finish(card, slot) {
    // 스킬을 고른 뒤: 새 스킬 조합에 검이 반응하면 바꿀 검을 고른다 (같은 선택지를 거듭 묻지 않는다)
    if (card && card !== 'heal' && !g.lab) {
      const skills = g.player.skills.slice(); let i = slot ?? skills.findIndex((q, k) => !q && k < g.player.slots); if (i < 0) i = 0; skills[i] = card;
      const opts = actions.swordOptions(skills), sig = opts.map((o) => o.form).join(',');
      if (opts.length && sig !== lastSwordSig) { lastSwordSig = sig; swordPick(opts, () => { hide(); mode = 'play'; g.choose(card, slot); }); return; }
    }
    hide(); mode = 'play'; g.choose(card, slot);
  }
  let lastSwordSig = '';
  function swordPick(opts, done) {
    mode = 'pick';
    const cur = g.sword, CF = FORMS[cur.form];
    const cell = (form, why, i, keep) => { const Y = FORMS[form];
      return `<button class="card swc ${keep ? 'keep' : ''}" data-i="${i}" style="--c:#${(Y.game.glow || Y.game.edge).toString(16).padStart(6, '0')}">
        <canvas data-f="${form}"></canvas><div class="cname">${keep ? '그대로 — ' : ''}${esc(Y.name)}</div><div class="ctag">${esc(why)}</div><div class="cdesc">${esc(Y.perk)}</div></button>`; };
    show(`<div class="panel pick"><h2>검이 반응한다</h2><p class="dim">고른 스킬의 조합에 따라 이번 판의 검을 바꿀 수 있다</p>
      <div class="cards">${cell(cur.form, '지금 든 검', -1, true)}${opts.map((o, i) => cell(o.form, o.why, i)).join('')}</div></div>`);
    menu.querySelectorAll('canvas[data-f]').forEach((cv) => paintSword(cv, +cv.dataset.f, 4, +cv.dataset.f === cur.form ? F.dye : 'base'));
    menu.querySelectorAll('.swc').forEach((b) => b.onclick = () => {
      const i = +b.dataset.i;
      if (i >= 0) { actions.pickSword(opts[i].choice); showBanner(`${FORMS[opts[i].form].name}(으)로 바뀌었다`, opts[i].why); actions.sound('parry'); }
      done();
    });
    void CF;
  }

  function pause() {
    if (mode !== 'play') return false;
    mode = 'pause'; g.paused = true;
    const p = g.player;
    show(`<div class="panel"><h2>일시정지</h2>
      <div class="chips">${p.skills.filter(Boolean).map((s) => `<span class="chip" style="--c:${hex(s.color)}" title="${esc(s.desc + ' ' + s.edesc)}">${esc(s.name)}</span>`).join('') || '<span class="dim">스킬 없음</span>'}</div>
      ${g.hiddenSpec ? hiddenCard(g.hiddenSpec) : '<p class="dim">스킬 5개를 모으면 히든 스킬이 열린다</p>'}
      <div class="btns"><button id="bRes" class="big">계속</button><button id="bForge">대장간</button><button id="bHelp">조작법</button><button id="bQuit">타이틀로</button></div></div>`);
    $('#bForge').onclick = () => { mode = 'pause'; forge(() => { mode = 'play'; pause(); }); };
    $('#bRes').onclick = resume; $('#bHelp').onclick = () => { help(() => { mode = 'play'; pause(); }); mode = 'pause'; };
    $('#bQuit').onclick = () => { g.paused = false; actions.quit(); title(); };
    return true;
  }
  function resume() { hide(); mode = 'play'; g.paused = false; }
  function end(win) {
    mode = 'end'; const p = g.player, E = g.endless;
    const head = E ? '무한 모드 종료' : win ? '천하 평정' : '쓰러졌다';
    const sub = E ? `${clock(E.t)} 버텼다${E.t >= (F.stats.bestEndless ?? 0) - 0.5 ? ' — 최고 기록!' : ` (최고 ${clock(F.stats.bestEndless ?? 0)})`}` : win ? '검 한 자루로 다섯 땅을 모두 평정했다. 그래도 적은 끝없이 몰려온다…' : `${g.depth ?? g.stage}장 · ${esc(STAGES[g.stage - 1].name)}에서`;
    show(`<div class="panel ${win || E ? 'win' : ''}"><h2>${head}</h2>
      <p class="sub">${sub}</p>
      <table class="stats"><tr><td>처치</td><td>${g.kills}</td></tr><tr><td>최대 연타</td><td>${p.maxCombo}</td></tr><tr><td>모은 검혼</td><td>${g.runSouls} <span class="dim">(보유 ${F.souls})</span></td></tr>${E ? `<tr><td>쓰러뜨린 보스</td><td>${E.bosses}</td></tr>` : ''}</table>
      ${g.newHidden?.length ? `<div class="newhs">히든 검 해금: ${g.newHidden.map((k) => `<b>${esc(FORMS[hiddenSword(k).form].name)}</b>`).join(', ')} — 대장간에서 장착</div>` : ''}
      ${g.hiddenSpec ? hiddenCard(g.hiddenSpec) : ''}
      <div class="btns">${win ? '<button id="bEndless" class="big endless">무한 모드로 계속</button>' : ''}<button id="bAgain" class="${win ? '' : 'big'}">${E ? '무한 모드 다시' : '다시 출정'}</button><button id="bForge">대장간</button><button id="bTitle">타이틀로</button></div></div>`, 'dark');
    $('#bAgain').onclick = () => { hide(); mode = 'play'; if (E) actions.endless(false); else actions.start(); };
    if (win) $('#bEndless').onclick = () => { hide(); mode = 'play'; actions.endless(true); };
    $('#bForge').onclick = () => forge(() => end(win));
    $('#bTitle').onclick = () => { actions.quit(); title(); };
  }

  function showBanner(title, sub, boss) {
    banner.innerHTML = `<div class="bt ${boss ? 'boss' : ''}">${esc(title)}</div>${sub ? `<div class="bs">${esc(sub)}</div>` : ''}`;
    banner.className = 'on'; bannerT = 2.2;
  }
  function onEvent(name, d) {
    if (name === 'banner') showBanner(d.title, d.sub, d.boss);
    else if (name === 'hsword') { const Y = FORMS[hiddenSword(d).form]; showBanner(`히든 검 해금 — ${Y.name}`, `대장간에서 장착할 수 있다 · ${Y.perk}`, true); }
    else if (name === 'infuse') { if (!g.lab) showBanner(`검에 ${ELEMS[d.main].name}의 기운이 깃들었다`, `평타에도 ${ELEMS[d.main].kr} 효과 — ${ELEMS[d.main].desc}`); }
    else if (name === 'stage' && (g.depth ?? 1) === 1 && !g.endless) { lastSwordSig = ''; showBanner(`제1장 · ${STAGES[d - 1].name}`, '검 한 자루로 세상을 평정하라'); }
    else if (name === 'stage') showBanner(`제${g.endless ? d : g.depth}장 · ${STAGES[d - 1].name}`, STAGES[d - 1].danger ? '위험한 땅 — 검혼 +50%' : '다음 땅으로');
    else if (name === 'offer') offer(d);
    else if (name === 'choice') choiceUI(d);
    else if (name === 'relic') showBanner(`비급 — ${d.name}`, d.desc);
    else if (name === 'enrage') showBanner(`${d.name || '보스'} — 광폭화`, '패턴이 빨라지고 고유 기술이 잦아진다', true);
    else if (name === 'afterglow') showBanner(`여운 — ${d.sk.name}`, `${d.spec.name}의 끝에서 한 번 더 (피해 2배)`);
    else if (name === 'dead') setTimeout(() => end(false), 900);
    else if (name === 'victory') setTimeout(() => end(true), 600);
    else if (name === 'hiddenUnlocked') {
      const dex = loadDex(), isNew = !dex[d.seed]; dex[d.seed] = d.name; saveDex(dex);
      if (!g.lab) showBanner(`히든 스킬 해금${isNew ? ' (신규 발견)' : ''}`, `${d.name} — ${d.form}`);
    } else if (name === 'hidden') {
      hiddenTitle.innerHTML = `<div class="hf">${esc(d.form)}</div><div class="hn">${esc(d.name)}</div><div class="hbar"></div><div class="hf hv">${esc(d.verse)}</div>`;
      hiddenTitle.style.setProperty('--c1', hex(ELEMS[d.domE].ramp[3]));
      hiddenTitle.style.setProperty('--g', `linear-gradient(90deg,${d.elems.map((e) => hex(ELEMS[e].ramp[3])).join(',')}${d.elems.length === 1 ? ',#ffffff' : ''})`);
      hiddenTitle.className = 'on'; setTimeout(() => { hiddenTitle.className = 'off'; }, d.duration * 1000 - 300);
    }
  }

  // 매 프레임: 체력, 게이지, 슬롯, 보스바
  let last = '';
  function sync(dt) {
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) banner.className = ''; }
    const p = g.player, playing = mode === 'play' || mode === 'pick' || mode === 'pause' || (mode === 'forge' && g.state === 'play');
    document.body.classList.toggle('ingame', playing);
    if (!playing) return;
    $('#hpFill').style.width = `${(p.hp / p.maxHp) * 100}%`;
    $('#hpText').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    const hasH = !!g.hiddenSpec;
    $('#gauge').classList.toggle('ready', hasH && p.gauge >= 100);
    $('#gauge').classList.toggle('locked', !hasH);
    $('#gFill').style.width = `${hasH ? p.gauge : 0}%`;
    $('#gText').textContent = hasH ? (p.gauge >= 100 ? `R · ${g.hiddenSpec.name}` : `히든 ${Math.floor(p.gauge)}%`) : `히든 스킬: 스킬 ${p.skills.filter(Boolean).length}/5`;
    const st = STAGES[g.stage - 1];
    $('#stage').textContent = g.lab ? '히든 스킬 실험실 · Esc 나가기' : g.endless ? `무한 모드 · ${clock(g.endless.t)} · ${st.name}${g.boss && !g.boss.dead ? ' · 보스' : ''}`
      : `제${g.depth}장 ${st.name} · ${g.phase === 'room' ? `${g.room?.type === 'trial' ? `시련 ${g.kills - g.room.kills0}/${g.room.goal} · ` : ''}${Math.ceil(Math.max(0, g.hordeT))}초` : { mid: '중간 보스', boss: '최종 보스', cleared: '정리', intro: '', shop: '상점' }[g.phase] ?? ''}${g.chapter ? ` · 시간의 문 ${g.chapter.timedOk ? clock(Math.max(0, g.chapter.limit - g.chapter.t)) : '닫힘'}` : ''}${g.relics?.size ? ` · 비급 ${g.relics.size}` : ''}`;
    $('#kills').textContent = g.lab ? '' : `+${g.sword.lv} ${FORMS[g.sword.form].name}${g.infuse ? `(${ELEMS[g.infuse.main].name})` : ''} · 검혼 ${F.souls} · 처치 ${g.kills}`;
    for (let i = 0; i < 5; i++) {
      const el = $('#slot' + i), s = p.skills[i], locked = i >= p.slots;
      const key = `${i}:${s?.id}:${locked}`;
      if (el.dataset.k !== key) {
        el.dataset.k = key; el.classList.toggle('locked', locked);
        el.querySelector('.nm').textContent = locked ? '잠김' : s ? s.name : '빈 슬롯';
        el.querySelector('.hw').textContent = s && !locked ? s.how : '';
        el.style.setProperty('--c', s ? hex(s.color) : '#555');
        el.title = s ? `[${s.how}] ${s.howDesc}\n${s.desc} ${s.edesc}` : '';
      }
      el.querySelector('.cd').style.height = s && p.cds[i] > 0 ? `${(p.cds[i] / s.cd) * 100}%` : '0%';
    }
    const b = g.boss && !g.boss.dead ? g.boss : null, bb = $('#boss');
    bb.classList.toggle('on', !!b);
    if (b) { $('#bossName').textContent = b.name + (b.groggy > 0 ? ' · 그로기!' : ''); $('#bossFill').style.width = `${Math.max(0, b.hp / b.maxHp) * 100}%`; }
    void last;
  }
  return { title, pause, resume, onEvent, sync, get mode() { return mode; }, set mode(m) { mode = m; } };
}
