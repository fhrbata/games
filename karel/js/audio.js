// Sound effects. They are made in the browser with the Web Audio API,
// so the game needs no sound files.

class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.lastPlayed = {};
  }

  // Browsers allow sound only after the player clicks or presses a key.
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setEnabled(on) { this.enabled = on; }

  // One note. freq can slide to `to`.
  tone({ freq, to = freq, dur = 0.1, type = 'sine', vol = 0.2, at = 0, attack = 0.005 }) {
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  // A burst of noise through a filter (splash, thud, rocket).
  noise({ dur = 0.2, vol = 0.2, at = 0, freq = 1200, to = freq, kind = 'lowpass' }) {
    const t0 = this.ctx.currentTime + at;
    const length = Math.ceil(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = kind;
    filter.frequency.setValueAtTime(freq, t0);
    if (to !== freq) filter.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  /** @param {string} name  name of the effect, see the list below */
  play(name) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    // Do not play the same sound many times in a row when the game runs fast.
    const now = this.ctx.currentTime;
    if (now - (this.lastPlayed[name] ?? -1) < 0.04) return;
    this.lastPlayed[name] = now;
    const t = (o) => this.tone(o);
    const n = (o) => this.noise(o);
    switch (name) {
      case 'step': t({ freq: 240, to: 170, dur: 0.08, type: 'triangle', vol: 0.16 }); n({ dur: 0.04, vol: 0.05, freq: 900 }); break;
      case 'turn': t({ freq: 330, to: 470, dur: 0.09, type: 'triangle', vol: 0.1 }); break;
      case 'pick': [880, 1175, 1568].forEach((f, i) => t({ freq: f, dur: 0.14, vol: 0.16, at: i * 0.06 })); break;
      case 'bump': t({ freq: 130, to: 55, dur: 0.22, type: 'square', vol: 0.2 }); n({ dur: 0.12, vol: 0.2, freq: 500 }); break;
      case 'fall': t({ freq: 720, to: 140, dur: 0.5, vol: 0.18 }); break;
      case 'splash': n({ dur: 0.45, vol: 0.3, freq: 2400, to: 300 }); break;
      case 'drift': t({ freq: 620, to: 160, dur: 1.3, vol: 0.14 }); t({ freq: 930, to: 240, dur: 1.3, vol: 0.06 }); break;
      case 'jump': t({ freq: 250, to: 640, dur: 0.2, vol: 0.16 }); n({ dur: 0.25, vol: 0.08, freq: 2500, kind: 'highpass' }); break;
      case 'land': n({ dur: 0.09, vol: 0.14, freq: 420 }); t({ freq: 150, to: 90, dur: 0.09, vol: 0.14 }); break;
      case 'button': t({ freq: 620, dur: 0.05, type: 'square', vol: 0.1 }); t({ freq: 930, dur: 0.07, type: 'square', vol: 0.1, at: 0.06 }); break;
      case 'open': t({ freq: 150, to: 320, dur: 0.5, type: 'sawtooth', vol: 0.09 }); t({ freq: 300, to: 640, dur: 0.5, vol: 0.08 }); break;
      case 'teleport': t({ freq: 300, to: 1700, dur: 0.28, vol: 0.14 }); t({ freq: 1700, to: 420, dur: 0.3, vol: 0.12, at: 0.3 }); break;
      case 'locked': t({ freq: 210, dur: 0.11, type: 'square', vol: 0.12 }); t({ freq: 160, dur: 0.16, type: 'square', vol: 0.12, at: 0.13 }); break;
      case 'unlock': [660, 880, 1320, 1760].forEach((f, i) => t({ freq: f, dur: 0.16, type: 'triangle', vol: 0.16, at: i * 0.07 })); break;
      case 'nope': t({ freq: 200, to: 130, dur: 0.28, type: 'sawtooth', vol: 0.1 }); break;
      case 'tick': t({ freq: 980, dur: 0.03, vol: 0.06 }); break;
      case 'click': t({ freq: 560, dur: 0.04, type: 'triangle', vol: 0.12 }); break;
      case 'error': t({ freq: 190, dur: 0.12, type: 'square', vol: 0.12 }); t({ freq: 150, dur: 0.2, type: 'square', vol: 0.12, at: 0.14 }); break;
      case 'fail': [330, 262, 196].forEach((f, i) => t({ freq: f, dur: 0.22, type: 'triangle', vol: 0.16, at: i * 0.16 })); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => t({ freq: f, dur: 0.2, type: 'triangle', vol: 0.2, at: i * 0.1 }));
        [523, 784, 1047].forEach((f) => t({ freq: f, dur: 0.6, vol: 0.1, at: 0.42 })); break;
      case 'star': t({ freq: 1320, dur: 0.25, vol: 0.18 }); t({ freq: 1980, dur: 0.3, vol: 0.1, at: 0.03 }); break;
      case 'launch': n({ dur: 1.8, vol: 0.34, freq: 250, to: 1800 }); t({ freq: 70, to: 240, dur: 1.8, type: 'sawtooth', vol: 0.12 }); break;
      case 'fanfare': [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => t({ freq: f, dur: 0.24, type: 'triangle', vol: 0.2, at: i * 0.13 })); break;
      default:
    }
  }
}

export const sfx = new Sfx();
