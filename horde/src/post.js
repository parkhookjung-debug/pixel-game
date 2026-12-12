// 천 번 베기 — WebGL 후처리. render.js가 480x270에 그린 장면을 받아 화면 해상도로 마무리한다.
//  1) 번짐: 빛나는 층 + 밝은 곳을 13탭으로 4단 줄이고 텐트 필터로 다시 키우며 더한다
//     (Jimenez "Next Generation Post Processing in Call of Duty" 방식, pmndrs/postprocessing·Unity URP와 같은 계열)
//  2) 색 보정: 어두운 곳은 푸른 보라, 밝은 곳은 따뜻하게(스플릿 토닝) + 부드러운 S 곡선 + 채도 + 비네트
//  3) 확대: 샤프 바이리니어(libretro sharp-bilinear) — 화면 크기가 정수 배가 아니어도 도트가 고르게, 가장자리만 살짝 섞는다
//  4) 맞으면 색수차, 도트 단위 필름 그레인, 선택: CRT(주사선·섀도 마스크·화면 굴곡, crt-lottes에서 착안해 새로 씀)
// WebGL이 없거나 셰이더가 안 되면 null을 돌려주고 render.js는 예전 Canvas 2D 경로로 그린다.

const VS = `attribute vec2 a; varying vec2 v; void main(){ v = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }`;

// 13탭 줄이기 (첫 단은 빛나는 층 + 문턱 넘은 밝은 곳)
const FS_DOWN = `precision mediump float; varying vec2 v;
uniform sampler2D t; uniform sampler2D e; uniform vec2 px; uniform float first; uniform float thr;
vec3 src(vec2 u){
  vec3 c = texture2D(t, u).rgb;
  if (first > 0.5) {
    float l = max(c.r, max(c.g, c.b));
    float k = clamp((l - thr) / (1.0 - thr), 0.0, 1.0);
    vec3 em = texture2D(e, u).rgb;
    float le = max(em.r, max(em.g, em.b));
    c = c * k * k * 0.4 + em * smoothstep(0.3, 0.8, le) * 0.6;
  }
  return c;
}
void main(){
  vec3 a = src(v + px * vec2(-2.0, -2.0)), b = src(v + px * vec2(0.0, -2.0)), c = src(v + px * vec2(2.0, -2.0));
  vec3 d = src(v + px * vec2(-1.0, -1.0)), f = src(v + px * vec2(1.0, -1.0));
  vec3 g = src(v + px * vec2(-2.0, 0.0)), h = src(v), i = src(v + px * vec2(2.0, 0.0));
  vec3 j = src(v + px * vec2(-1.0, 1.0)), k = src(v + px * vec2(1.0, 1.0));
  vec3 l = src(v + px * vec2(-2.0, 2.0)), m = src(v + px * vec2(0.0, 2.0)), n = src(v + px * vec2(2.0, 2.0));
  vec3 o = (d + f + j + k) * 0.125 + h * 0.125 + (a + b + g + h) * 0.03125 + (b + c + h + i) * 0.03125 + (g + h + l + m) * 0.03125 + (h + i + m + n) * 0.03125;
  gl_FragColor = vec4(o, 1.0);
}`;

// 텐트 필터로 키우며 더하기 (블렌드 ONE, ONE)
const FS_UP = `precision mediump float; varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float k;
void main(){
  vec3 s = texture2D(t, v + px * vec2(-1.0, -1.0)).rgb + texture2D(t, v + px * vec2(1.0, -1.0)).rgb
         + texture2D(t, v + px * vec2(-1.0, 1.0)).rgb + texture2D(t, v + px * vec2(1.0, 1.0)).rgb
         + 2.0 * (texture2D(t, v + px * vec2(0.0, -1.0)).rgb + texture2D(t, v + px * vec2(0.0, 1.0)).rgb
                + texture2D(t, v + px * vec2(-1.0, 0.0)).rgb + texture2D(t, v + px * vec2(1.0, 0.0)).rgb)
         + 4.0 * texture2D(t, v).rgb;
  gl_FragColor = vec4(s / 16.0 * k, 1.0);
}`;

