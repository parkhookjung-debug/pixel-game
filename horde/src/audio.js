// 천 번 베기 — 소리. 파일 없이 WebAudio로 만든다. 같은 소리가 한 프레임에 몰리면 줄인다.
export class Sfx {
  constructor() { this.ctx = null; this.muted = false; this.last = {}; this.vol = 0.5; }
  ensure() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.out = this.ctx.createGain(); this.out.gain.value = this.vol;
      const comp = this.ctx.createDynamicsCompressor(); this.out.connect(comp); comp.connect(this.ctx.destination);
      const n = this.ctx.sampleRate * 0.5, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
      this.drone();
    } catch { this.ctx = null; }
  }
  setMuted(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : this.vol; }
  gate(k, ms) { const t = performance.now(); if (t - (this.last[k] || 0) < ms) return false; this.last[k] = t; return true; }
  tone(f0, f1, dur, type = 'square', vol = 0.15, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  hiss(dur, f, q, vol, type = 'bandpass', f1) {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur); fl.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.out); s.start(t); s.stop(t + dur);
  }
  // 낮게 깔리는 바람 소리
  drone() {
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    s.buffer = this.noise; s.loop = true; fl.type = 'lowpass'; fl.frequency.value = 260; g.gain.value = 0.05;
    lfo.frequency.value = 0.13; lg.gain.value = 120; lfo.connect(lg); lg.connect(fl.frequency);
    s.connect(fl); fl.connect(g); g.connect(this.out); s.start(); lfo.start();
  }
  play(k, e = {}) {
    if (!this.ctx || this.muted) return;
    switch (k) {
      case 'swing': if (this.gate(k, 60)) { this.hiss(e.heavy ? 0.22 : 0.14, 2400, 1.2, e.heavy ? 0.5 : 0.35, 'bandpass', 600); if (e.n) this.tone(e.heavy ? 160 : 220, 70, 0.08, 'square', 0.12); } break;
      case 'hit': if (this.gate(k, 35)) this.hiss(0.05, 1800, 2, 0.18, 'highpass'); break;
      case 'die': if (this.gate(k, 45)) { this.tone(300 + Math.random() * 200, 60, 0.12, 'triangle', 0.08); } break;
      case 'gem': if (this.gate(k, 40)) { this.pitch = Math.min(24, (this.pitch || 0) + 1); clearTimeout(this.pt); this.pt = setTimeout(() => (this.pitch = 0), 400); this.tone(880 * 2 ** (this.pitch / 24), 1200 * 2 ** (this.pitch / 24), 0.05, 'sine', 0.08); } break;
      case 'level': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.18, 'square', 0.09, i * 0.07)); break;
      case 'chest': [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, f * 1.01, 0.25, 'triangle', 0.12, i * 0.08)); break;
      case 'hurt': this.tone(200, 60, 0.18, 'sawtooth', 0.18); this.hiss(0.12, 500, 1, 0.3, 'lowpass'); break;
      case 'dash': this.hiss(0.16, 900, 0.8, 0.25, 'bandpass', 3000); break;
      case 'bolt': this.hiss(0.35, 3000, 0.5, 0.35, 'highpass', 400); this.tone(90, 40, 0.3, 'sawtooth', 0.15); break;
      case 'nova': this.tone(1600, 800, 0.25, 'sine', 0.1); this.hiss(0.3, 5000, 2, 0.15, 'highpass'); break;
      case 'throw': if (this.gate(k, 50)) this.hiss(0.06, 3500, 3, 0.12); break;
      case 'boom': case 'slam': this.tone(120, 30, 0.4, 'sine', 0.5); this.hiss(0.35, 400, 0.7, 0.5, 'lowpass', 80); break;
      case 'toll': this.tone(196, 194, 1.4, 'triangle', 0.25); this.tone(392 * 1.5, 390 * 1.5, 1.0, 'sine', 0.1); break;
      case 'event': this.tone(110, 110, 0.6, 'sawtooth', 0.12); this.tone(116, 116, 0.6, 'sawtooth', 0.12); break;
      case 'boss': [110, 104, 98].forEach((f, i) => this.tone(f, f, 0.5, 'sawtooth', 0.18, i * 0.35)); break;
      case 'bossdie': this.tone(400, 40, 1.2, 'sawtooth', 0.3); this.hiss(1, 800, 0.5, 0.5, 'lowpass', 60); break;
      case 'pick': this.tone(660, 990, 0.1, 'square', 0.08); break;
      case 'cast': if (this.gate(k, 120)) this.tone(500, 900, 0.12, 'sine', 0.05); break;
      case 'fuse': this.tone(800, 1600, 0.6, 'square', 0.05); break;
      case 'dead': this.tone(300, 40, 1.4, 'sawtooth', 0.3); break;
    }
  }
}
