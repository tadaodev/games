/**
 * Rich Web Audio Tactical RPG BGM Sequencer (4 World Biome Themes) & Layered SFX for Stomp Out!
 * Zero external audio files — instant startup, gapless loop, automatic biome track switching.
 */
(function (global) {
  const NOTE_FREQ = {
    A2: 110.00, B2: 123.47,
    C3: 130.81, Cs3: 138.59, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, Gs3: 207.65, A3: 220.00, Bb3: 233.08, B3: 246.94,
    C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Gs4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
    C5: 523.25, Cs5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Gs5: 830.61, A5: 880.00, Bb5: 932.33, B5: 987.77,
    C6: 1046.50, D6: 1174.66, E6: 1318.51
  };

  // Dedicated Title / Logo Screen Overture (Majestic Floating Sky Theme in F Major)
  const TITLE_TRACK = {
    stepMs: 245,
    leadWave: "triangle",
    leadGain: 0.26,
    arpWave: "sine",
    arpGain: 0.14,
    bassWave: "triangle",
    bassGain: 0.2,
    snareFreq: 4500,
    snareGain: 0.0,
    melody: [
      "C5", null, "F5", "G5",  "A5", null, "G5", "F5",
      "G5", null, "E5", "C5",  "D5", null, null, null,
      "C5", null, "F5", "A5",  "C6", null, "Bb5", "A5",
      "G5", "A5", "G5", "E5",  "F5", null, null, null
    ],
    arp: [
      "F4", "A4", "C5", "F5",  "D4", "F4", "A4", "D5",
      "C4", "E4", "G4", "C5",  "Bb3", "D4", "F4", "Bb4",
      "F4", "A4", "C5", "F5",  "Bb3", "D4", "F4", "Bb4",
      "C4", "E4", "G4", "C5",  "F4", "C5", "A4", "F4"
    ],
    bass: [
      "F3", null, null, "C3",  "D3", null, null, "A3",
      "C3", null, null, "G3",  "Bb3", null, null, "F3",
      "F3", null, null, "C3",  "Bb3", null, null, "F3",
      "C3", null, null, "G3",  "F3", null, "C3", null
    ]
  };

  // Dedicated Hero Select / Party Prep Theme (Warm Bouncy G Major)
  const SELECT_TRACK = {
    stepMs: 205,
    leadWave: "triangle",
    leadGain: 0.19,
    arpWave: "sine",
    arpGain: 0.11,
    bassWave: "triangle",
    bassGain: 0.18,
    snareFreq: 4000,
    snareGain: 0.035,
    melody: [
      "B4", "D5", "G5", null,  "Fs5", "E5", "D5", null,
      "E5", "G5", "Fs5", "D5", "E5", null, "B4", null,
      "C5", "E5", "G5", "A5",  "G5", "Fs5", "E5", "D5",
      "E5", "D5", "B4", "A4",  "G4", null, "D5", null
    ],
    arp: [
      "G3", "B3", "D4", "G4",  "D4", "Fs4", "A4", "D5",
      "E3", "G3", "B3", "E4",  "B3", "D4", "Fs4", "B4",
      "C4", "E4", "G4", "C5",  "G3", "B3", "D4", "G4",
      "A3", "C4", "E4", "A4",  "D4", "Fs4", "A4", "D5"
    ],
    bass: [
      "G3", null, "D3", null,  "D3", null, "A3", null,
      "E3", null, "B2", null,  "B2", null, "Fs3", null,
      "C3", null, "G3", null,  "G3", null, "D3", null,
      "A3", null, "E3", null,  "D3", null, "A3", null
    ]
  };

  // 4 distinct 32-step Tactical RPG world themes
  const BIOME_TRACKS = [
    // 0: Emerald Sky Meadow — Bright Heroic Adventure (C Major)
    {
      stepMs: 195,
      leadWave: "triangle",
      arpWave: "sine",
      bassWave: "triangle",
      snareFreq: 3200,
      snareGain: 0.055,
      melody: [
        "G4", "C5", "E5", "G5",  "F5", "E5", "D5", null,
        "E5", "D5", "C5", "A4",  "B4", "C5", "D5", null,
        "G4", "C5", "E5", "G5",  "A5", "G5", "F5", "E5",
        "D5", "E5", "F5", "D5",  "C5", null, "G4", null
      ],
      arp: [
        "C4", "E4", "G4", "C5",  "F4", "A4", "C5", "F4",
        "A3", "C4", "E4", "A4",  "G3", "B3", "D4", "G4",
        "C4", "E4", "G4", "C5",  "F4", "A4", "C5", "A4",
        "G3", "B3", "D4", "G4",  "C4", "G4", "E4", "C4"
      ],
      bass: [
        "C3", null, "G3", null,  "F3", null, "C3", null,
        "A3", null, "E3", null,  "G3", null, "D3", null,
        "C3", null, "G3", null,  "F3", null, "A3", null,
        "G3", null, "G3", null,  "C3", null, "G3", null
      ]
    },
    // 1: Sunset Canyon Ruins — Warm Exotic Adventure (D Dorian)
    {
      stepMs: 210,
      leadWave: "sawtooth",
      leadGain: 0.11,
      arpWave: "triangle",
      bassWave: "triangle",
      snareFreq: 2100,
      snareGain: 0.06,
      melody: [
        "D5", null, "F5", "E5",  "D5", "C5", "A4", null,
        "B4", "C5", "D5", "F5",  "E5", null, "C5", null,
        "D5", "E5", "F5", "A5",  "G5", "F5", "E5", "D5",
        "C5", "A4", "B4", "C5",  "D5", null, "A4", null
      ],
      arp: [
        "D4", "A4", "F4", "A4",  "C4", "G4", "E4", "G4",
        "G3", "D4", "B3", "D4",  "A3", "E4", "C4", "E4",
        "D4", "A4", "F4", "A4",  "G4", "D5", "B4", "D5",
        "C4", "G4", "E4", "G4",  "D4", "A4", "F4", "D4"
      ],
      bass: [
        "D3", null, "A3", null,  "C3", null, "G3", null,
        "G3", null, "D3", null,  "A3", null, "E3", null,
        "D3", null, "A3", null,  "G3", null, "D3", null,
        "C3", null, "G3", null,  "D3", null, "A3", null
      ]
    },
    // 2: Crystal Twilight Coast — Mystical Starlit Bells (A Minor)
    {
      stepMs: 225,
      leadWave: "sine",
      leadGain: 0.24,
      arpWave: "sine",
      bassWave: "sine",
      snareFreq: 4800,
      snareGain: 0.03,
      melody: [
        "E5", null, "A5", "B5",  "C6", null, "B5", "A5",
        "G5", null, "E5", "D5",  "E5", null, null, null,
        "F5", null, "A5", "G5",  "E5", null, "C5", "D5",
        "E5", "G5", "B5", "G5",  "A5", null, null, null
      ],
      arp: [
        "A4", "C5", "E5", "A5",  "F4", "A4", "C5", "F5",
        "C4", "E4", "G4", "C5",  "G4", "B4", "D5", "G5",
        "F4", "A4", "C5", "F5",  "C4", "E4", "G4", "C5",
        "E4", "Gs4", "B4", "E5", "A4", "E5", "C5", "A4"
      ],
      bass: [
        "A2", null, "E3", null,  "F3", null, "C3", null,
        "C3", null, "G3", null,  "G3", null, "D3", null,
        "F3", null, "C3", null,  "C3", null, "G3", null,
        "E3", null, "B3", null,  "A2", null, "E3", null
      ]
    },
    // 3: Volcanic Sky Castle — Driving Boss Showdown (D Minor)
    {
      stepMs: 162,
      leadWave: "sawtooth",
      leadGain: 0.13,
      arpWave: "square",
      arpGain: 0.045,
      bassWave: "sawtooth",
      bassGain: 0.14,
      snareFreq: 2600,
      snareGain: 0.08,
      melody: [
        "D5", "D5", "F5", "D5",  "A5", null, "Gs5", "A5",
        "Bb5", "A5", "G5", "F5", "E5", null, "Cs5", null,
        "D5", "F5", "A5", "D6",  "C6", "Bb5", "A5", "G5",
        "F5", "E5", "F5", "G5",  "A5", null, "D5", null
      ],
      arp: [
        "D4", "F4", "A4", "D5",  "D4", "F4", "A4", "D5",
        "Bb3", "D4", "F4", "Bb4","A3", "Cs4", "E4", "A4",
        "D4", "F4", "A4", "D5",  "G3", "Bb3", "D4", "G4",
        "A3", "Cs4", "E4", "A4", "D4", "A4", "F4", "D4"
      ],
      bass: [
        "D3", "D3", "A3", null,  "D3", "D3", "F3", null,
        "Bb3", null, "F3", null, "A3", "A3", "E3", null,
        "D3", "D3", "A3", null,  "G3", "G3", "D3", null,
        "A3", null, "A3", "E3",  "D3", null, "A3", null
      ]
    }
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
      this.biomeIdx = 0;
      this.mode = "title"; // "title" | "select" | "stage"
      this.paused = false;

      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", () => this.setPaused(document.hidden));
      }
      if (typeof global.addEventListener === "function") {
        global.addEventListener("pagehide", () => this.setPaused(true));
        global.addEventListener("beforeunload", () => this.setPaused(true));
        global.addEventListener("blur", () => {
          if (typeof document !== "undefined" && document.hidden) this.setPaused(true);
        });
        global.addEventListener("pageshow", () => {
          if (typeof document === "undefined" || !document.hidden) this.setPaused(false);
        });
      }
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
        this.bgmGain.gain.value = 0.3;
        this.bgmGain.connect(this.masterGain);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.9;
        this.sfxGain.connect(this.masterGain);

        const len = Math.floor(this.ctx.sampleRate * 0.6);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().then(() => {
          if (this.bgmTimer && this.enabled && this.bgmEnabled && !this.paused) {
            this._tickBgm();
          }
        }).catch(() => {});
      }
      return this.ctx;
    }

    isRunning() {
      return Boolean(this.ctx && this.ctx.state === "running");
    }

    _activeTrack() {
      if (this.mode === "title") return TITLE_TRACK;
      if (this.mode === "select") return SELECT_TRACK;
      return BIOME_TRACKS[this.biomeIdx];
    }

    setMode(mode) {
      if (mode !== "title" && mode !== "select" && mode !== "stage") return;
      if (this.mode === mode) return;
      this.mode = mode;
      this.stepIdx = 0;
      if (this.bgmTimer) {
        this.stopBgm();
        this.startBgm();
      }
    }

    setBiome(idx) {
      const next = Math.max(0, Math.min(BIOME_TRACKS.length - 1, idx));
      const changed = this.mode !== "stage" || next !== this.biomeIdx;
      this.mode = "stage";
      this.biomeIdx = next;
      if (!changed) return;
      this.stepIdx = 0;
      if (this.bgmTimer) {
        this.stopBgm();
        this.startBgm();
      }
    }

    startBgm() {
      if (!this.enabled || !this.bgmEnabled || this.paused) return;
      const ctx = this.ensureContext();
      if (!ctx || this.bgmTimer) return;
      const track = this._activeTrack();
      this.bgmTimer = setInterval(() => this._tickBgm(), track.stepMs);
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
        if (this.ctx && this.ctx.state === "running") {
          this.ctx.suspend().catch(() => {});
        }
      } else if (this.enabled) {
        if (this.ctx && this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        if (this.bgmEnabled && this.ctx) {
          this.startBgm();
        }
      }
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
      if (!this.enabled) {
        this.stopBgm();
        if (this.ctx && this.ctx.state === "running") {
          this.ctx.suspend().catch(() => {});
        }
      } else {
        if (!this.paused && this.ctx && this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        if (!this.paused && this.bgmEnabled && this.ctx) {
          this.startBgm();
        }
      }
    }

    _tickBgm() {
      if (!this.enabled || !this.bgmEnabled || this.paused || !this.ctx || this.ctx.state !== "running") return;
      const track = this._activeTrack();
      const i = this.stepIdx % track.melody.length;
      const now = this.ctx.currentTime + 0.01;
      const stepSec = track.stepMs / 1000;

      // 1. Lead melody
      const mNote = track.melody[i];
      if (mNote && NOTE_FREQ[mNote]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = track.leadWave || "triangle";
        osc.frequency.setValueAtTime(NOTE_FREQ[mNote], now);
        const peak = track.leadGain || 0.21;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 1.15);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + stepSec * 1.2);
      }

      // 2. Arpeggio / Chime accompaniment
      const hNote = track.arp[i];
      if (hNote && NOTE_FREQ[hNote]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = track.arpWave || "sine";
        osc.frequency.setValueAtTime(NOTE_FREQ[hNote], now);
        g.gain.setValueAtTime(track.arpGain || 0.1, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 0.9);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + stepSec * 0.95);
      }

      // 3. Bass
      const bNote = track.bass[i];
      if (bNote && NOTE_FREQ[bNote]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = track.bassWave || "triangle";
        osc.frequency.setValueAtTime(NOTE_FREQ[bNote], now);
        g.gain.setValueAtTime(track.bassGain || 0.21, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 1.35);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + stepSec * 1.4);
      }

      // 4. Percussion (silent on title overture; extra drive on Boss Castle)
      const hitPerc = this.mode === "title" ? false : (this.mode === "stage" && this.biomeIdx === 3) ? (i % 2 === 1) : (i % 4 === 2);
      if (hitPerc && this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = "highpass";
        filt.frequency.value = track.snareFreq || 3200;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(track.snareGain || 0.055, now);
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

    defeatSlime(comboIndex = 0) {
      const scale = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66];
      const idx = Math.max(0, Math.min(scale.length - 1, Math.floor(comboIndex || 0)));
      const baseFreq = scale[idx];
      const delay = idx * 0.055;
      this.playTone({ type: "triangle", freq: baseFreq, endFreq: baseFreq * 1.5, duration: 0.13, gain: 0.14, delay: delay + 0.01 });
      this.playTone({ type: "sine", freq: baseFreq * 1.5, endFreq: baseFreq * 2.0, duration: 0.11, gain: 0.1, delay: delay + 0.045 });
    }

    bombExplode() {
      // Punchy deep boom + crackling noise burst + bright chain-sparkle
      this.playTone({ type: "sine", freq: 150, endFreq: 30, duration: 0.34, gain: 0.34 });
      this.playTone({ type: "sawtooth", freq: 115, endFreq: 34, duration: 0.24, gain: 0.18, delay: 0.02 });
      this.playNoise({ duration: 0.28, gain: 0.28, freq: 620, filterType: "lowpass" });
      this.playNoise({ duration: 0.16, gain: 0.16, freq: 2400, filterType: "bandpass", delay: 0.04 });
      this.playTone({ type: "triangle", freq: 987.77, endFreq: 1567.98, duration: 0.12, gain: 0.1, delay: 0.06 });
    }

    skill(mode = "default") {
      if (mode === "instant_cross3") {
        this.playNoise({ duration: 0.24, gain: 0.25, freq: 2600, filterType: "highpass", delay: 0.05 });
        this.playTone({ type: "sawtooth", freq: 620, endFreq: 180, duration: 0.22, gain: 0.18, delay: 0.05 });
        this.playTone({ type: "triangle", freq: 1100, endFreq: 1650, duration: 0.14, gain: 0.14 });
      } else if (mode === "target_line2") {
        this.playNoise({ duration: 0.22, gain: 0.26, freq: 3400, filterType: "bandpass" });
        this.playTone({ type: "sawtooth", freq: 920, endFreq: 260, duration: 0.2, gain: 0.17 });
      } else if (mode === "instant_random3") {
        [784, 987.77, 1174.66, 1567.98].forEach((f, idx) => {
          this.playTone({ type: "sine", freq: f, endFreq: f * 1.25, duration: 0.16, gain: 0.14, delay: idx * 0.055 });
        });
      } else if (mode === "instant_all1") {
        this.playNoise({ duration: 0.48, gain: 0.32, freq: 280, filterType: "lowpass", delay: 0.06 });
        this.playTone({ type: "sawtooth", freq: 110, endFreq: 28, duration: 0.45, gain: 0.28, delay: 0.06 });
      } else if (mode === "pick_half2") {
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

    startChime() {
      // Sparkling "Kira-ri-ra-ri-n!" ascending chime
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
      notes.forEach((f, i) => {
        const isLast = i === notes.length - 1;
        this.playTone({
          type: "sine",
          freq: f,
          duration: isLast ? 0.42 : 0.14,
          gain: isLast ? 0.16 : 0.12,
          delay: i * 0.048
        });
        this.playTone({
          type: "triangle",
          freq: f * 2,
          duration: isLast ? 0.35 : 0.1,
          gain: isLast ? 0.06 : 0.04,
          delay: i * 0.048
        });
      });
    }

    victory(isGrandFinale = false) {
      // Stop battle BGM so the victory fanfare rings out cleanly!
      this.stopBgm();

      // Triumphant RPG Victory Fanfare (Lead + Harmony + Harp flourish + Snare)
      const lead = isGrandFinale
        ? [
            { f: 523.25, t: 0.00, d: 0.11 }, // C5
            { f: 523.25, t: 0.12, d: 0.11 }, // C5
            { f: 523.25, t: 0.24, d: 0.11 }, // C5
            { f: 659.25, t: 0.36, d: 0.22 }, // E5
            { f: 587.33, t: 0.58, d: 0.14 }, // D5
            { f: 659.25, t: 0.72, d: 0.14 }, // E5
            { f: 783.99, t: 0.86, d: 0.26 }, // G5
            { f: 880.00, t: 1.14, d: 0.14 }, // A5
            { f: 987.77, t: 1.28, d: 0.14 }, // B5
            { f: 1046.50, t: 1.44, d: 0.72 } // C6!
          ]
        : [
            { f: 523.25, t: 0.00, d: 0.11 }, // C5
            { f: 659.25, t: 0.11, d: 0.11 }, // E5
            { f: 783.99, t: 0.22, d: 0.18 }, // G5
            { f: 659.25, t: 0.42, d: 0.12 }, // E5
            { f: 783.99, t: 0.54, d: 0.12 }, // G5
            { f: 1046.50, t: 0.68, d: 0.62 } // C6!
          ];

      const ctx = this.ensureContext();
      if (!ctx) return;

      const playFanfareTone = ({ type, freq, duration, gain, delay }) => {
        const now = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(gain, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      };

      // Lead brass/flute melody
      lead.forEach((n) => {
        playFanfareTone({ type: "triangle", freq: n.f, duration: n.d, gain: 0.2, delay: n.t });
        playFanfareTone({ type: "sawtooth", freq: n.f, duration: n.d * 0.9, gain: 0.06, delay: n.t });
      });

      // Warm finale chord underneath the final high C6
      const finaleAt = isGrandFinale ? 1.44 : 0.68;
      [261.63, 329.63, 392.00, 523.25].forEach((cf) => {
        playFanfareTone({ type: "triangle", freq: cf, duration: 0.72, gain: 0.11, delay: finaleAt });
      });

      // Sparkling harp glissando ascending into the finale chord
      [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((hf, idx) => {
        playFanfareTone({ type: "sine", freq: hf, duration: 0.25, gain: 0.08, delay: finaleAt + idx * 0.045 });
      });

      // Crisp snare roll leading into the final chord
      for (let i = 0; i < 4; i++) {
        this.playNoise({ duration: 0.06, gain: 0.09, freq: 3000, filterType: "highpass", delay: finaleAt - 0.18 + i * 0.045 });
      }
    }

    fail() {
      this.stopBgm();
      const ctx = this.ensureContext();
      if (!ctx) return;
      const notes = [392, 349.23, 311.13, 261.63];
      notes.forEach((n, i) => {
        const now = ctx.currentTime + i * 0.12;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(n, now);
        g.gain.setValueAtTime(0.09, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.24);
      });
    }
  }

  global.SFX = new SoundManager();
})(window);