const FS_FINAL = `precision mediump float; varying vec2 v;
uniform sampler2D world; uniform sampler2D bloom; uniform sampler2D ui;
uniform vec2 res; uniform vec2 outRes; uniform float time; uniform float hurt; uniform float crt; uniform float bloomK;
vec2 sharp(vec2 u){
  vec2 tx = u * res, i = floor(tx), f = tx - i - 0.5, sc = max(outRes / res, vec2(1.0));
  vec2 reg = 0.5 - 0.5 / sc;
  f = (f - clamp(f, -reg, reg)) * sc + 0.5;
  return (i + f) / res;
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 u = v;
  if (crt > 0.5) {
    vec2 c = u * 2.0 - 1.0;
    c *= 1.0 + c.yx * c.yx * vec2(0.025, 0.035);
    u = c * 0.5 + 0.5;
    if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  }
  vec2 d = u - 0.5;
  float ca = (0.35 + hurt * 3.0 + crt * 0.5) / res.x * dot(d, d) * 4.0;
  vec3 col;
  col.r = texture2D(world, sharp(u + d * ca)).r;
  col.g = texture2D(world, sharp(u)).g;
  col.b = texture2D(world, sharp(u - d * ca)).b;
  col += texture2D(bloom, u).rgb * bloomK;

  // 색 보정
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col += vec3(0.010, 0.004, 0.040) * (1.0 - l) * (1.0 - l);   // 그늘: 푸른 보라
  col *= mix(vec3(1.0), vec3(1.07, 1.01, 0.92), smoothstep(0.35, 0.9, l)); // 빛: 따뜻하게
  col = mix(vec3(l), col, 1.14);                                // 채도
  col = clamp(col, 0.0, 1.0);
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);          // 부드러운 S 곡선
  float vg = smoothstep(0.95, 0.3, length(d * vec2(1.0, 0.82)) * 1.15);
  col *= mix(0.42, 1.0, vg);
  vec2 cell = floor(u * res);
  col += (hash(cell + fract(time * 7.13) * 91.7) - 0.5) * 0.03 * (1.0 - l);

  // 글자·막대(보정 안 함)
  vec4 o = texture2D(ui, sharp(u));
  col = col * (1.0 - o.a) + o.rgb;

  if (crt > 0.5) {
    float y = fract(u.y * res.y) - 0.5;
    float scan = exp(-y * y * 9.0);
    col *= mix(0.62, 1.18, scan);
    float m = mod(floor(gl_FragCoord.x), 3.0);
    vec3 mask = m < 1.0 ? vec3(1.12, 0.92, 0.92) : m < 2.0 ? vec3(0.92, 1.12, 0.92) : vec3(0.92, 0.92, 1.12);
    if (outRes.x / res.x >= 2.5) col *= mask;
    col *= 1.06;
    float e = smoothstep(0.0, 0.02, min(min(u.x, 1.0 - u.x), min(u.y, 1.0 - u.y)));
    col *= e;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

function build(gl, W, H) {
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('[pp] shader: ' + gl.getShaderInfoLog(s));
    return s;
  };
  const prog = (fs) => {
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('[pp] link: ' + gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  };
  const P = { down: prog(FS_DOWN), up: prog(FS_UP), fin: prog(FS_FINAL) };
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (w, h) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
    if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  };
  const T = { world: tex(), emi: tex(), ui: tex() };
  const mips = [];
  for (let i = 1, w = W, h = H; i <= 4; i++) {
    w = Math.max(1, Math.ceil(w / 2)); h = Math.max(1, Math.ceil(h / 2));
    const t = tex(w, h), fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('[pp] framebuffer');
    mips.push({ t, fb, w, h });
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { P, T, mips };
}

export function makePost(view, W, H) {
  if (view.__post !== undefined) return view.__post;
  const Q = new URLSearchParams(location.search);
  if (Q.get('fx') === '0' || view.__ctx2d) return (view.__post = null);
  // 먼저 버리는 캔버스에서 시험한다. 실패해도 진짜 화면은 2D로 쓸 수 있게.
  try {
    const probe = document.createElement('canvas'); probe.width = 4; probe.height = 4;
    const tg = probe.getContext('webgl', { antialias: false });
    if (!tg) throw new Error('[pp] no webgl');
    build(tg, W, H);
    if (tg.getError() !== tg.NO_ERROR) throw new Error('[pp] gl error');
    tg.getExtension('WEBGL_lose_context')?.loseContext();
  } catch (err) { console.warn(String(err.message || err)); return (view.__post = null); }

  const gl = view.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
  if (!gl) return (view.__post = null);
  let R;
  try { R = build(gl, W, H); } catch (err) { console.warn(String(err.message || err)); return (view.__post = null); }
  const { P, T, mips } = R;
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); // 빛나는 층·덮개는 투명 → 알파를 곱해 둔다
  gl.disable(gl.DEPTH_TEST);
  let lost = false;
  view.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });

  const store = (() => { try { return localStorage; } catch { return null; } })();
  const self = {
    crt: Q.has('crt') ? Q.get('crt') !== '0' : store?.getItem('horde.crt') === '1',
    toggleCrt() { self.crt = !self.crt; store?.setItem('horde.crt', self.crt ? '1' : '0'); return self.crt; },
    draw(world, emi, ui, o) {
      if (lost) return;
      // 화면 실제 픽셀에 맞춘다(정수 배가 아니어도 샤프 바이리니어가 고르게 펴 준다)
      const dpr = window.devicePixelRatio || 1, cw = Math.round((view.clientWidth || W) * dpr), ch = Math.round((view.clientHeight || H) * dpr);
      if (cw > 0 && (view.width !== cw || view.height !== ch)) { view.width = cw; view.height = ch; }
      const up = (t, c) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); };
      up(T.world, world); up(T.emi, emi); up(T.ui, ui);
      gl.disable(gl.BLEND);
      // 줄이기
      gl.useProgram(P.down.p); gl.uniform1i(P.down.u.t, 0); gl.uniform1i(P.down.u.e, 1); gl.uniform1f(P.down.u.thr, 0.72);
      let srcT = T.world, sw = W, shh = H;
      for (let i = 0; i < mips.length; i++) {
        const m = mips[i];
        gl.bindFramebuffer(gl.FRAMEBUFFER, m.fb); gl.viewport(0, 0, m.w, m.h);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, srcT);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.emi);
        gl.uniform1f(P.down.u.first, i === 0 ? 1 : 0); gl.uniform2f(P.down.u.px, 1 / sw, 1 / shh);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        srcT = m.t; sw = m.w; shh = m.h;
      }
      // 키우며 더하기
      gl.useProgram(P.up.p); gl.uniform1i(P.up.u.t, 0); gl.activeTexture(gl.TEXTURE0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = mips.length - 1; i > 0; i--) {
        const s = mips[i], d = mips[i - 1];
        gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.viewport(0, 0, d.w, d.h);
        gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform2f(P.up.u.px, 1 / s.w, 1 / s.h); gl.uniform1f(P.up.u.k, 0.8);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.BLEND);
      // 마무리
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, view.width, view.height);
      const F = P.fin; gl.useProgram(F.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.world); gl.uniform1i(F.u.world, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mips[0].t); gl.uniform1i(F.u.bloom, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, T.ui); gl.uniform1i(F.u.ui, 2);
      gl.uniform2f(F.u.res, W, H); gl.uniform2f(F.u.outRes, view.width, view.height);
      gl.uniform1f(F.u.time, o.t); gl.uniform1f(F.u.hurt, o.hurt || 0); gl.uniform1f(F.u.crt, self.crt ? 1 : 0); gl.uniform1f(F.u.bloomK, 0.42);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
  window.__pp = { on: true };
  return (view.__post = self);
}
