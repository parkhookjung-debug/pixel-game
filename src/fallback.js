// fallback.js — WebGL2(pixelcore 렌더러)를 못 쓰는 브라우저용 예비 렌더러.
// render.js가 쓰는 r.batch / r.fx / r.addLight 호출을 Canvas 2D로 그대로 받아 그린다. 조명 계산과 팔레트 스냅은
// 없지만 게임 규칙·입력·소리·HUD는 같다. 바닥은 pixelcore가 구운 albedo를 그대로 쓴다 (굽기는 CPU라 GL이 필요 없다).
import { createInput, createAudio, STEP } from '../engine/pixelcore.js';

const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
const rgba = (c, a) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** @returns {Promise<any>} pixelcore app과 같은 모양의 작은 객체 */
export async function startFallback({ scene, width: W, height: H, input: inputOpts, audio: audioOpts, mood }) {
  // GL 문맥이 이미 묶였을 수 있으니 캔버스를 새로 만든다
  const old = document.getElementById('view');
  // 간이 렌더러로 영구 전환한 뒤 폐기된 GL 캔버스를 다시 초기화하지 않는다.
  // 실패한 composite가 늦은 context-restored 이벤트에서 재생성되는 것을 막는다.
  const retireGL = (event) => event.stopImmediatePropagation();
  old.addEventListener('webglcontextlost', retireGL, { capture: true });
  old.addEventListener('webglcontextrestored', retireGL, { capture: true });
  const canvas = document.createElement('canvas');
  canvas.id = 'view'; canvas.tabIndex = 0;
  old.replaceWith(canvas);
  document.body.style.background = '#06060c';
  // GL 문맥이 복구·폐기되어도 2D 화면과 바닥의 픽셀은 CPU 버퍼에 남긴다.
  const opaque2d = { alpha: false, willReadFrequently: true };
  const ctx = canvas.getContext('2d', opaque2d);
  // 선명하게: 384×216을 그대로 그려 늘리면 빗금·원·광선의 반투명 가장자리가 4~5배로 커져 뭉개져 보인다.
  // 그래서 캔버스를 '실제 화면 픽셀' 크기로 잡고 게임 좌표에 배율 KS를 곱해 그린다. 스프라이트·바닥은 게임 픽셀 단위로
  // 딱 맞춰(가장 가까운 기기 픽셀로 반올림) 또렷한 도트로, 이펙트(원·광선·빛)는 화면 해상도로 매끈하게 나온다.
  // ?pixel=1 → 정수 배율만 쓴다 (모든 도트가 같은 크기, 남는 곳은 검은 테두리)
  const PIXEL = /[?&]pixel=1/.test(location.search);
  let KS = 1, Q = 1; // Q = 화질 배율: 느린 기기에서는 스스로 낮춘다
  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight, dpr = Q * Math.min(window.devicePixelRatio || 1, 2560 / Math.max(1, Math.min(vw, vh * W / H))); // 너무 큰 화면은 2560px 폭까지만 (느려지지 않게)
    let fit = Math.min(vw / W, vh / H);
    if (PIXEL) fit = Math.max(1, Math.floor(fit * (window.devicePixelRatio || 1))) / (window.devicePixelRatio || 1);
    const cw = Math.round(W * fit), ch = Math.round(H * fit);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); KS = canvas.width / W;
    Object.assign(canvas.style, { position: 'fixed', left: `${Math.floor((vw - cw) / 2)}px`, top: `${Math.floor((vh - ch) / 2)}px`, width: `${cw}px`, height: `${ch}px`, imageRendering: 'pixelated', background: '#06060c' });
  }
  resize(); window.addEventListener('resize', resize);
  /** 게임 좌표 → 가장 가까운 기기 픽셀에 맞춘 게임 좌표 (변환 행렬 KS 아래에서 쓰면 정확히 기기 픽셀 경계) */
  const snap = (v) => Math.round(v * KS) / KS;
  const snapRect = (x, y, w, h) => { const x0 = snap(x), y0 = snap(y); ctx.fillRect(x0, y0, snap(x + w) - x0, snap(y + h) - y0); };

  // 화면 좌표 → 게임 좌표 (object-fit: contain 레터박스)
  const toView = (cx, cy) => {
    const r = canvas.getBoundingClientRect(), s = Math.min(r.width / W, r.height / H);
    const ox = r.left + (r.width - W * s) / 2, oy = r.top + (r.height - H * s) / 2;
    return { x: (cx - ox) / s, y: (cy - oy) / s }; // 엔진 입력은 {x, y}를 기대한다 (배열을 주면 마우스 좌표가 비어 조준·클릭이 안 먹는다)
  };
  const input = createInput(inputOpts);
  input.pointer?.attach(canvas, toView);
  let audio = null;
  try { audio = createAudio({ ...audioOpts, muted: /[?&]mute/.test(location.search) }); } catch { /* 소리 없음 */ }

  // ---- 바닥: 구운 레이어의 albedo → 오프스크린 캔버스, 장면 분위기만큼 어둡게 -------------------------------------
  let floor = null;
  function setLayers(baked) {
    const L = (baked.layers ?? baked)[0];
    const off = document.createElement('canvas'); off.width = L.width; off.height = L.height;
    const o = off.getContext('2d', opaque2d), img = o.createImageData(L.width, L.height), src = L.albedo;
    for (let i = 0; i < L.width * L.height; i++) {
      img.data[i * 4] = Math.min(255, src[i * 4] * 1.15); img.data[i * 4 + 1] = Math.min(255, src[i * 4 + 1] * 1.15);
      img.data[i * 4 + 2] = Math.min(255, src[i * 4 + 2] * 1.15); img.data[i * 4 + 3] = 255;
    }
    o.putImageData(img, 0, 0); floor = off;
  }

  // ---- r.batch: 불투명 도형, 바로 그린다 ---------------------------------------------------------------------------
  let st = {};
  const fill = (c) => { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = hex(c); };
  const batch = {
    style(s) { st = { ...st, ...s }; return batch; },
    rect(x, y, w, h, c) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); if (st.outline != null) { fill(st.outline); snapRect(x - 1, y - 1, w + 2, h + 2); } fill(c); snapRect(x, y, w, h); },
    pixel(x, y, c) { fill(c); snapRect(Math.round(x), Math.round(y), 1, 1); },
    line(x0, y0, x1, y1, w, c) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.strokeStyle = hex(c); ctx.lineWidth = Math.max(1, w); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); },
    circle(x, y, r, c) { if (st.outline != null) { fill(st.outline); ctx.beginPath(); ctx.arc(x, y, r + 1, 0, 7); ctx.fill(); } fill(c); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); },
    ellipse(x, y, rx, ry, rot, c) { if (st.outline != null) { fill(st.outline); ctx.beginPath(); ctx.ellipse(x, y, rx + 1, ry + 1, rot, 0, 7); ctx.fill(); } fill(c); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, 7); ctx.fill(); },
    tri(ax, ay, bx, by, cx, cy, c) { fill(c); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.fill(); },
  };

  // ---- r.fx: 반투명·가산 이펙트. z > 0(배우 뒤, 그림자)은 바로, 나머지는 모아 두었다가 배우 위에 ------------------------------
  let fs = { blend: 'alpha', z: 0 }, queue = [];
  const run = (f) => { if (fs.z > 0) f(); else { const s = fs; queue.push(() => { mode(s); f(); }); } };
  const mode = (s) => { ctx.globalCompositeOperation = s.blend === 'add' ? 'lighter' : 'source-over'; };
  const fx = {
    style(s) { fs = { ...fs, ...s }; if (fs.z > 0) mode(fs); return fx; },
    rect(x, y, w, h, c, a = 1) { run(() => { ctx.globalAlpha = a; ctx.fillStyle = hex(c); snapRect(x, y, w, h); }); },
    pixel(x, y, c, a = 1) { run(() => { ctx.globalAlpha = a; ctx.fillStyle = hex(c); snapRect(x, y, 1, 1); }); },
    line(x0, y0, x1, y1, w, c, a = 1) { run(() => { ctx.globalAlpha = a; ctx.strokeStyle = hex(c); ctx.lineWidth = Math.max(1, w); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }); },
    circle(x, y, r, c, a = 1) { run(() => { ctx.globalAlpha = a; ctx.fillStyle = hex(c); ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, 7); ctx.fill(); }); },
    ellipse(x, y, rx, ry, c, a = 1) { run(() => { ctx.globalAlpha = a; ctx.fillStyle = hex(c); ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, 7); ctx.fill(); }); },
    ring(x, y, r, w, c, a = 1, sq = 1) { run(() => { ctx.globalAlpha = Math.max(0, a); ctx.strokeStyle = hex(c); ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.5, r), Math.max(0.5, r * sq), 0, 0, 7); ctx.stroke(); }); },
    glow(x, y, r, c, a = 1) { if (r <= 0) return; run(() => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(c, a)); g.addColorStop(1, rgba(c, 0)); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }); },
    star(x, y, r, c, a = 1) { run(() => { ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = hex(c); ctx.fillRect(x - r, y - 0.5, r * 2, 1); ctx.fillRect(x - 0.5, y - r, 1, r * 2); ctx.fillRect(x - 1, y - 1, 2, 2); }); },
    band(x0, y0, x1, y1, w0, w1, c, a = 1) { run(() => {
      const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = hex(c); ctx.beginPath();
      ctx.moveTo(x0 + nx * w0 / 2, y0 + ny * w0 / 2); ctx.lineTo(x1 + nx * w1 / 2, y1 + ny * w1 / 2); ctx.lineTo(x1 - nx * w1 / 2, y1 - ny * w1 / 2); ctx.lineTo(x0 - nx * w0 / 2, y0 - ny * w0 / 2); ctx.fill(); }); },
    tri(ax, ay, bx, by, cx, cy, c, a = 1) { run(() => { ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = hex(c); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.fill(); }); },
  };
  // 빛은 은은한 가산 원으로 흉내만
  const toHex = (lin) => { const s = (v) => Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2)); return (s(lin[0]) << 16) | (s(lin[1]) << 8) | s(lin[2]); };
  // 조명: 장면 분위기(어두운 주변광) 위에 빛을 더한 '빛 버퍼'를 만들어 화면에 곱한다 — pixelcore의 2D 조명을 흉내
  let lights = [];
  const lightBuf = document.createElement('canvas'); lightBuf.width = W; lightBuf.height = H;
  const lctx = lightBuf.getContext('2d', opaque2d);
  const r = { batch, fx, addLight(l) { if (lights.length < 48) lights.push(l); } };
  function shadeScene() {
    const m = mood(), amb = (v) => Math.round(255 * Math.min(1, v * 1.25));
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgb(${amb(m[0])},${amb(m[1])},${amb(m[2])})`; lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const c = toHex(l.color), k = Math.min(1, 0.55 * (l.intensity ?? 1)), rad = Math.max(4, (l.radius ?? 64) * 0.9);
      const gr = lctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, rad); gr.addColorStop(0, rgba(c, k)); gr.addColorStop(0.5, rgba(c, k * 0.35)); gr.addColorStop(1, rgba(c, 0));
      lctx.fillStyle = gr; lctx.fillRect(l.x - rad, l.y - rad, rad * 2, rad * 2);
    }
    // 가장자리 어둡게 (비네트)
    lctx.globalCompositeOperation = 'multiply';
    const v = lctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62); v.addColorStop(0, '#fff'); v.addColorStop(1, '#6a6a7a');
    lctx.fillStyle = v; lctx.fillRect(0, 0, W, H);
    // 빛 버퍼는 부드러운 그라데이션이라 늘릴 때 매끈하게 (바닥·스프라이트는 도트 그대로)
    ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true; ctx.drawImage(lightBuf, 0, 0, W, H); ctx.imageSmoothingEnabled = false;
    // 빛이 강한 곳은 살짝 번지게 (블룸 흉내)
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) { if ((l.intensity ?? 1) < 0.8) continue; const c = toHex(l.color), rad = (l.radius ?? 64) * 0.35, gr = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, rad); gr.addColorStop(0, rgba(c, 0.12)); gr.addColorStop(1, rgba(c, 0)); ctx.fillStyle = gr; ctx.fillRect(l.x - rad, l.y - rad, rad * 2, rad * 2); }
  }

  // ---- 화면 위 글자 (ASCII 비트맵 폰트 대신 canvas 글꼴) -------------------------------------------------------------
  const ui = {
    text(t, x, y, c, size = 8, align = 'center') { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.font = `bold ${size}px monospace`; ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.lineWidth = 2; ctx.strokeStyle = '#06060c'; ctx.strokeText(t, x, y); ctx.fillStyle = hex(c); ctx.fillText(t, x, y); },
  };

  const app = {
    width: W, height: H, input, audio, fallback: true,
    renderer: { setEnvironment() {}, preloadPalette() {} },
    setLayers,
  };
  scene.enter?.(app);

  // ---- 1/60초 고정 틱 루프 ---------------------------------------------------------------------------------------
  let last = performance.now(), acc = 0;
  let perfT = 0, perfN = 0;
  function frame(now) {
    const dtMs = now - last;
    acc += Math.min(250, dtMs); last = now;
    // 2초마다 평균 프레임 시간을 보고, 느리면(40fps 아래) 화질 배율을 한 단계 낮춘다 (최소 게임 픽셀 2배)
    if (!document.hidden && dtMs < 250) { perfT += dtMs; perfN++; }
    if (perfT > 2000) { if (perfT / perfN > 25 && KS > 2.2) { Q *= 0.75; resize(); } perfT = 0; perfN = 0; }
    let n = 0;
    while (acc >= STEP * 1000 && n < 5) { input.update(); scene.update(STEP, app); acc -= STEP * 1000; n++; }
    if (acc >= STEP * 1000) acc %= STEP * 1000;
    const cam = scene.camera ?? { shakeX: 0, shakeY: 0 };
    ctx.setTransform(KS, 0, 0, KS, Math.round((cam.shakeX || 0) * KS), Math.round((cam.shakeY || 0) * KS)); ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = '#06060c'; ctx.fillRect(-8, -8, W + 16, H + 16);
    if (floor) ctx.drawImage(floor, 0, 0, W, H);
    queue = []; st = {}; fs = { blend: 'alpha', z: 0 };
    lights = [];
    scene.render?.(r, 0, app);
    shadeScene();
    for (const f of queue) f();
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    scene.drawUi2d?.(ui, app);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  canvas.focus();
  return app;
}
