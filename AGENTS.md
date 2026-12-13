# AGENTS.md — 이 저장소에서 일하는 AI 에이전트 안내

"검 한 자루"는 pixelcore(WebGL2 픽셀 엔진, `engine/`) 위에 만든 탑다운 검 액션 게임이다. 기획은 `DESIGN.md`, 실행·구조는 `README.md`.
화면 글자(HUD·메뉴·카드)는 전부 한국어이고, 사용자와도 한국어로 이야기한다.

## 역할 나누기

두 에이전트가 같은 저장소를 나눠 맡는다. **자기 범위 밖의 파일은 고치지 말고**, 필요하면 사용자에게 요청을 남긴다.

| 담당 | 누가 | 파일 |
|---|---|---|
| **디자인** (그래픽·연출·UI 모양) | Codex | `src/sprites.js` 캐릭터 도트 · `src/render.js` 그리기 · `src/skillfx.js` 스킬 이펙트 · `src/pfx.js` 파티클 · `src/fallback.js` 간이 렌더러 · `index.html`의 CSS · `src/forge.js`의 `swordPixels`/`paintSword`와 각 검의 `pal`·모양 값 · `src/hud.js`의 마크업 모양 |
| **게임성** (규칙·밸런스·진행) | Claude | `src/sim.js` 전투·스테이지 · `src/data.js` 스킬·히든 스킬 수치 · `src/gamefx.js` 새 규칙의 최소 그림(보스 위험 지대·낙인·결계 — 다듬기는 Codex 환영, 판정 값은 그대로) · `src/forge.js`의 강화 확률·비용·검 능력치(`game`, `swordStats`) · `src/main.js` 입력·흐름 · `tools/test-*.mjs` · `DESIGN.md` 규칙 |

겹치는 곳의 약속:

- **render.js / skillfx.js는 sim의 상태를 읽기만 한다.** sim이 만드는 이름은 그대로 둔다: `g.fx`의 `kind`(`pillar`·`spin`·`zone`·`beam`·`marks`·`seal`·`orbit`·`shock`·`implode`·`siphon`·`click`·`hz`·`brand`·`ward`·`etag`·`link`·`tether`·`arena`·`bog` …), 투사체 `b.kind`(`crescent`·`spear`·`shard`·`tornado`·`glob`·`dorb`·`scythe`·`flyblade`·`swave`·`arrow`·`orb`), 필드(`elem`, `style`, `t`, `life`, `hitAt`, `rad` …), 플레이어 표시 상태(`p.charging`, `p.aiming`). 새 그림이 새 데이터가 필요하면 게임성 쪽에 요청한다.
- 판정 크기(적 `r`, 스킬 `rad`, 사거리)는 게임성 쪽 값이다. 그림을 키우더라도 판정 숫자는 바꾸지 않는다.
- `hud.js`의 문구·버튼 동작은 게임성, 생김새(클래스·CSS·배치)는 디자인.

## 디자인 쪽에 남긴 요청

- 새 잡몹 6종(`bomber` 폭탄귀 · `shield` 방패병 · `shaman` 무당 · `nest` 독 둥지 · `bloater` 부풀이 · `stalker` 추격귀)은 지금
  `ETYPES.look`으로 있는 그림(swarm/brute/caster/dummy)을 빌리고 `tint` 속성 색으로 물들어 있다. 전용 도트가 생기면 `SPRITES`에
  같은 이름으로 넣고 sim의 `look`을 빼 달라고 게임성 쪽에 알리면 된다. 판정 크기 `r`은 그대로.
- 갈림길 땅 **폐광(6)·독늪(7)** 은 `STAGES[].look`으로 변방 마을·청죽림의 바닥 그림을 빌린다 (`main.js` `lookOf`). 전용 바닥·날씨를
  만들면 `bakeStage`/`envFor`/`ambFor`/`weather`가 6·7을 받게 하고 `look`을 빼면 된다.
- 문·비급·상점·갈림길 고르기 화면은 `hud.js` `choiceUI`(스킬 카드와 같은 `.card` 모양)를 쓴다. 문마다 그림(스컬처럼 문에 보상 상징)을 넣어 주면 좋다.

## 두 번째 게임: 박자 주먹 (`beat/`)

엔진 없이 Canvas 2D로 그린다(384x216, 정수 배율). 같은 역할 나누기: 게임성 = `beat/src/data.js` `sim.js` `music.js`의 곡 구조·판정 `main.js` `tools/test-beat.mjs`,
디자인 = `beat/src/art.js` 캐릭터 도트(`CHARS`·`POSES`) `render.js` 무대·HUD, `beat/index.html` CSS. render는 sim을 읽기만 한다.
판정 창(`WIN`)·판정 자리(`strike.x/y/w/h/r`)는 게임성 값. 화면 확인은 `beat/?mute=1&auto=1`(봇이 정박으로 플레이).

## 세 번째 게임: 천 번 베기 (`horde/`)

