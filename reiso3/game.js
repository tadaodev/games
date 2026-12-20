/**
 * 霊掃 参（れいそう・さん） / REISO III — Spatial N×N Hit & Blow Game Logic
 * Place K pins on an N×N blueprint floor; H = exact hit, B = same row/col cross-line blow.
 * Includes interactive ghost history overlays, previous-pin copy, 0-turn Numer0n skills,
 * analog EMF-II radar, stage anomalies, and pure-silence-to-scream gameover cut-ins.
 */
(function () {
  "use strict";

  const SAVE_KEY = "reiso3_progress_v1";
  const COL_LABELS = "ABCDEFGHIJ";

  const TOOLS = window.REISO3_TOOLS || {};
  const STAGES = window.REISO3_STAGES || [];
  const UPCOMING = window.REISO3_UPCOMING || [];
  const Sound = window.ReisoSound;
  const YT = window.YTWrapper;

  let progress = { cleared: {}, audioEnabled: true };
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

    hudStageNum: $("hud-stage-num"),
    hudStageTitle: $("hud-stage-title"),
    hudSpec: $("hud-spec"),
    hudGimmickPill: $("hud-gimmick-pill"),
    emfLeds: $("emf-leds"),
    emfCanvas: $("emf-canvas"),
    threatLabel: $("threat-label"),
    logStrip: $("log-strip"),
    logText: $("log-text"),

    historyChips: $("history-chips"),
    boardFrame: $("board-frame"),
    boardGrid: $("board-grid"),
    modeIndicator: $("mode-indicator"),
    btnCopyPrev: $("btn-copy-prev"),
    btnClearPins: $("btn-clear-pins"),
    toolMemo: $("tool-memo"),
    btnSubmit: $("btn-submit"),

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
    btnResultInspect: $("btn-result-inspect"),
    btnResultStages: $("btn-result-stages")
  };

  const emfCtx = el.emfCanvas.getContext("2d");

  // --- Utilities ---
  function keyOf(r, c) { return `${r},${c}`; }
  function parseKey(k) {
    const [r, c] = k.split(",").map(Number);
    return { r, c };
  }
  function coordName(r, c) { return `${COL_LABELS[c]}${r + 1}`; }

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
    setTimeout(() => { el.screenFlash.className = "screen-flash"; }, ms);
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
    if (Sound) { Sound.unlock(); Sound.setEnabled(progress.audioEnabled); }
    syncMuteButtons();
    saveProgress();
    if (progress.audioEnabled && Sound) Sound.playClick();
  }
  function saveProgress() {
    if (YT) YT.saveProgress(SAVE_KEY, progress);
    else { try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch (_) {} }
  }
  async function loadProgress() {
    try {
      const loaded = YT
        ? await YT.loadProgress(SAVE_KEY)
        : JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (loaded && typeof loaded === "object") {
        progress.cleared = loaded.cleared || {};
        if (typeof loaded.audioEnabled === "boolean") progress.audioEnabled = loaded.audioEnabled;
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
      meta.innerHTML = `
        <div class="stage-num-row">${stage.number}・${stage.gridSize}×${stage.gridSize} / 呪術具${stage.curseCount}個</div>
        <div class="stage-name">${stage.title}</div>
        <div class="stage-loc">${stage.location}</div>
      `;

      const tags = document.createElement("div");
      tags.className = "stage-tags";
      const lo = document.createElement("span");
      lo.className = stage.allowLoadout ? "mini-pill loadout-pill" : "mini-pill";
      lo.textContent = stage.allowLoadout ? `持ち込み +${stage.loadoutSlots}枠` : "基本装備のみ";
      tags.appendChild(lo);

      if (stage.gimmickBadge) {
        const gm = document.createElement("span");
        gm.className = "mini-pill gimmick-pill";
        gm.textContent = stage.gimmickBadge;
        tags.appendChild(gm);
      }
      if (rec) {
        const rk = document.createElement("span");
        rk.className = "mini-pill rank-pill";
        rk.textContent = `最高 ${rec.rank} (${rec.score}pt)`;
        tags.appendChild(rk);
      }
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
    el.loadoutStageNum.textContent = `${stage.number}・${stage.gridSize}×${stage.gridSize} / 呪術具${stage.curseCount}個`;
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
      row.innerHTML = `
        <div class="loadout-row-icon"><img src="${def.iconImg}" alt="${def.shortName}" /></div>
        <div class="loadout-row-info"><strong>${def.name}</strong><span>${def.desc}</span></div>
      `;
      const stepper = document.createElement("div");
      stepper.className = "stepper";

      const minus = document.createElement("button");
      minus.type = "button";
      minus.textContent = "−";
      minus.disabled = count <= 0;
      minus.addEventListener("click", () => {
        if (pendingBonusCounts[toolId] > 0) {
          pendingBonusCounts[toolId]--;
          if (Sound) Sound.playClick();
          renderLoadoutControls();
        }
      });
      const val = document.createElement("span");
      val.className = "step-val";
      val.textContent = String(count);

      const plus = document.createElement("button");
      plus.type = "button";
      plus.textContent = "+";
      plus.disabled = used >= maxSlots || count >= cap;
      plus.addEventListener("click", () => {
        if (getPendingUsedSlots() < maxSlots && (pendingBonusCounts[toolId] || 0) < cap) {
          pendingBonusCounts[toolId] = (pendingBonusCounts[toolId] || 0) + 1;
          if (Sound) Sound.playClick();
          renderLoadoutControls();
        }
      });
      stepper.appendChild(minus);
      stepper.appendChild(val);
      stepper.appendChild(plus);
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

  // --- Match Init ---
  function startStage(stage, bonusCounts) {
    const n = stage.gridSize;
    const k = stage.curseCount;
    const allCoords = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) allCoords.push(keyOf(r, c));
    }
    for (let i = allCoords.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allCoords[i], allCoords[j]] = [allCoords[j], allCoords[i]];
    }
    const secretSet = new Set(allCoords.slice(0, k));

    const skills = {
      flashlight: (stage.baseLoadout.flashlight || 0) + (bonusCounts.flashlight || 0),
      rosary: (stage.baseLoadout.rosary || 0) + (bonusCounts.rosary || 0),
      barrier: (stage.baseLoadout.barrier || 0) + (bonusCounts.barrier || 0),
      crystal: (stage.baseLoadout.crystal || 0) + (bonusCounts.crystal || 0)
    };

    gameState = {
      stage,
      n,
      k,
      secretSet,
      turnsUsed: 0,
      maxTurns: stage.maxTurns,
      lastBonusCounts: { ...bonusCounts },
      skills,
      skillUsedThisTurn: false,
      pendingSkill: null, // null | 'flashlight' | 'barrier'
      memoMode: false,
      memoMarks: {}, // "r,c" -> 'q' | 'x'
      lockedCells: new Set(),
      safeCells: new Set(),
      currentPins: new Set(),
      axisMarks: {}, // "row:0" | "col:1" -> 'hit' | 'none'
      history: [], // { turn, pins: ["r,c"...], hits, blows, veiled: boolean }
      inspectedTurn: null,
      jammedLine: null, // { type: 'row'|'col', idx }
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
    el.hudSpec.textContent = `${n}×${n} / ${k}個`;

    showScreen("play");
    buildBoardDOM();
    setLog(stage.briefing);
    syncThreat();
    renderAll();
    showStageIntro(stage);
    if (stage.gimmick === "flicker") scheduleFlicker();
  }

  // --- Stage Gimmicks ---
  function hideStageIntro() {
    if (introTimer) { clearTimeout(introTimer); introTimer = null; }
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
    return gameState ? Math.max(0, Math.min(1, gameState.turnsUsed / gameState.maxTurns)) : 0;
  }
  function scheduleFlicker() {
    if (flickerTimer) { clearTimeout(flickerTimer); flickerTimer = null; }
    if (activeScreen !== "play" || !gameState || gameState.status !== "playing" || gameState.stage.gimmick !== "flicker") return;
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
      if (Sound && typeof Sound.playFlickerBuzz === "function") Sound.playFlickerBuzz(rem <= 1 ? 0.95 : ratio);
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
  function markCellsSafe(keys) {
    const added = [];
    if (!gameState) return added;
    keys.forEach((k) => {
      if (gameState.lockedCells.has(k) || gameState.safeCells.has(k)) return;
      gameState.safeCells.add(k);
      gameState.currentPins.delete(k);
      delete gameState.memoMarks[k];
      added.push(k);
    });
    return added;
  }

  function flashCells(keys, cls = "flash-safe") {
    if (!keys || keys.length === 0) return;
    keys.forEach((k) => {
      const { r, c } = parseKey(k);
      const node = el.boardGrid.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
      if (!node) return;
      node.classList.remove(cls);
      void node.offsetWidth;
      node.classList.add(cls);
    });
  }

  function clearHistoryFog() {
    if (!gameState) return 0;
    let cnt = 0;
    gameState.history.forEach((h) => {
      if (h.veiled) { h.veiled = false; cnt++; }
    });
    if (cnt > 0 && Sound && typeof Sound.playFogClear === "function") Sound.playFogClear();
    return cnt;
  }
  function isCellJammed(r, c) {
    return Boolean(
      gameState &&
      gameState.jammedLine &&
      ((gameState.jammedLine.type === "row" && gameState.jammedLine.idx === r) ||
        (gameState.jammedLine.type === "col" && gameState.jammedLine.idx === c))
    );
  }

  // --- Threat & Radar ---
  function syncThreat() {
    if (!gameState) return;
    const ratio = getThreatRatio();
    const remTurns = Math.max(0, gameState.maxTurns - gameState.turnsUsed);
    let tier = "low", label = "静寂", lit = 1;
    if (remTurns <= 1) { tier = "critical"; label = "すぐ後ろにいる"; lit = 5; }
    else if (ratio >= 0.72) { tier = "high"; label = "危険接近"; lit = 4; }
    else if (ratio >= 0.5) { tier = "high"; label = "高反応"; lit = 4; }
    else if (ratio >= 0.3) { tier = "mid"; label = "接近中"; lit = 3; }
    else if (ratio >= 0.12) { tier = "low"; label = "微弱反応"; lit = 2; }

    document.body.dataset.threat = gameState.status === "clear" ? "low" : tier;
    el.threatLabel.textContent = gameState.status === "clear" ? "沈静" : label;
    el.emfLeds.querySelectorAll(".led").forEach((led, idx) => {
      led.className = "led";
      if (gameState.status !== "clear" && idx < lit) led.classList.add(`on-${idx + 1}`);
    });
    if (Sound) Sound.setThreatLevel(remTurns <= 1 ? 0.96 : ratio, gameState.stage.soundProfile, false);
  }

  // --- Build Board DOM ---
  function buildBoardDOM() {
    const n = gameState.n;
    el.boardGrid.style.setProperty("--n", String(n));
    el.boardGrid.innerHTML = "";

    if (gameState.stage.mapImage) {
      const mapBg = document.createElement("div");
      mapBg.className = "board-map-bg";
      mapBg.setAttribute("aria-hidden", "true");
      mapBg.style.backgroundImage = `url('${gameState.stage.mapImage}')`;
      el.boardGrid.appendChild(mapBg);
    }

    const corner = document.createElement("div");
    corner.className = "corner-cell";
    corner.textContent = "↘";
    el.boardGrid.appendChild(corner);

    for (let c = 0; c < n; c++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "axis-btn";
      btn.dataset.axis = "col";
      btn.dataset.idx = String(c);
      btn.textContent = COL_LABELS[c];
      btn.addEventListener("click", () => handleAxisClick("col", c));
      el.boardGrid.appendChild(btn);
    }

    for (let r = 0; r < n; r++) {
      const rBtn = document.createElement("button");
      rBtn.type = "button";
      rBtn.className = "axis-btn";
      rBtn.dataset.axis = "row";
      rBtn.dataset.idx = String(r);
      rBtn.textContent = String(r + 1);
      rBtn.addEventListener("click", () => handleAxisClick("row", r));
      el.boardGrid.appendChild(rBtn);

      for (let c = 0; c < n; c++) {
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "cell";
        cell.dataset.r = String(r);
        cell.dataset.c = String(c);
        cell.setAttribute("aria-label", coordName(r, c));

        let lpTimer = null;
        let lpFired = false;
        const clearLp = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } };
        cell.addEventListener("pointerdown", (e) => {
          if (e.button === 2) return;
          lpFired = false;
          clearLp();
          lpTimer = setTimeout(() => { lpFired = true; toggleCellMemo(r, c); }, 380);
        });
        cell.addEventListener("pointerup", clearLp);
        cell.addEventListener("pointerleave", clearLp);
        cell.addEventListener("pointercancel", clearLp);
        cell.addEventListener("contextmenu", (e) => { e.preventDefault(); clearLp(); toggleCellMemo(r, c); });
        cell.addEventListener("click", () => {
          if (lpFired) { lpFired = false; return; }
          handleCellClick(r, c);
        });
        el.boardGrid.appendChild(cell);
      }
    }
  }

  // --- Rendering ---
  function renderAll() {
    if (!gameState) return;
    renderGimmickPill();
    renderHistoryChips();
    renderBoard();
    renderSkills();
    renderActions();
  }

  function renderGimmickPill() {
    el.hudGimmickPill.classList.remove("is-warn", "is-danger");
    const g = gameState.stage.gimmick;
    if (g === "flicker") {
      const ratio = getThreatRatio();
      const rem = Math.max(0, gameState.maxTurns - gameState.turnsUsed);
      if (gameState.status === "clear") el.hudGimmickPill.textContent = "照明安定";
      else if (rem <= 1 || ratio >= 0.72) {
        el.hudGimmickPill.textContent = "蛍光灯 危険明滅";
        el.hudGimmickPill.classList.add("is-danger");
      } else if (ratio >= 0.35) {
        el.hudGimmickPill.textContent = "蛍光灯 激化中";
        el.hudGimmickPill.classList.add("is-warn");
      } else {
        el.hudGimmickPill.textContent = "蛍光灯不安定";
      }
    } else if (g === "fog_gaze") {
      const fc = gameState.history.filter((h) => h.veiled).length;
      if (fc > 0) {
        el.hudGimmickPill.textContent = `濃霧履歴 ${fc}件`;
        el.hudGimmickPill.classList.add("is-warn");
      } else {
        el.hudGimmickPill.textContent = "濃霧履歴・視線";
      }
    } else if (g === "knock_seal") {
      if (gameState.jammedLine) {
        const lbl = gameState.jammedLine.type === "row"
          ? `横${gameState.jammedLine.idx + 1}`
          : `縦${COL_LABELS[gameState.jammedLine.idx]}`;
        el.hudGimmickPill.textContent = `封印中: ${lbl}`;
        el.hudGimmickPill.classList.add("is-danger");
      } else {
        const interval = gameState.stage.knockInterval || 3;
        const due = gameState.turnsUsed % interval === interval - 1;
        el.hudGimmickPill.textContent = due ? "気配強まる / 封印" : "ぽ…ぽ…封印";
        if (due) el.hudGimmickPill.classList.add("is-warn");
      }
    } else {
      el.hudGimmickPill.textContent = gameState.stage.gimmickBadge || "";
    }
  }

  function renderHistoryChips() {
    el.historyChips.innerHTML = "";
    if (gameState.history.length === 0) {
      const empty = document.createElement("span");
      empty.className = "history-bar-empty";
      empty.textContent = "照合後にタップで過去配置を透かし表示";
      el.historyChips.appendChild(empty);
      return;
    }

    gameState.history.forEach((h) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "hist-chip";
      if (h.veiled) {
        chip.classList.add("is-fog");
        chip.textContent = `#${h.turn} 霧`;
        chip.addEventListener("click", () => {
          showToast("濃霧で履歴が見えない（水晶かロザリオで解除）");
        });
      } else {
        if (gameState.inspectedTurn === h.turn) chip.classList.add("is-active");
        chip.innerHTML = `<span>#${h.turn}</span><span class="c-h">${h.hits}H</span><span class="c-b">${h.blows}B</span>`;
        chip.addEventListener("click", () => {
          gameState.inspectedTurn = gameState.inspectedTurn === h.turn ? null : h.turn;
          if (Sound) Sound.playClick();
          renderHistoryChips();
          renderBoard();
        });
      }
      el.historyChips.appendChild(chip);
    });
    el.historyChips.scrollLeft = el.historyChips.scrollWidth;
  }

  function renderBoard() {
    const n = gameState.n;
    const revealAll = gameState.status === "inspect";
    const activeHist = gameState.history.find((h) => h.turn === gameState.inspectedTurn && !h.veiled) || null;
    const ghostSet = new Set(activeHist ? activeHist.pins : []);
    const ghostRows = new Set();
    const ghostCols = new Set();
    if (activeHist) {
      activeHist.pins.forEach((pk) => {
        const { r, c } = parseKey(pk);
        ghostRows.add(r);
        ghostCols.add(c);
      });
    }

    const lastHist = gameState.history.length > 0 ? gameState.history[gameState.history.length - 1] : null;
    const lastPinSet = new Set(lastHist ? lastHist.pins : []);

    // Axis headers
    for (let r = 0; r < n; r++) {
      const btn = el.boardGrid.querySelector(`.axis-btn[data-axis="row"][data-idx="${r}"]`);
      if (!btn) continue;
      const mark = gameState.axisMarks[`row:${r}`];
      const jammed = gameState.jammedLine && gameState.jammedLine.type === "row" && gameState.jammedLine.idx === r;
      btn.className = "axis-btn";
      btn.textContent = mark === "hit" ? `${r + 1}:有` : mark === "none" ? `${r + 1}:×` : String(r + 1);
      if (mark === "hit") btn.classList.add("axis-hit");
      if (mark === "none") btn.classList.add("axis-none");
      if (jammed) btn.classList.add("jammed-axis");
      if (gameState.pendingSkill === "flashlight" && !mark && !jammed && gameState.status === "playing") {
        btn.classList.add("is-skill-target");
      }
    }
    for (let c = 0; c < n; c++) {
      const btn = el.boardGrid.querySelector(`.axis-btn[data-axis="col"][data-idx="${c}"]`);
      if (!btn) continue;
      const mark = gameState.axisMarks[`col:${c}`];
      const jammed = gameState.jammedLine && gameState.jammedLine.type === "col" && gameState.jammedLine.idx === c;
      btn.className = "axis-btn";
      btn.textContent = mark === "hit" ? `${COL_LABELS[c]}:有` : mark === "none" ? `${COL_LABELS[c]}:×` : COL_LABELS[c];
      if (mark === "hit") btn.classList.add("axis-hit");
      if (mark === "none") btn.classList.add("axis-none");
      if (jammed) btn.classList.add("jammed-axis");
      if (gameState.pendingSkill === "flashlight" && !mark && !jammed && gameState.status === "playing") {
        btn.classList.add("is-skill-target");
      }
    }

    // Cells
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const k = keyOf(r, c);
        const node = el.boardGrid.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
        if (!node) continue;
        node.className = "cell";
        node.innerHTML = "";

        const isLocked = gameState.lockedCells.has(k);
        const isSafe = gameState.safeCells.has(k);
        const hasPin = gameState.currentPins.has(k);
        const isJammed = isCellJammed(r, c);
        const isGhostPin = ghostSet.has(k);
        const isGhostCross = !isGhostPin && (ghostRows.has(r) || ghostCols.has(c));

        if (isGhostCross && !isSafe && !isLocked) node.classList.add("ghost-cross");
        if (isSafe && !isLocked) node.classList.add("is-safe");
        if (isJammed) node.classList.add("jammed-cell");

        if (isLocked) {
          node.classList.add("is-locked");
          const seal = document.createElement("img");
          seal.src = "../reiso/assets/icons/seal_purified.webp";
          seal.alt = "封";
          seal.className = "seal-icon";
          seal.onerror = function () { this.replaceWith(document.createTextNode("✦")); };
          node.appendChild(seal);
        } else if (revealAll && gameState.secretSet.has(k)) {
          node.classList.add("revealed-miss");
          const icon = document.createElement("span");
          icon.className = "revealed-icon";
          icon.textContent = "☠";
          node.appendChild(icon);
        } else if (hasPin) {
          node.classList.add("has-pin");
          const marker = document.createElement("span");
          marker.className = "pin-marker";
          marker.textContent = "◎";
          node.appendChild(marker);
        } else if (gameState.memoMarks[k]) {
          const m = document.createElement("span");
          m.className = `cell-memo memo-${gameState.memoMarks[k]}`;
          m.textContent = gameState.memoMarks[k] === "q" ? "？" : "×";
          node.appendChild(m);
        }

        if (isGhostPin && activeHist) {
          const tag = document.createElement("span");
          tag.className = "ghost-pin-tag";
          tag.textContent = `#${activeHist.turn}`;
          node.appendChild(tag);
        }

        if (
          gameState.pendingSkill === "barrier" &&
          gameState.status === "playing" &&
          lastPinSet.has(k) &&
          !isLocked &&
          !isSafe
        ) {
          node.classList.add("is-skill-target");
        }
      }
    }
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

  function renderActions() {
    el.toolMemo.classList.toggle("active", gameState.memoMode);
    el.modeIndicator.className = "mode-indicator";

    if (gameState.status === "inspect") {
      el.modeIndicator.textContent = "正解確認中（赤枠）";
    } else if (gameState.pendingSkill === "flashlight") {
      el.modeIndicator.textContent = "懐中電灯：行・列をタップ";
      el.modeIndicator.classList.add("skill-active");
    } else if (gameState.pendingSkill === "barrier") {
      el.modeIndicator.textContent = "結界石：直前のピンをタップ";
      el.modeIndicator.classList.add("skill-active");
    } else if (gameState.memoMode) {
      el.modeIndicator.textContent = "メモ：？ / ×";
    } else {
      el.modeIndicator.textContent =
        gameState.currentPins.size === gameState.k
          ? "準備完了"
          : `ピン (${gameState.currentPins.size}/${gameState.k})`;
    }

    el.btnCopyPrev.disabled = gameState.status !== "playing" || gameState.history.length === 0;
    const canSubmit =
      gameState.status === "playing" &&
      !gameState.pendingSkill &&
      gameState.currentPins.size === gameState.k;
    el.btnSubmit.disabled = !canSubmit;
  }

  // --- Interaction ---
  function toggleCellMemo(r, c) {
    if (!gameState || gameState.status !== "playing") return;
    const k = keyOf(r, c);
    if (gameState.lockedCells.has(k) || gameState.currentPins.has(k)) return;
    const cur = gameState.memoMarks[k] || null;
    if (cur === null) gameState.memoMarks[k] = "q";
    else if (cur === "q") gameState.memoMarks[k] = "x";
    else delete gameState.memoMarks[k];
    if (Sound) Sound.playMemo();
    renderBoard();
  }

  function handleAxisClick(type, idx) {
    if (!gameState || gameState.status !== "playing") return;
    if (Sound) Sound.unlock();
    if (gameState.pendingSkill !== "flashlight") return;

    const aKey = `${type}:${idx}`;
    if (gameState.axisMarks[aKey]) {
      showToast("その列はすでに透視済みです");
      return;
    }
    if (gameState.jammedLine && gameState.jammedLine.type === type && gameState.jammedLine.idx === idx) {
      showToast("「ぽ…ぽ…」その列は今の手番だけ封印中");
      return;
    }

    let hasCurse = false;
    for (let i = 0; i < gameState.n; i++) {
      const rk = type === "row" ? keyOf(idx, i) : keyOf(i, idx);
      if (gameState.secretSet.has(rk)) { hasCurse = true; break; }
    }

    gameState.axisMarks[aKey] = hasCurse ? "hit" : "none";
    gameState.skills.flashlight--;
    gameState.skillUsedThisTurn = true;
    gameState.pendingSkill = null;
    if (Sound) Sound.playSkillUse("flashlight");
    gameState.spike = hasCurse ? 0.72 : 0.34;

    const label = type === "row" ? `${idx + 1}行目` : `${COL_LABELS[idx]}列目`;
    if (hasCurse) {
      setLog(`懐中電灯：${label}に呪術具の気配あり！（位置は未確定）`, "hit");
      showToast(`${label}：反応あり！`);
    } else {
      const lineKeys = [];
      for (let i = 0; i < gameState.n; i++) {
        lineKeys.push(type === "row" ? keyOf(idx, i) : keyOf(i, idx));
      }
      const added = markCellsSafe(lineKeys);
      setLog(`懐中電灯：${label}は反応なし……全マスに ×（安全確定）。`);
      showToast(`${label}：反応なし（× 記録）`);
      renderAll();
      flashCells(added);
      return;
    }
    renderAll();
  }

  function handleCellClick(r, c) {
    if (!gameState || gameState.status !== "playing") return;
    if (Sound) Sound.unlock();
    const k = keyOf(r, c);

    if (gameState.pendingSkill === "barrier") {
      executeBarrierOnCell(r, c);
      return;
    }
    if (gameState.memoMode) {
      toggleCellMemo(r, c);
      return;
    }
    if (gameState.lockedCells.has(k)) {
      showToast("封印確定済みの呪術具です");
      return;
    }
    if (gameState.currentPins.has(k)) {
      gameState.currentPins.delete(k);
      if (Sound) Sound.playSlotRemove();
      renderBoard();
      renderActions();
      return;
    }
    if (isCellJammed(r, c)) {
      showToast("「ぽ…ぽ…」この列は今の手番だけ封印中");
      return;
    }
    if (gameState.safeCells.has(k)) {
      showToast("除外済みの安全マスです");
      return;
    }
    if (gameState.currentPins.size >= gameState.k) {
      showToast(`ピンは最大${gameState.k}本まで（外してから移動）`);
      return;
    }

    delete gameState.memoMarks[k];
    gameState.currentPins.add(k);
    if (Sound) Sound.playSlotPlace(gameState.currentPins.size - 1);
    renderBoard();
    renderActions();
  }

  function clearUnlockedPins() {
    if (!gameState || gameState.status !== "playing") return;
    gameState.currentPins = new Set(gameState.lockedCells);
    if (Sound) Sound.playSlotRemove();
    renderBoard();
    renderActions();
  }

  function copyPreviousPins() {
    if (!gameState || gameState.status !== "playing" || gameState.history.length === 0) return;
    const last = gameState.history[gameState.history.length - 1];
    gameState.currentPins = new Set(gameState.lockedCells);
    last.pins.forEach((pk) => {
      const { r, c } = parseKey(pk);
      if (
        gameState.currentPins.size < gameState.k &&
        !gameState.safeCells.has(pk) &&
        !isCellJammed(r, c)
      ) {
        gameState.currentPins.add(pk);
      }
    });
    if (Sound) Sound.playClick();
    renderBoard();
    renderActions();
  }

  // --- 0-Turn Numer0n Skills ---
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

    if (skillId === "rosary") { executeRosary(); return; }
    if (skillId === "crystal") { executeCrystal(); return; }
    if (skillId === "barrier" && gameState.history.length === 0) {
      showToast("結界石は1回以上照合した後に使える");
      return;
    }
    gameState.memoMode = false;
    gameState.pendingSkill = skillId;
    if (Sound) Sound.playClick();
    renderAll();
  }

  function executeRosary() {
    const safeCandidates = [];
    for (let r = 0; r < gameState.n; r++) {
      for (let c = 0; c < gameState.n; c++) {
        const k = keyOf(r, c);
        if (!gameState.secretSet.has(k) && !gameState.safeCells.has(k)) safeCandidates.push(k);
      }
    }
    if (safeCandidates.length === 0) {
      showToast("これ以上除外できる空マスがありません");
      return;
    }
    for (let i = safeCandidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [safeCandidates[i], safeCandidates[j]] = [safeCandidates[j], safeCandidates[i]];
    }
    const picked = safeCandidates.slice(0, 4);
    const added = markCellsSafe(picked);
    gameState.skills.rosary--;
    gameState.skillUsedThisTurn = true;
    gameState.pendingSkill = null;
    const clearedFog = clearHistoryFog();
    if (Sound) Sound.playSkillUse("rosary");
    flashScreen("purify", 220);
    gameState.spike = 0.62;

    const names = picked.map((pk) => { const { r, c } = parseKey(pk); return coordName(r, c); }).join("・");
    const fogNote = clearedFog > 0 ? "（履歴の濃霧も晴了）" : "";
    setLog(`ロザリオ発動：${names} に ×（安全除外）！${fogNote}`, "purify");
    showToast(`${names} に × を記録！`);
    renderAll();
    flashCells(added);
  }

  function executeCrystal() {
    const unfound = Array.from(gameState.secretSet).filter((sk) => !gameState.lockedCells.has(sk));
    if (unfound.length === 0) return;
    const targetKey = unfound[Math.floor(Math.random() * unfound.length)];
    lockSecretCell(targetKey);

    gameState.skills.crystal--;
    gameState.skillUsedThisTurn = true;
    gameState.pendingSkill = null;
    const clearedFog = clearHistoryFog();
    if (Sound) Sound.playSkillUse("crystal");
    flashScreen("purify", 280);
    gameState.spike = 0.95;

    const { r, c } = parseKey(targetKey);
    const fogNote = clearedFog > 0 ? "（履歴の濃霧も晴了）" : "";
    setLog(`霊感水晶：${coordName(r, c)} に呪術具を発見！ 封印確定。${fogNote}`, "purify");
    showToast(`${coordName(r, c)} を封印確定！`);
    renderAll();
  }

  function executeBarrierOnCell(r, c) {
    const last = gameState.history[gameState.history.length - 1];
    if (!last) return;
    const k = keyOf(r, c);
    if (!last.pins.includes(k)) {
      showToast("直前の照合で置いたピンを選んでください");
      return;
    }
    if (gameState.lockedCells.has(k) || gameState.safeCells.has(k)) {
      showToast("すでに判明しているマスです");
      return;
    }

    gameState.skills.barrier--;
    gameState.skillUsedThisTurn = true;
    gameState.pendingSkill = null;
    if (Sound) Sound.playSkillUse("barrier");

    let addedSafe = [];
    if (gameState.secretSet.has(k)) {
      lockSecretCell(k);
      flashScreen("hit", 260);
      gameState.spike = 0.9;
      setLog(`結界石：${coordName(r, c)} は HIT！ 封印確定！`, "purify");
      showToast(`${coordName(r, c)} が完全一致！`);
    } else {
      const lastPinSet = new Set(last.pins);
      const unmatchedSecrets = Array.from(gameState.secretSet).filter((sk) => !lastPinSet.has(sk));
      const isBlow = unmatchedSecrets.some((sk) => {
        const s = parseKey(sk);
        return s.r === r || s.c === c;
      });
      if (isBlow) {
        addedSafe = markCellsSafe([k]);
        gameState.spike = 0.72;
        setLog(`結界石：${coordName(r, c)} は BLOW！（同じ縦横に未発見の呪術具あり）`, "hit");
        showToast(`${coordName(r, c)}：縦横に気配あり！`);
      } else {
        const safeKeys = [k];
        for (let i = 0; i < gameState.n; i++) {
          const rk = keyOf(r, i);
          const ck = keyOf(i, c);
          if (!lastPinSet.has(rk)) safeKeys.push(rk);
          if (!lastPinSet.has(ck)) safeKeys.push(ck);
        }
        addedSafe = markCellsSafe(safeKeys);
        gameState.spike = 0.36;
        setLog(`結界石：${coordName(r, c)} は外れ（縦横の安全マスに × 記録）。`);
        showToast(`${coordName(r, c)}：縦横に気配なし（× 記録）`);
      }
    }
    renderAll();
    flashCells(addedSafe);
  }

  function lockSecretCell(k) {
    gameState.lockedCells.add(k);
    gameState.safeCells.delete(k);
    if (!gameState.currentPins.has(k)) {
      if (gameState.currentPins.size >= gameState.k) {
        for (const pk of gameState.currentPins) {
          if (!gameState.lockedCells.has(pk)) {
            gameState.currentPins.delete(pk);
            break;
          }
        }
      }
      gameState.currentPins.add(k);
    }
  }

  // --- Submit Guess ---
  function scoreCross(pinsArr, secretSet) {
    let hits = 0;
    const remG = [];
    pinsArr.forEach((pk) => {
      if (secretSet.has(pk)) hits++;
      else remG.push(pk);
    });
    const pinSet = new Set(pinsArr);
    const remS = Array.from(secretSet).filter((sk) => !pinSet.has(sk)).map(parseKey);
    let blows = 0;
    remG.forEach((pk) => {
      const g = parseKey(pk);
      if (remS.some((s) => g.r === s.r || g.c === s.c)) blows++;
    });
    return { hits, blows };
  }

  function submitGuess() {
    if (!gameState || gameState.status !== "playing" || gameState.pendingSkill) return;
    if (gameState.currentPins.size !== gameState.k) {
      showToast(`ピンを${gameState.k}本すべて配置してください`);
      return;
    }

    const pins = Array.from(gameState.currentPins);
    const { hits, blows } = scoreCross(pins, gameState.secretSet);

    gameState.turnsUsed++;
    gameState.skillUsedThisTurn = false;
    gameState.jammedLine = null;

    const entry = { turn: gameState.turnsUsed, pins, hits, blows, veiled: false };
    gameState.history.push(entry);
    gameState.inspectedTurn = entry.turn;

    if (Sound) Sound.playHitBlow(hits, blows, gameState.k);
    gameState.spike = hits === gameState.k ? 1.0 : hits > 0 ? 0.85 : blows > 0 ? 0.65 : 0.4;

    if (hits === gameState.k) {
      gameState.secretSet.forEach((sk) => gameState.lockedCells.add(sk));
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

    let extraLog = "";
    if (gameState.stage.gimmick === "fog_gaze") {
      if (hits === 0 && (blows === 0 || blows >= 2)) {
        triggerGazeWarp();
        extraLog = " / 見てはいけない…視線が歪んだ！";
      }
      if (gameState.history.length >= 3) {
        const candidates = gameState.history.slice(0, -1).filter((h) => !h.veiled);
        if (candidates.length > 0) {
          const picked = candidates[Math.floor(Math.random() * candidates.length)];
          picked.veiled = true;
          if (gameState.inspectedTurn === picked.turn) gameState.inspectedTurn = entry.turn;
          extraLog += " / 過去履歴が濃霧に飲まれた。";
        }
      }
    }

    let knockTriggered = false;
    if (gameState.stage.gimmick === "knock_seal") {
      const interval = gameState.stage.knockInterval || 3;
      const threshold = Math.floor(gameState.turnsUsed / interval) * interval;
      if (threshold > 0 && threshold > gameState.lastKnockThreshold && gameState.maxTurns - gameState.turnsUsed > 1) {
        gameState.lastKnockThreshold = threshold;
        const lockedCoords = Array.from(gameState.lockedCells).map(parseKey);
        const candidates = [];
        for (let r = 0; r < gameState.n; r++) {
          if (!lockedCoords.some((p) => p.r === r)) candidates.push({ type: "row", idx: r });
        }
        for (let c = 0; c < gameState.n; c++) {
          if (!lockedCoords.some((p) => p.c === c)) candidates.push({ type: "col", idx: c });
        }
        if (candidates.length > 0) {
          gameState.jammedLine = candidates[Math.floor(Math.random() * candidates.length)];
          knockTriggered = true;
          const lbl = gameState.jammedLine.type === "row"
            ? `${gameState.jammedLine.idx + 1}行目`
            : `${COL_LABELS[gameState.jammedLine.idx]}列目`;
          if (Sound && typeof Sound.playHasshakuKnock === "function") Sound.playHasshakuKnock();
          flashScreen("miss", 190);
          shakeScreen();
          showToast(`「ぽ…ぽ…」${lbl}が1手封印された！`);
          extraLog += ` / 「ぽ…ぽ…」${lbl}が封印。`;
        }
      }
    }

    // Fresh unlocked pins for next turn (ghost overlay stays visible for easy sliding!)
    let autoSafe = [];
    const lockedIncluded = Array.from(gameState.lockedCells).every((lk) => pins.includes(lk));
    if (lockedIncluded && hits === gameState.lockedCells.size && blows === 0) {
      const crossKeys = [];
      pins.forEach((pk) => {
        if (gameState.lockedCells.has(pk)) return;
        const { r, c } = parseKey(pk);
        for (let i = 0; i < gameState.n; i++) {
          crossKeys.push(keyOf(r, i));
          crossKeys.push(keyOf(i, c));
        }
      });
      autoSafe = markCellsSafe(crossKeys);
      if (autoSafe.length > 0) extraLog += "（縦横に × 自動記録）";
    }

    gameState.currentPins = new Set(gameState.lockedCells);

    const remTurns = gameState.maxTurns - gameState.turnsUsed;
    if (remTurns === 1) {
      setLog(`照合 #${entry.turn}：${hits}H / ${blows}B。……すぐ後ろにいる。次で決めろ！${extraLog}`, "strong");
    } else if (knockTriggered) {
      setLog(`照合 #${entry.turn}：${hits}H / ${blows}B${extraLog}`, "strong");
    } else if (hits > 0) {
      setLog(`照合 #${entry.turn}：「キィィン……」${hits}H / ${blows}B！${extraLog}`, "hit");
    } else if (blows > 0) {
      setLog(`照合 #${entry.turn}：${hits}H / ${blows}B（同じ縦横に正解あり）${extraLog}`);
    } else {
      setLog(`照合 #${entry.turn}：0H / 0B……その縦横には何もない。${extraLog}`);
    }

    syncThreat();
    renderAll();
    flashCells(autoSafe);
    if (gameState.stage.gimmick === "flicker") scheduleFlicker();
  }

  // --- Clear & Game Over ---
  function formatSecretCoords() {
    return Array.from(gameState.secretSet)
      .map(parseKey)
      .sort((a, b) => a.r - b.r || a.c - b.c)
      .map((p) => coordName(p.r, p.c))
      .join(" ・ ");
  }

  function triggerClear() {
    gameState.status = "clear";
    stopGimmickEffects();
    if (Sound) { Sound.setScene("clear"); Sound.playClear(); }
    flashScreen("purify", 480);
    syncThreat();

    const turnsLeft = Math.max(0, gameState.maxTurns - gameState.turnsUsed);
    const ratioLeft = turnsLeft / gameState.maxTurns;
    const rank = ratioLeft >= 0.42 ? "S" : ratioLeft >= 0.2 ? "A" : "B";
    const unused = Object.values(gameState.skills).reduce((a, b) => a + b, 0);
    const score = 1200 + turnsLeft * 240 + unused * 120;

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
    el.resultAnswer.innerHTML = `<div class="result-answer-title">封印した呪術具の座標</div><div class="result-answer-coords">${formatSecretCoords()}</div>`;
    el.resultAnswer.classList.remove("hidden");
    el.resultStats.innerHTML = `
      <div class="res-stat"><span>評価ランク</span><strong class="rank-${rank}">${rank}</strong></div>
      <div class="res-stat"><span>照合手数</span><strong>${gameState.turnsUsed}手</strong></div>
      <div class="res-stat"><span>スコア</span><strong>${score}</strong></div>
    `;
    const idx = STAGES.findIndex((s) => s.id === gameState.stage.id);
    el.btnResultNext.classList.toggle("hidden", !(idx >= 0 && idx < STAGES.length - 1));
    el.btnResultInspect.classList.add("hidden");
    setTimeout(() => el.resultModal.classList.remove("hidden"), 520);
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
    el.resultAnswer.innerHTML = `<div class="result-answer-title">正解だった呪術具の位置</div><div class="result-answer-coords">${formatSecretCoords()}</div>`;
    el.resultAnswer.classList.remove("hidden");
    el.resultStats.innerHTML = `
      <div class="res-stat"><span>結果</span><strong style="color:#fb7185">失敗</strong></div>
      <div class="res-stat"><span>照合回数</span><strong>${gameState.turnsUsed}回</strong></div>
      <div class="res-stat"><span>最終一致</span><strong>${gameState.history.length ? `${gameState.history[gameState.history.length - 1].hits}H` : "0H"}</strong></div>
    `;
    el.btnResultNext.classList.add("hidden");
    el.btnResultInspect.classList.remove("hidden");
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

      let ratio = 0.08, spike = 0;
      if (gameState && activeScreen === "play" && gameState.status !== "clear") {
        ratio = getThreatRatio();
        spike = gameState.spike;
        gameState.spike = Math.max(0, gameState.spike * 0.94 - 0.004);
      }
      const amp = 2 + ratio * 10.5 + spike * 7.5;
      const speed = 0.14 + ratio * 0.28 + spike * 0.2;
      emfPhase += speed;

      let stroke = "#10b981";
      if (ratio >= 0.82 || spike > 0.75) stroke = "#f43f5e";
      else if (ratio >= 0.6) stroke = "#fb923c";
      else if (ratio >= 0.32) stroke = "#facc15";

      emfCtx.strokeStyle = stroke;
      emfCtx.lineWidth = ratio >= 0.6 ? 2.0 : 1.5;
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

    el.btnCopyPrev.addEventListener("click", copyPreviousPins);
    el.btnClearPins.addEventListener("click", clearUnlockedPins);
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
    el.btnResultInspect.addEventListener("click", () => {
      el.resultModal.classList.add("hidden");
      gameState.status = "inspect";
      setLog(`正解座標：${formatSecretCoords()}`, "strong");
      renderAll();
    });
    el.btnResultStages.addEventListener("click", () => {
      el.resultModal.classList.add("hidden");
      showScreen("stages");
    });
  }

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
    if (YT) { YT.firstFrameReady(); YT.gameReady(); }
  }

  init();
})();
