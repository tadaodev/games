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
        this.droneGain.gain.setTargetAtTime(0.02, now, 0.1);
        this.roomGain.gain.setTargetAtTime(0.05, now, 0.15);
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

    playGameOver(profile) {
      this.unlock();
      this._vibrate([120, 40, 180, 40, 260]);
      if (!this.enabled || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // 120ms silence cut then horror sting + VHS burst
      const t = now + 0.12;

      const stingFreqs = [110, 116.54, 155.56, 311.13, 622.25];
      stingFreqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = i < 2 ? "sawtooth" : "square";
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.86, t + 1.35);

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 1800 - i * 180;

        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.14 / (i * 0.25 + 1), t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);

        osc.connect(filter);
        filter.connect(g);
        g.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 1.5);
      });

      this._playStaticBurst(0.24, 0.72);
      if (profile === "hasshaku") {
        setTimeout(() => {
          if (this.enabled && this.ctx && this.ctx.state === "running") {
            this._playPoVoice(1.0);
          }
        }, 280);
      }
    }
  };

  global.ReisoSound = ReisoSound;
})(window);
