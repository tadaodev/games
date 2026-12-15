/**
 * Lightweight Web Audio API sound synthesizer for Stomp Out!
 * Zero external audio files — fast startup & full mute support.
 */
(function (global) {
  class SoundManager {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
    }

    playTone({ type = "sine", freq = 440, endFreq = null, duration = 0.12, gain = 0.16, delay = 0 }) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      g.gain.setValueAtTime(gain, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    }

    jump(isHigh = false) {
      this.playTone({
        type: "triangle",
        freq: isHigh ? 260 : 320,
        endFreq: isHigh ? 780 : 580,
        duration: isHigh ? 0.18 : 0.12,
        gain: 0.14
      });
    }

    stomp(power = 1) {
      const base = power >= 2 ? 150 : 190;
      this.playTone({ type: "sawtooth", freq: base, endFreq: 42, duration: power >= 2 ? 0.2 : 0.13, gain: power >= 2 ? 0.22 : 0.15 });
      this.playTone({ type: "sine", freq: 95, endFreq: 32, duration: 0.18, gain: 0.22 });
    }

    popUp() {
      this.playTone({ type: "sine", freq: 260, endFreq: 540, duration: 0.1, gain: 0.1, delay: 0.05 });
    }

    defeatSlime() {
      this.playTone({ type: "triangle", freq: 520, endFreq: 880, duration: 0.1, gain: 0.12, delay: 0.02 });
    }

    skill() {
      this.playTone({ type: "square", freq: 440, endFreq: 880, duration: 0.1, gain: 0.12 });
      this.playTone({ type: "triangle", freq: 660, endFreq: 1320, duration: 0.16, gain: 0.14, delay: 0.06 });
    }

    click() {
      this.playTone({ type: "sine", freq: 620, endFreq: 740, duration: 0.05, gain: 0.08 });
    }

    victory() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this.playTone({ type: "triangle", freq: n, duration: 0.18, gain: 0.15, delay: i * 0.09 });
      });
    }

    fail() {
      const notes = [392, 349.23, 311.13, 261.63];
      notes.forEach((n, i) => {
        this.playTone({ type: "sawtooth", freq: n, duration: 0.18, gain: 0.09, delay: i * 0.1 });
      });
    }
  }

  global.SFX = new SoundManager();
})(window);
