// A very small animation engine: timed callbacks with easing.

export const ease = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2),
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - (1 - t) ** 3,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2),
  outBack: (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
  inBack: (t) => 2.70158 * t * t * t - 1.70158 * t * t,
  outElastic: (t) => (t === 0 || t === 1 ? t : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
  outBounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class Animator {
  constructor() { this.tweens = new Set(); }

  /**
   * Calls fn(k) on every frame, with k going from 0 to 1 over the given time.
   * @returns {Promise<void>} resolves when the animation ends or is cleared
   */
  play(seconds, fn, easing = ease.inOutQuad) {
    return new Promise((resolve) => {
      if (seconds <= 0) { fn(1); resolve(); return; }
      this.tweens.add({ t: 0, seconds, fn, easing, resolve });
    });
  }

  wait(seconds) { return this.play(seconds, () => {}, ease.linear); }

  update(dt) {
    for (const tw of [...this.tweens]) {
      if (!this.tweens.has(tw)) continue;
      tw.t += dt;
      const k = Math.min(tw.t / tw.seconds, 1);
      tw.fn(tw.easing(k));
      if (k >= 1) { this.tweens.delete(tw); tw.resolve(); }
    }
  }

  // Stops all animations. Their promises resolve, so the code that waits for
  // them continues and can notice that the run was cancelled.
  clear() {
    const all = [...this.tweens];
    this.tweens.clear();
    for (const tw of all) tw.resolve();
  }

  // Jumps to the end of all animations: each one is drawn in its final state.
  finish() {
    const all = [...this.tweens];
    this.tweens.clear();
    for (const tw of all) { tw.fn(tw.easing(1)); tw.resolve(); }
  }
}
