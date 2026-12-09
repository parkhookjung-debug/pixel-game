// 박자 주먹 — 곡을 그 자리에서 만들어 WebAudio로 정확한 시각에 예약한다.
// 화면·판정은 같은 시계(ctx.currentTime)를 읽으므로 박이 어긋나지 않는다.

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// 무대마다 곡: 조·진행·멜로디 동기를 seed로 만든다
export function makeSong(stage, bpm) {
  const r = rng(101 + stage * 37);
  const defs = [
    { root: 45, scale: MINOR, prog: [0, 5, 2, 6] },   // A단조 i VI III VII
    { root: 43, scale: DORIAN, prog: [0, 3, 6, 4] },  // G도리안
    { root: 40, scale: MINOR, prog: [0, 5, 3, 4] },   // E단조
  ];
  const d = defs[stage % defs.length];
  const deg = (dg, oct = 0) => d.root + 12 * oct + d.scale[((dg % 7) + 7) % 7] + 12 * Math.floor(dg / 7);
  // 2마디 멜로디 동기 (8분음표 16칸), 쉼표 포함
  const motif = [];
  for (let i = 0; i < 16; i++) {
    const strong = i % 4 === 0;
    motif.push(r() < (strong ? 0.85 : 0.5) ? [0, 2, 4, 4, 7, 6, 2, 1][Math.floor(r() * 8)] : null);
  }
  return { stage, bpm, d, deg, motif, kickExtra: stage >= 2, swing: stage === 1 ? 0.04 : 0 };
}

