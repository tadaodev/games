/**
 * Rich Web Audio Tactical RPG BGM Sequencer & Layered SFX for Stomp Out!
 * Inspired by bright handheld Tactical RPG soundtracks (Flute + Harp + Warm Bass + Snare).
 * Zero external audio files — instant startup, gapless loop, full pause/mute support.
 */
(function (global) {
  const NOTE_FREQ = {
    C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, B5: 987.77,
    C6: 1046.50
  };

  // 32-step (8-bar in 8th notes) bright heroic Tactical RPG loop (C major / G major feel)
  const MELODY = [
    "G4", "C5", "E5", "G5",  "F5", "E5", "D5", null,
    "E5", "D5", "C5", "A4",  "B4", "C5", "D5", null,
    "G4", "C5", "E5", "G5",  "A5", "G5", "F5", "E5",
    "D5", "E5", "F5", "D5",  "C5", null, "G4", null
  ];

  const HARP = [
    "C4", "E4", "G4", "C5",  "F4", "A4", "C5", "F4",
    "A3", "C4", "E4", "A4",  "G3", "B3", "D4", "G4",
    "C4", "E4", "G4", "C5",  "F4", "A4", "C5", "A4",
    "G3", "B3", "D4", "G4",  "C4", "G4", "E4", "C4"
  ];

  const BASS = [
    "C3", null, "G3", null,  "F3", null, "C3", null,
    "A3", null, "E3", null,  "G3", null, "D3", null,
    "C3", null, "G3", null,  "F3", null, "A3", null,
    "G3", null, "G3", null,  "C3", null, "G3", null
  ];

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.bgmGain = null;
      this.sfxGain = null;
      this.noiseBuffer = null;
      this.enabled = true;
      this.bgmEnabled = true;
      this.bgmTimer = null;
      this.stepIdx = 0;
      this.paused = false;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.85;
        this.masterGain.connect(this.ctx.destination);

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = 0.32;
        this.bgmGain.connect(this.masterGain);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.9;
        this.sfxGain.connect(this.masterGain);

        // Pre-build white noise buffer for snare, slashes, explosions
        const len = Math.floor(this.ctx.sampleRate * 0.6);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    startBgm() {
      if (!this.enabled || !this.bgmEnabled || this.paused) return;
      const ctx = this.ensureContext();
      if (!ctx || this.bgmTimer) return;
      const stepMs = 195; // ~154 BPM eighth notes — upbeat tactical bounce!
      this.bgmTimer = setInterval(() => this._tickBgm(), stepMs);
    }

    stopBgm() {
      if (this.bgmTimer) {
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }

    setPaused(isPaused) {
      this.paused = Boolean(isPaused);
      if (this.paused) {
        this.stopBgm();
      } else if (this.enabled && this.bgmEnabled && this.ctx) {
        this.startBgm();
      }
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
      if (!this.enabled) {
        this.stopBgm();
      } else if (this.bgmEnabled && this.ctx) {
        this.startBgm();
      }
    }

    _tickBgm() {
      if (!this.enabled || !this.bgmEnabled || this.paused || !this.ctx || this.ctx.state !== "running") return;
      const i = this.stepIdx % MELODY.length;
      const now = this.ctx.currentTime + 0.01;

      // 1. Flute/Oboe lead
      const mNote = MELODY[i];
      if (mNote && NOTE_FREQ[mNote]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(NOTE_FREQ[mNote], now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.22, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.2);
      }

      // 2. Harp arpeggio
      const hNote = HARP[i];
      if (hNote && NOTE_FREQ[hNote]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(NOTE_FREQ[hNote], now);
        g.gain.setValueAtTime(0.11, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.17);
      }

      // 3. Warm Bass
      const bNote = BASS[i];
      if (bNote && NOTE_FREQ[bNote]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(NOTE_FREQ[bNote], now);
        g.gain.setValueAtTime(0.22, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.3);
      }

      // 4. Light marching snare / hi-hat on off-beats
      if (i % 4 === 2 && this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = "highpass";
        filt.frequency.value = 3200;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.055, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        src.connect(filt);
        filt.connect(g);
        g.connect(this.bgmGain);
        src.start(now);
        src.stop(now + 0.065);
      }

      this.stepIdx++;
    }

    playTone({ type = "sine", freq = 440, endFreq = null, duration = 0.12, gain = 0.18, delay = 0 }) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.startBgm();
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
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playNoise({ duration = 0.14, gain = 0.18, freq = 1200, filterType = "bandpass", delay = 0 }) {
      const ctx = this.ensureContext();
      if (!ctx || !this.noiseBuffer) return;
      const now = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = ctx.createBiquadFilter();
      filt.type = filterType;
      filt.frequency.setValueAtTime(freq, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    jump(isHigh = false, isSkyDive = false) {
      if (isSkyDive) {
        this.playNoise({ duration: 0.28, gain: 0.14, freq: 1800, filterType: "bandpass" });
        this.playTone({ type: "triangle", freq: 880, endFreq: 240, duration: 0.28, gain: 0.14 });
      } else {
        this.playTone({
          type: "triangle",
          freq: isHigh ? 240 : 320,
          endFreq: isHigh ? 820 : 600,
          duration: isHigh ? 0.2 : 0.12,
          gain: 0.16
        });
      }
    }

    stomp(power = 1) {
      this.playTone({ type: "sine", freq: power >= 2 ? 130 : 165, endFreq: 32, duration: power >= 2 ? 0.24 : 0.15, gain: power >= 2 ? 0.32 : 0.22 });
      this.playTone({ type: "sawtooth", freq: power >= 2 ? 170 : 200, endFreq: 48, duration: 0.16, gain: 0.15 });
      this.playNoise({ duration: power >= 2 ? 0.16 : 0.09, gain: power >= 2 ? 0.2 : 0.11, freq: 500, filterType: "lowpass" });
    }

    popUp() {
      this.playTone({ type: "sine", freq: 240, endFreq: 620, duration: 0.11, gain: 0.14, delay: 0.04 });
      this.playTone({ type: "triangle", freq: 480, endFreq: 760, duration: 0.08, gain: 0.09, delay: 0.07 });
    }

    defeatSlime() {
      this.playTone({ type: "triangle", freq: 540, endFreq: 1080, duration: 0.12, gain: 0.14, delay: 0.02 });
      this.playTone({ type: "sine", freq: 810, endFreq: 1320, duration: 0.1, gain: 0.1, delay: 0.06 });
    }

    skill(mode = "default") {
      if (mode === "instant_cross3") {
        // Metallic spin slash!
        this.playNoise({ duration: 0.24, gain: 0.25, freq: 2600, filterType: "highpass", delay: 0.05 });
        this.playTone({ type: "sawtooth", freq: 620, endFreq: 180, duration: 0.22, gain: 0.18, delay: 0.05 });
        this.playTone({ type: "triangle", freq: 1100, endFreq: 1650, duration: 0.14, gain: 0.14 });
      } else if (mode === "target_line2") {
        // Ninja dash whoosh + iai slash
        this.playNoise({ duration: 0.22, gain: 0.26, freq: 3400, filterType: "bandpass" });
        this.playTone({ type: "sawtooth", freq: 920, endFreq: 260, duration: 0.2, gain: 0.17 });
      } else if (mode === "instant_random3") {
        // Sparkly star rain chimes
        [784, 987.77, 1174.66, 1567.98].forEach((f, idx) => {
          this.playTone({ type: "sine", freq: f, endFreq: f * 1.25, duration: 0.16, gain: 0.14, delay: idx * 0.055 });
        });
      } else if (mode === "instant_all1") {
        // Massive earthquake rumble
        this.playNoise({ duration: 0.48, gain: 0.32, freq: 280, filterType: "lowpass", delay: 0.06 });
        this.playTone({ type: "sawtooth", freq: 110, endFreq: 28, duration: 0.45, gain: 0.28, delay: 0.06 });
      } else if (mode === "pick_half2") {
        // Radiant angelic sky beam chord
        [523.25, 659.25, 783.99, 1046.5].forEach((f) => {
          this.playTone({ type: "triangle", freq: f, endFreq: f * 1.04, duration: 0.42, gain: 0.12, delay: 0.06 });
        });
        this.playNoise({ duration: 0.35, gain: 0.16, freq: 2400, filterType: "highpass", delay: 0.08 });
      } else {
        this.playTone({ type: "square", freq: 440, endFreq: 880, duration: 0.12, gain: 0.12 });
      }
    }

    click() {
      this.playTone({ type: "triangle", freq: 660, endFreq: 880, duration: 0.055, gain: 0.1 });
    }

    victory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => {
        this.playTone({ type: "triangle", freq: n, duration: 0.22, gain: 0.17, delay: i * 0.085 });
      });
    }

    fail() {
      const notes = [392, 349.23, 311.13, 246.94];
      notes.forEach((n, i) => {
        this.playTone({ type: "sawtooth", freq: n, duration: 0.2, gain: 0.1, delay: i * 0.11 });
      });
    }
  }

  global.SFX = new SoundManager();
})(window);
