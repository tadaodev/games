/**
 * 霊掃 弐（れいそう・に） / REISO II — Hit & Blow (Mastermind / Numer0n) Game Logic
 * Spot-linked horror deduction puzzle with 0-turn pre-chant exorcism skills (max 1/turn),
 * analog EMF radar, stage anomalies, and pure-silence-to-scream gameover cut-ins.
 */
(function () {
  "use strict";

  const SAVE_KEY = "reiso2_progress_v1";
  const SYMBOLS = window.REISO2_SYMBOLS || [];
  const TOOLS = window.REISO2_TOOLS || {};
  const STAGES = window.REISO2_STAGES || [];
  const UPCOMING = window.REISO2_UPCOMING || [];
  const Sound = window.ReisoSound;
  const YT = window.YTWrapper;

  // --- Persistent Progress ---
  let progress = {
    cleared: {},
    audioEnabled: true
  };

  // --- App State ---
  let activeScreen = "title";
  let pendingLoadoutStage = null;
  let pendingBonusCounts = {};
  let gameState = null;

  let toastTimer = null;
  let cutinTimer = null;
  let emfRafId = null;
  let emfPhase = 0;
  let flickerTimer = null;
  let flickerOffTimer = null;
  let gazeTimer = null;
  let introTimer = null;
  let introClickHandler = null;

  const $ = (id) => document.getElementById(id);
  const el = {
    app: $("app"),
    titleScreen: $("title-screen"),
    stageScreen: $("stage-screen"),
    playScreen: $("play-screen"),
    stageList: $("stage-list"),
    upcomingList: $("upcoming-list"),
    screenFlash: $("screen-flash"),
    toast: $("toast"),

    // Play HUD
    hudStageNum: $("hud-stage-num"),
    hudStageTitle: $("hud-stage-title"),
    hudSpec: $("hud-spec"),
    hudGimmickPill: $("hud-gimmick-pill"),
    emfLeds: $("emf-leds"),
    emfCanvas: $("emf-canvas"),
    threatLabel: $("threat-label"),
    logStrip: $("log-strip"),
    logText: $("log-text"),

    // History & Spots & Palette
    historyList: $("history-list"),
    historyCountLabel: $("history-count-label"),
    spotsMapBg: $("spots-map-bg"),
    spotSlots: $("spot-slots"),
    modeIndicator: $("mode-indicator"),
    btnClearGuess: $("btn-clear-guess"),
    toolMemo: $("tool-memo"),
    btnSubmit: $("btn-submit"),
    symbolPalette: $("symbol-palette"),

    // Skills
    skillBtns: {
      flashlight: $("skill-flashlight"),
      rosary: $("skill-rosary"),
      barrier: $("skill-barrier"),
      crystal: $("skill-crystal")
    },
    skillBadges: {
      flashlight: $("badge-flashlight"),
      rosary: $("badge-rosary"),
      barrier: $("badge-barrier"),
      crystal: $("badge-crystal")
    },

    // Modals & Overlays
    loadoutModal: $("loadout-modal"),
    loadoutStageNum: $("loadout-stage-num"),
    loadoutStageTitle: $("loadout-stage-title"),
    loadoutBrief: $("loadout-brief"),
    loadoutSlotCount: $("loadout-slot-count"),
    loadoutControls: $("loadout-controls"),
    loadoutTotalRow: $("loadout-total-row"),
    helpModal: $("help-modal"),
    stageIntroBanner: $("stage-intro-banner"),
    stageIntroTitle: $("stage-intro-title"),
    stageIntroGimmick: $("stage-intro-gimmick"),
    gameoverCutin: $("gameover-cutin"),
    cutinVideo: $("cutin-video"),
    cutinImgWrap: $("cutin-img-wrap"),
    cutinImg: $("cutin-img"),
    cutinQuote: $("cutin-quote"),
    resultModal: $("result-modal"),
    resultTag: $("result-tag"),
    resultTitle: $("result-title"),
    resultQuote: $("result-quote"),
    resultAnswer: $("result-answer"),
    resultStats: $("result-stats"),
    btnResultNext: $("btn-result-next"),
    btnResultRetry: $("btn-result-retry"),
    btnResultStages: $("btn-result-stages")
  };

  const emfCtx = el.emfCanvas.getContext("2d");

  // --- Helpers ---
  function getSymbol(symId) {
    return SYMBOLS.find((s) => s.id === symId) || null;
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add("hidden"), 2300);
  }

  function clearToast() {
    clearTimeout(toastTimer);
    toastTimer = null;
    el.toast.classList.add("hidden");
  }

  function setLog(msg, tone = "") {
    el.logText.textContent = msg;
    el.logStrip.className = "log-strip" + (tone ? ` log-${tone}` : "");
  }

  function flashScreen(type, ms = 250) {
    el.screenFlash.className = "screen-flash " + type;
    setTimeout(() => {
      el.screenFlash.className = "screen-flash";
    }, ms);
  }

  function shakeScreen() {
    el.app.classList.remove("shake");
    void el.app.offsetWidth;
    el.app.classList.add("shake");
  }

  function syncMuteButtons() {
    const icon = progress.audioEnabled ? "🔊" : "🔇";
    document.querySelectorAll(".mute-icon").forEach((n) => { n.textContent = icon; });
  }

  function toggleAudio() {
    progress.audioEnabled = !progress.audioEnabled;
    if (Sound) {
      Sound.unlock();
      Sound.setEnabled(progress.audioEnabled);
    }
    syncMuteButtons();
    saveProgress();
    if (progress.audioEnabled && Sound) Sound.playClick();
  }

  function saveProgress() {
    if (YT) YT.saveProgress(SAVE_KEY, progress);
    else {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch (_) {}
    }
  }

  async function loadProgress() {
    try {
      const loaded = YT
        ? await YT.loadProgress(SAVE_KEY)
        : JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (loaded && typeof loaded === "object") {
        progress.cleared = loaded.cleared || {};
        if (typeof loaded.audioEnabled === "boolean") {
          progress.audioEnabled = loaded.audioEnabled;
        }
      }
    } catch (_) {}
    if (Sound) Sound.setEnabled(progress.audioEnabled);
    syncMuteButtons();
  }

  // --- Screen Navigation ---
  function showScreen(name) {
    activeScreen = name;
    el.titleScreen.classList.toggle("hidden", name !== "title");
    el.stageScreen.classList.toggle("hidden", name !== "stages");
    el.playScreen.classList.toggle("hidden", name !== "play");

    if (name !== "play") {
      stopGimmickEffects();
      clearToast();
      document.body.dataset.threat = "low";
      if (Sound) Sound.setScene("title");
    } else if (Sound) {
      Sound.setScene("play");
    }

    if (name === "stages") renderStageList();
  }

  // --- Stage Select ---
  function renderStageList() {
    el.stageList.innerHTML = "";
    STAGES.forEach((stage) => {
      const rec = progress.cleared[stage.id];
      const card = document.createElement("button");
      card.type = "button";
      card.className = "stage-card";

      const thumb = document.createElement("div");
      thumb.className = "stage-thumb";
      thumb.style.backgroundImage = `url('${stage.image}')`;

      const meta = document.createElement("div");
      meta.className = "stage-meta";

      const numRow = document.createElement("div");
      numRow.className = "stage-num-row";
      numRow.textContent = `${stage.number}・${stage.slots.length}箇所 / 候補${stage.symbolCount}種`;

      const name = document.createElement("div");
      name.className = "stage-name";
      name.textContent = stage.title;

      const loc = document.createElement("div");
      loc.className = "stage-loc";
      loc.textContent = stage.location;

      const tags = document.createElement("div");
      tags.className = "stage-tags";

      const loTag = document.createElement("span");
      if (stage.allowLoadout) {
        loTag.className = "mini-pill loadout-pill";
        loTag.textContent = `持ち込み +${stage.loadoutSlots}枠`;
      } else {
        loTag.className = "mini-pill";
        loTag.textContent = "基本装備のみ";
      }
      tags.appendChild(loTag);

      if (stage.gimmickBadge) {
        const gmTag = document.createElement("span");
        gmTag.className = "mini-pill gimmick-pill";
        gmTag.textContent = stage.gimmickBadge;
        tags.appendChild(gmTag);
      }

      if (rec) {
        const rankTag = document.createElement("span");
        rankTag.className = "mini-pill rank-pill";
        rankTag.textContent = `最高 ${rec.rank} (${rec.score}pt)`;
        tags.appendChild(rankTag);
      }

      meta.appendChild(numRow);
      meta.appendChild(name);
      meta.appendChild(loc);
      meta.appendChild(tags);

      card.appendChild(thumb);
      card.appendChild(meta);

      if (rec) {
        const stamp = document.createElement("div");
        stamp.className = "stage-clear-stamp";
        stamp.textContent = "除霊済";
        card.appendChild(stamp);
      }

      card.addEventListener("click", () => {
        if (Sound) Sound.playClick();
        if (stage.allowLoadout) openLoadoutModal(stage);
        else startStage(stage, {});
      });

      el.stageList.appendChild(card);
    });

    el.upcomingList.innerHTML = "";
    UPCOMING.forEach((txt) => {
      const li = document.createElement("li");
      li.textContent = txt;
      el.upcomingList.appendChild(li);
    });
  }

  // --- Loadout Modal ---
  function openLoadoutModal(stage) {
    pendingLoadoutStage = stage;
    pendingBonusCounts = {};
    stage.allowedBonusTools.forEach((id) => { pendingBonusCounts[id] = 0; });
    stage.defaultBonus.forEach((id) => {
      pendingBonusCounts[id] = (pendingBonusCounts[id] || 0) + 1;
    });

    el.loadoutStageNum.textContent = `${stage.number}・${stage.slots.length}箇所 / 候補${stage.symbolCount}種`;
    el.loadoutStageTitle.textContent = stage.title;
    el.loadoutBrief.textContent = stage.briefing;
    renderLoadoutControls();
    el.loadoutModal.classList.remove("hidden");
  }

  function getPendingUsedSlots() {
    return Object.values(pendingBonusCounts).reduce((a, b) => a + b, 0);
  }

  function renderLoadoutControls() {
    const stage = pendingLoadoutStage;
    if (!stage) return;
    const used = getPendingUsedSlots();
    const maxSlots = stage.loadoutSlots;
    el.loadoutSlotCount.textContent = `${used} / ${maxSlots}`;

    el.loadoutControls.innerHTML = "";
    stage.allowedBonusTools.forEach((toolId) => {
      const def = TOOLS[toolId];
      const count = pendingBonusCounts[toolId] || 0;
      const cap = def.maxPerLoadout || maxSlots;

      const row = document.createElement("div");
      row.className = "loadout-row";

      const icon = document.createElement("div");
      icon.className = "loadout-row-icon";
      const img = document.createElement("img");
      img.src = def.iconImg;
      img.alt = def.shortName;
      icon.appendChild(img);

      const info = document.createElement("div");
      info.className = "loadout-row-info";
      info.innerHTML = `<strong>${def.name}</strong><span>${def.desc}</span>`;

      const stepper = document.createElement("div");
      stepper.className = "stepper";

      const btnMinus = document.createElement("button");
      btnMinus.type = "button";
      btnMinus.textContent = "−";
      btnMinus.disabled = count <= 0;
      btnMinus.addEventListener("click", () => {
        if (pendingBonusCounts[toolId] > 0) {
          pendingBonusCounts[toolId]--;
          if (Sound) Sound.playClick();
          renderLoadoutControls();
        }
      });

      const val = document.createElement("span");
      val.className = "step-val";
      val.textContent = String(count);

      const btnPlus = document.createElement("button");
      btnPlus.type = "button";
      btnPlus.textContent = "+";
      btnPlus.disabled = used >= maxSlots || count >= cap;
      btnPlus.addEventListener("click", () => {
        if (getPendingUsedSlots() < maxSlots && (pendingBonusCounts[toolId] || 0) < cap) {
          pendingBonusCounts[toolId] = (pendingBonusCounts[toolId] || 0) + 1;
          if (Sound) Sound.playClick();
          renderLoadoutControls();
        }
      });

      stepper.appendChild(btnMinus);
      stepper.appendChild(val);
      stepper.appendChild(btnPlus);

      row.appendChild(icon);
      row.appendChild(info);
      row.appendChild(stepper);
      el.loadoutControls.appendChild(row);
    });

    el.loadoutTotalRow.innerHTML = "";
    ["flashlight", "rosary", "barrier", "crystal"].forEach((id) => {
      const def = TOOLS[id];
      const total = (stage.baseLoadout[id] || 0) + (pendingBonusCounts[id] || 0);
      const pill = document.createElement("span");
      pill.className = "mini-pill";
      pill.textContent = `${def.shortName} ×${total}`;
      el.loadoutTotalRow.appendChild(pill);
    });
  }

  // --- Match Initialization ---
  function startStage(stage, bonusCounts) {
    const k = stage.slots.length;
    const pool = SYMBOLS.slice(0, stage.symbolCount);
    const shuffled = pool.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const secret = shuffled.slice(0, k).map((s) => s.id);

    const skills = {
      flashlight: (stage.baseLoadout.flashlight || 0) + (bonusCounts.flashlight || 0),
      rosary: (stage.baseLoadout.rosary || 0) + (bonusCounts.rosary || 0),
      barrier: (stage.baseLoadout.barrier || 0) + (bonusCounts.barrier || 0),
      crystal: (stage.baseLoadout.crystal || 0) + (bonusCounts.crystal || 0)
    };

    gameState = {
      stage,
      k,
      pool,
      secret,
      turnsUsed: 0,
      maxTurns: stage.maxTurns,
      lastBonusCounts: { ...bonusCounts },
      skills,
      skillUsedThisTurn: false,
      pendingSkill: null, // null | 'flashlight' | 'barrier' | 'crystal'
      memoMode: false,
      memoMarks: {}, // symId -> 'x' | 'star'
      lockedSlots: Array(k).fill(null), // symId or null
      currentGuess: Array(k).fill(null), // symId or null
      activeSlot: 0,
      confirmedSymbols: new Set(),
      eliminatedSymbols: new Set(),
      history: [], // { turn, guess: [symId...], hits, blows, veiledIdx: number|null }
      jammedSymbol: null,
      lastKnockThreshold: 0,
      status: "playing",
      spike: 0.25
    };

    clearTimeout(cutinTimer);
    stopGimmickEffects();
    clearToast();
    if (Sound && typeof Sound.cancelGameOver === "function") Sound.cancelGameOver();
    stopCutinVideo();
    el.gameoverCutin.classList.add("hidden");
    el.resultModal.classList.add("hidden");
    el.loadoutModal.classList.add("hidden");
    el.resultAnswer.classList.add("hidden");

    if (stage.gameoverVideo) {
      el.cutinVideo.src = stage.gameoverVideo;
      if (stage.gameoverPoster) el.cutinVideo.poster = stage.gameoverPoster;
      el.cutinVideo.load();
    }

    el.hudStageNum.textContent = stage.number;
    el.hudStageTitle.textContent = stage.title;
    el.hudSpec.textContent = `${k} / ${stage.symbolCount}`;
    el.spotsMapBg.style.backgroundImage = stage.mapImage ? `url('${stage.mapImage}')` : "none";
    el.spotSlots.style.setProperty("--k", String(k));

    showScreen("play");
    setLog(stage.briefing);
    syncThreat();
    renderAll();
    showStageIntro(stage);
    if (stage.gimmick === "flicker") scheduleFlicker();
  }

  // --- Stage Gimmicks ---
  function hideStageIntro() {
    if (introTimer) {
      clearTimeout(introTimer);
      introTimer = null;
    }
    if (el.stageIntroBanner) {
      if (introClickHandler) {
        el.stageIntroBanner.removeEventListener("click", introClickHandler);
        introClickHandler = null;
      }
      el.stageIntroBanner.classList.add("hidden");
    }
  }

  function showStageIntro(stage) {
    hideStageIntro();
    if (!el.stageIntroBanner) return;
    el.stageIntroTitle.textContent = `${stage.number}　${stage.title}`;
    el.stageIntroGimmick.textContent = stage.gimmickName || stage.gimmickBadge || "";
    el.stageIntroBanner.classList.remove("hidden");
    introClickHandler = () => hideStageIntro();
    el.stageIntroBanner.addEventListener("click", introClickHandler);
    introTimer = setTimeout(hideStageIntro, 2200);
  }

  function stopGimmickEffects() {
    if (flickerTimer) { clearTimeout(flickerTimer); flickerTimer = null; }
    if (flickerOffTimer) { clearTimeout(flickerOffTimer); flickerOffTimer = null; }
    if (gazeTimer) { clearTimeout(gazeTimer); gazeTimer = null; }
    if (el.playScreen) el.playScreen.classList.remove("gimmick-flicker", "gaze-warp");
    hideStageIntro();
  }

  function getThreatRatio() {
    if (!gameState) return 0;
    return Math.max(0, Math.min(1, gameState.turnsUsed / gameState.maxTurns));
  }

  function scheduleFlicker() {
    if (flickerTimer) { clearTimeout(flickerTimer); flickerTimer = null; }
    if (
      activeScreen !== "play" ||
      !gameState ||
      gameState.status !== "playing" ||
      gameState.stage.gimmick !== "flicker"
    ) return;
    const ratio = getThreatRatio();
    const rem = Math.max(0, gameState.maxTurns - gameState.turnsUsed);
    const delay = rem <= 1 || ratio >= 0.78 ? 1900 : ratio >= 0.5 ? 3200 : ratio >= 0.25 ? 4900 : 6800;
    flickerTimer = setTimeout(() => {
      flickerTimer = null;
      if (activeScreen !== "play" || !gameState || gameState.status !== "playing") return;
      const dur = rem <= 1 || ratio >= 0.78 ? 480 : ratio >= 0.5 ? 380 : 280;
      el.playScreen.classList.remove("gimmick-flicker");
      void el.playScreen.offsetWidth;
      el.playScreen.classList.add("gimmick-flicker");
      if (flickerOffTimer) clearTimeout(flickerOffTimer);
      flickerOffTimer = setTimeout(() => {
        el.playScreen.classList.remove("gimmick-flicker");
        flickerOffTimer = null;
      }, dur);
      if (Sound && typeof Sound.playFlickerBuzz === "function") {
        Sound.playFlickerBuzz(rem <= 1 ? 0.95 : ratio);
      }
      scheduleFlicker();
    }, delay);
  }

  function triggerGazeWarp() {
    el.playScreen.classList.remove("gaze-warp");
    void el.playScreen.offsetWidth;
    el.playScreen.classList.add("gaze-warp");
    if (gazeTimer) clearTimeout(gazeTimer);
    gazeTimer = setTimeout(() => {
      el.playScreen.classList.remove("gaze-warp");
      gazeTimer = null;
    }, 880);
    if (Sound && typeof Sound.playGazeWarp === "function") Sound.playGazeWarp();
    flashScreen("miss", 200);
    shakeScreen();
  }

  function clearHistoryFog() {
    if (!gameState) return 0;
    let count = 0;
    gameState.history.forEach((h) => {
      if (h.veiledIdx !== null) {
        h.veiledIdx = null;
        count++;
      }
    });
    if (count > 0 && Sound && typeof Sound.playFogClear === "function") {
      Sound.playFogClear();
    }
    return count;
  }

  function getHistoryFogCount() {
    if (!gameState) return 0;
    return gameState.history.filter((h) => h.veiledIdx !== null).length;
  }

  // --- Threat & Radar ---
  function syncThreat() {
    if (!gameState) return;
    const ratio = getThreatRatio();
    const remTurns = Math.max(0, gameState.maxTurns - gameState.turnsUsed);
    let tier = "low";
    let label = "静寂";
    let lit = 1;

    if (remTurns <= 1) {
      tier = "critical";
      label = "すぐ後ろにいる";
      lit = 5;
    } else if (ratio >= 0.72) {
      tier = "high";
      label = "危険接近";
      lit = 4;
    } else if (ratio >= 0.5) {
      tier = "high";
      label = "高反応";
      lit = 4;
    } else if (ratio >= 0.3) {
      tier = "mid";
      label = "接近中";
      lit = 3;
    } else if (ratio >= 0.12) {
      tier = "low";
      label = "微弱反応";
      lit = 2;
    }

    document.body.dataset.threat = gameState.status === "clear" ? "low" : tier;
    el.threatLabel.textContent = gameState.status === "clear" ? "沈静" : label;

    el.emfLeds.querySelectorAll(".led").forEach((led, idx) => {
      led.className = "led";
      if (gameState.status !== "clear" && idx < lit) led.classList.add(`on-${idx + 1}`);
    });

    if (Sound) {
      Sound.setThreatLevel(remTurns <= 1 ? 0.96 : ratio, gameState.stage.soundProfile, false);
    }
  }

  // --- Rendering ---
  function renderAll() {
    if (!gameState) return;
    renderGimmickPill();
    renderHistory();
    renderSpots();
    renderPalette();
    renderSkills();
    renderModeAndSubmit();
  }

  function renderGimmickPill() {
    el.hudGimmickPill.classList.remove("is-warn", "is-danger");
    const g = gameState.stage.gimmick;
    if (g === "flicker") {
      const ratio = getThreatRatio();
      const rem = Math.max(0, gameState.maxTurns - gameState.turnsUsed);
      if (gameState.status === "clear") {
        el.hudGimmickPill.textContent = "照明安定";
      } else if (rem <= 1 || ratio >= 0.72) {
        el.hudGimmickPill.textContent = "蛍光灯 危険明滅";
        el.hudGimmickPill.classList.add("is-danger");
      } else if (ratio >= 0.35) {
        el.hudGimmickPill.textContent = "蛍光灯 激化中";
        el.hudGimmickPill.classList.add("is-warn");
      } else {
        el.hudGimmickPill.textContent = "蛍光灯不安定";
      }
    } else if (g === "fog_gaze") {
      const fc = getHistoryFogCount();
      if (fc > 0) {
        el.hudGimmickPill.textContent = `濃霧履歴 ${fc}件`;
        el.hudGimmickPill.classList.add("is-warn");
      } else {
        el.hudGimmickPill.textContent = "濃霧履歴・視線";
      }
    } else if (g === "knock_ban") {
      if (gameState.jammedSymbol) {
        const s = getSymbol(gameState.jammedSymbol);
        el.hudGimmickPill.textContent = `封印中: ${s ? s.name : "?"}`;
        el.hudGimmickPill.classList.add("is-danger");
      } else {
        const interval = gameState.stage.knockInterval || 3;
        const due = gameState.turnsUsed % interval === interval - 1;
        el.hudGimmickPill.textContent = due ? "気配強まる / 妨害" : "ぽ…ぽ…妨害";
        if (due) el.hudGimmickPill.classList.add("is-warn");
      }
    } else {
      el.hudGimmickPill.textContent = gameState.stage.gimmickBadge || "";
    }
  }

  function renderHistory() {
    el.historyList.innerHTML = "";
    const hist = gameState.history;
    el.historyCountLabel.textContent = hist.length > 0 ? `記録 ${hist.length}件` : "重複なし";

    if (hist.length === 0) {
      const empty = document.createElement("div");
      empty.className = "history-empty";
      empty.textContent = "まだ照合記録はありません。";
      el.historyList.appendChild(empty);
      return;
    }

    hist.forEach((entry, rowIdx) => {
      const row = document.createElement("div");
      row.className = "history-row" + (rowIdx === hist.length - 1 ? " is-latest" : "");

      const turnNum = document.createElement("span");
      turnNum.className = "history-turn";
      turnNum.textContent = `#${entry.turn}`;
      row.appendChild(turnNum);

      const syms = document.createElement("div");
      syms.className = "history-syms";
      entry.guess.forEach((symId, sIdx) => {
        const s = getSymbol(symId);
        const pill = document.createElement("span");
        pill.className = "h-sym" + (entry.veiledIdx === sIdx ? " fog-veiled" : "");
        if (s && entry.veiledIdx !== sIdx) {
          pill.style.borderColor = `${s.color}55`;
          pill.innerHTML = `<span>${s.icon}</span><span class="h-lbl">${s.name}</span>`;
        } else if (s) {
          pill.innerHTML = `<span>${s.icon}</span>`;
        }
        syms.appendChild(pill);
      });
      row.appendChild(syms);

      const sc = document.createElement("div");
      sc.className = "history-score";
      const hPill = document.createElement("span");
      hPill.className = "score-pill score-h" + (entry.hits === 0 ? " zero" : "");
      hPill.textContent = `${entry.hits}H`;
      const bPill = document.createElement("span");
      bPill.className = "score-pill score-b" + (entry.blows === 0 ? " zero" : "");
      bPill.textContent = `${entry.blows}B`;
      sc.appendChild(hPill);
      sc.appendChild(bPill);
      row.appendChild(sc);

      el.historyList.appendChild(row);
    });

    el.historyList.scrollTop = el.historyList.scrollHeight;
  }

  function renderSpots() {
    el.spotSlots.innerHTML = "";
    const k = gameState.k;
    const pSkill = gameState.pendingSkill;

    for (let i = 0; i < k; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "spot-slot";
      const lockedId = gameState.lockedSlots[i];
      const symId = lockedId || gameState.currentGuess[i];
      const sym = symId ? getSymbol(symId) : null;

      if (lockedId) btn.classList.add("is-locked");
      if (!lockedId && gameState.activeSlot === i && !pSkill && gameState.status === "playing") {
        btn.classList.add("is-active");
      }
      if (
        !lockedId &&
        gameState.status === "playing" &&
        (pSkill === "crystal" || pSkill === "barrier")
      ) {
        btn.classList.add("is-skill-target");
      }

      const lbl = document.createElement("span");
      lbl.className = "spot-label";
      lbl.textContent = gameState.stage.slots[i];
      btn.appendChild(lbl);

      if (sym) {
        const ic = document.createElement("span");
        ic.className = "spot-sym-icon";
        ic.textContent = sym.icon;
        const nm = document.createElement("span");
        nm.className = "spot-sym-name";
        nm.textContent = sym.name;
        btn.style.borderColor = lockedId ? "rgba(184,37,37,0.82)" : `${sym.color}88`;
        btn.appendChild(ic);
        btn.appendChild(nm);
      } else {
        const empty = document.createElement("span");
        empty.className = "spot-empty-mark";
        empty.textContent = "＋";
        btn.appendChild(empty);
      }

      if (lockedId) {
        const seal = document.createElement("img");
        seal.src = "../reiso/assets/icons/seal_purified.webp";
        seal.alt = "封";
        seal.className = "spot-seal-overlay";
        seal.onerror = function () { this.remove(); };
        btn.appendChild(seal);
      }

      btn.addEventListener("click", () => handleSpotClick(i));
      el.spotSlots.appendChild(btn);
    }
  }

  function renderPalette() {
    el.symbolPalette.innerHTML = "";
    const pSkill = gameState.pendingSkill;

    gameState.pool.forEach((sym) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sym-btn";
      const isPlaced = gameState.currentGuess.includes(sym.id);
      const isConfirmed = gameState.confirmedSymbols.has(sym.id);
      const isEliminated = gameState.eliminatedSymbols.has(sym.id);
      const isJammed = gameState.jammedSymbol === sym.id;
      const memo = gameState.memoMarks[sym.id];

      if (isPlaced) btn.classList.add("is-placed");
      if (isConfirmed && !isEliminated) btn.classList.add("is-confirmed");
      if (isEliminated) btn.classList.add("is-eliminated");
      if (isJammed) btn.classList.add("is-jammed");
      if (pSkill === "flashlight" && !isEliminated && !isConfirmed && gameState.status === "playing") {
        btn.classList.add("is-skill-target");
      }

      const ic = document.createElement("span");
      ic.className = "sym-icon";
      ic.textContent = sym.icon;
      const nm = document.createElement("span");
      nm.className = "sym-name";
      nm.textContent = sym.name;
      btn.appendChild(ic);
      btn.appendChild(nm);

      if (memo && !isEliminated && !isJammed) {
        const m = document.createElement("span");
        m.className = `sym-memo memo-${memo}`;
        m.textContent = memo === "x" ? "×" : "★";
        btn.appendChild(m);
      }

      // Long press / right-click for quick memo
      let lpTimer = null;
      let lpFired = false;
      const clearLp = () => {
        if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; }
      };
      btn.addEventListener("pointerdown", (e) => {
        if (e.button === 2) return;
        lpFired = false;
        clearLp();
        lpTimer = setTimeout(() => {
          lpFired = true;
          toggleSymbolMemo(sym.id);
        }, 380);
      });
      btn.addEventListener("pointerup", clearLp);
      btn.addEventListener("pointerleave", clearLp);
      btn.addEventListener("pointercancel", clearLp);
      btn.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        clearLp();
        toggleSymbolMemo(sym.id);
      });
      btn.addEventListener("click", () => {
        if (lpFired) { lpFired = false; return; }
        handleSymbolClick(sym.id);
      });

      el.symbolPalette.appendChild(btn);
    });
  }

  function renderSkills() {
    ["flashlight", "rosary", "barrier", "crystal"].forEach((id) => {
      const btn = el.skillBtns[id];
      const badge = el.skillBadges[id];
      const count = gameState.skills[id] || 0;
      badge.textContent = `×${count}`;
      btn.classList.toggle("active", gameState.pendingSkill === id);
      const barrierBlocked = id === "barrier" && gameState.history.length === 0;
      btn.disabled = count <= 0 || gameState.skillUsedThisTurn || gameState.status !== "playing" || barrierBlocked;
    });
  }

  function renderModeAndSubmit() {
    el.toolMemo.classList.toggle("active", gameState.memoMode);
    el.modeIndicator.className = "mode-indicator";

    if (gameState.pendingSkill === "flashlight") {
      el.modeIndicator.textContent = "懐中電灯：候補を選択";
      el.modeIndicator.classList.add("skill-active");
    } else if (gameState.pendingSkill === "crystal") {
      el.modeIndicator.textContent = "水晶：箇所を選択";
      el.modeIndicator.classList.add("skill-active");
    } else if (gameState.pendingSkill === "barrier") {
      el.modeIndicator.textContent = "結界石：箇所を選択";
      el.modeIndicator.classList.add("skill-active");
    } else if (gameState.memoMode) {
      el.modeIndicator.textContent = "メモ中：× / ★";
    } else {
      const filled = gameState.currentGuess.filter(Boolean).length;
      el.modeIndicator.textContent =
        filled === gameState.k ? "準備完了：照合せよ" : `候補配置 (${filled}/${gameState.k})`;
    }

    const canSubmit =
      gameState.status === "playing" &&
      !gameState.pendingSkill &&
      gameState.currentGuess.every(Boolean) &&
      !(gameState.jammedSymbol && gameState.currentGuess.includes(gameState.jammedSymbol));
    el.btnSubmit.disabled = !canSubmit;
  }

  // --- Interaction ---
  function findNextEmptyUnlockedSlot(fromIdx = 0) {
    for (let step = 0; step < gameState.k; step++) {
      const idx = (fromIdx + step) % gameState.k;
      if (!gameState.lockedSlots[idx] && !gameState.currentGuess[idx]) return idx;
    }
    return -1;
  }

  function toggleSymbolMemo(symId) {
    if (!gameState || gameState.status !== "playing") return;
    if (gameState.eliminatedSymbols.has(symId)) return;
    const cur = gameState.memoMarks[symId] || null;
    if (cur === null) gameState.memoMarks[symId] = "x";
    else if (cur === "x") gameState.memoMarks[symId] = "star";
    else delete gameState.memoMarks[symId];
    if (Sound) Sound.playMemo();
    renderPalette();
  }

  function handleSpotClick(idx) {
    if (!gameState || gameState.status !== "playing") return;
    if (Sound) Sound.unlock();

    if (gameState.pendingSkill === "crystal") {
      executeCrystalOnSpot(idx);
      return;
    }
    if (gameState.pendingSkill === "barrier") {
      executeBarrierOnSpot(idx);
      return;
    }

    if (gameState.lockedSlots[idx]) {
      showToast("この箇所は封印確定済みです");
      return;
    }
    if (gameState.currentGuess[idx]) {
      gameState.currentGuess[idx] = null;
      gameState.activeSlot = idx;
      if (Sound) Sound.playSlotRemove();
    } else {
      gameState.activeSlot = idx;
      if (Sound) Sound.playClick();
    }
    renderSpots();
    renderPalette();
    renderModeAndSubmit();
  }

  function handleSymbolClick(symId) {
    if (!gameState || gameState.status !== "playing") return;
    if (Sound) Sound.unlock();

    if (gameState.pendingSkill === "flashlight") {
      executeFlashlightOnSymbol(symId);
      return;
    }
    if (gameState.memoMode) {
      toggleSymbolMemo(symId);
      return;
    }
    if (gameState.jammedSymbol === symId) {
      showToast("「ぽ…ぽ…」この候補は今の手番だけ封印中");
      return;
    }
    if (gameState.eliminatedSymbols.has(symId)) {
      showToast("除外済みの外れ候補です");
      return;
    }

    // If already placed in an unlocked slot, remove it
    const existingIdx = gameState.currentGuess.indexOf(symId);
    if (existingIdx !== -1) {
      if (gameState.lockedSlots[existingIdx]) {
        showToast("すでに正解箇所に封印済みです");
        return;
      }
      gameState.currentGuess[existingIdx] = null;
      gameState.activeSlot = existingIdx;
      if (Sound) Sound.playSlotRemove();
      renderSpots();
      renderPalette();
      renderModeAndSubmit();
      return;
    }

    // Choose target unlocked slot
    let target = gameState.activeSlot;
    if (target < 0 || target >= gameState.k || gameState.lockedSlots[target]) {
      target = findNextEmptyUnlockedSlot(0);
    }
    if (target === -1) {
      // All unlocked slots filled — pick first unlocked slot to replace
      for (let i = 0; i < gameState.k; i++) {
        if (!gameState.lockedSlots[i]) { target = i; break; }
      }
    }
    if (target === -1) return;

    gameState.currentGuess[target] = symId;
    if (Sound) Sound.playSlotPlace(target);

    const nextEmpty = findNextEmptyUnlockedSlot((target + 1) % gameState.k);
    gameState.activeSlot = nextEmpty !== -1 ? nextEmpty : target;

    renderSpots();
    renderPalette();
    renderModeAndSubmit();
  }

  function clearUnlockedGuess() {
    if (!gameState || gameState.status !== "playing") return;
    for (let i = 0; i < gameState.k; i++) {
      if (!gameState.lockedSlots[i]) gameState.currentGuess[i] = null;
    }
    gameState.activeSlot = findNextEmptyUnlockedSlot(0);
    if (Sound) Sound.playSlotRemove();
    renderSpots();
    renderPalette();
    renderModeAndSubmit();
  }

  // --- 0-Turn Pre-Chant Skills ---
  function handleSkillClick(skillId) {
    if (!gameState || gameState.status !== "playing") return;
    if (Sound) Sound.unlock();

    if (gameState.pendingSkill === skillId) {
      gameState.pendingSkill = null;
      if (Sound) Sound.playClick();
      renderAll();
      return;
    }
    if (gameState.skillUsedThisTurn) {
      showToast("除霊スキルは1手につき1回まで（まず照合せよ）");
      return;
    }
    if ((gameState.skills[skillId] || 0) <= 0) return;

    if (skillId === "rosary") {
      executeRosary();
      return;
    }
    if (skillId === "barrier" && gameState.history.length === 0) {
      showToast("結界石は1回以上照合した後に使える");
      return;
    }

    gameState.memoMode = false;
    gameState.pendingSkill = skillId;
    if (Sound) Sound.playClick();
    renderAll();
  }

  function executeFlashlightOnSymbol(symId) {
    if (gameState.eliminatedSymbols.has(symId) || gameState.confirmedSymbols.has(symId)) {
      showToast("すでに判明している候補です");
      return;
    }
    const sym = getSymbol(symId);
    const inSecret = gameState.secret.includes(symId);

    gameState.skills.flashlight--;
    gameState.skillUsedThisTurn = true;
    gameState.pendingSkill = null;
    if (Sound) Sound.playSkillUse("flashlight");
    gameState.spike = inSecret ? 0.72 : 0.34;

    if (inSecret) {
      gameState.confirmedSymbols.add(symId);
      setLog(`懐中電灯：「${sym.icon}${sym.name}」は答えに含まれる！（位置は未確定）`, "hit");
      showToast(`「${sym.name}」は答えに含まれる！`);
    } else {
      gameState.eliminatedSymbols.add(symId);
      const placedIdx = gameState.currentGuess.indexOf(symId);
      if (placedIdx !== -1 && !gameState.lockedSlots[placedIdx]) {
        gameState.currentGuess[placedIdx] = null;
        gameState.activeSlot = placedIdx;
      }
      setLog(`懐中電灯：「${sym.icon}${sym.name}」は反応なし……除外確定。`);
      showToast(`「${sym.name}」は外れ候補（除外）`);
    }
    renderAll();
  }

  function executeRosary() {
    const wrongPool = gameState.pool
      .map((s) => s.id)
      .filter((id) => !gameState.secret.includes(id) && !gameState.eliminatedSymbols.has(id));
    if (wrongPool.length === 0) {
      showToast("これ以上除外できる外れ候補がありません");
      return;
    }
    for (let i = wrongPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [wrongPool[i], wrongPool[j]] = [wrongPool[j], wrongPool[i]];
    }
    const picked = wrongPool.slice(0, 2);
    picked.forEach((id) => {
      gameState.eliminatedSymbols.add(id);
      const pIdx = gameState.currentGuess.indexOf(id);
      if (pIdx !== -1 && !gameState.lockedSlots[pIdx]) {
        gameState.currentGuess[pIdx] = null;
      }
    });
    gameState.activeSlot = findNextEmptyUnlockedSlot(0);
    gameState.skills.rosary--;
    gameState.skillUsedThisTurn = true;
    gameState.pendingSkill = null;

    const clearedFog = clearHistoryFog();
    if (Sound) Sound.playSkillUse("rosary");
    gameState.spike = 0.62;
    flashScreen("purify", 220);

    const names = picked.map((id) => {
      const s = getSymbol(id);
      return s ? `${s.icon}${s.name}` : id;
    }).join("・");
    const fogNote = clearedFog > 0 ? "（履歴の濃霧も晴了）" : "";
    setLog(`ロザリオ発動：外れ候補 ${names} を除外！${fogNote}`, "purify");
    showToast(`外れ候補を${picked.length}種除外！`);
    renderAll();
  }

  function executeBarrierOnSpot(idx) {
    if (gameState.lockedSlots[idx]) {
      showToast("この箇所はすでに封印確定済みです");
      return;
    }
    const last = gameState.history[gameState.history.length - 1];
    if (!last) return;
    const testedId = last.guess[idx];
    const sym = getSymbol(testedId);
    const spotName = gameState.stage.slots[idx];

    gameState.skills.barrier--;
    gameState.skillUsedThisTurn = true;
    gameState.pendingSkill = null;
    if (Sound) Sound.playSkillUse("barrier");

    if (testedId === gameState.secret[idx]) {
      lockSpot(idx, testedId);
      gameState.spike = 0.9;
      flashScreen("hit", 260);
      setLog(`結界石：直前の【${spotName}】${sym.icon}${sym.name} は HIT！ 封印確定！`, "purify");
      showToast(`【${spotName}】${sym.name} が完全一致！`);
    } else if (gameState.secret.includes(testedId)) {
      gameState.confirmedSymbols.add(testedId);
      gameState.spike = 0.72;
      setLog(`結界石：直前の【${spotName}】${sym.icon}${sym.name} は BLOW（別の箇所に存在）！`, "hit");
      showToast(`${sym.name} は別の箇所に含まれる！`);
    } else {
      gameState.eliminatedSymbols.add(testedId);
      const pIdx = gameState.currentGuess.indexOf(testedId);
      if (pIdx !== -1 && !gameState.lockedSlots[pIdx]) {
        gameState.currentGuess[pIdx] = null;
      }
      gameState.spike = 0.4;
      setLog(`結界石：直前の【${spotName}】${sym.icon}${sym.name} は外れ……除外確定。`);
      showToast(`${sym.name} は答えに含まれない`);
    }
    gameState.activeSlot = findNextEmptyUnlockedSlot(0);
    renderAll();
  }

  function executeCrystalOnSpot(idx) {
    if (gameState.lockedSlots[idx]) {
      showToast("この箇所はすでに封印確定済みです");
      return;
    }
    const ansId = gameState.secret[idx];
    const sym = getSymbol(ansId);
    const spotName = gameState.stage.slots[idx];

    lockSpot(idx, ansId);
    const clearedFog = clearHistoryFog();
    gameState.skills.crystal--;
    gameState.skillUsedThisTurn = true;
    gameState.pendingSkill = null;
    if (Sound) Sound.playSkillUse("crystal");
    gameState.spike = 0.95;
    flashScreen("purify", 280);

    const fogNote = clearedFog > 0 ? "（履歴の濃霧も晴了）" : "";
    setLog(`霊感水晶：【${spotName}】の正解は「${sym.icon}${sym.name}」！ 封印確定。${fogNote}`, "purify");
    showToast(`【${spotName}】＝ ${sym.name} 確定！`);
    gameState.activeSlot = findNextEmptyUnlockedSlot(0);
    renderAll();
  }

  function lockSpot(idx, symId) {
    // Remove duplicate placement if user had symId elsewhere
    for (let i = 0; i < gameState.k; i++) {
      if (i !== idx && gameState.currentGuess[i] === symId && !gameState.lockedSlots[i]) {
        gameState.currentGuess[i] = null;
      }
    }
    gameState.lockedSlots[idx] = symId;
    gameState.currentGuess[idx] = symId;
    gameState.confirmedSymbols.add(symId);
    gameState.eliminatedSymbols.delete(symId);
  }

  // --- Submit Guess ---
  function submitGuess() {
    if (!gameState || gameState.status !== "playing" || gameState.pendingSkill) return;
    if (!gameState.currentGuess.every(Boolean)) {
      showToast("すべての箇所に呪術アイコンを配置せよ");
      return;
    }
    if (gameState.jammedSymbol && gameState.currentGuess.includes(gameState.jammedSymbol)) {
      showToast("封印中の候補が含まれています");
      return;
    }

    const guess = gameState.currentGuess.slice();
    let hits = 0;
    let blows = 0;
    guess.forEach((symId, idx) => {
      if (symId === gameState.secret[idx]) hits++;
      else if (gameState.secret.includes(symId)) blows++;
    });

    gameState.turnsUsed++;
    gameState.skillUsedThisTurn = false;
    gameState.jammedSymbol = null;

    const entry = {
      turn: gameState.turnsUsed,
      guess,
      hits,
      blows,
      veiledIdx: null
    };
    gameState.history.push(entry);

    if (Sound) Sound.playHitBlow(hits, blows, gameState.k);
    gameState.spike = hits === gameState.k ? 1.0 : hits > 0 ? 0.85 : blows > 0 ? 0.65 : 0.4;

    if (hits === gameState.k) {
      for (let i = 0; i < gameState.k; i++) gameState.lockedSlots[i] = gameState.secret[i];
      syncThreat();
      renderAll();
      triggerClear();
      return;
    }

    if (gameState.turnsUsed >= gameState.maxTurns) {
      syncThreat();
      renderAll();
      triggerGameOver(gameState.stage.gameoverQuote);
      return;
    }

    // Stage 2 gimmick: Fog Veil on history (>=3rd turn) + Gaze Warp on 0H0B or heavy Blows
    let extraEventLog = "";
    if (gameState.stage.gimmick === "fog_gaze") {
      if (hits === 0 && (blows === 0 || blows >= 2)) {
        triggerGazeWarp();
        extraEventLog = " / 見てはいけない…視線が歪んだ！";
      }
      if (gameState.history.length >= 3) {
        const candidates = gameState.history.slice(0, -1).filter((h) => h.veiledIdx === null);
        if (candidates.length > 0) {
          const target = candidates[Math.floor(Math.random() * candidates.length)];
          target.veiledIdx = Math.floor(Math.random() * gameState.k);
          extraEventLog += " / 過去履歴に濃霧が発生。";
        }
      }
    }

    // Stage 3 gimmick: Po...Po...Po... 1-turn symbol ban every 3 turns
    let knockTriggered = false;
    if (gameState.stage.gimmick === "knock_ban") {
      const interval = gameState.stage.knockInterval || 3;
      const threshold = Math.floor(gameState.turnsUsed / interval) * interval;
      if (threshold > 0 && threshold > gameState.lastKnockThreshold && gameState.maxTurns - gameState.turnsUsed > 1) {
        gameState.lastKnockThreshold = threshold;
        const lockedVals = new Set(gameState.lockedSlots.filter(Boolean));
        const unlockedCount = gameState.k - lockedVals.size;
        const avail = gameState.pool
          .map((s) => s.id)
          .filter((id) => !gameState.eliminatedSymbols.has(id) && !lockedVals.has(id));
        if (avail.length > unlockedCount) {
          gameState.jammedSymbol = avail[Math.floor(Math.random() * avail.length)];
          knockTriggered = true;
          const jSym = getSymbol(gameState.jammedSymbol);
          if (Sound && typeof Sound.playHasshakuKnock === "function") Sound.playHasshakuKnock();
          flashScreen("miss", 190);
          shakeScreen();
          showToast(`「ぽ…ぽ…」「${jSym.name}」が1手封印された！`);
          extraEventLog += ` / 「ぽ…ぽ…」「${jSym.name}」が封印。`;
        }
      }
    }

    // Clear unlocked slots for fresh next guess
    for (let i = 0; i < gameState.k; i++) {
      gameState.currentGuess[i] = gameState.lockedSlots[i] || null;
    }
    gameState.activeSlot = findNextEmptyUnlockedSlot(0);

    const remTurns = gameState.maxTurns - gameState.turnsUsed;
    if (remTurns === 1) {
      setLog(
        `照合 #${entry.turn}：${hits}H / ${blows}B。……すぐ後ろにいる。次で決めろ！${extraEventLog}`,
        "strong"
      );
    } else if (knockTriggered) {
      setLog(`照合 #${entry.turn}：${hits}H / ${blows}B${extraEventLog}`, "strong");
    } else if (hits > 0) {
      setLog(`照合 #${entry.turn}：「キィィン……」${hits}H / ${blows}B！${extraEventLog}`, "hit");
    } else if (blows > 0) {
      setLog(`照合 #${entry.turn}：${hits}H / ${blows}B（記号は合っているが位置が違う）${extraEventLog}`);
    } else {
      setLog(`照合 #${entry.turn}：0H / 0B……すべて外れ。候補を絞れ。${extraEventLog}`);
    }

    syncThreat();
    renderAll();
    if (gameState.stage.gimmick === "flicker") scheduleFlicker();
  }

  // --- Clear & Game Over ---
  function triggerClear() {
    gameState.status = "clear";
    stopGimmickEffects();
    if (Sound) {
      Sound.setScene("clear");
      Sound.playClear();
    }
    flashScreen("purify", 480);
    syncThreat();

    const turnsLeft = Math.max(0, gameState.maxTurns - gameState.turnsUsed);
    const ratioLeft = turnsLeft / gameState.maxTurns;
    const rank = ratioLeft >= 0.45 ? "S" : ratioLeft >= 0.2 ? "A" : "B";
    const unusedSkills = Object.values(gameState.skills).reduce((a, b) => a + b, 0);
    const score = 1200 + turnsLeft * 250 + unusedSkills * 120;

    const prev = progress.cleared[gameState.stage.id];
    if (!prev || score > prev.score) {
      progress.cleared[gameState.stage.id] = { rank, score, bestTurnsLeft: turnsLeft };
      saveProgress();
    }
    if (YT) YT.sendScore(score);

    el.resultTag.textContent = "除霊完了";
    el.resultTag.className = "result-tag clear";
    el.resultTitle.textContent = gameState.stage.title;
    el.resultQuote.textContent = gameState.stage.clearQuote;
    renderResultAnswer("封印した正解配置");
    el.resultStats.innerHTML = `
      <div class="res-stat"><span>評価ランク</span><strong class="rank-${rank}">${rank}</strong></div>
      <div class="res-stat"><span>照合手数</span><strong>${gameState.turnsUsed}手</strong></div>
      <div class="res-stat"><span>スコア</span><strong>${score}</strong></div>
    `;

    const idx = STAGES.findIndex((s) => s.id === gameState.stage.id);
    el.btnResultNext.classList.toggle("hidden", !(idx >= 0 && idx < STAGES.length - 1));
    setTimeout(() => el.resultModal.classList.remove("hidden"), 520);
  }

  function renderResultAnswer(titleText) {
    el.resultAnswer.style.setProperty("--k", String(gameState.k));
    el.resultAnswer.innerHTML = "";
    const title = document.createElement("div");
    title.className = "result-answer-title";
    title.textContent = titleText;
    const grid = document.createElement("div");
    grid.className = "result-answer-grid";
    gameState.secret.forEach((symId, i) => {
      const sym = getSymbol(symId);
      const cell = document.createElement("div");
      cell.className = "ans-cell";
      cell.innerHTML = `
        <span class="ans-spot">${gameState.stage.slots[i]}</span>
        <span class="ans-icon">${sym ? sym.icon : "?"}</span>
        <span class="ans-name">${sym ? sym.name : ""}</span>
      `;
      grid.appendChild(cell);
    });
    el.resultAnswer.appendChild(title);
    el.resultAnswer.appendChild(grid);
    el.resultAnswer.classList.remove("hidden");
  }

  function stopCutinVideo() {
    el.cutinVideo.onended = null;
    el.cutinVideo.onerror = null;
    try { el.cutinVideo.pause(); } catch (_) {}
    el.cutinVideo.classList.add("hidden");
    el.cutinImgWrap.classList.add("hidden");
  }

  function triggerGameOver(quote) {
    gameState.status = "gameover";
    stopGimmickEffects();
    if (Sound) {
      Sound.setScene("gameover");
      Sound.playGameOver(gameState.stage.soundProfile);
    }

    const posterSrc = gameState.stage.gameoverPoster || gameState.stage.image;
    const videoSrc = gameState.stage.gameoverVideo;
    let finished = false;

    const finishCutin = () => {
      if (finished) return;
      finished = true;
      clearTimeout(cutinTimer);
      stopCutinVideo();
      el.gameoverCutin.classList.add("hidden");
      showGameOverResult(quote);
    };

    const showPosterFallback = () => {
      el.cutinVideo.classList.add("hidden");
      el.cutinImg.src = posterSrc;
      el.cutinImgWrap.classList.remove("hidden");
      el.cutinImgWrap.style.animation = "none";
      void el.cutinImgWrap.offsetWidth;
      el.cutinImgWrap.style.animation = "";
      clearTimeout(cutinTimer);
      cutinTimer = setTimeout(finishCutin, 2400);
    };

    el.cutinQuote.textContent = quote || gameState.stage.gameoverQuote;
    el.cutinQuote.style.animation = "none";
    void el.cutinQuote.offsetWidth;
    el.cutinQuote.style.animation = "";

    el.gameoverCutin.classList.remove("hidden");
    shakeScreen();

    if (videoSrc) {
      el.cutinImgWrap.classList.add("hidden");
      el.cutinVideo.classList.remove("hidden");
      if (el.cutinVideo.getAttribute("src") !== videoSrc) el.cutinVideo.src = videoSrc;
      el.cutinVideo.muted = true;
      el.cutinVideo.playsInline = true;
      el.cutinVideo.currentTime = 0;

      el.cutinVideo.onended = () => {
        clearTimeout(cutinTimer);
        cutinTimer = setTimeout(finishCutin, 2350);
      };
      el.cutinVideo.onerror = () => { if (!finished) showPosterFallback(); };

      const p = el.cutinVideo.play();
      if (p && typeof p.catch === "function") p.catch(() => { if (!finished) showPosterFallback(); });

      clearTimeout(cutinTimer);
      cutinTimer = setTimeout(finishCutin, 4800);
    } else {
      showPosterFallback();
    }
  }

  function showGameOverResult(quote) {
    el.resultTag.textContent = "照合失敗";
    el.resultTag.className = "result-tag gameover";
    el.resultTitle.textContent = `${gameState.stage.title} — 捕獲`;
    el.resultQuote.textContent = quote || gameState.stage.gameoverQuote;
    renderResultAnswer("正解だった呪術配置");
    el.resultStats.innerHTML = `
      <div class="res-stat"><span>結果</span><strong style="color:#fb7185">失敗</strong></div>
      <div class="res-stat"><span>照合回数</span><strong>${gameState.turnsUsed}回</strong></div>
      <div class="res-stat"><span>最終一致</span><strong>${gameState.history.length ? `${gameState.history[gameState.history.length - 1].hits}H` : "0H"}</strong></div>
    `;
    el.btnResultNext.classList.add("hidden");
    el.resultModal.classList.remove("hidden");
  }

  // --- EMF Waveform Loop ---
  function startEmfLoop() {
    const draw = () => {
      const w = el.emfCanvas.width;
      const h = el.emfCanvas.height;
      emfCtx.clearRect(0, 0, w, h);
      emfCtx.strokeStyle = "rgba(148,163,184,0.12)";
      emfCtx.lineWidth = 1;
      emfCtx.beginPath();
      emfCtx.moveTo(0, h / 2);
      emfCtx.lineTo(w, h / 2);
      emfCtx.stroke();

      let ratio = 0.08;
      let spike = 0;
      if (gameState && activeScreen === "play" && gameState.status !== "clear") {
        ratio = getThreatRatio();
        spike = gameState.spike;
        gameState.spike = Math.max(0, gameState.spike * 0.94 - 0.004);
      }

      const amp = 2.2 + ratio * 11.5 + spike * 8.5;
      const speed = 0.14 + ratio * 0.28 + spike * 0.2;
      emfPhase += speed;

      let stroke = "#10b981";
      if (ratio >= 0.82 || spike > 0.75) stroke = "#f43f5e";
      else if (ratio >= 0.6) stroke = "#fb923c";
      else if (ratio >= 0.32) stroke = "#facc15";

      emfCtx.strokeStyle = stroke;
      emfCtx.lineWidth = ratio >= 0.6 ? 2.1 : 1.6;
      emfCtx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const env = Math.sin((x / w) * Math.PI);
        const wave =
          Math.sin(x * 0.09 + emfPhase) * 0.55 +
          Math.sin(x * 0.23 - emfPhase * 1.7) * 0.35 +
          (Math.random() - 0.5) * (0.25 + ratio * 1.0 + spike * 0.6);
        const y = h / 2 + wave * amp * (0.35 + env * 0.65);
        if (x === 0) emfCtx.moveTo(x, y);
        else emfCtx.lineTo(x, y);
      }
      emfCtx.stroke();
      emfRafId = requestAnimationFrame(draw);
    };
    if (emfRafId) cancelAnimationFrame(emfRafId);
    emfRafId = requestAnimationFrame(draw);
  }

  // --- Events ---
  function bindEvents() {
    document.querySelectorAll(".btn-mute").forEach((b) => b.addEventListener("click", toggleAudio));
    $("btn-to-stages").addEventListener("click", () => {
      if (Sound) { Sound.unlock(); Sound.playClick(); }
      showScreen("stages");
    });
    $("btn-back-title").addEventListener("click", () => {
      if (Sound) Sound.playClick();
      showScreen("title");
    });
    $("btn-exit-stage").addEventListener("click", () => {
      if (Sound) {
        if (typeof Sound.cancelGameOver === "function") Sound.cancelGameOver();
        Sound.playClick();
      }
      clearTimeout(cutinTimer);
      stopGimmickEffects();
      clearToast();
      stopCutinVideo();
      el.gameoverCutin.classList.add("hidden");
      el.resultModal.classList.add("hidden");
      showScreen("stages");
    });

    $("btn-help").addEventListener("click", () => {
      if (Sound) Sound.playClick();
      el.helpModal.classList.remove("hidden");
    });
    $("btn-close-help").addEventListener("click", () => el.helpModal.classList.add("hidden"));
    $("btn-help-ok").addEventListener("click", () => el.helpModal.classList.add("hidden"));

    $("btn-close-loadout").addEventListener("click", () => el.loadoutModal.classList.add("hidden"));
    $("btn-loadout-start").addEventListener("click", () => {
      if (!pendingLoadoutStage) return;
      if (Sound) { Sound.unlock(); Sound.playClick(); }
      startStage(pendingLoadoutStage, { ...pendingBonusCounts });
    });

    el.btnClearGuess.addEventListener("click", clearUnlockedGuess);
    el.toolMemo.addEventListener("click", () => {
      if (!gameState || gameState.status !== "playing") return;
      gameState.pendingSkill = null;
      gameState.memoMode = !gameState.memoMode;
      if (Sound) Sound.playClick();
      renderAll();
    });
    el.btnSubmit.addEventListener("click", submitGuess);

    Object.entries(el.skillBtns).forEach(([id, btn]) => {
      btn.addEventListener("click", () => handleSkillClick(id));
    });

    el.btnResultNext.addEventListener("click", () => {
      const idx = STAGES.findIndex((s) => s.id === gameState.stage.id);
      if (idx >= 0 && idx < STAGES.length - 1) {
        const nextStage = STAGES[idx + 1];
        el.resultModal.classList.add("hidden");
        if (nextStage.allowLoadout) openLoadoutModal(nextStage);
        else startStage(nextStage, {});
      }
    });
    el.btnResultRetry.addEventListener("click", () => {
      el.resultModal.classList.add("hidden");
      startStage(gameState.stage, gameState.lastBonusCounts || {});
    });
    el.btnResultStages.addEventListener("click", () => {
      el.resultModal.classList.add("hidden");
      showScreen("stages");
    });
  }

  // --- Boot ---
  async function init() {
    if (YT) {
      YT.init({
        onAudioChange: (isEnabled) => {
          progress.audioEnabled = Boolean(isEnabled);
          if (Sound) Sound.setEnabled(progress.audioEnabled);
          syncMuteButtons();
        },
        onPause: () => { if (Sound) Sound.suspend(); },
        onResume: () => { if (Sound) Sound.resume(); }
      });
    }
    await loadProgress();
    bindEvents();
    showScreen("title");
    startEmfLoop();
    if (YT) {
      YT.firstFrameReady();
      YT.gameReady();
    }
  }

  init();
})();
