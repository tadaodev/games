/**
 * 霊掃（れいそう） / REISO — Procedural Web Audio Horror Engine
 * No external audio files required. Includes master DynamicsCompressor,
 * threat-reactive heartbeat & ambient scheduler, and safe mobile/Playables lifecycle.
 */
(function (global) {
  "use strict";

  const ReisoSound = {
    ctx: null,
    master: null,
    compressor: null,
    noiseBuffer: null,
    droneGain: null,
    droneOscA: null,
    droneOscB: null,
    roomGain: null,
    roomSource: null,
    enabled: true,
    unlocked: false,
    threatRatio: 0,
    profile: "kisaragi",
    saltActive: false,
    activeScene: "title", // 'title' | 'play' | 'clear' | 'gameover'
    _heartbeatTimer: null,
    _ambientTimer: null,
    _stepBeat: 0,
    _gameoverTimers: [],
    _gameoverNodes: [],
    screamBuffer: null,
    _screamLoading: false,

    _ensureContext() {
      if (this.ctx) return this.ctx;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;

      try {
        const ctx = new AudioCtx();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 18;
        compressor.ratio.value = 8;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.16;

        const master = ctx.createGain();
        master.gain.value = this.enabled ? 0.78 : 0.0;

        compressor.connect(master);
        master.connect(ctx.destination);

        this.ctx = ctx;
        this.compressor = compressor;
        this.master = master;
        this._buildNoiseBuffer();
        this._preloadScream();
        this._startBed();
        this._bindLifecycle();
        return ctx;
      } catch (e) {
        console.warn("[ReisoSound] init failed:", e);
        return null;
      }
    },

    _buildNoiseBuffer() {
      const ctx = this.ctx;
      const length = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        // Soft brown/pinkish noise base
        data[i] = (lastOut + 0.06 * white) / 1.06;
        lastOut = data[i];
        data[i] *= 2.8;
      }
      this.noiseBuffer = buffer;
    },

    _startBed() {
      if (!this.ctx || this.droneOscA) return;
      const ctx = this.ctx;

      // Dark room tone
      const roomSrc = ctx.createBufferSource();
      roomSrc.buffer = this.noiseBuffer;
      roomSrc.loop = true;

      const roomFilter = ctx.createBiquadFilter();
      roomFilter.type = "bandpass";
      roomFilter.frequency.value = 260;
      roomFilter.Q.value = 0.7;

      const roomGain = ctx.createGain();
      roomGain.gain.value = 0.035;

      roomSrc.connect(roomFilter);
      roomFilter.connect(roomGain);
      roomGain.connect(this.compressor);
      roomSrc.start();

      // Sub-drone oscillators
      const oscA = ctx.createOscillator();
      oscA.type = "sine";
      oscA.frequency.value = 46;

      const oscB = ctx.createOscillator();
      oscB.type = "triangle";
      oscB.frequency.value = 48.3; // Slight eerie beating

      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = "lowpass";
      droneFilter.frequency.value = 120;

      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.06;

      oscA.connect(droneFilter);
      oscB.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(this.compressor);
      oscA.start();
      oscB.start();

      this.roomSource = roomSrc;
      this.roomGain = roomGain;
      this.droneOscA = oscA;
      this.droneOscB = oscB;
      this.droneGain = droneGain;

      this._startSchedulers();
    },

    _bindLifecycle() {
      const suspendNow = () => {
        if (this.ctx && this.ctx.state === "running") {
          this.ctx.suspend().catch(() => {});
        }
      };
      const resumeIfVisible = () => {
        if (!document.hidden && this.enabled && this.unlocked && this.ctx && this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
      };

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) suspendNow();
        else resumeIfVisible();
      });
      global.addEventListener("pagehide", suspendNow);
      global.addEventListener("beforeunload", suspendNow);
    },

    unlock() {
      const ctx = this._ensureContext();
      this.unlocked = true;
      if (!ctx) return;
      if (this.enabled && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      this._updateBedLevels();
    },

    setEnabled(flag) {
      this.enabled = Boolean(flag);
      if (this.master && this.ctx) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime(this.enabled ? 0.78 : 0.0, now, 0.04);
      }
      if (this.enabled && this.unlocked && this.ctx && this.ctx.state === "suspended" && !document.hidden) {
        this.ctx.resume().catch(() => {});
      }
    },

    suspend() {
      if (this.ctx && this.ctx.state === "running") {
        this.ctx.suspend().catch(() => {});
      }
    },

    resume() {
      if (this.enabled && this.unlocked && !document.hidden && this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    },

    setScene(scene) {
      this.activeScene = scene;
      this._updateBedLevels();
    },

    setThreatLevel(ratio, profile, saltActive) {
      this.threatRatio = Math.max(0, Math.min(1, Number(ratio) || 0));
      if (profile) this.profile = profile;
      this.saltActive = Boolean(saltActive);
      this._updateBedLevels();
    },

    _updateBedLevels() {
      if (!this.ctx || !this.droneGain || !this.roomGain) return;
      const now = this.ctx.currentTime;
      const effectiveThreat = this.saltActive ? this.threatRatio * 0.25 : this.threatRatio;

      if (this.activeScene === "clear") {
        this.droneGain.gain.setTargetAtTime(0.015, now, 0.25);
        this.roomGain.gain.setTargetAtTime(0.02, now, 0.25);
        return;
      }
      if (this.activeScene === "title") {
        this.droneGain.gain.setTargetAtTime(0.055, now, 0.2);
        this.roomGain.gain.setTargetAtTime(0.032, now, 0.2);
        this.droneOscA.frequency.setTargetAtTime(44, now, 0.3);
        this.droneOscB.frequency.setTargetAtTime(46.2, now, 0.3);
        return;
      }
      if (this.activeScene === "gameover") {
        this.droneGain.gain.setTargetAtTime(0.0001, now, 0.04);
        this.roomGain.gain.setTargetAtTime(0.0001, now, 0.04);
        return;
      }

      // Active play scene
      const droneLevel = 0.05 + effectiveThreat * 0.14;
      const roomLevel = 0.03 + effectiveThreat * 0.09;
      this.droneGain.gain.setTargetAtTime(droneLevel, now, 0.25);
      this.roomGain.gain.setTargetAtTime(roomLevel, now, 0.25);
      // Slight pitch drift with threat
      const baseFreq = this.profile === "kisaragi" ? 49 : this.profile === "kunekune" ? 42 : 45;
      const detuneSpread = 2.0 + effectiveThreat * 4.5;
      this.droneOscA.frequency.setTargetAtTime(baseFreq, now, 0.3);
      this.droneOscB.frequency.setTargetAtTime(baseFreq + detuneSpread, now, 0.3);
    },

    _startSchedulers() {
      const scheduleBeat = () => {
        if (this.activeScene === "play" && this.enabled && this.ctx && this.ctx.state === "running") {
          const eff = this.saltActive ? this.threatRatio * 0.2 : this.threatRatio;
          if (eff >= 0.32) {
            this._playHeartbeat(eff);
            // High threat rhythm vibration
            if (eff >= 0.65) {
              this._vibrate(eff >= 0.85 ? [38, 90, 26] : 22);
            }
            const bpm = eff >= 0.85 ? 128 : eff >= 0.65 ? 96 : 64;
            const intervalMs = Math.round(60000 / bpm);
            this._heartbeatTimer = setTimeout(scheduleBeat, intervalMs);
            return;
          }
        }
        this._heartbeatTimer = setTimeout(scheduleBeat, 650);
      };

      const scheduleAmbient = () => {
        if (this.activeScene === "play" && this.enabled && this.ctx && this.ctx.state === "running") {
          const eff = this.saltActive ? this.threatRatio * 0.25 : this.threatRatio;
          this._playStageAmbient(this.profile, eff);
        } else if (this.activeScene === "title" && this.enabled && this.ctx && this.ctx.state === "running") {
          if (Math.random() < 0.45) this._playCreak(0.06);
        }
        const nextMs = this.threatRatio >= 0.7 ? 2400 + Math.random() * 2400 : 3800 + Math.random() * 3800;
        this._ambientTimer = setTimeout(scheduleAmbient, nextMs);
      };

      this._heartbeatTimer = setTimeout(scheduleBeat, 800);
      this._ambientTimer = setTimeout(scheduleAmbient, 2600);
    },

    _playHeartbeat(intensity) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const vol = 0.08 + intensity * 0.22;

      const thump = (offset, freq, gainScale) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + offset);
        osc.frequency.exponentialRampToValueAtTime(30, now + offset + 0.14);

        g.gain.setValueAtTime(0.0001, now + offset);
        g.gain.linearRampToValueAtTime(vol * gainScale, now + offset + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.19);

        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now + offset);
        osc.stop(now + offset + 0.22);
      };

      thump(0, 68, 1.0);
      thump(0.16, 56, 0.72);
    },

    _playStageAmbient(profile, eff) {
      const roll = Math.random();
      if (profile === "hasshaku") {
        // Distant eerie "po... po..." formant pulses
        if (roll < 0.62) this._playPoVoice(eff);
        else this._playCreak(0.05 + eff * 0.08);
      } else if (profile === "kisaragi") {
        if (roll < 0.45) this._playDistantCrossing(eff);
        else if (roll < 0.8) this._playCreak(0.05 + eff * 0.07);
        else this._playStaticBurst(0.04 + eff * 0.08, 0.18);
      } else {
        // kunekune
        if (roll < 0.5) this._playWindSway(eff);
        else if (roll < 0.82) this._playMoan(eff);
        else this._playStaticBurst(0.03 + eff * 0.08, 0.22);
      }
      if (eff >= 0.8 && Math.random() < 0.55) {
        this._playTinnitus(0.025 + eff * 0.025, 0.9);
      }
    },

    _playCreak(vol) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(160 + Math.random() * 80, now);
      osc.frequency.exponentialRampToValueAtTime(88 + Math.random() * 40, now + 0.38);

      filter.type = "bandpass";
      filter.frequency.value = 420 + Math.random() * 200;
      filter.Q.value = 6;

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.46);
    },

    _playDistantCrossing(eff) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const vol = 0.025 + eff * 0.045;
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.55;
        const osc = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc2.type = "sine";
        osc.frequency.value = 720;
        osc2.frequency.value = 1045;
        filter.type = "lowpass";
        filter.frequency.value = 1400;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
        osc.connect(filter);
        osc2.connect(filter);
        filter.connect(g);
        g.connect(this.compressor);
        osc.start(t);
        osc2.start(t);
        osc.stop(t + 0.4);
        osc2.stop(t + 0.4);
      }
    },

    _playWindSway(eff) {
      if (!this.noiseBuffer) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 3.2;
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(520, now + 0.9);
      filter.frequency.exponentialRampToValueAtTime(190, now + 1.8);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.04 + eff * 0.06, now + 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.compressor);
      src.start(now);
      src.stop(now + 2.0);
    },

    _playMoan(eff) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      const base = 98 + Math.random() * 18;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.linearRampToValueAtTime(base - 20, now + 1.1);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 310;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.03 + eff * 0.055, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 1.25);
    },

    _playPoVoice(eff) {
      // Uncanny low "po... po... po..." synthetic formant pulse
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const count = eff >= 0.7 ? 3 : 2;
      const vol = 0.045 + eff * 0.095;
      const gap = eff >= 0.75 ? 0.38 : 0.56;

      for (let i = 0; i < count; i++) {
        const t = now + i * gap;
        const osc = ctx.createOscillator();
        const f1 = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(118 + Math.random() * 8, t);
        osc.frequency.exponentialRampToValueAtTime(92, t + 0.22);

        f1.type = "bandpass";
        f1.frequency.setValueAtTime(340, t);
        f1.Q.value = 4.5;

        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.035);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);

        osc.connect(f1);
        f1.connect(g);
        g.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.3);
      }
    },

    _playStaticBurst(vol, dur) {
      if (!this.noiseBuffer) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 1400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.compressor);
      src.start(now);
      src.stop(now + dur + 0.05);
    },

    _playTinnitus(vol, dur) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 3980 + Math.random() * 600;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    },

    _vibrate(pattern) {
      try {
        if (navigator && typeof navigator.vibrate === "function") {
          navigator.vibrate(pattern);
        }
      } catch (_) {}
    },

    // --- Interactive SFX ---
    playClick() {
      this.unlock();
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.06);
    },

    playMemo() {
      this.unlock();
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.06);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.08);
    },

    playBatteryEmpty() {
      this.unlock();
      this._vibrate([18, 40, 18]);
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // Dry mechanical double-click of a dead flashlight switch
      [0, 0.085].forEach((offset) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(340, now + offset);
        osc.frequency.exponentialRampToValueAtTime(95, now + offset + 0.028);
        g.gain.setValueAtTime(0.08, now + offset);
        g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.032);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now + offset);
        osc.stop(now + offset + 0.04);
      });
    },

    playScanEmpty() {
      this.unlock();
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // Soft muffled flashlight click + airy decay
      this._playStaticBurst(0.06, 0.14);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.22);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.28);
    },

    playScanHit(count) {
      this.unlock();
      this._vibrate(count >= 2 ? [70, 45, 95, 45, 70] : [55, 40, 40]);
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Eerie metallic resonance ("キィィン…")
      const freqs = count >= 2 ? [880, 932.3, 1318.5, 1760] : [784, 1174.6];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx % 2 === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * (count >= 2 ? 0.94 : 0.985), now + 0.72);
        const peak = count >= 2 ? 0.13 : 0.10;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak / (idx * 0.4 + 1), now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + (count >= 2 ? 0.95 : 0.68));
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now);
        osc.stop(now + 1.0);
      });
      if (count >= 2) this._playStaticBurst(0.11, 0.28);
    },

    playCrystal(count) {
      this.unlock();
      if (count > 0) this._vibrate(count >= 2 ? [60, 40, 80] : 50);
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const base = count >= 2 ? [1046.5, 1108.7, 1568] : count === 1 ? [880, 1318.5] : [523.25, 659.25];
      base.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now + idx * 0.045);
        g.gain.setValueAtTime(0.0001, now + idx * 0.045);
        g.gain.linearRampToValueAtTime(count > 0 ? 0.14 : 0.08, now + idx * 0.045 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + 0.62);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now + idx * 0.045);
        osc.stop(now + idx * 0.045 + 0.68);
      });
    },

    playStakeHit() {
      this.unlock();
      this._vibrate([85, 35, 60]);
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Impact slam
      const slam = ctx.createOscillator();
      const slamG = ctx.createGain();
      slam.type = "triangle";
      slam.frequency.setValueAtTime(175, now);
      slam.frequency.exponentialRampToValueAtTime(42, now + 0.24);
      slamG.gain.setValueAtTime(0.32, now);
      slamG.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      slam.connect(slamG);
      slamG.connect(this.compressor);
      slam.start(now);
      slam.stop(now + 0.3);

      // Purification shrine bell chord
      [587.3, 880, 1174.6, 1760].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now + 0.04 + i * 0.03);
        g.gain.setValueAtTime(0.0001, now + 0.04 + i * 0.03);
        g.gain.linearRampToValueAtTime(0.11 / (i * 0.35 + 1), now + 0.06 + i * 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.85 + i * 0.08);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now + 0.04 + i * 0.03);
        osc.stop(now + 1.05);
      });
      this._playStaticBurst(0.14, 0.16);
    },

    playStakeMiss() {
      this.unlock();
      this._vibrate([45, 30, 30]);
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // Hollow dull wooden thud + eerie descending whisper
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.32);

      this._playStaticBurst(0.09, 0.22);
      const moan = ctx.createOscillator();
      const mg = ctx.createGain();
      moan.type = "sawtooth";
      const mf = ctx.createBiquadFilter();
      mf.type = "lowpass";
      mf.frequency.value = 340;
      moan.frequency.setValueAtTime(160, now + 0.08);
      moan.frequency.exponentialRampToValueAtTime(75, now + 0.56);
      mg.gain.setValueAtTime(0.0001, now + 0.08);
      mg.gain.linearRampToValueAtTime(0.09, now + 0.16);
      mg.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      moan.connect(mf);
      mf.connect(mg);
      mg.connect(this.compressor);
      moan.start(now + 0.08);
      moan.stop(now + 0.64);
    },

    playSalt() {
      this.unlock();
      this._vibrate(30);
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // Salt sprinkle hiss + clear suzu chime
      this._playStaticBurst(0.11, 0.26);
      [987.7, 1318.5, 1975.5].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now + 0.06 + idx * 0.05);
        g.gain.setValueAtTime(0.0001, now + 0.06 + idx * 0.05);
        g.gain.linearRampToValueAtTime(0.1, now + 0.075 + idx * 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72 + idx * 0.05);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now + 0.06 + idx * 0.05);
        osc.stop(now + 0.85);
      });
    },

    playClear() {
      this.unlock();
      this._vibrate([40, 40, 60]);
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // Serene dawn Japanese pentatonic chime
      [523.25, 587.33, 783.99, 1046.5].forEach((f, i) => {
        const t = now + i * 0.14;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.14, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 1.4);
      });
    },

    playRosary(count) {
      this.unlock();
      if (count > 0) this._vibrate(count >= 2 ? [65, 35, 95] : [50, 35, 45]);
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // Crisp silver cross chime + harmonic resonance
      const notes = count >= 2 ? [1174.6, 1244.5, 1760, 2349.3] : count === 1 ? [987.7, 1479.9, 1975.5] : [659.25, 987.7];
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx % 2 === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(f, now + idx * 0.03);
        g.gain.setValueAtTime(0.0001, now + idx * 0.03);
        g.gain.linearRampToValueAtTime((count > 0 ? 0.12 : 0.075) / (idx * 0.3 + 1), now + idx * 0.03 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.03 + 0.85);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now + idx * 0.03);
        osc.stop(now + idx * 0.03 + 0.92);
      });
      if (count >= 2) this._playStaticBurst(0.09, 0.22);
    },

    playBarrierPin() {
      this.unlock();
      this._vibrate(25);
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // Heavy stone clack
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.09);
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.13);
    },

    playBarrierCast(count) {
      this.unlock();
      this._vibrate(count > 0 ? [80, 40, 110] : [55, 35, 55]);
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // Deep ritual resonance chord + stone slam
      const slam = ctx.createOscillator();
      const sg = ctx.createGain();
      slam.type = "triangle";
      slam.frequency.setValueAtTime(140, now);
      slam.frequency.exponentialRampToValueAtTime(38, now + 0.34);
      sg.gain.setValueAtTime(0.28, now);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      slam.connect(sg);
      sg.connect(this.compressor);
      slam.start(now);
      slam.stop(now + 0.42);

      const chord = count >= 2 ? [196, 207.65, 293.66, 587.33] : count === 1 ? [220, 329.63, 440] : [196, 293.66, 392];
      chord.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? "sawtooth" : "sine";
        const flt = ctx.createBiquadFilter();
        flt.type = "lowpass";
        flt.frequency.value = idx === 0 ? 520 : 1800;
        osc.frequency.setValueAtTime(f, now + 0.03 + idx * 0.025);
        g.gain.setValueAtTime(0.0001, now + 0.03 + idx * 0.025);
        g.gain.linearRampToValueAtTime(0.11 / (idx * 0.3 + 1), now + 0.08 + idx * 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.05 + idx * 0.05);
        osc.connect(flt);
        flt.connect(g);
        g.connect(this.compressor);
        osc.start(now + 0.03 + idx * 0.025);
        osc.stop(now + 1.15 + idx * 0.05);
      });
    },

    cancelGameOver() {
      this._gameoverTimers.forEach((id) => clearTimeout(id));
      this._gameoverTimers = [];
      this._gameoverNodes.forEach((node) => {
        try {
          if (typeof node.stop === "function") node.stop();
        } catch (_) {}
        try {
          if (typeof node.disconnect === "function") node.disconnect();
        } catch (_) {}
      });
      this._gameoverNodes = [];
    },

    _makeDistortionCurve(amount) {
      const n = 256;
      const curve = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        curve[i] = ((Math.PI + amount) * x) / (Math.PI + amount * Math.abs(x));
      }
      return curve;
    },

    _getGlottalWave() {
      if (this._glottalWave) return this._glottalWave;
      const ctx = this.ctx;
      const harmonics = 20;
      const real = new Float32Array(harmonics + 1);
      const imag = new Float32Array(harmonics + 1);
      // Tense human glottal pulse harmonic roll-off (odd/even balance, soft top)
      for (let k = 1; k <= harmonics; k++) {
        real[k] = 0;
        const roll = 1 / Math.pow(k, 1.12);
        const edge = k % 2 === 0 ? 0.78 : 1.0;
        imag[k] = roll * edge;
      }
      this._glottalWave = ctx.createPeriodicWave(real, imag, { disableNormalization: false });
      return this._glottalWave;
    },

    _getReverbBuffer() {
      if (this._reverbBuffer) return this._reverbBuffer;
      const ctx = this.ctx;
      const dur = 1.6;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const env = Math.pow(1 - t, 2.8);
          const white = Math.random() * 2 - 1;
          // Dark cold corridor damping toward tail
          const damp = 0.24 + (1 - t) * 0.42;
          lp = lp + damp * (white - lp);
          data[i] = lp * env;
        }
      }
      this._reverbBuffer = buf;
      return this._reverbBuffer;
    },

    _playVocalScream() {
      if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Scream master envelope (quick sharp shriek onset, dramatic sustain, breathless tail)
      const screamGain = ctx.createGain();
      screamGain.gain.setValueAtTime(0.0001, now);
      screamGain.gain.linearRampToValueAtTime(0.52, now + 0.055);
      screamGain.gain.exponentialRampToValueAtTime(0.46, now + 0.32); // peaks right at ~2.0s mark
      screamGain.gain.exponentialRampToValueAtTime(0.32, now + 0.72);
      screamGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.24);

      // Very gentle soft clip for strained vocal edge (no harsh monster fuzz)
      const shaper = ctx.createWaveShaper();
      shaper.curve = this._makeDistortionCurve(6);
      shaper.oversample = "2x";

      // Dry + cold reverberant hallway convolution tail
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.76;

      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.42;

      const reverb = ctx.createConvolver();
      reverb.buffer = this._getReverbBuffer();

      const reverbHp = ctx.createBiquadFilter();
      reverbHp.type = "highpass";
      reverbHp.frequency.value = 480;

      screamGain.connect(shaper);
      shaper.connect(dryGain);
      dryGain.connect(this.compressor);
      shaper.connect(reverb);
      reverb.connect(reverbHp);
      reverbHp.connect(wetGain);
      wetGain.connect(this.compressor);

      // Original high-pitched soprano glottal source (PeriodicWave)
      const wave = this._getGlottalWave();
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.setPeriodicWave(wave);
      osc2.setPeriodicWave(wave);

      // Piercing soprano contour: 1080 -> 1480 -> 1360 -> 1200 -> 940 Hz
      osc1.frequency.setValueAtTime(1080, now);
      osc1.frequency.exponentialRampToValueAtTime(1480, now + 0.09);
      osc1.frequency.exponentialRampToValueAtTime(1360, now + 0.48);
      osc1.frequency.exponentialRampToValueAtTime(1200, now + 0.88);
      osc1.frequency.exponentialRampToValueAtTime(940, now + 1.2);

      // Subtle double-voice shimmer for eerie vocal thickness
      osc2.frequency.setValueAtTime(1092, now);
      osc2.frequency.exponentialRampToValueAtTime(1498, now + 0.09);
      osc2.frequency.exponentialRampToValueAtTime(1344, now + 0.48);
      osc2.frequency.exponentialRampToValueAtTime(1182, now + 0.88);
      osc2.frequency.exponentialRampToValueAtTime(925, now + 1.2);

      // Dual LFO: natural terror vibrato (7.5 Hz) + vocal cord flutter (42 Hz)
      const vibrato = ctx.createOscillator();
      const vibratoG = ctx.createGain();
      vibrato.type = "sine";
      vibrato.frequency.value = 7.5;
      vibratoG.gain.setValueAtTime(12, now);
      vibratoG.gain.linearRampToValueAtTime(34, now + 0.25);
      vibrato.connect(vibratoG);
      vibratoG.connect(osc1.frequency);
      vibratoG.connect(osc2.frequency);

      const flutter = ctx.createOscillator();
      const flutterG = ctx.createGain();
      flutter.type = "sine";
      flutter.frequency.value = 42;
      flutterG.gain.value = 26;
      flutter.connect(flutterG);
      flutterG.connect(osc1.frequency);
      flutterG.connect(osc2.frequency);

      // Tremolo (subtle frantic breath shudder on amplitude)
      const tremolo = ctx.createOscillator();
      const tremoloG = ctx.createGain();
      tremolo.type = "sine";
      tremolo.frequency.value = 18;
      tremoloG.gain.value = 0.06;
      tremolo.connect(tremoloG);
      tremoloG.connect(screamGain.gain);

      // High-band breathy noise source (2.2 kHz+) mixed with glottal wave
      const breath = ctx.createBufferSource();
      breath.buffer = this.noiseBuffer;
      breath.loop = true;
      const breathHp = ctx.createBiquadFilter();
      breathHp.type = "highpass";
      breathHp.frequency.value = 2200;
      const breathGain = ctx.createGain();
      breathGain.gain.setValueAtTime(0.85, now); // crisp /kj/ shriek attack
      breathGain.gain.exponentialRampToValueAtTime(0.32, now + 0.14);
      breathGain.gain.exponentialRampToValueAtTime(0.24, now + 1.15);
      breath.connect(breathHp);
      breathHp.connect(breathGain);

      const srcMix = ctx.createGain();
      srcMix.gain.value = 0.65;
      osc1.connect(srcMix);
      osc2.connect(srcMix);
      breathGain.connect(srcMix);

      // 4-band Japanese soprano "ア" / shriek formant bank
      const formants = [
        { f0: 1900, f1: 1150, q: 3.4, g: 0.72 }, // F1
        { f0: 2850, f1: 2450, q: 4.8, g: 1.00 }, // F2 (piercing shriek core)
        { f0: 3500, f1: 3250, q: 5.5, g: 0.76 }, // F3 (clear feminine presence)
        { f0: 4400, f1: 4400, q: 5.0, g: 0.44 }  // F4 (chilling air edge)
      ];
      formants.forEach((fm) => {
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.Q.value = fm.q;
        bp.frequency.setValueAtTime(fm.f0, now);
        bp.frequency.exponentialRampToValueAtTime(fm.f1, now + 0.11);
        const fg = ctx.createGain();
        fg.gain.value = fm.g;
        srcMix.connect(bp);
        bp.connect(fg);
        fg.connect(screamGain);
      });

      // Subtle low shock thump at scream burst (keeps scream crystal clear)
      const boom = ctx.createOscillator();
      const boomG = ctx.createGain();
      boom.type = "sine";
      boom.frequency.setValueAtTime(112, now);
      boom.frequency.exponentialRampToValueAtTime(36, now + 0.36);
      boomG.gain.setValueAtTime(0.24, now);
      boomG.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      boom.connect(boomG);
      boomG.connect(this.compressor);

      [osc1, osc2, vibrato, flutter, tremolo, breath, boom].forEach((n) => {
        this._gameoverNodes.push(n);
        n.start(now);
        n.stop(now + 1.32);
      });
      this._gameoverNodes.push(screamGain, shaper, dryGain, wetGain, reverb, reverbHp, srcMix, breathHp, breathGain);
    },

    _preloadScream() {
      if (this.screamBuffer || this._screamLoading || !this.ctx || typeof fetch !== "function") return;
      this._screamLoading = true;
      fetch("../reiso/assets/gameover_scream.mp3?v=3")
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error("HTTP " + res.status))))
        .then((buf) => this.ctx.decodeAudioData(buf))
        .then((decoded) => {
          this.screamBuffer = decoded;
        })
        .catch(() => {})
        .finally(() => {
          this._screamLoading = false;
        });
    },

    _playScreamBuffer() {
      if (!this.enabled || !this.ctx || !this.screamBuffer) return false;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const src = ctx.createBufferSource();
      src.buffer = this.screamBuffer;

      const g = ctx.createGain();
      g.gain.value = 0.98;

      src.connect(g);
      g.connect(this.compressor);
      src.start(now);

      this._gameoverNodes.push(src, g);
      return true;
    },

    playScreamNow() {
      this.unlock();
      if (!this.enabled || !this.ctx) return;
      if (!this._playScreamBuffer()) {
        this._preloadScream();
        this._playVocalScream();
      }
    },

    playGameOver() {
      this.unlock();
      this.cancelGameOver();

      if (!this.enabled || !this.ctx) return;

      // Pure silence (0.0s -> 1.75s) -> sudden scream ONLY peaking right at 2.0s climax
      const screamTimer = setTimeout(() => {
        this._vibrate([150, 35, 220, 40, 280]);
        if (this.enabled && this.ctx && this.ctx.state === "running") {
          if (!this._playScreamBuffer()) {
            this._playVocalScream();
          }
        }
      }, 1750);
      this._gameoverTimers.push(screamTimer);
    },

    // --- Stage Gimmick SFX ---
    playFlickerBuzz(intensity = 0.5) {
      if (!this.enabled || !this.ctx || this.activeScene === "gameover") return;
      if (this.ctx.state !== "running") return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const eff = Math.max(0.15, Math.min(1, Number(intensity) || 0.5));
      const dur = 0.16 + eff * 0.22;

      // Fluorescent ballast 100/120Hz hum + subtle electrical crackle
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(100, now);
      osc.frequency.setValueAtTime(120, now + dur * 0.45);
      filter.type = "bandpass";
      filter.frequency.value = 340 + eff * 420;
      filter.Q.value = 2.8;

      const peak = 0.032 + eff * 0.055;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.015);
      g.gain.setValueAtTime(peak * 0.25, now + dur * 0.3);
      g.gain.setValueAtTime(peak * 1.1, now + dur * 0.48);
      g.gain.setValueAtTime(peak * 0.2, now + dur * 0.68);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + dur + 0.03);

      this._playStaticBurst(0.02 + eff * 0.045, 0.09);
    },

    playFogClear() {
      this.unlock();
      if (!this.enabled || !this.ctx || this.activeScene === "gameover") return;
      if (!this.noiseBuffer) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Soft airy mist dispersion sweep
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 1.6;
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(1900, now + 0.38);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.095, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.compressor);
      src.start(now);
      src.stop(now + 0.48);

      // Gentle clearing chime shimmer
      [659.25, 987.77].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now + 0.05 + idx * 0.06);
        og.gain.setValueAtTime(0.0001, now + 0.05 + idx * 0.06);
        og.gain.linearRampToValueAtTime(0.055, now + 0.08 + idx * 0.06);
        og.gain.exponentialRampToValueAtTime(0.0001, now + 0.52 + idx * 0.06);
        osc.connect(og);
        og.connect(this.compressor);
        osc.start(now + 0.05 + idx * 0.06);
        osc.stop(now + 0.62 + idx * 0.06);
      });
    },

    playGazeWarp() {
      this.unlock();
      this._vibrate([55, 30, 85]);
      if (!this.enabled || !this.ctx || this.activeScene === "gameover") return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Dissonant bending warp drone ("eyes met")
      [185, 198, 554].forEach((baseFreq, idx) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = idx === 2 ? "sine" : "sawtooth";
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * (idx === 1 ? 0.68 : 1.18), now + 0.42);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, now + 0.78);
        filter.type = "lowpass";
        filter.frequency.value = idx === 2 ? 2200 : 720;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(idx === 2 ? 0.065 : 0.085, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.82);
        osc.connect(filter);
        filter.connect(g);
        g.connect(this.compressor);
        osc.start(now);
        osc.stop(now + 0.88);
      });
      this._playStaticBurst(0.09, 0.28);
    },

    playHasshakuKnock() {
      this.unlock();
      this._vibrate([45, 70, 45, 70, 65]);
      if (!this.enabled || !this.ctx || this.activeScene === "gameover") return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // 3 hollow wooden door knocks + faint low "po... po..." formant
      [0, 0.2, 0.42].forEach((offset, idx) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(165 - idx * 8, t);
        osc.frequency.exponentialRampToValueAtTime(52, t + 0.085);
        g.gain.setValueAtTime(0.24, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.13);
      });

      this._playPoVoice(0.55);
    },

    playBranchSnap() {
      this.unlock();
      this._vibrate([35, 25, 75]);
      if (!this.enabled || !this.ctx || this.activeScene === "gameover") return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Sharp dried-twig crack transient
      [0, 0.038].forEach((offset, idx) => {
        const t = now + offset;
        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const hp = ctx.createBiquadFilter();
          hp.type = "bandpass";
          hp.frequency.value = idx === 0 ? 2400 : 1650;
          hp.Q.value = 1.9;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(idx === 0 ? 0.34 : 0.2, t + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0001, t + (idx === 0 ? 0.055 : 0.095));
          src.connect(hp);
          hp.connect(g);
          g.connect(this.compressor);
          src.start(t);
          src.stop(t + 0.12);
        }
      });

      const snap = ctx.createOscillator();
      const sg = ctx.createGain();
      snap.type = "triangle";
      snap.frequency.setValueAtTime(420, now);
      snap.frequency.exponentialRampToValueAtTime(88, now + 0.065);
      sg.gain.setValueAtTime(0.22, now);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      snap.connect(sg);
      sg.connect(this.compressor);
      snap.start(now);
      snap.stop(now + 0.1);
    },

    // --- REISO II Hit & Blow SFX ---
    playSlotPlace(idx = 0) {
      this.unlock();
      this._vibrate(10);
      if (!this.enabled || !this.ctx || this.activeScene === "gameover") return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const base = 310 + (Number(idx) || 0) * 42;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.56, now + 0.055);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.08);
    },

    playSlotRemove() {
      this.unlock();
      if (!this.enabled || !this.ctx || this.activeScene === "gameover") return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.05);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.07);
    },

    playHitBlow(hits = 0, blows = 0, k = 3) {
      this.unlock();
      if (hits === k) {
        this._vibrate([40, 35, 60]);
      } else if (hits > 0) {
        this._vibrate([25, 45, 25]);
      } else if (blows > 0) {
        this._vibrate(24);
      } else {
        this._vibrate([18, 28, 18]);
      }
      if (!this.enabled || !this.ctx || this.activeScene === "gameover") return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      if (hits === 0 && blows === 0) {
        // Hollow dull thud for complete miss (0H 0B)
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(128, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.24);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now);
        osc.stop(now + 0.3);
        return;
      }

      // Ascending crystalline resonance pings for each HIT
      const hitNotes = [587.33, 783.99, 987.77, 1174.66];
      let offset = 0;
      for (let i = 0; i < hits; i++) {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = "sine";
        const f = hitNotes[Math.min(i, hitNotes.length - 1)];
        osc.frequency.setValueAtTime(f, t);
        og.gain.setValueAtTime(0.0001, t);
        og.gain.linearRampToValueAtTime(0.16, t + 0.01);
        og.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
        osc.connect(og);
        og.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.42);
        offset += 0.1;
      }

      // Muffled low-mid pulses for each BLOW
      for (let j = 0; j < blows; j++) {
        const t = now + offset + j * 0.085;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const og = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(310 - j * 14, t);
        osc.frequency.exponentialRampToValueAtTime(240, t + 0.13);
        filter.type = "lowpass";
        filter.frequency.value = 680;
        og.gain.setValueAtTime(0.0001, t);
        og.gain.linearRampToValueAtTime(0.12, t + 0.012);
        og.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
        osc.connect(filter);
        filter.connect(og);
        og.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.2);
      }
    },

    playSkillUse(skillId) {
      if (skillId === "rosary" && typeof this.playRosary === "function") {
        this.playRosary(1);
      } else if (skillId === "crystal" && typeof this.playCrystal === "function") {
        this.playCrystal(1);
      } else if (skillId === "barrier" && typeof this.playBarrierCast === "function") {
        this.playBarrierCast(1);
      } else if (typeof this.playScanHit === "function") {
        this.playScanHit(1);
      } else {
        this.playClick();
      }
    }
  };

  global.ReisoSound = ReisoSound;
})(window);