엔진 없이 Canvas 2D(480x270, 화면 채움). 같은 역할 나누기: 게임성 = `horde/src/data.js` `sim.js` `main.js` `tools/test-horde.mjs` `horde/DESIGN.md`,
디자인 = `horde/src/art.js` 도트·아이콘 `render.js` 빛·파티클·이펙트 `audio.js` 소리, `horde/index.html` CSS. render는 sim을 읽기만 한다(`g.fx`의 `k`: `slash`·`nova`·`bolt`·`scorch`·`boom`·`mark`·`line`·`wave`·`flash`, 투사체 `k`: `knife`·`crescent`·`scythe`).
판정 크기(`ENEMIES.r`, 무기 `range`·`area`)는 게임성 값. 화면 확인은 `horde/?auto=1&mute=1&ff=300`(봇이 5분까지 빨리 감은 뒤 플레이).
후처리 `horde/src/post.js`(WebGL: 번짐·색 보정·샤프 바이리니어·CRT)는 디자인 쪽. WebGL이 안 되면 Canvas 2D로 자동 전환되니 그림을 바꾸면 기본과 `?fx=0` 두 경로를 다 본다.

## 네 번째 게임: 합(合) (`murim/`)

엔진 없이 Canvas 2D(지도 240x135, 결투 120x68 카메라 + DOM UI 480x270). 같은 역할 나누기: 게임성 = `murim/src/data.js` `sim.js` `main.js`의 흐름·문구 `tools/test-murim.mjs` `murim/DESIGN.md`,
디자인 = `murim/src/art.js` 무사 도트(`HEADS`·`TORSO`·`LEGS`·`LOOKS`) `render.js` 배경·자세(`POSE`)·연출 `audio.js`, `murim/index.html` CSS. render는 sim을 읽기만 한다(한 합 결과 `res.fx`: `clash`·`hitX`·`hitY`·`block`·`counter`·`whiff`·`evade`·`scatter`·`stare`·`ult`·`open`·`qiX`·`qiY`, `res.ra/rb.taken`).
화면 확인은 `murim/?mute=1&auto=1&fast=1`(봇이 강호행을 끝까지).

## 꼭 지킬 것

- **색은 팔레트 안에서.** pixelcore는 최종 화면을 팔레트로 스냅한다. 새 색은 `src/render.js`의 `RAMP`에 램프로 넣는다.
- **매 프레임 빛은 `gi: 0`.** GI에 먹이는 빛을 매 프레임 움직이면 저사양 GPU에서 렌더링이 멈춘다.
- **사용자 기기는 WebGL 합성 셰이더가 안 돈다** → `src/fallback.js`(Canvas 2D, 화면 해상도로 그림)가 자동으로 대신한다. 그림을 바꾸면 **두 경로 모두** 확인한다: `?lite=1`(간이)과 기본(WebGL). fx에서 쓸 수 있는 도형은 fallback이 구현한 것만: `rect` `pixel` `line` `circle` `ellipse` `ring(…, squash)` `glow` `star` `band` `tri`.
- pixelcore 비트맵 글꼴은 ASCII만 된다. 한국어 글자는 DOM(`hud.js`)으로.
- 스프라이트는 글자 지도(한 글자 = 한 픽셀). 외곽선과 명암은 `build()`가 자동으로 넣는다.

## 확인

```
node tools/test-data.mjs     # 스킬 140개·히든 생성기
node tools/test-skills.mjs   # 스킬 140개를 발동 방식대로 눌러 오류·적중
node tools/test-boss.mjs     # 보스 10명 고유 기술·광폭화
node tools/test-mobs.mjs     # 새 잡몹·정예·사건·보스 기믹
node tools/test-stages.mjs   # 장의 길·문·상점·갈림길·비급
node tools/test-aim.mjs      # 마우스 조준·클릭 튕겨내기
node tools/test-sim.mjs 6    # 봇이 한 판 끝까지 (victory가 나와야 한다)
node tools/test-beat.mjs     # 박자 주먹: 세 무대 클리어·받아치기·MISS
node tools/test-horde.mjs    # 천 번 베기: 봇이 10분 버티고 여왕을 베는지(세 캐릭터), 가만히 있으면 쓰러지는지
```

화면 확인은 Playwright(Chromium)로 `index.html?lite=1&mute=1`과 `?mute=1`을 띄워 스크린샷. 브라우저 콘솔 오류 0개.
`window.__game`으로 게임 상태에 접근할 수 있다.

## 배포 (GitHub Pages)

작업 전에 `git pull --rebase`로 상대의 변경을 받는다. 커밋은 작게, 자기 범위 파일만.

```
node tools/bump.mjs                 # import에 ?v= 붙여 캐시 무효화 (Pages는 10분 캐시)
git add -A && git commit -m "…"     # 메시지는 한국어로 무엇이 바뀌었는지
git push origin main && git push origin main:gh-pages
```

플레이 주소: https://parkhookjung-debug.github.io/pixel-game/ (`?lite=1` 간이 렌더러 강제, `?mute=1` 소리 끔, `?pixel=1` 정수 배율)