export class Music {
  constructor() {
    this.ctx = null; this.song = null; this.t0 = 0; this.step = 0; this.timer = 0; this.tier = 0; this.muted = false; this.vol = 0.8;
  }
  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = (this.ctx = new AC({ latencyHint: 'interactive' }));
    this.out = ctx.createGain(); this.out.gain.value = this.muted ? 0 : this.vol;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.out.connect(comp).connect(ctx.destination);
    this.bus = ctx.createGain(); this.bus.connect(this.out);
    // 필터: 그루브가 오를수록 열린다
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 1800; this.lp.connect(this.bus);
    const len = ctx.sampleRate; const buf = ctx.createBuffer(1, len, ctx.sampleRate); const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    this.noise = buf;
    return ctx;
  }
  setMuted(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : this.vol; }
  // 화면·입력이 쓰는 지연 보정 (출력 지연)
  latency() { const c = this.ctx; return c ? (c.outputLatency || 0) + (c.baseLatency || 0) : 0; }
  // 곡 시간: 0 = 첫 박
  now() { return this.ctx ? this.ctx.currentTime - this.t0 : 0; }
  start(song, delay = 0.2) {
    const ctx = this.ensure();
    this.stop();
    this.song = song; this.B = 60 / song.bpm; this.t0 = ctx.currentTime + delay; this.step = 0;
    this.timer = setInterval(() => this.pump(), 25);
    this.pump();
  }
  stop() { clearInterval(this.timer); this.timer = 0; }
  setTier(n) {
    if (n === this.tier) return; this.tier = n;
    if (this.lp) this.lp.frequency.setTargetAtTime([1600, 3200, 6000, 12000][n], this.ctx.currentTime, 0.2);
  }
  pump() {
    const ctx = this.ctx, s16 = this.B / 4;
    while (this.t0 + this.step * s16 < ctx.currentTime + 0.14) {
      const t = this.t0 + this.step * s16;
      if (t >= ctx.currentTime - 0.01) this.play16(this.step, t);
      this.step++;
    }
  }
  play16(s, t) {
    const S = this.song, B = this.B, i = s % 16, bar = Math.floor(s / 16), tier = this.tier;
    if (S.swing && i % 2 === 1) t += S.swing * B;
    if (bar === 0) { // 카운트: 스틱 네 번
      if (i % 4 === 0) this.tick(t, i === 0 ? 1800 : 1300);
      return;
    }
    const chord = S.d.prog[(bar - 1) % 4];
    // 드럼
    if (i % 4 === 0) this.kick(t);
    if (S.kickExtra && (i === 14 || i === 7) && bar % 2) this.kick(t, 0.6);
    if (i === 4 || i === 12) this.snare(t);
    if (i % 4 === 2) this.hat(t, 0.16, 0.22);
    if (tier >= 1 && i % 2 === 1) this.hat(t, 0.035, 0.1);
    if (tier >= 3 && i % 4 === 0) this.clap(t);
    if (tier >= 2 && i === 15 && bar % 4 === 3) this.snare(t, 0.5);
    // 베이스: 디스코식 옥타브 왕복 8분
    if (i % 2 === 0) {
      const n = S.deg(chord) + (i % 4 === 2 ? 12 : 0);
      this.bass(t, midi(n), B * 0.4);
    }
    // 아르페지오
    if (tier >= 1) {
      const arp = [0, 2, 4, 7, 4, 2, 0, 4][i % 8];
      this.pluck(t, midi(S.deg(chord + arp, 2)), 0.05, 'square', 0.12);
    }
    // 멜로디
    if (tier >= 2 && i % 2 === 0) {
      const m = S.motif[((bar - 1) % 2) * 8 + i / 2];
      if (m !== null && m !== undefined) this.pluck(t, midi(S.deg(chord + m, tier >= 3 ? 3 : 2)), 0.09, 'sawtooth', B * 0.45);
    }
    // 패드: 마디 첫 박
    if (i === 0 && tier >= 1) for (const k of [0, 2, 4]) this.pad(t, midi(S.deg(chord + k, 1)), B * 4);
  }
  // ── 악기 ──
  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  kick(t, v = 1) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    this.env(g, t, 0.002, 0.9 * v, 0.26); o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.3);
  }
  noiseHit(t, type, freq, q, peak, dec, dest = this.bus) {
    const c = this.ctx, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    this.env(g, t, 0.001, peak, dec); n.connect(f).connect(g).connect(dest); n.start(t, Math.random() * 0.5); n.stop(t + dec + 0.05);
  }
  snare(t, v = 1) {
    this.noiseHit(t, 'bandpass', 1900, 0.8, 0.5 * v, 0.16);
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = 190;
    this.env(g, t, 0.001, 0.3 * v, 0.08); o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.12);
  }
  hat(t, dec, v) { this.noiseHit(t, 'highpass', 7500, 0.7, v, dec); }
  clap(t) { for (const d of [0, 0.012, 0.024]) this.noiseHit(t + d, 'bandpass', 1300, 1.5, 0.28, 0.06); }
  tick(t, f) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = f; this.env(g, t, 0.001, 0.2, 0.05); o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.08); }
  bass(t, f, len) {
    const c = this.ctx, o = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; fl.type = 'lowpass'; fl.Q.value = 6;
    fl.frequency.setValueAtTime(1400, t); fl.frequency.exponentialRampToValueAtTime(220, t + len);
    this.env(g, t, 0.004, 0.32, len); o.connect(fl).connect(g).connect(this.bus); o.start(t); o.stop(t + len + 0.05);
  }
  pluck(t, f, v, type, len, dest = this.lp) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f; this.env(g, t, 0.003, v, len); o.connect(g).connect(dest); o.start(t); o.stop(t + len + 0.05);
  }
  pad(t, f, len) {
    const c = this.ctx;
    for (const det of [-6, 6]) {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.025, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(this.lp); o.start(t); o.stop(t + len + 0.05);
    }
  }
  // ── 효과음: 박에 맞은 타격은 지금 화음의 음으로 울린다 ──
  chordNote(songT, k) {
    const S = this.song, bar = Math.floor(songT / (this.B * 4));
    const chord = S.d.prog[((bar - 1) % 4 + 4) % 4];
    return midi(S.deg(chord + k, 2));
  }
  sfx(kind, o = {}) {
    const c = this.ctx; if (!c || !this.song) return;
    const t = c.currentTime + 0.005, songT = this.now();
    if (kind === 'hit') {
      const k = { PERFECT: 4, GREAT: 2, GOOD: 0 }[o.gr] ?? 0;
      this.pluck(t, this.chordNote(songT, k + (o.k === 'K' ? 0 : 7)), o.gr === 'PERFECT' ? 0.22 : 0.15, 'square', 0.12, this.out);
      this.noiseHit(t, 'bandpass', o.k === 'K' ? 600 : 1100, 1, 0.5, 0.07, this.out);
      if (o.combo) this.pluck(t + 0.04, this.chordNote(songT, 7 + 7), 0.15, 'sawtooth', 0.25, this.out);
    } else if (kind === 'whiff') this.noiseHit(t, 'highpass', 3000, 0.5, 0.12, 0.06, this.out);
    else if (kind === 'miss') { const o2 = c.createOscillator(), g = c.createGain(); o2.type = 'sawtooth'; o2.frequency.setValueAtTime(140, t); o2.frequency.linearRampToValueAtTime(90, t + 0.15); this.env(g, t, 0.003, 0.18, 0.15); o2.connect(g).connect(this.out); o2.start(t); o2.stop(t + 0.2); }
    else if (kind === 'parry') { for (const [k, d] of [[0, 0], [4, 0.03], [7, 0.06]]) this.pluck(t + d, this.chordNote(songT, k + 7), 0.16, 'triangle', 0.35, this.out); }
    else if (kind === 'hurt') { this.noiseHit(t, 'lowpass', 500, 1, 0.7, 0.2, this.out); }
    else if (kind === 'ko') { this.noiseHit(t, 'bandpass', 300, 2, 0.6, 0.3, this.out); }
    else if (kind === 'drop') { const o2 = c.createOscillator(), g = c.createGain(); o2.type = 'sawtooth'; o2.frequency.setValueAtTime(60, t); o2.frequency.exponentialRampToValueAtTime(900, t + 0.5); this.env(g, t, 0.01, 0.25, 0.5); o2.connect(g).connect(this.out); o2.start(t); o2.stop(t + 0.6); }
    else if (kind === 'dodge') this.noiseHit(t, 'bandpass', 2400, 3, 0.15, 0.08, this.out);
  }
}
