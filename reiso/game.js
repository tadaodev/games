/**
 * 霊掃（れいそう） / REISO — Main Game Logic
 * Turn-based horror deduction puzzle with zero movement, EMF radar,
 * sound/vibration cues, scanRecords consistency, and loadout customization.
 */
(function () {
  "use strict";

  const SAVE_KEY = "reiso_progress_v1";
  const COL_LABELS = "ABCDEFGHIJ";

  const STAGES = window.REISO_STAGES || [];
  const TOOLS = window.REISO_TOOLS || {};
  const UPCOMING = window.REISO_UPCOMING || [];
  const Sound = window.ReisoSound;
  const YT = window.YTWrapper;

  // --- Persistent Progress ---
  let progress = {
    cleared: {}, // stageId -> { rank, score, bestTurnsLeft }
    audioEnabled: true
  };

  // --- App State ---
  let activeScreen = "title"; // 'title' | 'stages' | 'play'
  let currentStage = null;
  let pendingLoadoutStage = null;
  let pendingBonusCounts = {}; // { areaScan: 2, stake: 1, salt: 0 }

  // --- Match State ---
  let gameState = null;
  /*
    gameState = {
      stage,
      n,
      turnsUsed,
      maxTurns,
      saltBarrier,
      tools: { lineScan: Infinity, areaScan: 0, stake: 4, salt: 0 },
      selectedTool: 'lineScan',
      scanOrientation: 'row', // 'row' | 'col'
      grid: [ [ { r, c, hasCurse, curse, destroyed, cleared, stakeMiss, memo } ] ],
      scanRecords: [ { id, type: 'row'|'col'|'area', key, cells:[{r,c}], remaining, r, c } ],
      rowResult: [], // null or remaining number
      colResult: [], // null or remaining number
      crystalResult: {}, // "r,c" -> remaining number
      status: 'playing' | 'clear' | 'gameover' | 'inspect',
      spike: 0, // EMF waveform spike energy
      hoverTarget: null // { type: 'cell'|'row'|'col', r, c }
    }
  */

  let toastTimer = null;
  let cutinTimer = null;
  let emfRafId = null;
  let emfPhase = 0;
  let flickerTimer = null;
  let flickerOffTimer = null;
  let gazeTimer = null;
  let introTimer = null;
  let introClickHandler = null;

  // --- DOM Helpers ---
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
    hudGimmickPill: $("hud-gimmick-pill"),
    radarPanel: $("radar-panel"),
    emfLeds: $("emf-leds"),
    emfCanvas: $("emf-canvas"),
    threatLabel: $("threat-label"),
    hudCurses: $("hud-curses"),
    logStrip: $("log-strip"),
    logText: $("log-text"),
    boardFrame: $("board-frame"),
    boardGrid: $("board-grid"),
    modeIndicator: $("mode-indicator"),

    // Tools
    toolLine: $("tool-lineScan"),
    toolArea: $("tool-areaScan"),
    toolRosary: $("tool-rosary"),
    toolBarrier: $("tool-barrier"),
    toolStake: $("tool-stake"),
    toolMemo: $("tool-memo"),
    badgeLine: $("badge-lineScan"),
    badgeArea: $("badge-areaScan"),
    badgeRosary: $("badge-rosary"),
    badgeBarrier: $("badge-barrier"),
    badgeStake: $("badge-stake"),

    // Loadout Modal
    loadoutModal: $("loadout-modal"),
    loadoutStageNum: $("loadout-stage-num"),
    loadoutStageTitle: $("loadout-stage-title"),
    loadoutBrief: $("loadout-brief"),
    loadoutBaseStake: $("loadout-base-stake"),
    loadoutSlotCount: $("loadout-slot-count"),
    loadoutControls: $("loadout-controls"),
    loadoutTotalRow: $("loadout-total-row"),

    // Help Modal
    helpModal: $("help-modal"),

    // Stage Intro Banner
    stageIntroBanner: $("stage-intro-banner"),
    stageIntroTitle: $("stage-intro-title"),
    stageIntroGimmick: $("stage-intro-gimmick"),

    // Cut-in & Result
    gameoverCutin: $("gameover-cutin"),
    cutinVideo: $("cutin-video"),
    cutinImgWrap: $("cutin-img-wrap"),
    cutinImg: $("cutin-img"),
    cutinQuote: $("cutin-quote"),
    resultModal: $("result-modal"),
    resultTag: $("result-tag"),
    resultTitle: $("result-title"),
    resultQuote: $("result-quote"),
    resultStats: $("result-stats"),
    btnResultNext: $("btn-result-next"),
    btnResultRetry: $("btn-result-retry"),
    btnResultInspect: $("btn-result-inspect"),
    btnResultStages: $("btn-result-stages")
  };

  const emfCtx = el.emfCanvas.getContext("2d");

  // --- Utility ---
  function coordName(r, c) {
    return `${COL_LABELS[c]}${r + 1}`;
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add("hidden"), 2200);
  }

  function setLog(msg, tone = "") {
    el.logText.textContent = msg;
    el.logStrip.className = "log-strip" + (tone ? ` log-${tone}` : "");
  }

  function flashScreen(type, ms = 260) {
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
    document.querySelectorAll(".mute-icon").forEach((node) => {
      node.textContent = icon;
    });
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
      const loaded = YT ? await YT.loadProgress(SAVE_KEY) : JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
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
      clearTimeout(toastTimer);
      el.toast.classList.add("hidden");
      document.body.dataset.threat = "low";
      if (Sound) Sound.setScene("title");
    } else if (Sound) {
      Sound.setScene("play");
    }

    if (name === "stages") renderStageList();
  }

  // --- Stage Select Rendering ---
  function renderStageList() {
    el.stageList.innerHTML = "";
    STAGES.forEach((stage, idx) => {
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
      numRow.textContent = `${stage.number}・${stage.subtitle}`;

      const name = document.createElement("div");
      name.className = "stage-name";
      name.textContent = stage.title;

      const loc = document.createElement("div");
      loc.className = "stage-loc";
      loc.textContent = stage.location;

      const tags = document.createElement("div");
      tags.className = "stage-tags";

      if (stage.allowLoadout) {
        const loTag = document.createElement("span");
        loTag.className = "mini-pill loadout-pill";
        loTag.textContent = `持ち込み +${stage.loadoutSlots}枠`;
        tags.appendChild(loTag);
      } else {
        const fixTag = document.createElement("span");
        fixTag.className = "mini-pill";
        fixTag.textContent = "基本装備のみ";
        tags.appendChild(fixTag);
      }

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
        if (stage.allowLoadout) {
          openLoadoutModal(stage);
        } else {
          startStage(stage, {});
        }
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

  // --- Loadout Modal (Stage 2 & 3) ---
  function openLoadoutModal(stage) {
    pendingLoadoutStage = stage;
    pendingBonusCounts = {};
    stage.allowedBonusTools.forEach((id) => { pendingBonusCounts[id] = 0; });
    stage.defaultBonus.forEach((id) => {
      pendingBonusCounts[id] = (pendingBonusCounts[id] || 0) + 1;
    });

    el.loadoutStageNum.textContent = `${stage.number}・${stage.subtitle}`;
    el.loadoutStageTitle.textContent = stage.title;
    el.loadoutBrief.textContent = stage.briefing;
    el.loadoutBaseStake.textContent = `🔨 破魔の杭 ×${stage.baseLoadout.stake}`;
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

      const row = document.createElement("div");
      row.className = "loadout-row";

      const icon = document.createElement("div");
      icon.className = "loadout-row-icon";
      icon.textContent = def.icon;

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
      btnPlus.disabled = used >= maxSlots;
      btnPlus.addEventListener("click", () => {
        if (getPendingUsedSlots() < maxSlots) {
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

    const totalArea = (stage.baseLoadout.areaScan || 0) + (pendingBonusCounts.areaScan || 0);
    const totalRosary = (stage.baseLoadout.rosary || 0) + (pendingBonusCounts.rosary || 0);
    const totalBarrier = (stage.baseLoadout.barrier || 0) + (pendingBonusCounts.barrier || 0);
    const totalStake = (stage.baseLoadout.stake || 0) + (pendingBonusCounts.stake || 0);

    el.loadoutTotalRow.innerHTML = `
      <span class="mini-pill">🔦 懐中電灯</span>
      <span class="mini-pill">🔮 水晶 ×${totalArea}</span>
      <span class="mini-pill">✝️ ロザリオ ×${totalRosary}</span>
      <span class="mini-pill">🪨 結界石 ×${totalBarrier}</span>
      <span class="mini-pill">🔨 杭 ×${totalStake}</span>
    `;
  }

  // --- Match Initialization ---
  function startStage(stage, bonusCounts) {
    currentStage = stage;
    const n = stage.gridSize;
    const grid = [];
    for (let r = 0; r < n; r++) {
      const row = [];
      for (let c = 0; c < n; c++) {
        row.push({
          r,
          c,
          hasCurse: false,
          curse: null,
          destroyed: false,
          cleared: false,
          stakeMiss: false,
          fog: false,
          forestEdge: false,
          memo: null // null | 'q' | 'x'
        });
      }
      grid.push(row);
    }

    // Place curses uniformly without duplicate tiles
    const coords = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) coords.push({ r, c });
    }
    for (let i = coords.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [coords[i], coords[j]] = [coords[j], coords[i]];
    }
    stage.curses.forEach((curse, idx) => {
      const p = coords[idx];
      grid[p.r][p.c].hasCurse = true;
      grid[p.r][p.c].curse = curse;
    });

    // Stage 2: spawn 2-3 dense fog tiles (avoid placing ALL curses under fog)
    if (stage.gimmick === "fog_gaze") {
      const [fMin, fMax] = stage.fogCountRange || [2, 3];
      const fogCount = fMin + Math.floor(Math.random() * (fMax - fMin + 1));
      const fogCandidates = [];
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) fogCandidates.push({ r, c });
      }
      let pickedFog = [];
      for (let attempt = 0; attempt < 20; attempt++) {
        for (let i = fogCandidates.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [fogCandidates[i], fogCandidates[j]] = [fogCandidates[j], fogCandidates[i]];
        }
        const sample = fogCandidates.slice(0, fogCount);
        const cursesInFog = sample.filter(({ r, c }) => grid[r][c].hasCurse).length;
        if (cursesInFog < stage.curses.length) {
          pickedFog = sample;
          break;
        }
      }
      pickedFog.forEach(({ r, c }) => {
        grid[r][c].fog = true;
      });
    }

    // Stage 3: mark deep forest perimeter ring (r===0 || r===n-1 || c===0 || c===n-1)
    if (stage.gimmick === "knock_forest") {
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (r === 0 || r === n - 1 || c === 0 || c === n - 1) {
            grid[r][c].forestEdge = true;
          }
        }
      }
    }

    const [bMin, bMax] = stage.batteryRange || [6, 9];
    const initBattery = bMin + Math.floor(Math.random() * (bMax - bMin + 1));

    const tools = {
      lineScan: initBattery,
      areaScan: (stage.baseLoadout.areaScan || 0) + (bonusCounts.areaScan || 0),
      rosary: (stage.baseLoadout.rosary || 0) + (bonusCounts.rosary || 0),
      barrier: (stage.baseLoadout.barrier || 0) + (bonusCounts.barrier || 0),
      stake: (stage.baseLoadout.stake || 0) + (bonusCounts.stake || 0)
    };

    gameState = {
      stage,
      n,
      turnsUsed: 0,
      maxTurns: stage.maxTurns,
      maxBattery: initBattery,
      tools,
      lastBonusCounts: { ...bonusCounts },
      selectedTool: "lineScan",
      scanOrientation: "row",
      barrierStart: null,
      grid,
      scanRecords: [],
      rowResult: Array(n).fill(null),
      colResult: Array(n).fill(null),
      rowFoggy: Array(n).fill(false),
      colFoggy: Array(n).fill(false),
      crystalResult: {},
      barrierResult: {}, // "r1,c1" -> remaining
      lastFlashlightScan: null,
      gazeStreak: 0,
      jammedLine: null,
      lastKnockThreshold: 0,
      status: "playing",
      spike: 0.25,
      hoverTarget: null
    };

    clearTimeout(cutinTimer);
    stopGimmickEffects();
    if (Sound && typeof Sound.cancelGameOver === "function") Sound.cancelGameOver();
    stopCutinVideo();
    el.gameoverCutin.classList.add("hidden");
    el.resultModal.classList.add("hidden");
    el.loadoutModal.classList.add("hidden");

    // Preload stage-specific game over clip for zero-latency jump scare
    if (stage.gameoverVideo) {
      el.cutinVideo.src = stage.gameoverVideo;
      if (stage.gameoverPoster) el.cutinVideo.poster = stage.gameoverPoster;
      el.cutinVideo.load();
    }

    el.hudStageNum.textContent = stage.number;
    el.hudStageTitle.textContent = stage.title;

    showScreen("play");
    buildBoardDOM();
    updateHUD();
    setLog(stage.briefing);
    syncThreat();
    showStageIntro(stage);
    if (stage.gimmick === "flicker") {
      scheduleFlicker();
    }
  }

  // --- Stage Gimmick Helpers ---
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
    if (el.stageIntroTitle) {
      el.stageIntroTitle.textContent = `${stage.number}　${stage.title}`;
    }
    if (el.stageIntroGimmick) {
      el.stageIntroGimmick.textContent = stage.gimmickName || stage.gimmickBadge || "";
    }
    el.stageIntroBanner.classList.remove("hidden");
    introClickHandler = () => hideStageIntro();
    el.stageIntroBanner.addEventListener("click", introClickHandler);
    introTimer = setTimeout(() => {
      hideStageIntro();
    }, 2200);
  }

  function stopGimmickEffects() {
    if (flickerTimer) {
      clearTimeout(flickerTimer);
      flickerTimer = null;
    }
    if (flickerOffTimer) {
      clearTimeout(flickerOffTimer);
      flickerOffTimer = null;
    }
    if (gazeTimer) {
      clearTimeout(gazeTimer);
      gazeTimer = null;
    }
    if (el.playScreen) {
      el.playScreen.classList.remove("gimmick-flicker", "gaze-warp");
    }
    hideStageIntro();
  }

  function getFlickerIntervalMs() {
    if (!gameState) return 6500;
    const ratio = getThreatRatio();
    const remTurns = Math.max(0, gameState.maxTurns - gameState.turnsUsed);
    if (remTurns <= 1 || ratio >= 0.8) return 1800;
    if (ratio >= 0.55) return 3000;
    if (ratio >= 0.3) return 4800;
    return 7000;
  }

  function triggerFlicker() {
    if (
      activeScreen !== "play" ||
      !gameState ||
      gameState.status !== "playing" ||
      gameState.stage.gimmick !== "flicker"
    ) {
      return;
    }
    const ratio = getThreatRatio();
    const remTurns = Math.max(0, gameState.maxTurns - gameState.turnsUsed);
    const dur = remTurns <= 1 || ratio >= 0.8 ? 520 : ratio >= 0.55 ? 420 : ratio >= 0.3 ? 340 : 260;

    if (el.playScreen) {
      el.playScreen.classList.remove("gimmick-flicker");
      void el.playScreen.offsetWidth;
      el.playScreen.classList.add("gimmick-flicker");
      if (flickerOffTimer) clearTimeout(flickerOffTimer);
      flickerOffTimer = setTimeout(() => {
        if (el.playScreen) el.playScreen.classList.remove("gimmick-flicker");
        flickerOffTimer = null;
      }, dur);
    }
    if (Sound && typeof Sound.playFlickerBuzz === "function") {
      Sound.playFlickerBuzz(remTurns <= 1 ? 0.95 : ratio);
    }
  }

  function scheduleFlicker() {
    if (flickerTimer) {
      clearTimeout(flickerTimer);
      flickerTimer = null;
    }
    if (
      activeScreen !== "play" ||
      !gameState ||
      gameState.status !== "playing" ||
      gameState.stage.gimmick !== "flicker"
    ) {
      return;
    }
    const delay = getFlickerIntervalMs();
    flickerTimer = setTimeout(() => {
      flickerTimer = null;
      triggerFlicker();
      scheduleFlicker();
    }, delay);
  }

  function triggerGazeWarp() {
    if (el.playScreen) {
      el.playScreen.classList.remove("gaze-warp");
      void el.playScreen.offsetWidth;
      el.playScreen.classList.add("gaze-warp");
      if (gazeTimer) clearTimeout(gazeTimer);
      gazeTimer = setTimeout(() => {
        if (el.playScreen) el.playScreen.classList.remove("gaze-warp");
        gazeTimer = null;
      }, 900);
    }
    if (Sound && typeof Sound.playGazeWarp === "function") {
      Sound.playGazeWarp();
    }
    flashScreen("miss", 220);
    shakeScreen();
  }

  function getFogCount() {
    if (!gameState) return 0;
    let cnt = 0;
    for (let r = 0; r < gameState.n; r++) {
      for (let c = 0; c < gameState.n; c++) {
        if (gameState.grid[r][c].fog) cnt++;
      }
    }
    return cnt;
  }

  function lineHasFog(type, idx) {
    return getLineCells(type, idx).some(({ r, c }) => gameState.grid[r][c].fog);
  }

  function clearFogInCells(cells) {
    const clearedList = [];
    cells.forEach(({ r, c }) => {
      const cell = gameState.grid[r][c];
      if (cell.fog) {
        cell.fog = false;
        clearedList.push({ r, c });
      }
    });
    if (clearedList.length > 0) {
      if (Sound && typeof Sound.playFogClear === "function") {
        Sound.playFogClear();
      }
      animateCells(clearedList, "flash-fog-clear");
    }
    return clearedList.length;
  }

  function isLineJammed(type, idx) {
    return Boolean(
      gameState &&
      gameState.jammedLine &&
      gameState.jammedLine.type === type &&
      gameState.jammedLine.idx === idx
    );
  }

  function syncFoggyLineRecords() {
    if (!gameState) return;
    gameState.scanRecords.forEach((rec) => {
      if (!rec.foggy) return;
      const fullCells = getLineCells(rec.type, rec.idx);
      if (!hasUnresolvedCell(fullCells)) {
        rec.foggy = false;
        rec.cells = fullCells;
        rec.remaining = 0;
        if (rec.type === "row") {
          gameState.rowResult[rec.idx] = 0;
          gameState.rowFoggy[rec.idx] = false;
        } else {
          gameState.colResult[rec.idx] = 0;
          gameState.colFoggy[rec.idx] = false;
        }
        return;
      }
      const scannedSet = new Set(rec.cells.map((p) => `${p.r},${p.c}`));
      const unscannedStillOpen = fullCells.some(({ r, c }) => {
        if (scannedSet.has(`${r},${c}`)) return false;
        const cell = gameState.grid[r][c];
        return !cell.cleared && !cell.destroyed;
      });
      if (!unscannedStillOpen) {
        // Every formerly-foggy cell on this line is now individually resolved,
        // so the partial scan count is now mathematically exact for the full line!
        rec.foggy = false;
        rec.cells = fullCells;
        if (rec.type === "row") gameState.rowFoggy[rec.idx] = false;
        else gameState.colFoggy[rec.idx] = false;
      }
    });
  }

  function getRemainingCurses() {
    if (!gameState) return 0;
    let count = 0;
    for (let r = 0; r < gameState.n; r++) {
      for (let c = 0; c < gameState.n; c++) {
        const cell = gameState.grid[r][c];
        if (cell.hasCurse && !cell.destroyed) count++;
      }
    }
    return count;
  }

  function getThreatRatio() {
    if (!gameState) return 0;
    return Math.max(0, Math.min(1, gameState.turnsUsed / gameState.maxTurns));
  }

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

    const leds = el.emfLeds.querySelectorAll(".led");
    leds.forEach((led, idx) => {
      led.className = "led";
      if (gameState.status !== "clear" && idx < lit) {
        led.classList.add(`on-${idx + 1}`);
      }
    });

    if (Sound) {
      Sound.setThreatLevel(remTurns <= 1 ? 0.96 : ratio, gameState.stage.soundProfile, false);
    }
  }

  // --- Board DOM & Rendering ---
  function buildBoardDOM() {
    const n = gameState.n;
    el.boardGrid.style.setProperty("--n", String(n));
    el.boardGrid.innerHTML = "";

    // Floor map background layer aligned strictly behind N×N cells
    if (gameState.stage.mapImage) {
      const mapBg = document.createElement("div");
      mapBg.className = "board-map-bg";
      mapBg.setAttribute("aria-hidden", "true");
      mapBg.style.backgroundImage = `url('${gameState.stage.mapImage}')`;
      el.boardGrid.appendChild(mapBg);
    }

    // Top-left corner
    const corner = document.createElement("div");
    corner.className = "corner-cell";
    corner.textContent = "↘";
    el.boardGrid.appendChild(corner);

    // Column headers
    for (let c = 0; c < n; c++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "axis-btn";
      btn.dataset.axis = "col";
      btn.dataset.idx = String(c);
      btn.textContent = COL_LABELS[c];
      btn.title = `${COL_LABELS[c]}列を縦スキャン`;
      btn.addEventListener("click", () => {
        if (!gameState || gameState.status !== "playing") return;
        executeLineScan("col", c);
      });
      btn.addEventListener("mouseenter", () => setHover({ type: "col", idx: c }));
      btn.addEventListener("mouseleave", () => setHover(null));
      el.boardGrid.appendChild(btn);
    }

    // Rows
    for (let r = 0; r < n; r++) {
      const rBtn = document.createElement("button");
      rBtn.type = "button";
      rBtn.className = "axis-btn";
      rBtn.dataset.axis = "row";
      rBtn.dataset.idx = String(r);
      rBtn.textContent = String(r + 1);
      rBtn.title = `${r + 1}行を横スキャン`;
      rBtn.addEventListener("click", () => {
        if (!gameState || gameState.status !== "playing") return;
        executeLineScan("row", r);
      });
      rBtn.addEventListener("mouseenter", () => setHover({ type: "row", idx: r }));
      rBtn.addEventListener("mouseleave", () => setHover(null));
      el.boardGrid.appendChild(rBtn);

      for (let c = 0; c < n; c++) {
        const cellBtn = document.createElement("button");
        cellBtn.type = "button";
        cellBtn.className = "cell";
        cellBtn.dataset.r = String(r);
        cellBtn.dataset.c = String(c);
        cellBtn.setAttribute("aria-label", coordName(r, c));

        // Long press for mobile memo toggle
        let lpTimer = null;
        let lpFired = false;

        const clearLp = () => {
          if (lpTimer) {
            clearTimeout(lpTimer);
            lpTimer = null;
          }
        };

        cellBtn.addEventListener("pointerdown", (e) => {
          if (e.button === 2) return;
          lpFired = false;
          clearLp();
          lpTimer = setTimeout(() => {
            lpFired = true;
            toggleQuickMemo(r, c);
          }, 380);
        });
        cellBtn.addEventListener("pointerup", clearLp);
        cellBtn.addEventListener("pointerleave", clearLp);
        cellBtn.addEventListener("pointercancel", clearLp);

        cellBtn.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          clearLp();
          toggleQuickMemo(r, c);
        });

        cellBtn.addEventListener("click", () => {
          if (lpFired) {
            lpFired = false;
            return;
          }
          handleCellClick(r, c);
        });

        cellBtn.addEventListener("mouseenter", () => setHover({ type: "cell", r, c }));
        cellBtn.addEventListener("mouseleave", () => setHover(null));

        el.boardGrid.appendChild(cellBtn);
      }
    }
    refreshBoard();
  }

  function setHover(target) {
    if (!gameState) return;
    gameState.hoverTarget = target;
    updatePreviews();
  }

  function updatePreviews() {
    if (!gameState) return;
    const t = gameState.hoverTarget;
    el.boardGrid.querySelectorAll(".preview-scan, .preview-area, .preview-line, .preview-rosary, .preview-barrier").forEach((node) => {
      node.classList.remove("preview-scan", "preview-area", "preview-line", "preview-rosary", "preview-barrier");
    });
    if (!t || gameState.status !== "playing") return;

    const addCell = (r, c, cls) => {
      const node = el.boardGrid.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
      if (node) node.classList.add(cls);
    };

    if (t.type === "row") {
      el.boardGrid.querySelector(`.axis-btn[data-axis="row"][data-idx="${t.idx}"]`)?.classList.add("preview-line");
      for (let c = 0; c < gameState.n; c++) addCell(t.idx, c, "preview-scan");
      return;
    }
    if (t.type === "col") {
      el.boardGrid.querySelector(`.axis-btn[data-axis="col"][data-idx="${t.idx}"]`)?.classList.add("preview-line");
      for (let r = 0; r < gameState.n; r++) addCell(r, t.idx, "preview-scan");
      return;
    }

    if (gameState.selectedTool === "lineScan") {
      if (gameState.scanOrientation === "row") {
        for (let c = 0; c < gameState.n; c++) addCell(t.r, c, "preview-scan");
      } else {
        for (let r = 0; r < gameState.n; r++) addCell(r, t.c, "preview-scan");
      }
    } else if (gameState.selectedTool === "areaScan") {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = t.r + dr;
          const nc = t.c + dc;
          if (nr >= 0 && nr < gameState.n && nc >= 0 && nc < gameState.n) {
            addCell(nr, nc, "preview-area");
          }
        }
      }
    } else if (gameState.selectedTool === "rosary") {
      for (let c = 0; c < gameState.n; c++) addCell(t.r, c, "preview-rosary");
      for (let r = 0; r < gameState.n; r++) addCell(r, t.c, "preview-rosary");
    } else if (gameState.selectedTool === "barrier" && gameState.barrierStart) {
      const r1 = Math.min(gameState.barrierStart.r, t.r);
      const r2 = Math.max(gameState.barrierStart.r, t.r);
      const c1 = Math.min(gameState.barrierStart.c, t.c);
      const c2 = Math.max(gameState.barrierStart.c, t.c);
      for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) addCell(r, c, "preview-barrier");
      }
    }
  }

  function refreshBoard() {
    if (!gameState) return;
    const n = gameState.n;
    const revealAll = gameState.status === "inspect";

    // Headers
    for (let r = 0; r < n; r++) {
      const btn = el.boardGrid.querySelector(`.axis-btn[data-axis="row"][data-idx="${r}"]`);
      if (!btn) continue;
      const val = gameState.rowResult[r];
      const isFoggy = Boolean(gameState.rowFoggy && gameState.rowFoggy[r]);
      btn.className = "axis-btn";
      if (val === null) {
        btn.textContent = String(r + 1);
      } else {
        btn.textContent = `${r + 1}:${val}${isFoggy ? "~" : ""}`;
        btn.classList.add(val === 0 ? "res-0" : val === 1 ? "res-1" : "res-2");
        if (isFoggy) btn.classList.add("res-fog");
      }
      if (isLineJammed("row", r)) {
        btn.classList.add("jammed-axis");
      }
    }
    for (let c = 0; c < n; c++) {
      const btn = el.boardGrid.querySelector(`.axis-btn[data-axis="col"][data-idx="${c}"]`);
      if (!btn) continue;
      const val = gameState.colResult[c];
      const isFoggy = Boolean(gameState.colFoggy && gameState.colFoggy[c]);
      btn.className = "axis-btn";
      if (val === null) {
        btn.textContent = COL_LABELS[c];
      } else {
        btn.textContent = `${COL_LABELS[c]}:${val}${isFoggy ? "~" : ""}`;
        btn.classList.add(val === 0 ? "res-0" : val === 1 ? "res-1" : "res-2");
        if (isFoggy) btn.classList.add("res-fog");
      }
      if (isLineJammed("col", c)) {
        btn.classList.add("jammed-axis");
      }
    }

    // Cells
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const cell = gameState.grid[r][c];
        const node = el.boardGrid.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
        if (!node) continue;
        node.className = "cell";
        node.innerHTML = "";

        if (cell.fog) node.classList.add("fog-cell");
        if (cell.forestEdge) node.classList.add("forest-edge");
        if (isLineJammed("row", r) || isLineJammed("col", c)) {
          node.classList.add("jammed-cell");
        }

        if (cell.destroyed) {
          node.classList.add("destroyed");
          const img = document.createElement("img");
          img.src = "./assets/icons/seal_purified.webp";
          img.alt = "封";
          img.className = "seal-icon";
          img.onerror = function () {
            this.replaceWith(document.createTextNode("✦"));
          };
          node.appendChild(img);
        } else if (revealAll && cell.hasCurse) {
          node.classList.add("revealed-miss");
          const main = document.createElement("span");
          main.className = "cell-main";
          main.textContent = cell.curse.icon;
          node.appendChild(main);
        } else {
          if (cell.cleared) node.classList.add("cleared");

          if (cell.stakeMiss) {
            const miss = document.createElement("span");
            miss.className = "cell-main cell-stake-miss";
            miss.textContent = "✕";
            node.appendChild(miss);
          } else if (cell.memo === "q") {
            const q = document.createElement("span");
            q.className = "cell-main cell-memo-q";
            q.textContent = "？";
            node.appendChild(q);
          } else if (cell.memo === "x") {
            const x = document.createElement("span");
            x.className = "cell-main cell-memo-x";
            x.textContent = "×";
            node.appendChild(x);
          }
        }

        if (gameState.barrierStart && gameState.barrierStart.r === r && gameState.barrierStart.c === c) {
          node.classList.add("barrier-anchor");
        }

        const cKey = `${r},${c}`;
        if (Object.prototype.hasOwnProperty.call(gameState.crystalResult, cKey)) {
          const val = gameState.crystalResult[cKey];
          const badge = document.createElement("span");
          badge.className = "crystal-badge " + (val === 0 ? "c-0" : val === 1 ? "c-1" : "c-2");
          badge.textContent = `◆${val}`;
          node.appendChild(badge);
        }
        if (Object.prototype.hasOwnProperty.call(gameState.barrierResult, cKey)) {
          const val = gameState.barrierResult[cKey];
          const bBadge = document.createElement("span");
          bBadge.className = "barrier-badge " + (val === 0 ? "c-0" : val === 1 ? "c-1" : "c-2");
          bBadge.textContent = `□${val}`;
          node.appendChild(bBadge);
        }
      }
    }
  }

  function animateCells(cells, cls) {
    cells.forEach(({ r, c }) => {
      const node = el.boardGrid.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
      if (!node) return;
      node.classList.remove(cls);
      void node.offsetWidth;
      node.classList.add(cls);
    });
  }

  function updateHUD() {
    if (!gameState) return;
    const remCurses = getRemainingCurses();
    el.hudCurses.textContent = String(remCurses);

    // Live gimmick status pill (null-guarded; preserves base class)
    if (el.hudGimmickPill) {
      el.hudGimmickPill.classList.remove("is-warn", "is-danger");
      const g = gameState.stage.gimmick;
      if (g === "flicker") {
        const ratio = getThreatRatio();
        const remTurns = Math.max(0, gameState.maxTurns - gameState.turnsUsed);
        if (gameState.status === "clear") {
          el.hudGimmickPill.textContent = "照明安定";
        } else if (remTurns <= 1 || ratio >= 0.72) {
          el.hudGimmickPill.textContent = "蛍光灯 危険明滅";
          el.hudGimmickPill.classList.add("is-danger");
        } else if (ratio >= 0.4) {
          el.hudGimmickPill.textContent = "蛍光灯 激化中";
          el.hudGimmickPill.classList.add("is-warn");
        } else {
          el.hudGimmickPill.textContent = "蛍光灯不安定";
        }
      } else if (g === "fog_gaze") {
        const fogLeft = getFogCount();
        const fogTxt = fogLeft > 0 ? `濃霧残り${fogLeft}` : "濃霧晴了";
        if (gameState.gazeStreak >= 2) {
          el.hudGimmickPill.textContent = `${fogTxt} / 視線侵食`;
          el.hudGimmickPill.classList.add("is-danger");
        } else if (gameState.gazeStreak === 1) {
          el.hudGimmickPill.textContent = `${fogTxt} / 視線注意`;
          el.hudGimmickPill.classList.add("is-warn");
        } else {
          el.hudGimmickPill.textContent = `${fogTxt} / 視線`;
        }
      } else if (g === "knock_forest") {
        if (gameState.jammedLine) {
          const jLabel =
            gameState.jammedLine.type === "row"
              ? `横${gameState.jammedLine.idx + 1}`
              : `縦${COL_LABELS[gameState.jammedLine.idx]}`;
          el.hudGimmickPill.textContent = `妨害中: ${jLabel} / 深森`;
          el.hudGimmickPill.classList.add("is-danger");
        } else {
          const interval = gameState.stage.knockInterval || 3;
          const nextDue = gameState.turnsUsed % interval === interval - 1;
          el.hudGimmickPill.textContent = nextDue ? "気配強まる / 深森" : "妨害音・深森外周";
          if (nextDue) el.hudGimmickPill.classList.add("is-warn");
        }
      } else {
        el.hudGimmickPill.textContent = gameState.stage.gimmickBadge || "";
      }
    }

    // Tool badges & availability
    const dirLabel = gameState.scanOrientation === "row" ? "横 →" : "縦 ↓";
    const bat = gameState.tools.lineScan;
    el.badgeLine.textContent =
      bat <= 0 ? "電池切れ" : bat <= 2 ? `${dirLabel} ⚠` : dirLabel;
    el.badgeArea.textContent = `×${gameState.tools.areaScan}`;
    el.badgeRosary.textContent = `×${gameState.tools.rosary}`;
    el.badgeBarrier.textContent = `×${gameState.tools.barrier}`;
    el.badgeStake.textContent = `×${gameState.tools.stake}`;

    el.toolLine.disabled = bat <= 0;
    el.toolLine.classList.toggle("low-battery", bat > 0 && bat <= 2);
    el.toolArea.disabled = gameState.tools.areaScan <= 0;
    el.toolRosary.disabled = gameState.tools.rosary <= 0;
    el.toolBarrier.disabled = gameState.tools.barrier <= 0;
    el.toolStake.disabled = gameState.tools.stake <= 0;

    [el.toolLine, el.toolArea, el.toolRosary, el.toolBarrier, el.toolStake, el.toolMemo].forEach((b) => b.classList.remove("active"));
    const activeMap = {
      lineScan: el.toolLine,
      areaScan: el.toolArea,
      rosary: el.toolRosary,
      barrier: el.toolBarrier,
      stake: el.toolStake,
      memo: el.toolMemo
    };
    if (activeMap[gameState.selectedTool]) {
      activeMap[gameState.selectedTool].classList.add("active");
    }

    el.boardFrame.classList.remove("mode-stake", "mode-areaScan", "mode-rosary", "mode-barrier");
    el.modeIndicator.className = "mode-indicator";

    if (gameState.status === "inspect") {
      el.modeIndicator.textContent = "答え確認中（赤いアイコンが未破壊の呪術具）";
      return;
    }

    if (gameState.selectedTool === "lineScan") {
      el.modeIndicator.textContent =
        bat > 0
          ? `懐中電灯（${dirLabel}）：再タップで縦横切替`
          : "電池切れ：他の除霊具を選択してください";
    } else if (gameState.selectedTool === "areaScan") {
      el.modeIndicator.textContent = "水晶：周囲3×3を透視（1手消費）";
      el.boardFrame.classList.add("mode-areaScan");
    } else if (gameState.selectedTool === "rosary") {
      el.modeIndicator.textContent = "ロザリオ：縦横1列を同時走査（1手消費）";
      el.boardFrame.classList.add("mode-rosary");
    } else if (gameState.selectedTool === "barrier") {
      el.boardFrame.classList.add("mode-barrier");
      if (gameState.barrierStart) {
        el.modeIndicator.textContent = `結界石：対角の2点目を選択（1点目 ${coordName(gameState.barrierStart.r, gameState.barrierStart.c)}）`;
      } else {
        el.modeIndicator.textContent = "結界石：対角の2マスを指定（2手消費）";
      }
    } else if (gameState.selectedTool === "stake") {
      el.modeIndicator.textContent = "破魔の杭：破壊する1マスを慎重に指定";
      el.modeIndicator.classList.add("stake-warn");
      el.boardFrame.classList.add("mode-stake");
    } else if (gameState.selectedTool === "memo") {
      el.modeIndicator.textContent = "メモ：タップで ？ → × → 解除";
    }
  }

  // --- Core Deduction Logic ---
  function getLineCells(type, idx) {
    const cells = [];
    for (let i = 0; i < gameState.n; i++) {
      cells.push(type === "row" ? { r: idx, c: i } : { r: i, c: idx });
    }
    return cells;
  }

  function getAreaCells(r, c) {
    const cells = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < gameState.n && nc >= 0 && nc < gameState.n) {
          cells.push({ r: nr, c: nc });
        }
      }
    }
    return cells;
  }

  function countUnbroken(cells) {
    let cnt = 0;
    cells.forEach(({ r, c }) => {
      const cell = gameState.grid[r][c];
      if (cell.hasCurse && !cell.destroyed) cnt++;
    });
    return cnt;
  }

  function hasUnresolvedCell(cells) {
    return cells.some(({ r, c }) => {
      const cell = gameState.grid[r][c];
      return !cell.cleared && !cell.destroyed;
    });
  }

  function markCellsCleared(cells) {
    cells.forEach(({ r, c }) => {
      const cell = gameState.grid[r][c];
      if (!cell.destroyed) {
        cell.cleared = true;
        if (cell.memo === "q") cell.memo = null;
      }
    });
  }

  function recordScan(type, key, cells, count, extra = {}) {
    // Replace existing record for same key so badge stays consistent
    gameState.scanRecords = gameState.scanRecords.filter((rec) => rec.key !== key);
    gameState.scanRecords.push({
      type,
      key,
      cells,
      remaining: count,
      ...extra
    });
    if (count === 0) {
      markCellsCleared(cells);
    }
    syncFoggyLineRecords();
    propagateLogicalDeductions();
  }

  function syncRecordsAfterDestruction(r, c) {
    gameState.scanRecords.forEach((rec) => {
      if (rec.cells.some((p) => p.r === r && p.c === c)) {
        rec.remaining = Math.max(0, rec.remaining - 1);
        if (rec.type === "row") gameState.rowResult[rec.idx] = rec.remaining;
        else if (rec.type === "col") gameState.colResult[rec.idx] = rec.remaining;
        else if (rec.type === "area") gameState.crystalResult[`${rec.r},${rec.c}`] = rec.remaining;
        else if (rec.type === "barrier") gameState.barrierResult[`${rec.r1},${rec.c1}`] = rec.remaining;
        if (rec.remaining === 0) {
          markCellsCleared(rec.cells);
        }
      }
    });
    syncFoggyLineRecords();
    propagateLogicalDeductions();
  }

  function propagateLogicalDeductions() {
    if (!gameState || gameState.status !== "playing") return;
    const n = gameState.n;
    const remTotal = getRemainingCurses();
    if (remTotal === 0) return;

    let changed = true;
    let deducedAny = false;
    let guard = 0;

    const addAutoLine = (type, idx, val) => {
      const cells = getLineCells(type, idx);
      const key = `${type}:${idx}`;
      if (type === "row") {
        gameState.rowResult[idx] = val;
        gameState.rowFoggy[idx] = false;
      } else {
        gameState.colResult[idx] = val;
        gameState.colFoggy[idx] = false;
      }
      gameState.scanRecords = gameState.scanRecords.filter((rec) => rec.key !== key);
      gameState.scanRecords.push({ type, key, cells, remaining: val, idx, foggy: false });
      if (val === 0) markCellsCleared(cells);
      deducedAny = true;
      changed = true;
    };

    while (changed && guard < 12) {
      changed = false;
      guard++;

      // 1. Any constraint with remaining == 0 clears its scanned cells;
      //    any area/barrier containing ALL remaining curses clears everything OUTSIDE it!
      gameState.scanRecords.forEach((rec) => {
        if (rec.remaining === 0) {
          rec.cells.forEach(({ r, c }) => {
            const cell = gameState.grid[r][c];
            if (!cell.destroyed && !cell.cleared) {
              cell.cleared = true;
              if (cell.memo === "q") cell.memo = null;
              changed = true;
            }
          });
        } else if ((rec.type === "area" || rec.type === "barrier") && rec.remaining === remTotal) {
          const inSet = new Set(rec.cells.map((p) => `${p.r},${p.c}`));
          for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
              if (!inSet.has(`${r},${c}`)) {
                const cell = gameState.grid[r][c];
                if (!cell.destroyed && !cell.cleared) {
                  cell.cleared = true;
                  if (cell.memo === "q") cell.memo = null;
                  deducedAny = true;
                  changed = true;
                }
              }
            }
          }
        }
      });

      // 2. Fully resolved unscanned rows / cols are automatically 0
      for (let r = 0; r < n; r++) {
        if (gameState.rowResult[r] === null && !hasUnresolvedCell(getLineCells("row", r))) {
          addAutoLine("row", r, 0);
        }
      }
      for (let c = 0; c < n; c++) {
        if (gameState.colResult[c] === null && !hasUnresolvedCell(getLineCells("col", c))) {
          addAutoLine("col", c, 0);
        }
      }

      // 3. Global sum deductions for rows (exclude foggy partial lines!)
      let knownRows = 0;
      let sumRows = 0;
      const unknownRows = [];
      for (let r = 0; r < n; r++) {
        const isFoggy = Boolean(gameState.rowFoggy && gameState.rowFoggy[r]);
        if (gameState.rowResult[r] !== null && !isFoggy) {
          knownRows++;
          sumRows += gameState.rowResult[r];
        } else if (!isFoggy && gameState.rowResult[r] === null && !lineHasFog("row", r)) {
          unknownRows.push(r);
        }
      }
      if (unknownRows.length > 0 && sumRows === remTotal) {
        unknownRows.forEach((r) => addAutoLine("row", r, 0));
      } else if (unknownRows.length === 1 && knownRows === n - 1) {
        addAutoLine("row", unknownRows[0], Math.max(0, remTotal - sumRows));
      }

      // 4. Global sum deductions for cols (exclude foggy partial lines!)
      let knownCols = 0;
      let sumCols = 0;
      const unknownCols = [];
      for (let c = 0; c < n; c++) {
        const isFoggy = Boolean(gameState.colFoggy && gameState.colFoggy[c]);
        if (gameState.colResult[c] !== null && !isFoggy) {
          knownCols++;
          sumCols += gameState.colResult[c];
        } else if (!isFoggy && gameState.colResult[c] === null && !lineHasFog("col", c)) {
          unknownCols.push(c);
        }
      }
      if (unknownCols.length > 0 && sumCols === remTotal) {
        unknownCols.forEach((c) => addAutoLine("col", c, 0));
      } else if (unknownCols.length === 1 && knownCols === n - 1) {
        addAutoLine("col", unknownCols[0], Math.max(0, remTotal - sumCols));
      }
    }

    if (deducedAny) {
      showToast("消去法で残りの行・列が自動確定！");
    }
  }

  function consumeTurnAndCheck(extraMsg, turnCost = 1) {
    // Stage 3: previous 1-turn jam auto-clears after completing this action
    if (gameState.jammedLine) {
      gameState.jammedLine = null;
    }

    gameState.turnsUsed += turnCost;

    // Check clear first
    if (getRemainingCurses() === 0) {
      syncThreat();
      updateHUD();
      refreshBoard();
      triggerClear();
      return;
    }

    // Soft-lock check: not enough stakes left
    const remCurses = getRemainingCurses();
    if (gameState.tools.stake < remCurses) {
      syncThreat();
      updateHUD();
      refreshBoard();
      triggerGameOver("破魔の杭が尽き、呪術具を砕ききれなくなった……");
      return;
    }

    // Turn limit check
    if (gameState.turnsUsed >= gameState.maxTurns) {
      syncThreat();
      updateHUD();
      refreshBoard();
      triggerGameOver(gameState.stage.gameoverQuote);
      return;
    }

    // Stage 3: Po...Po...Po... 1-turn interference every knockInterval (3) turns
    // Uses threshold guard so multi-turn jumps crossing a multiple trigger cleanly once.
    let knockTriggered = false;
    if (gameState.stage.gimmick === "knock_forest") {
      const interval = gameState.stage.knockInterval || 3;
      const threshold = Math.floor(gameState.turnsUsed / interval) * interval;
      if (threshold > 0 && threshold > gameState.lastKnockThreshold) {
        gameState.lastKnockThreshold = threshold;
        const candidates = [];
        for (let r = 0; r < gameState.n; r++) {
          if (hasUnresolvedCell(getLineCells("row", r))) candidates.push({ type: "row", idx: r });
        }
        for (let c = 0; c < gameState.n; c++) {
          if (hasUnresolvedCell(getLineCells("col", c))) candidates.push({ type: "col", idx: c });
        }
        if (candidates.length > 0) {
          const picked = candidates[Math.floor(Math.random() * candidates.length)];
          gameState.jammedLine = picked;
          knockTriggered = true;
          const jLabel = picked.type === "row" ? `${picked.idx + 1}行目` : `${COL_LABELS[picked.idx]}列目`;
          if (Sound && typeof Sound.playHasshakuKnock === "function") {
            Sound.playHasshakuKnock();
          }
          flashScreen("miss", 190);
          shakeScreen();
          showToast(`「ぽ…ぽ…」${jLabel}が妨害された！（1手凍結）`);
          setLog(`「ぽ…ぽ…」${jLabel}が妨害され、次の1手は走査不可。`, "strong");
        }
      }
    }

    syncThreat();
    updateHUD();
    refreshBoard();

    if (gameState.stage.gimmick === "flicker") {
      scheduleFlicker();
    }

    // Last-chance dread cue when exactly 1 turn remains
    const remTurns = gameState.maxTurns - gameState.turnsUsed;
    if (remTurns === 1) {
      setLog(
        knockTriggered
          ? "「ぽ…ぽ…」すぐ後ろにいる。次の一手で決めるしかない……！"
          : "……すぐ後ろに、いる。次の一手で決めるしかない。",
        "strong"
      );
      return;
    }

    // Occasionally blend ambient dread message
    if (!extraMsg && !knockTriggered) {
      const ratio = getThreatRatio();
      const logs = gameState.stage.ambientLogs;
      const pool = ratio >= 0.72 ? logs.critical : ratio >= 0.5 ? logs.high : ratio >= 0.3 ? logs.mid : logs.low;
      if (pool && pool.length) setLog(pool[Math.floor(Math.random() * pool.length)]);
    }
  }

  function autoFallbackTool() {
    const order = ["lineScan", "rosary", "areaScan", "barrier", "stake"];
    for (const id of order) {
      if ((gameState.tools[id] || 0) > 0) {
        gameState.selectedTool = id;
        return;
      }
    }
    gameState.selectedTool = "memo";
  }

  // --- Actions ---
  function selectTool(toolId) {
    if (!gameState || gameState.status !== "playing") return;
    if (Sound) Sound.unlock();

    if (toolId === "lineScan" && gameState.tools.lineScan <= 0) {
      if (Sound && typeof Sound.playBatteryEmpty === "function") Sound.playBatteryEmpty();
      showToast("懐中電灯の電池が切れた……");
      return;
    }
    if (toolId === "areaScan" && gameState.tools.areaScan <= 0) {
      showToast("霊感水晶が残っていません");
      return;
    }
    if (toolId === "rosary" && gameState.tools.rosary <= 0) {
      showToast("ロザリオが残っていません");
      return;
    }
    if (toolId === "barrier" && gameState.tools.barrier <= 0) {
      showToast("結界石が残っていません");
      return;
    }
    if (toolId === "stake" && gameState.tools.stake <= 0) {
      showToast("破魔の杭が残っていません");
      return;
    }

    if (toolId !== "barrier") {
      gameState.barrierStart = null;
    }

    if (toolId === "lineScan" && gameState.selectedTool === "lineScan") {
      gameState.scanOrientation = gameState.scanOrientation === "row" ? "col" : "row";
      gameState.gazeStreak = 0;
      gameState.lastFlashlightScan = null;
      showToast(gameState.scanOrientation === "row" ? "懐中電灯：横（行）スキャン" : "懐中電灯：縦（列）スキャン");
    } else if (toolId === "memo" && gameState.selectedTool === "memo") {
      gameState.selectedTool = "lineScan";
    } else {
      gameState.selectedTool = toolId;
    }

    if (Sound) Sound.playClick();
    updateHUD();
    refreshBoard();
    updatePreviews();
  }

  function executeRosary(r, c) {
    if (gameState.tools.rosary <= 0) {
      showToast("ロザリオが残っていません");
      return;
    }
    const rowCells = getLineCells("row", r);
    const colCells = getLineCells("col", c);
    const rowNeed = hasUnresolvedCell(rowCells);
    const colNeed = hasUnresolvedCell(colCells);
    if (!rowNeed && !colNeed) {
      showToast("この十字の行と列はすでに安全確定済みです");
      return;
    }

    gameState.tools.rosary--;
    gameState.gazeStreak = 0;
    gameState.lastFlashlightScan = null;

    const fogCleared = clearFogInCells([...rowCells, ...colCells]);
    const rowCnt = countUnbroken(rowCells);
    const colCnt = countUnbroken(colCells);
    gameState.rowResult[r] = rowCnt;
    gameState.colResult[c] = colCnt;
    gameState.rowFoggy[r] = false;
    gameState.colFoggy[c] = false;

    recordScan("row", `row:${r}`, rowCells, rowCnt, { idx: r, foggy: false });
    recordScan("col", `col:${c}`, colCells, colCnt, { idx: c, foggy: false });
    animateCells([...rowCells, ...colCells], "flash-rosary");

    const maxCnt = Math.max(rowCnt, colCnt);
    if (Sound) Sound.playRosary(maxCnt);
    gameState.spike = maxCnt >= 2 ? 0.96 : maxCnt === 1 ? 0.72 : 0.3;
    if (maxCnt >= 2) shakeScreen();

    const fogNote = fogCleared > 0 ? `（濃霧${fogCleared}マス晴了）` : "";
    setLog(
      `✝️ ロザリオ(${coordName(r, c)})：${r + 1}行に ${rowCnt}個 ／ ${COL_LABELS[c]}列に ${colCnt}個 反応！${fogNote}`,
      maxCnt >= 2 ? "strong" : maxCnt === 1 ? "hit" : ""
    );

    if (gameState.tools.rosary <= 0) {
      autoFallbackTool();
    }
    consumeTurnAndCheck(true, 1);
  }

  function handleBarrierClick(r, c) {
    if (gameState.tools.barrier <= 0) {
      showToast("結界石が残っていません");
      return;
    }
    const remTurns = gameState.maxTurns - gameState.turnsUsed;
    if (remTurns < 2) {
      showToast("すぐ後ろにいる……2手かけて結界を張る余裕がない！");
      return;
    }

    if (!gameState.barrierStart) {
      gameState.barrierStart = { r, c };
      if (Sound) Sound.playBarrierPin();
      showToast(`1点目 ${coordName(r, c)} を配置。対角の2点目をタップ`);
      updateHUD();
      refreshBoard();
      return;
    }

    if (gameState.barrierStart.r === r && gameState.barrierStart.c === c) {
      gameState.barrierStart = null;
      if (Sound) Sound.playClick();
      updateHUD();
      refreshBoard();
      return;
    }

    executeBarrier(gameState.barrierStart.r, gameState.barrierStart.c, r, c);
  }

  function executeBarrier(ar, ac, br, bc) {
    const r1 = Math.min(ar, br);
    const r2 = Math.max(ar, br);
    const c1 = Math.min(ac, bc);
    const c2 = Math.max(ac, bc);
    const cells = [];
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) cells.push({ r, c });
    }
    if (cells.length === gameState.n * gameState.n) {
      showToast("盤面全体は結界で囲めません");
      return;
    }
    if (!hasUnresolvedCell(cells)) {
      showToast("この四角範囲はすでにすべて確定済みです");
      gameState.barrierStart = null;
      updateHUD();
      refreshBoard();
      return;
    }

    gameState.barrierStart = null;
    gameState.tools.barrier--;
    gameState.gazeStreak = 0;
    gameState.lastFlashlightScan = null;

    const fogCleared = clearFogInCells(cells);
    const count = countUnbroken(cells);
    const remTotal = getRemainingCurses();
    const key = `barrier:${r1},${c1}:${r2},${c2}`;
    gameState.barrierResult[`${r1},${c1}`] = count;
    recordScan("barrier", key, cells, count, { r1, c1, r2, c2 });
    animateCells(cells, "flash-barrier");

    if (Sound) Sound.playBarrierCast(count);
    gameState.spike = count === 0 ? 0.35 : count >= 2 ? 0.96 : 0.78;
    if (count >= 2) shakeScreen();

    const fogNote = fogCleared > 0 ? `（濃霧${fogCleared}マス晴了）` : "";
    if (count === 0) {
      setLog(`🪨 結界石(${coordName(r1, c1)}–${coordName(r2, c2)})：反応なし！ 結界内をすべて安全確定。${fogNote}`);
    } else if (count === remTotal) {
      setLog(`🪨 結界石(${coordName(r1, c1)}–${coordName(r2, c2)})：残り ${count}個 すべてが中！ 外側を暗転確定。${fogNote}`, "strong");
    } else {
      setLog(`🪨 結界石(${coordName(r1, c1)}–${coordName(r2, c2)})：範囲内に ${count}個 の気配！${fogNote}`, count >= 2 ? "strong" : "hit");
    }

    if (gameState.tools.barrier <= 0) {
      autoFallbackTool();
    }
    consumeTurnAndCheck(true, 2);
  }

  function toggleQuickMemo(r, c) {
    if (!gameState || gameState.status !== "playing") return;
    const cell = gameState.grid[r][c];
    if (cell.destroyed || cell.cleared) return;
    if (cell.memo === null) cell.memo = "q";
    else if (cell.memo === "q") cell.memo = "x";
    else cell.memo = null;
    if (Sound) Sound.playMemo();
    refreshBoard();
  }

  function handleCellClick(r, c) {
    if (!gameState || gameState.status !== "playing") return;
    if (Sound) Sound.unlock();

    const tool = gameState.selectedTool;
    if (tool === "memo") {
      toggleQuickMemo(r, c);
      return;
    }
    if (tool === "lineScan") {
      if (gameState.scanOrientation === "row") executeLineScan("row", r);
      else executeLineScan("col", c);
      return;
    }
    if (tool === "areaScan") {
      executeAreaScan(r, c);
      return;
    }
    if (tool === "rosary") {
      executeRosary(r, c);
      return;
    }
    if (tool === "barrier") {
      handleBarrierClick(r, c);
      return;
    }
    if (tool === "stake") {
      executeStake(r, c);
    }
  }

  function executeLineScan(type, idx) {
    if (gameState.tools.lineScan <= 0) {
      if (Sound && typeof Sound.playBatteryEmpty === "function") Sound.playBatteryEmpty();
      showToast("懐中電灯の電池が切れた……他の除霊具を使え");
      return;
    }
    const label = type === "row" ? `${idx + 1}行目` : `${COL_LABELS[idx]}列目`;

    // Stage 3: jammed axis blocks scanning without consuming a turn
    if (isLineJammed(type, idx)) {
      if (Sound) Sound.playClick();
      showToast(`「ぽ…ぽ…」${label}は妨害中で走査不可（別行動で解除）`);
      return;
    }

    const cells = getLineCells(type, idx);
    if (!hasUnresolvedCell(cells)) {
      showToast(`${label}はすでに安全確定済みです`);
      return;
    }

    const clearCells = cells.filter(({ r, c }) => !gameState.grid[r][c].fog);
    const hasFog = clearCells.length < cells.length;
    if (hasFog && !hasUnresolvedCell(clearCells)) {
      showToast("霧の中は懐中電灯では照らせない（水晶・ロザリオ・結界石・杭を使用）");
      return;
    }

    gameState.tools.lineScan--;

    // Stage 2: Don't Look / Gaze Penalty
    let turnCost = 1;
    let gazeMsg = "";
    if (gameState.stage.gimmick === "fog_gaze") {
      const prev = gameState.lastFlashlightScan;
      if (prev && prev.type === type && Math.abs(idx - prev.idx) === 1 && prev.count >= 1) {
        gameState.gazeStreak++;
        triggerGazeWarp();
        if (gameState.gazeStreak === 1) {
          gazeMsg = " / 見てはいけない…視線が合いかけた！";
          showToast("……見てはいけない！ 続けて隣を覗くと視線が合う！");
        } else {
          turnCost = 2;
          gazeMsg = " / 目が合った！（+1手ペナルティ）";
          showToast("目が合った……！ 視線の侵食で気配が急接近（+1手）！");
        }
      } else {
        gameState.gazeStreak = 0;
      }
    }

    const scannedCells = hasFog ? clearCells : cells;
    const count = countUnbroken(scannedCells);
    const key = `${type}:${idx}`;
    if (type === "row") {
      gameState.rowResult[idx] = count;
      gameState.rowFoggy[idx] = hasFog;
    } else {
      gameState.colResult[idx] = count;
      gameState.colFoggy[idx] = hasFog;
    }

    gameState.lastFlashlightScan = { type, idx, count };

    recordScan(type, key, scannedCells, count, { idx, foggy: hasFog });
    animateCells(scannedCells, "flash-beam");

    const fogNote = hasFog ? "（※濃霧マスは透過不可のため概数~）" : "";
    if (count === 0) {
      if (Sound) Sound.playScanEmpty();
      gameState.spike = 0.25;
      setLog(
        hasFog
          ? `${label}：霧以外の範囲は反応なし（${count}~）${fogNote}${gazeMsg}`
          : `${label}：反応なし……この列は暗く沈み、安全が確定した。${gazeMsg}`,
        turnCost > 1 ? "strong" : ""
      );
    } else if (count === 1) {
      if (Sound) Sound.playScanHit(1);
      gameState.spike = 0.72;
      setLog(`${label}：「キィィン……」微弱な共鳴！ ${hasFog ? `霧以外に ${count}~ 個` : "未破壊の呪術具が 1個"} 潜んでいる。${fogNote}${gazeMsg}`, turnCost > 1 ? "strong" : "hit");
    } else {
      if (Sound) Sound.playScanHit(count);
      gameState.spike = 1.0;
      shakeScreen();
      setLog(`${label}：激しい不協和音！！ ${hasFog ? `霧以外に ${count}~ 個` : `未破壊の呪術具が ${count}個`} もある！${fogNote}${gazeMsg}`, "strong");
    }

    if (gameState.tools.lineScan === 0) {
      showToast("懐中電灯の電池が切れた……！");
      autoFallbackTool();
    } else if (gameState.tools.lineScan <= 2) {
      showToast("懐中電灯の明かりが弱まっている……もうすぐ切れそうだ");
    }

    consumeTurnAndCheck(true, turnCost);
  }

  function executeAreaScan(r, c) {
    if (gameState.tools.areaScan <= 0) {
      showToast("霊感水晶が残っていません");
      return;
    }
    const cells = getAreaCells(r, c);
    if (!hasUnresolvedCell(cells)) {
      showToast("この3×3範囲はすでにすべて確定済みです");
      return;
    }

    gameState.tools.areaScan--;
    gameState.gazeStreak = 0;
    gameState.lastFlashlightScan = null;

    const fogCleared = clearFogInCells(cells);
    const count = countUnbroken(cells);
    const key = `area:${r},${c}`;
    gameState.crystalResult[`${r},${c}`] = count;
    recordScan("area", key, cells, count, { r, c });
    animateCells(cells, "flash-crystal");

    if (Sound) Sound.playCrystal(count);
    gameState.spike = count === 0 ? 0.3 : count === 1 ? 0.78 : 1.0;

    const fogNote = fogCleared > 0 ? `（濃霧${fogCleared}マス晴了）` : "";
    if (count === 0) {
      setLog(`${coordName(r, c)} 周囲3×3：水晶は曇らない。この範囲は安全確定。${fogNote}`);
    } else {
      setLog(
        `${coordName(r, c)} 周囲3×3：水晶が${count >= 2 ? "激しく" : ""}明滅！ 範囲内に ${count}個 反応あり。${fogNote}`,
        count >= 2 ? "strong" : "hit"
      );
      if (count >= 2) shakeScreen();
    }

    // Auto fallback if exhausted
    if (gameState.tools.areaScan <= 0) {
      autoFallbackTool();
    }

    consumeTurnAndCheck(true);
  }

  function executeStake(r, c) {
    if (gameState.tools.stake <= 0) {
      showToast("破魔の杭が残っていません");
      return;
    }
    const cell = gameState.grid[r][c];
    if (cell.destroyed || cell.cleared) {
      showToast("このマスはすでに確定済みです（ターン消費なし）");
      return;
    }

    gameState.tools.stake--;
    gameState.gazeStreak = 0;
    gameState.lastFlashlightScan = null;
    cell.memo = null;

    const fogCleared = clearFogInCells([{ r, c }]);
    let turnCost = 1;

    if (cell.hasCurse) {
      cell.destroyed = true;
      syncRecordsAfterDestruction(r, c);
      if (Sound) Sound.playStakeHit();
      flashScreen("hit", 260);
      shakeScreen();
      gameState.spike = 0.9;
      animateCells([{ r, c }], "flash-hit");

      const rem = getRemainingCurses();
      const fogNote = fogCleared > 0 ? "（濃霧晴了）" : "";
      setLog(
        rem === 0
          ? `${coordName(r, c)}：『${cell.curse.name}』を破壊！ 全ての呪術具を掃った！${fogNote}`
          : `${coordName(r, c)}：『${cell.curse.name}』を砕いた！ 残り ${rem}個……！${fogNote}`,
        "purify"
      );
    } else {
      cell.stakeMiss = true;
      cell.cleared = true;
      syncFoggyLineRecords();
      propagateLogicalDeductions();
      flashScreen("miss", 260);
      shakeScreen();
      gameState.spike = 0.85;
      const fogNote = fogCleared > 0 ? "（濃霧晴了）" : "";
      if (cell.forestEdge) {
        turnCost = gameState.stage.forestEdgePenalty || 2;
        if (Sound && typeof Sound.playBranchSnap === "function") Sound.playBranchSnap();
        else if (Sound) Sound.playStakeMiss();
        setLog(`${coordName(r, c)}：空振り……枯れ枝を踏み折った！ 気配が一気に接近（2手分進行）。${fogNote}`, "strong");
      } else {
        if (Sound) Sound.playStakeMiss();
        setLog(`${coordName(r, c)}：空振り……！ 杭を無駄にし、怪異が近づいた。${fogNote}`, "strong");
      }
    }

    // Keep stake selected if more remain and curses remain; otherwise switch back
    if (gameState.tools.stake <= 0) {
      autoFallbackTool();
    }

    consumeTurnAndCheck(true, turnCost);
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
    const rank = ratioLeft >= 0.35 ? "S" : ratioLeft >= 0.16 ? "A" : "B";
    const score =
      1000 +
      turnsLeft * 180 +
      gameState.tools.stake * 120 +
      gameState.tools.areaScan * 80 +
      gameState.tools.rosary * 90 +
      gameState.tools.barrier * 100;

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
    el.resultStats.innerHTML = `
      <div class="res-stat"><span>評価ランク</span><strong class="rank-${rank}">${rank}</strong></div>
      <div class="res-stat"><span>調査手数</span><strong>${gameState.turnsUsed}手</strong></div>
      <div class="res-stat"><span>スコア</span><strong>${score}</strong></div>
    `;

    const idx = STAGES.findIndex((s) => s.id === gameState.stage.id);
    const hasNext = idx >= 0 && idx < STAGES.length - 1;
    el.btnResultNext.classList.toggle("hidden", !hasNext);
    el.btnResultInspect.classList.add("hidden");

    setTimeout(() => {
      el.resultModal.classList.remove("hidden");
    }, 520);
  }

  function stopCutinVideo() {
    el.cutinVideo.onended = null;
    el.cutinVideo.onerror = null;
    try {
      el.cutinVideo.pause();
    } catch (_) {}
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
      // Restart CSS zoom/glitch animation cleanly
      el.cutinImgWrap.style.animation = "none";
      void el.cutinImgWrap.offsetWidth;
      el.cutinImgWrap.style.animation = "";
      clearTimeout(cutinTimer);
      cutinTimer = setTimeout(finishCutin, 2400);
    };

    // Reset quote fade-in animation
    el.cutinQuote.textContent = quote || gameState.stage.gameoverQuote;
    el.cutinQuote.style.animation = "none";
    void el.cutinQuote.offsetWidth;
    el.cutinQuote.style.animation = "";

    el.gameoverCutin.classList.remove("hidden");
    shakeScreen();

    if (videoSrc) {
      el.cutinImgWrap.classList.add("hidden");
      el.cutinVideo.classList.remove("hidden");
      if (el.cutinVideo.getAttribute("src") !== videoSrc) {
        el.cutinVideo.src = videoSrc;
      }
      el.cutinVideo.muted = true;
      el.cutinVideo.playsInline = true;
      el.cutinVideo.currentTime = 0;

      el.cutinVideo.onended = () => {
        clearTimeout(cutinTimer);
        // Wait ~2.35s after 2.0s video ends so the full 2.6s scream & corridor echo finish
        cutinTimer = setTimeout(finishCutin, 2350);
      };
      el.cutinVideo.onerror = () => {
        if (!finished) showPosterFallback();
      };

      const playPromise = el.cutinVideo.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          if (!finished) showPosterFallback();
        });
      }

      // Safety fallback timeout in case browser stalls video end event
      clearTimeout(cutinTimer);
      cutinTimer = setTimeout(finishCutin, 4800);
    } else {
      showPosterFallback();
    }
  }

  function showGameOverResult(quote) {
    const rem = getRemainingCurses();
    el.resultTag.textContent = "調査失敗";
    el.resultTag.className = "result-tag gameover";
    el.resultTitle.textContent = `${gameState.stage.title} — 捕獲`;
    el.resultQuote.textContent = quote || gameState.stage.gameoverQuote;
    el.resultStats.innerHTML = `
      <div class="res-stat"><span>結果</span><strong style="color:#fb7185">失敗</strong></div>
      <div class="res-stat"><span>残り呪術具</span><strong>${rem}個</strong></div>
      <div class="res-stat"><span>消費ターン</span><strong>${gameState.turnsUsed}</strong></div>
    `;
    el.btnResultNext.classList.add("hidden");
    el.btnResultInspect.classList.remove("hidden");
    el.resultModal.classList.remove("hidden");
  }

  // --- EMF Waveform Canvas Loop ---
  function startEmfLoop() {
    const draw = () => {
      const w = el.emfCanvas.width;
      const h = el.emfCanvas.height;
      emfCtx.clearRect(0, 0, w, h);

      // Subtle grid baseline
      emfCtx.strokeStyle = "rgba(148,163,184,0.12)";
      emfCtx.lineWidth = 1;
      emfCtx.beginPath();
      emfCtx.moveTo(0, h / 2);
      emfCtx.lineTo(w, h / 2);
      emfCtx.stroke();

      let ratio = 0.08;
      let spike = 0;
      let salt = false;
      if (gameState && activeScreen === "play" && gameState.status !== "clear") {
        ratio = getThreatRatio();
        spike = gameState.spike;
        gameState.spike = Math.max(0, gameState.spike * 0.94 - 0.004);
      }

      const eff = ratio;
      const amp = 2.5 + eff * 12.5 + spike * 9.5;
      const speed = 0.14 + eff * 0.28 + spike * 0.22;
      emfPhase += speed;

      let stroke = "#10b981";
      if (eff >= 0.85 || spike > 0.75) stroke = "#f43f5e";
      else if (eff >= 0.65) stroke = "#fb923c";
      else if (eff >= 0.35) stroke = "#facc15";

      emfCtx.strokeStyle = stroke;
      emfCtx.lineWidth = eff >= 0.65 ? 2.1 : 1.6;
      emfCtx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const norm = x / w;
        const env = Math.sin(norm * Math.PI);
        const wave =
          Math.sin(x * 0.09 + emfPhase) * 0.55 +
          Math.sin(x * 0.23 - emfPhase * 1.7) * 0.35 +
          (Math.random() - 0.5) * (0.25 + eff * 1.1 + spike * 0.7);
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

  // --- Event Bindings ---
  function bindEvents() {
    document.querySelectorAll(".btn-mute").forEach((btn) => {
      btn.addEventListener("click", toggleAudio);
    });

    $("btn-to-stages").addEventListener("click", () => {
      if (Sound) {
        Sound.unlock();
        Sound.playClick();
      }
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

    $("btn-close-loadout").addEventListener("click", () => {
      el.loadoutModal.classList.add("hidden");
    });
    $("btn-loadout-start").addEventListener("click", () => {
      if (!pendingLoadoutStage) return;
      if (Sound) {
        Sound.unlock();
        Sound.playClick();
      }
      startStage(pendingLoadoutStage, { ...pendingBonusCounts });
    });

    [el.toolLine, el.toolArea, el.toolRosary, el.toolBarrier, el.toolStake, el.toolMemo].forEach((btn) => {
      btn.addEventListener("click", () => selectTool(btn.dataset.tool));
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

    el.btnResultInspect.addEventListener("click", () => {
      el.resultModal.classList.add("hidden");
      gameState.status = "inspect";
      setLog("赤いアイコンが未破壊の呪術具の位置です。", "strong");
      updateHUD();
      refreshBoard();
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
        onPause: () => {
          if (Sound) Sound.suspend();
        },
        onResume: () => {
          if (Sound) Sound.resume();
        }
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
