// 합(合) — 소리. 파일 없이 WebAudio로. 지도 위에서는 오음계(궁상각치우)로 뜯는 금(琴) 소리가 가끔 흐른다.
export class Sfx {
  constructor() { this.ctx = null; this.muted = false; this.vol = 0.45; this.musicOn = false; }
  ensure() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.out = this.ctx.createGain(); this.out.gain.value = this.muted ? 0 : this.vol;
      const comp = this.ctx.createDynamicsCompressor(); this.out.connect(comp); comp.connect(this.ctx.destination);
      const n = this.ctx.sampleRate * 0.6, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
    } catch { this.ctx = null; }
  }
  setMuted(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : this.vol; }
  tone(f0, f1, dur, type = 'square', vol = 0.15, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  hiss(dur, f, q, vol, type = 'bandpass', f1, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur); fl.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.out); s.start(t); s.stop(t + dur);
  }
  // 뜯는 현 (카플러스-스트롱 대신 짧은 삼각파 + 배음)
  pluck(f, delay = 0, vol = 0.09) { this.tone(f, f * 0.998, 1.4, 'triangle', vol, delay); this.tone(f * 2, f * 2, 0.5, 'sine', vol * 0.3, delay); }
  music(on) {
    this.musicOn = on;
    if (!on || this.mt) return;
    const scale = [196, 220, 262, 294, 330, 392, 440, 523, 587];
    let i = 4;
    const tick = () => {
      if (!this.musicOn) { this.mt = null; return; }
      if (this.ctx && !this.muted) {
        i = Math.max(0, Math.min(scale.length - 1, i + [-2, -1, -1, 1, 1, 2, 0][Math.random() * 7 | 0]));
        this.pluck(scale[i]);
        if (Math.random() < 0.3) this.pluck(scale[Math.max(0, i - 3)] / 2, 0.02, 0.06);
      }
      this.mt = setTimeout(tick, [450, 900, 900, 1350][Math.random() * 4 | 0]);
    };
    tick();
  }
  play(k) {
    if (!this.ctx || this.muted) return;
    switch (k) {
      case 'pick': this.tone(660, 990, 0.08, 'square', 0.05); break;
      case 'whoosh': this.hiss(0.18, 1800, 1, 0.3, 'bandpass', 600); break;
      case 'clash': this.tone(1800, 1700, 0.25, 'square', 0.08); this.tone(2700, 2500, 0.18, 'sine', 0.08); this.hiss(0.12, 4000, 1, 0.3, 'highpass'); break;
      case 'hit': this.hiss(0.1, 900, 1, 0.45, 'lowpass', 200); this.tone(160, 60, 0.12, 'sawtooth', 0.12); break;
      case 'block': this.tone(220, 180, 0.15, 'square', 0.1); this.hiss(0.08, 1500, 2, 0.2); break;
      case 'counter': this.tone(1400, 2800, 0.12, 'square', 0.07); this.tone(2100, 2100, 0.4, 'sine', 0.1, 0.05); break;
      case 'qi': this.tone(330, 660, 0.5, 'sine', 0.07); break;
      case 'evade': this.hiss(0.25, 3000, 0.7, 0.2, 'bandpass', 800); break;
      case 'ult': this.tone(98, 96, 2.2, 'triangle', 0.3); this.tone(147, 146, 1.8, 'sine', 0.15); this.hiss(0.8, 600, 0.5, 0.4, 'lowpass', 80, 0.05); break;
      case 'dice': for (let i = 0; i < 5; i++) this.hiss(0.03, 3000, 3, 0.15, 'bandpass', 2000, i * 0.06); break;
      case 'ok': [523, 659, 784].forEach((f, i) => this.pluck(f, i * 0.08, 0.1)); break;
      case 'no': [330, 262].forEach((f, i) => this.pluck(f, i * 0.12, 0.1)); break;
      case 'win': [392, 440, 523, 587, 784].forEach((f, i) => this.pluck(f, i * 0.1, 0.11)); break;
      case 'lose': [294, 262, 220, 196].forEach((f, i) => this.pluck(f, i * 0.25, 0.11)); break;
      case 'coin': this.tone(1300, 1300, 0.08, 'square', 0.05); this.tone(1700, 1700, 0.15, 'square', 0.05, 0.06); break;
      case 'combo': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, f, 0.18, 'square', 0.05, i * 0.05)); break;
      case 'gong': this.tone(110, 108, 2.5, 'triangle', 0.25); this.tone(220 * 1.4, 218 * 1.4, 1.5, 'sine', 0.08); break;
    }
  }
}
