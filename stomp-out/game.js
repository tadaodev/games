/**
 * Stomp Out! — Isometric 3D Tactical Puzzle Engine
 * FFTA-inspired floating island, off-screen diagonal sky-dive, distance ATK boost,
 * 5 chibi heroes with 6-frame animations & dramatic custom skill VFX + cut-ins.
 */
(function () {
  const CELL_SPRITE = 160;
  const SAVE_KEY = "tocoon_stomp_out_v1";

  const SKILL_SVGS = {
    knight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/></svg>`,
    ninja: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>`,
    wizard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    dragon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c1 4-2 6-2 10a4 4 0 0 0 8 0c0-3-2-5-2-8 2 2 5 4 5 9a9 9 0 1 1-18 0c0-4 3-7 5-9 0 2 1 3 2 3 0-2 1-4 2-5z"/></svg>`,
    angel: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M4.93 4.93l2.12 2.12"/><path d="M16.95 16.95l2.12 2.12"/><path d="M2 12h3"/><path d="M19 12h3"/><path d="M4.93 19.07l2.12-2.12"/><path d="M16.95 7.05l2.12-2.12"/></svg>`
  };

  const HEROES = [
    {
      id: "knight",
      name: "Popo",
      role: "Knight",
      sprite: "./assets/sprites/knight.png",
      color: "#fbbf24",
      skillName: "Spin Slash",
      skillDesc: "+4 adjacent · 3 DMG · No Pop-up",
      maxUses: 2,
      requiresOnBoard: true,
      mode: "instant_cross3"
    },
    {
      id: "ninja",
      name: "Kage",
      role: "Ninja",
      sprite: "./assets/sprites/ninja.png",
      color: "#ef4444",
      skillName: "Dash Slash",
      skillDesc: "Tap target · Slice path 2 DMG · No Pop-up",
      maxUses: 2,
      requiresOnBoard: true,
      mode: "target_line2"
    },
    {
      id: "wizard",
      name: "Luna",
      role: "Wizard",
      sprite: "./assets/sprites/wizard.png",
      color: "#c084fc",
      skillName: "Star Rain",
      skillDesc: "3 random foes · 2 DMG · No Pop-up",
      maxUses: 2,
      requiresOnBoard: false,
      mode: "instant_random3"
    },
    {
      id: "dragon",
      name: "Don",
      role: "Dragon",
      sprite: "./assets/sprites/dragon.png",
      color: "#f97316",
      skillName: "Earthquake",
      skillDesc: "ALL foes · 1 DMG · No Pop-up",
      maxUses: 1,
      requiresOnBoard: false,
      mode: "instant_all1"
    },
    {
      id: "angel",
      name: "Sora",
      role: "Angel",
      sprite: "./assets/sprites/angel.png",
      color: "#38bdf8",
      skillName: "Sky Beam",
      skillDesc: "Choose Top or Bottom half · 2 DMG",
      maxUses: 1,
      requiresOnBoard: false,
      mode: "pick_half2"
    }
  ];

  // DOM refs
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const elStageLabel = document.getElementById("stage-label");
  const elStageSub = document.getElementById("stage-sub");
  const elMovesVal = document.getElementById("moves-val");
  const elParVal = document.getElementById("par-val");
  const elTotalScoreVal = document.getElementById("total-score-val");
  const elStatusBadge = document.getElementById("status-badge");
  const elStatusHint = document.getElementById("status-hint");
  const elHeroStrip = document.getElementById("hero-strip");
  const btnSkill = document.getElementById("btn-skill");
  const elSkillIcon = document.getElementById("skill-icon");
  const elSkillName = document.getElementById("skill-name");
  const elSkillDesc = document.getElementById("skill-desc");
  const elSkillUses = document.getElementById("skill-uses");
  const btnUndo = document.getElementById("btn-undo");
  const btnReset = document.getElementById("btn-reset");
  const btnMute = document.getElementById("btn-mute");
  const iconSoundOn = document.getElementById("icon-sound-on");
  const iconSoundOff = document.getElementById("icon-sound-off");
  const btnStages = document.getElementById("btn-stages");
  const elHalfPicker = document.getElementById("half-picker");
  const btnHalfTop = document.getElementById("btn-half-top");
  const btnHalfBottom = document.getElementById("btn-half-bottom");
  const btnHalfCancel = document.getElementById("btn-half-cancel");
  const elResultOverlay = document.getElementById("result-overlay");
  const elResultStars = document.getElementById("result-stars");
  const elResultTitle = document.getElementById("result-title");
  const elResultDesc = document.getElementById("result-desc");
  const elScoreBox = document.getElementById("score-box");
  const elResultScoreVal = document.getElementById("result-score-val");
  const elScoreBreakdown = document.getElementById("score-breakdown");
  const btnRetryModal = document.getElementById("btn-retry-modal");
  const btnNextModal = document.getElementById("btn-next-modal");
  const elStageOverlay = document.getElementById("stage-overlay");
  const elStageGrid = document.getElementById("stage-grid");
  const btnCloseStages = document.getElementById("btn-close-stages");

  // Sprite cache
  const images = {};

  // Game state
  let stageIdx = 0;
  let heroIdx = 0;
  let grid = [];
  let gridSize = 3;
  let heroPos = null;
  let moves = 0;
  let skillUses = 0;
  let skillArmed = false;
  let history = [];
  let gameState = "playing";
  let paused = false;
  let hoverTile = null;
  let starsMap = {};
  let scoresMap = {};

  // Animation & Rich VFX
  let time = 0;
  let lastTs = 0;
  let shakeTimer = 0;
  let shakeMag = 0;
  let screenFlash = 0;
  let screenFlashColor = "#fff";
  let heroPose = 0; // 0:idle, 1:jump, 2:skill1, 3:skill2, 4:victory, 5:defeat
  let activeAnim = null;
  let particles = [];
  let floatTexts = [];
  let shockwaves = [];
  let dyingSlimes = [];
  let afterimages = [];
  let meteors = [];
  let lightPillars = [];
  let slashBlades = [];
  let magicCircle = null;
  let cutIn = null;

  // Isometric layout metrics (CSS pixels)
  let view = { w: 600, h: 520, tw: 96, th: 52, blockH: 30, originX: 300, originY: 160 };

  // 4 Rich RPG World Biomes (3 stages each)
  const BIOMES = [
    {
      name: "Emerald Sky",
      sky: ["#0284c7", "#38bdf8", "#7dd3fc", "#1d4ed8", "#1e3a8a"],
      sun: { x: 0.82, y: 0.16, r: 34, color: "#fef08a", glow: "rgba(254, 240, 138, 0.32)" },
      cloudColor: "rgba(255, 255, 255, 0.78)",
      farIslandColor: "#3b82f6",
      farIslandTop: "#4ade80",
      tileA: "#68c74a",
      tileB: "#55b33d",
      tileRim: "#2f6b21",
      tileLip: "#3f8d2b",
      cliffL1: "#b88f58",
      cliffL2: "#a27b47",
      cliffR1: "#7f5d32",
      cliffR2: "#6b4d27",
      underRock: "#543b1f",
      underRockDark: "#3a2713",
      vineColor: "#22c55e",
      moteColor: "rgba(255, 255, 220, 0.75)",
      isNight: false,
      isVolcano: false
    },
    {
      name: "Sunset Ruins",
      sky: ["#7c2d12", "#ea580c", "#fb923c", "#f59e0b", "#451a03"],
      sun: { x: 0.22, y: 0.24, r: 44, color: "#fde047", glow: "rgba(251, 146, 60, 0.38)" },
      cloudColor: "rgba(254, 215, 170, 0.65)",
      farIslandColor: "#9a3412",
      farIslandTop: "#d97706",
      tileA: "#84a942",
      tileB: "#719436",
      tileRim: "#465e1f",
      tileLip: "#587528",
      cliffL1: "#d69e66",
      cliffL2: "#c28a52",
      cliffR1: "#966336",
      cliffR2: "#805129",
      underRock: "#663f1e",
      underRockDark: "#452912",
      vineColor: "#65a30d",
      moteColor: "rgba(254, 215, 170, 0.8)",
      isNight: false,
      isVolcano: false
    },
    {
      name: "Crystal Twilight",
      sky: ["#0f172a", "#312e81", "#4c1d95", "#1e1b4b", "#090d1f"],
      sun: { x: 0.78, y: 0.17, r: 28, color: "#fef9c3", glow: "rgba(196, 181, 253, 0.28)" },
      cloudColor: "rgba(167, 139, 250, 0.28)",
      farIslandColor: "#312e81",
      farIslandTop: "#2dd4bf",
      tileA: "#2dd4bf",
      tileB: "#14b8a6",
      tileRim: "#115e59",
      tileLip: "#0f766e",
      cliffL1: "#64748b",
      cliffL2: "#475569",
      cliffR1: "#334155",
      cliffR2: "#1e293b",
      underRock: "#1e293b",
      underRockDark: "#0f172a",
      vineColor: "#38bdf8",
      moteColor: "rgba(165, 243, 252, 0.85)",
      isNight: true,
      isVolcano: false
    },
    {
      name: "Slime Castle",
      sky: ["#1c0a0a", "#7f1d1d", "#991b1b", "#450a0a", "#140707"],
      sun: { x: 0.5, y: 0.18, r: 42, color: "#fca5a5", glow: "rgba(239, 68, 68, 0.34)" },
      cloudColor: "rgba(248, 113, 113, 0.22)",
      farIslandColor: "#291515",
      farIslandTop: "#7f1d1d",
      tileA: "#6b7280",
      tileB: "#575e6b",
      tileRim: "#1f2937",
      tileLip: "#374151",
      cliffL1: "#44403c",
      cliffL2: "#363330",
      cliffR1: "#292524",
      cliffR2: "#1c1917",
      underRock: "#1c1917",
      underRockDark: "#0c0a09",
      vineColor: "#f97316",
      moteColor: "rgba(251, 146, 60, 0.9)",
      isNight: true,
      isVolcano: true
    }
  ];

  function currentBiome() {
    return BIOMES[Math.min(BIOMES.length - 1, Math.floor(stageIdx / 3))];
  }

  // Drifting clouds & ambient motes & stars
  const clouds = [
    { x: 0.12, y: 0.12, s: 1.0, spd: 0.007 },
    { x: 0.54, y: 0.08, s: 0.8, spd: 0.005 },
    { x: 0.86, y: 0.18, s: 1.15, spd: 0.009 }
  ];
  const ambientMotes = Array.from({ length: 18 }, (_, i) => ({
    x: (i * 0.173) % 1,
    y: (i * 0.291) % 1,
    r: 1.5 + (i % 3) * 1.1,
    spdY: 0.015 + (i % 4) * 0.008,
    phase: i * 1.3
  }));
  const starsBg = Array.from({ length: 28 }, (_, i) => ({
    x: ((i * 0.271) + 0.07) % 1,
    y: ((i * 0.193) + 0.03) % 0.58,
    r: 1 + (i % 3) * 0.65,
    phase: i * 0.9
  }));

  function loadImages() {
    const entries = [
      ["slimes", "./assets/sprites/slimes.png"],
      ...HEROES.map((h) => [h.id, h.sprite])
    ];
    let loaded = 0;
    return new Promise((resolve) => {
      entries.forEach(([key, src]) => {
        const img = new Image();
        img.onload = img.onerror = () => {
          loaded++;
          if (loaded === entries.length) resolve();
        };
        img.src = src;
        images[key] = img;
      });
    });
  }

  function cloneGrid(g) {
    return g.map((row) => row.map((c) => ({ hp: c.hp, maxHp: c.maxHp, popAnim: 0, hitAnim: 0 })));
  }

  function currentStage() {
    return window.STOMP_STAGES[stageIdx];
  }

  function currentHero() {
    return HEROES[heroIdx];
  }

  function resizeCanvas() {
    const wrap = canvas.parentElement;
    const rect = wrap.getBoundingClientRect();
    const cssW = Math.max(260, Math.floor(rect.width));
    const cssH = Math.max(240, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Fit N x N isometric diamond cleanly with sky headroom for jumps & cliffs below
    const ratio = 0.54;
    const tw = Math.min((cssW * 0.9) / gridSize, (cssH * 0.62) / (gridSize * ratio));
    const th = tw * ratio;
    const blockH = Math.max(16, th * 0.58);
    const totalIsoH = gridSize * th + blockH;

    view = {
      w: cssW,
      h: cssH,
      tw,
      th,
      blockH,
      originX: cssW / 2,
      originY: (cssH - totalIsoH) / 2 + th * 0.65 + cssH * 0.04
    };
  }

  // Isometric top-surface center of tile (r, c)
  function tileCenter(r, c) {
    return {
      x: view.originX + (c - r) * (view.tw / 2),
      y: view.originY + (c + r) * (view.th / 2)
    };
  }

  // Bottom-right floating launch islet where the hero waits before Move 1
  function getStartIsletPos() {
    const rawX = view.originX + (gridSize * 0.36 + 0.55) * view.tw;
    const rawY = view.originY + (gridSize - 0.55) * view.th;
    const x = Math.min(view.w - view.tw * 0.55, rawX);
    const y = Math.min(view.h - view.blockH - view.th * 0.55, rawY);
    return { x, y };
  }

  // Exact inverse diamond projection
  function screenToTile(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const dx = x - view.originX;
    const dy = y - view.originY;
    const halfW = view.tw / 2;
    const halfH = view.th / 2;
    const cFloat = (dx / halfW + dy / halfH) / 2;
    const rFloat = (dy / halfH - dx / halfW) / 2;
    const r = Math.round(rFloat);
    const c = Math.round(cFloat);
    if (r >= 0 && r < gridSize && c >= 0 && c < gridSize) {
      if (Math.abs(rFloat - r) + Math.abs(cFloat - c) <= 0.58) {
        return { r, c };
      }
    }
    return null;
  }

  function getCrossTiles(r, c) {
    const list = [{ r, c }];
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize) {
        list.push({ r: nr, c: nc });
      }
    }
    return list;
  }

  function getLineTiles(r0, c0, r1, c1) {
    const tiles = [];
    let x0 = c0, y0 = r0, x1 = c1, y1 = r1;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      if (!(y0 === r0 && x0 === c0)) tiles.push({ r: y0, c: x0 });
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
    if (tiles.length === 0) tiles.push({ r: r1, c: c1 });
    return tiles;
  }

  function calcJumpAtk() {
    return 1;
  }

  function countEnemies() {
    let n = 0;
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (grid[r][c].hp > 0) n++;
      }
    }
    return n;
  }

  function pushHistory() {
    history.push({
      grid: cloneGrid(grid),
      heroPos: heroPos ? { ...heroPos } : null,
      moves,
      skillUses
    });
  }

  function loadStage(idx) {
    stageIdx = Math.max(0, Math.min(window.STOMP_STAGES.length - 1, idx));
    const st = currentStage();
    gridSize = st.grid.length;
    grid = st.grid.map((row) =>
      row.map((hp) => ({ hp, maxHp: hp, popAnim: hp > 0 ? 1 : 0, hitAnim: 0 }))
    );
    heroPos = null;
    moves = 0;
    skillUses = currentHero().maxUses;
    skillArmed = false;
    history = [];
    gameState = "playing";
    heroPose = 0;
    activeAnim = null;
    particles = [];
    floatTexts = [];
    shockwaves = [];
    dyingSlimes = [];
    afterimages = [];
    meteors = [];
    lightPillars = [];
    slashBlades = [];
    magicCircle = null;
    cutIn = null;

    elResultOverlay.classList.add("hidden");
    elHalfPicker.classList.add("hidden");
    resizeCanvas();
    updateUI();
  }

  function buildHeroStrip() {
    elHeroStrip.innerHTML = "";
    HEROES.forEach((h, i) => {
      const btn = document.createElement("button");
      btn.className = "hero-btn" + (i === heroIdx ? " active" : "");
      btn.innerHTML = `
        <div class="hero-thumb" style="background-image:url('${h.sprite}')"></div>
        <span class="hero-name">${h.name}</span>
      `;
      btn.addEventListener("click", () => {
        if (gameState === "animating") return;
        window.SFX.click();
        heroIdx = i;
        loadStage(stageIdx);
        buildHeroStrip();
      });
      elHeroStrip.appendChild(btn);
    });
  }

  function buildStageGrid() {
    elStageGrid.innerHTML = "";
    window.STOMP_STAGES.forEach((st, i) => {
      const btn = document.createElement("button");
      btn.className = "stage-cell-btn" + (i === stageIdx ? " current" : "");
      const earned = starsMap[st.id] || 0;
      const starsStr = "★".repeat(earned) + "☆".repeat(3 - earned);
      btn.innerHTML = `
        <span class="stage-cell-num">${st.id}</span>
        <span class="stage-cell-stars">${starsStr}</span>
      `;
      btn.addEventListener("click", () => {
        window.SFX.click();
        elStageOverlay.classList.add("hidden");
        loadStage(i);
      });
      elStageGrid.appendChild(btn);
    });
  }

  function syncMuteIcon(enabled) {
    iconSoundOn.classList.toggle("hidden", !enabled);
    iconSoundOff.classList.toggle("hidden", enabled);
  }

  function updateUI() {
    const st = currentStage();
    const h = currentHero();
    elStageLabel.textContent = `STAGE ${st.id}`;
    elStageSub.textContent = st.name;
    elMovesVal.textContent = `${moves} / ${st.maxMoves}`;
    elParVal.textContent = String(st.par);
    const totalScore = Object.values(scoresMap).reduce((a, b) => a + b, 0);
    elTotalScoreVal.textContent = totalScore.toLocaleString();

    btnUndo.disabled = history.length === 0 || gameState === "animating";

    elSkillIcon.innerHTML = SKILL_SVGS[h.id] || "";
    elSkillName.textContent = h.skillName;
    elSkillDesc.textContent = !heroPos ? "Land on the island first to unlock!" : h.skillDesc;
    elSkillUses.textContent = `x${skillUses}`;
    // All 5 heroes must land on the board with Move 1 Sky-Dive before using Skills
    const needsBoardLock = !heroPos;
    btnSkill.disabled = gameState !== "playing" || skillUses <= 0 || needsBoardLock;
    btnSkill.classList.toggle("armed", skillArmed);

    if (skillArmed) {
      elStatusBadge.className = "ribbon-badge skill-mode";
      elStatusBadge.textContent = `${h.skillName.toUpperCase()} ARMED`;
      elStatusHint.textContent = "Tap destination tile to slice path!";
    } else if (!heroPos) {
      elStatusBadge.className = "ribbon-badge sky";
      elStatusBadge.textContent = "SKY DIVE: NO POP-UP";
      elStatusHint.textContent = st.hint;
    } else {
      elStatusBadge.className = "ribbon-badge atk1";
      elStatusBadge.textContent = "STOMP: 1 DMG (+)";
      elStatusHint.textContent = st.hint;
    }
  }

  function spawnParticles(x, y, color, count = 12, speed = 150) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.45;
      const spd = speed * (0.45 + Math.random() * 0.75);
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 65,
        r: 3 + Math.random() * 4.5,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7
      });
    }
  }

  function addFloatText(x, y, text, color = "#fff") {
    floatTexts.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
  }

  function triggerShake(mag = 7, dur = 0.22) {
    shakeMag = mag;
    shakeTimer = dur;
  }

  function triggerFlash(color = "#fff", alpha = 0.45) {
    screenFlash = alpha;
    screenFlashColor = color;
  }

  function triggerCutIn(hero, title) {
    cutIn = {
      heroId: hero.id,
      title: title.toUpperCase() + "!",
      color: hero.color,
      life: 0.72,
      maxLife: 0.72
    };
  }

  function applyDamageToTile(r, c, dmg, allowPopUp) {
    const cell = grid[r][c];
    const pos = tileCenter(r, c);
    if (cell.hp > 0) {
      const prevMax = cell.maxHp;
      cell.hp = Math.max(0, cell.hp - dmg);
      cell.hitAnim = 1;
      addFloatText(pos.x, pos.y - view.th * 0.65, `-${dmg}`, dmg >= 2 ? "#fde047" : "#fff");
      if (cell.hp === 0) {
        dyingSlimes.push({ r, c, maxHp: prevMax, life: 0.3, maxLife: 0.3 });
        spawnParticles(pos.x, pos.y - 10, prevMax === 3 ? "#ef4444" : prevMax === 2 ? "#38bdf8" : "#4ade80", 16, 175);
        window.SFX.defeatSlime();
      } else {
        spawnParticles(pos.x, pos.y - 10, "#fde047", 9, 130);
      }
    } else if (allowPopUp) {
      cell.hp = 1;
      cell.maxHp = 1;
      cell.popAnim = 1;
      addFloatText(pos.x, pos.y - view.th * 0.5, "POP!", "#86efac");
      spawnParticles(pos.x, pos.y - 6, "#86efac", 9, 110);
      window.SFX.popUp();
    }
  }

  function checkEndState() {
    const st = currentStage();
    if (countEnemies() === 0) {
      gameState = "victory";
      heroPose = 4;
      window.SFX.victory();
      const stars = moves <= st.par ? 3 : moves <= st.par + 2 ? 2 : 1;
      const basePts = 1000;
      const remainingMoves = Math.max(0, st.maxMoves - moves);
      const turnBonus = remainingMoves * 300;
      const parBonus = moves <= st.par ? 500 : 0;
      const unusedSkillBonus = skillUses * 400;
      const stageScore = basePts + turnBonus + parBonus + unusedSkillBonus;

      const isNewBest = !scoresMap[st.id] || stageScore > scoresMap[st.id];
      if (!starsMap[st.id] || stars > starsMap[st.id]) {
        starsMap[st.id] = stars;
      }
      if (isNewBest) {
        scoresMap[st.id] = stageScore;
      }
      window.YTWrapper.saveProgress(SAVE_KEY, { starsMap, scoresMap });
      const totalScore = Object.values(scoresMap).reduce((a, b) => a + b, 0);
      window.YTWrapper.sendScore(totalScore);

      // Victory confetti
      spawnParticles(view.w * 0.3, view.h * 0.3, "#fde047", 18, 190);
      spawnParticles(view.w * 0.7, view.h * 0.3, "#38bdf8", 18, 190);

      setTimeout(() => {
        if (gameState !== "victory") return;
        elResultStars.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
        elResultTitle.textContent = stageIdx === window.STOMP_STAGES.length - 1 ? "ALL STAGES CLEAR!" : "STAGE CLEAR!";
        elResultDesc.textContent = `Cleared in ${moves} move${moves === 1 ? "" : "s"} (★3 Par: ${st.par})`;
        elResultScoreVal.innerHTML = `${stageScore.toLocaleString()}${isNewBest ? '<span class="new-best-tag">NEW BEST</span>' : ""}`;
        elScoreBreakdown.innerHTML = `
          <div class="score-line"><span>Stage Clear Base</span><span>+${basePts.toLocaleString()}</span></div>
          <div class="score-line"><span>Moves Saved (${remainingMoves} left)</span><span>+${turnBonus.toLocaleString()}</span></div>
          ${parBonus > 0 ? `<div class="score-line"><span>★3 Par Bonus</span><span>+${parBonus.toLocaleString()}</span></div>` : ""}
          <div class="score-line"><span>Unused Skill Bonus (x${skillUses})</span><span>+${unusedSkillBonus.toLocaleString()}</span></div>
        `;
        elScoreBox.classList.remove("hidden");
        btnNextModal.textContent = stageIdx === window.STOMP_STAGES.length - 1 ? "Play Stage 1 ▶" : "Next Stage ▶";
        btnNextModal.classList.remove("hidden");
        elResultOverlay.classList.remove("hidden");
      }, 650);
    } else if (moves >= st.maxMoves) {
      gameState = "defeat";
      heroPose = 5;
      window.SFX.fail();
      setTimeout(() => {
        if (gameState !== "defeat") return;
        elResultStars.textContent = "✕";
        elResultTitle.textContent = "OUT OF MOVES!";
        elResultDesc.textContent = "Try a different Sky-Dive spot or Hero Skill!";
        elScoreBox.classList.add("hidden");
        btnNextModal.classList.add("hidden");
        elResultOverlay.classList.remove("hidden");
      }, 650);
    } else {
      gameState = "playing";
      heroPose = 0;
    }
    updateUI();
  }

  function executeJumpStomp(targetR, targetC) {
    pushHistory();
    const isFirstDrop = !heroPos;
    const atk = calcJumpAtk();
    const dist = isFirstDrop ? 2 : Math.max(Math.abs(targetR - heroPos.r), Math.abs(targetC - heroPos.c));
    const endPos = tileCenter(targetR, targetC);
    // Move 1 launches in a huge heroic arc from the bottom-right floating launch islet!
    const startPos = isFirstDrop ? getStartIsletPos() : tileCenter(heroPos.r, heroPos.c);

    moves++;
    gameState = "animating";
    heroPose = 1;
    window.SFX.jump(dist >= 2, isFirstDrop);
    updateUI();

    activeAnim = {
      type: "jump",
      isFirstDrop,
      t: 0,
      duration: isFirstDrop ? 0.48 : dist >= 2 ? 0.34 : 0.25,
      startPos,
      endPos,
      arcHeight: isFirstDrop ? Math.max(135, view.tw * 1.55) : dist >= 2 ? view.tw * 1.05 : view.tw * 0.55,
      trailAcc: 0,
      onComplete() {
        heroPos = { r: targetR, c: targetC };
        window.SFX.stomp(atk);
        triggerShake(isFirstDrop ? 10 : atk >= 2 ? 8 : 4, isFirstDrop ? 0.26 : 0.18);
        if (isFirstDrop) triggerFlash("#bae6fd", 0.35);

        shockwaves.push({
          x: endPos.x,
          y: endPos.y,
          r: view.tw * 0.18,
          maxR: view.tw * (isFirstDrop ? 1.55 : 1.3),
          color: isFirstDrop ? "#38bdf8" : atk >= 2 ? "#fde047" : "#f8fafc",
          life: 0.38,
          maxLife: 0.38
        });

        const affected = getCrossTiles(targetR, targetC);
        for (const tile of affected) {
          applyDamageToTile(tile.r, tile.c, atk, !isFirstDrop);
        }
        checkEndState();
      }
    };
  }

  function runSkillAnimation(skillMode, onUnleash) {
    const h = currentHero();
    gameState = "animating";
    heroPose = 2; // Skill 1 wind-up
    triggerCutIn(h, h.skillName);
    window.SFX.skill(skillMode);
    updateUI();

    activeAnim = {
      type: "skill",
      t: 0,
      duration: 0.72,
      unleashed: false,
      onMid() {
        heroPose = 3; // Skill 2 unleash
        onUnleash();
      },
      onComplete() {
        checkEndState();
      }
    };
  }

  function executeDashSlash(targetR, targetC) {
    pushHistory();
    const h = currentHero();
    skillArmed = false;
    skillUses--;
    moves++;
    const startTile = { ...heroPos };
    const startPos = tileCenter(startTile.r, startTile.c);
    const endPos = tileCenter(targetR, targetC);
    const lineTiles = getLineTiles(startTile.r, startTile.c, targetR, targetC);

    gameState = "animating";
    heroPose = 2;
    triggerCutIn(h, h.skillName);
    window.SFX.skill("target_line2");
    updateUI();

    activeAnim = {
      type: "dash",
      t: 0,
      duration: 0.44,
      startPos,
      endPos,
      ghostTimer: 0,
      onComplete() {
        heroPos = { r: targetR, c: targetC };
        triggerShake(9, 0.25);
        triggerFlash("#fecaca", 0.35);
        slashBlades.push({
          x1: startPos.x, y1: startPos.y - 16,
          x2: endPos.x, y2: endPos.y - 16,
          color: "#ef4444",
          glow: "#38bdf8",
          life: 0.42,
          maxLife: 0.42
        });
        for (const t of lineTiles) {
          const p = tileCenter(t.r, t.c);
          spawnParticles(p.x, p.y - 12, "#f87171", 12, 160);
          applyDamageToTile(t.r, t.c, 2, false);
        }
        checkEndState();
      }
    };
  }

  function triggerInstantSkill(halfChoice = null) {
    const h = currentHero();
    if (gameState !== "playing" || skillUses <= 0) return;
    pushHistory();
    skillUses--;
    moves++;

    if (h.mode === "instant_cross3") {
      // Popo: Golden 360° Spin Slash + Cross light blades!
      runSkillAnimation(h.mode, () => {
        const pos = tileCenter(heroPos.r, heroPos.c);
        triggerShake(10, 0.28);
        triggerFlash("#fef08a", 0.4);
        shockwaves.push({ x: pos.x, y: pos.y, r: 10, maxR: view.tw * 1.6, color: "#fde047", life: 0.42, maxLife: 0.42 });
        shockwaves.push({ x: pos.x, y: pos.y, r: 4, maxR: view.tw * 1.15, color: "#ffffff", life: 0.32, maxLife: 0.32 });
        const tiles = getCrossTiles(heroPos.r, heroPos.c);
        for (const t of tiles) {
          const tp = tileCenter(t.r, t.c);
          slashBlades.push({
            x1: pos.x, y1: pos.y - 16,
            x2: tp.x, y2: tp.y - 16,
            color: "#fde047", glow: "#f97316",
            life: 0.38, maxLife: 0.38
          });
          applyDamageToTile(t.r, t.c, 3, false);
        }
      });
    } else if (h.mode === "instant_random3") {
      // Luna: Magic Circle + Diagonal Shooting Star Meteors!
      const pos = heroPos ? tileCenter(heroPos.r, heroPos.c) : { x: view.w / 2, y: view.h * 0.42 };
      magicCircle = { x: pos.x, y: pos.y, r: view.tw * 0.72, color: "#c084fc", life: 0.65, maxLife: 0.65 };

      runSkillAnimation(h.mode, () => {
        const foes = [];
        for (let r = 0; r < gridSize; r++) {
          for (let c = 0; c < gridSize; c++) {
            if (grid[r][c].hp > 0) foes.push({ r, c });
          }
        }
        for (let i = foes.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [foes[i], foes[j]] = [foes[j], foes[i]];
        }
        const picked = foes.slice(0, 3);
        triggerShake(8, 0.25);
        triggerFlash("#e9d5ff", 0.35);
        picked.forEach((t, idx) => {
          const tp = tileCenter(t.r, t.c);
          meteors.push({
            sx: tp.x + 110, sy: tp.y - 210,
            ex: tp.x, ey: tp.y - 8,
            life: 0.36 + idx * 0.06,
            maxLife: 0.36 + idx * 0.06,
            color: "#fde047"
          });
          shockwaves.push({ x: tp.x, y: tp.y, r: 6, maxR: view.tw * 0.85, color: "#c084fc", life: 0.42, maxLife: 0.42 });
          applyDamageToTile(t.r, t.c, 2, false);
        });
      });
    } else if (h.mode === "instant_all1") {
      // Don: Massive Earthquake + Magma Pillars on all enemy tiles!
      runSkillAnimation(h.mode, () => {
        triggerShake(14, 0.42);
        triggerFlash("#fed7aa", 0.45);
        const center = tileCenter((gridSize - 1) / 2, (gridSize - 1) / 2);
        shockwaves.push({ x: center.x, y: center.y, r: 16, maxR: view.tw * gridSize * 0.65, color: "#f97316", life: 0.48, maxLife: 0.48 });
        for (let r = 0; r < gridSize; r++) {
          for (let c = 0; c < gridSize; c++) {
            if (grid[r][c].hp > 0) {
              const tp = tileCenter(r, c);
              lightPillars.push({
                x: tp.x, y: tp.y, w: view.tw * 0.36, h: view.h * 0.55,
                color: "#f97316", core: "#fef08a",
                life: 0.42, maxLife: 0.42
              });
              spawnParticles(tp.x, tp.y, "#92400e", 8, 170);
              applyDamageToTile(r, c, 1, false);
            }
          }
        }
      });
    } else if (h.mode === "pick_half2") {
      // Sora: Radiant Heavenly Sky Beams descending onto chosen half!
      runSkillAnimation(h.mode, () => {
        triggerShake(10, 0.34);
        triggerFlash("#e0f2fe", 0.5);
        const startRow = halfChoice === "top" ? 0 : Math.floor(gridSize / 2);
        const endRow = halfChoice === "top" ? Math.ceil(gridSize / 2) : gridSize;
        for (let r = startRow; r < endRow; r++) {
          for (let c = 0; c < gridSize; c++) {
            const tp = tileCenter(r, c);
            lightPillars.push({
              x: tp.x, y: tp.y, w: view.tw * 0.42, h: view.h * 0.9,
              color: "#38bdf8", core: "#fef9c3",
              life: 0.48, maxLife: 0.48
            });
            if (grid[r][c].hp > 0) {
              applyDamageToTile(r, c, 2, false);
            }
          }
        }
      });
    }
  }

  // Input Handlers
  canvas.addEventListener("pointermove", (e) => {
    if (gameState !== "playing") return;
    const tile = screenToTile(e.clientX, e.clientY);
    const changed =
      (tile && !hoverTile) ||
      (!tile && hoverTile) ||
      (tile && hoverTile && (tile.r !== hoverTile.r || tile.c !== hoverTile.c));
    hoverTile = tile;
    if (changed) updateUI();
  });

  canvas.addEventListener("pointerleave", () => {
    if (hoverTile) {
      hoverTile = null;
      updateUI();
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (gameState !== "playing" || paused) return;
    const tile = screenToTile(e.clientX, e.clientY);
    if (!tile) return;
    if (skillArmed) {
      executeDashSlash(tile.r, tile.c);
    } else {
      executeJumpStomp(tile.r, tile.c);
    }
  });

  btnSkill.addEventListener("click", () => {
    const h = currentHero();
    if (gameState !== "playing" || skillUses <= 0 || !heroPos) return;
    window.SFX.click();

    if (h.mode === "target_line2") {
      skillArmed = !skillArmed;
      updateUI();
    } else if (h.mode === "pick_half2") {
      elHalfPicker.classList.remove("hidden");
    } else {
      triggerInstantSkill();
    }
  });

  btnHalfTop.addEventListener("click", () => {
    elHalfPicker.classList.add("hidden");
    triggerInstantSkill("top");
  });
  btnHalfBottom.addEventListener("click", () => {
    elHalfPicker.classList.add("hidden");
    triggerInstantSkill("bottom");
  });
  btnHalfCancel.addEventListener("click", () => {
    window.SFX.click();
    elHalfPicker.classList.add("hidden");
  });

  btnUndo.addEventListener("click", () => {
    if (history.length === 0 || gameState === "animating") return;
    window.SFX.click();
    const prev = history.pop();
    grid = prev.grid;
    heroPos = prev.heroPos;
    moves = prev.moves;
    skillUses = prev.skillUses;
    skillArmed = false;
    gameState = "playing";
    heroPose = 0;
    elResultOverlay.classList.add("hidden");
    updateUI();
  });

  btnReset.addEventListener("click", () => {
    window.SFX.click();
    loadStage(stageIdx);
  });

  btnMute.addEventListener("click", () => {
    const next = !window.SFX.enabled;
    window.SFX.setEnabled(next);
    syncMuteIcon(next);
    if (next) window.SFX.click();
  });

  btnStages.addEventListener("click", () => {
    window.SFX.click();
    buildStageGrid();
    elStageOverlay.classList.remove("hidden");
  });
  btnCloseStages.addEventListener("click", () => {
    window.SFX.click();
    elStageOverlay.classList.add("hidden");
  });

  btnRetryModal.addEventListener("click", () => {
    window.SFX.click();
    loadStage(stageIdx);
  });
  btnNextModal.addEventListener("click", () => {
    window.SFX.click();
    const next = stageIdx + 1 >= window.STOMP_STAGES.length ? 0 : stageIdx + 1;
    loadStage(next);
  });

  window.addEventListener("resize", resizeCanvas);

  // Rendering helpers
  function drawSpriteCell(img, frameIdx, cx, cy, drawSize, scaleX = 1, scaleY = 1) {
    if (!img || !img.complete || img.naturalWidth === 0) return;
    const col = frameIdx % 3;
    const row = Math.floor(frameIdx / 3);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scaleX, scaleY);
    ctx.drawImage(
      img,
      col * CELL_SPRITE,
      row * CELL_SPRITE,
      CELL_SPRITE,
      CELL_SPRITE,
      -drawSize / 2,
      -drawSize / 2,
      drawSize,
      drawSize
    );
    ctx.restore();
  }

  function drawIsoTile(r, c, isHeroHere, isPreview, previewIsSkill) {
    const b = currentBiome();
    const { x, y } = tileCenter(r, c);
    const hw = view.tw / 2;
    const hh = view.th / 2;
    const bh = view.blockH;
    const isAlt = (r + c) % 2 === 0;

    // Left cliff face (layered stone/earth)
    ctx.beginPath();
    ctx.moveTo(x - hw, y);
    ctx.lineTo(x, y + hh);
    ctx.lineTo(x, y + hh + bh);
    ctx.lineTo(x - hw, y + bh);
    ctx.closePath();
    ctx.fillStyle = isAlt ? b.cliffL1 : b.cliffL2;
    ctx.fill();
    ctx.strokeStyle = "rgba(20, 12, 6, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Stone brick seam line on left cliff
    ctx.beginPath();
    ctx.moveTo(x - hw, y + bh * 0.5);
    ctx.lineTo(x, y + hh + bh * 0.5);
    ctx.strokeStyle = b.isVolcano ? "rgba(249, 115, 22, 0.45)" : "rgba(25, 16, 8, 0.28)";
    ctx.stroke();

    // Right cliff face (shaded stone)
    ctx.beginPath();
    ctx.moveTo(x + hw, y);
    ctx.lineTo(x, y + hh);
    ctx.lineTo(x, y + hh + bh);
    ctx.lineTo(x + hw, y + bh);
    ctx.closePath();
    ctx.fillStyle = isAlt ? b.cliffR1 : b.cliffR2;
    ctx.fill();
    ctx.strokeStyle = "rgba(15, 10, 5, 0.6)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Stone brick seam line on right cliff
    ctx.beginPath();
    ctx.moveTo(x + hw, y + bh * 0.5);
    ctx.lineTo(x, y + hh + bh * 0.5);
    ctx.strokeStyle = b.isVolcano ? "rgba(239, 68, 68, 0.45)" : "rgba(15, 10, 5, 0.3)";
    ctx.stroke();

    // Top surface diamond
    ctx.beginPath();
    ctx.moveTo(x, y - hh);
    ctx.lineTo(x + hw, y);
    ctx.lineTo(x, y + hh);
    ctx.lineTo(x - hw, y);
    ctx.closePath();
    ctx.fillStyle = isAlt ? b.tileA : b.tileB;
    ctx.fill();

    // Subtle sunlit top-left bevel highlight
    ctx.beginPath();
    ctx.moveTo(x - hw + 2, y);
    ctx.lineTo(x, y - hh + 2);
    ctx.lineTo(x + hw - 2, y);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Crisp rim
    ctx.beginPath();
    ctx.moveTo(x, y - hh);
    ctx.lineTo(x + hw, y);
    ctx.lineTo(x, y + hh);
    ctx.lineTo(x - hw, y);
    ctx.closePath();
    ctx.strokeStyle = isHeroHere ? "#fde047" : b.tileRim;
    ctx.lineWidth = isHeroHere ? 2.8 : 1.3;
    ctx.stroke();

    // Turf / stone overhang lip
    ctx.beginPath();
    ctx.moveTo(x - hw, y);
    ctx.lineTo(x, y + hh);
    ctx.lineTo(x + hw, y);
    ctx.strokeStyle = b.tileLip;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Tiny decorative grass tuft / flower / crystal pebble on corner of some tiles
    if ((r * 3 + c * 5) % 4 === 0 && !isHeroHere) {
      ctx.fillStyle = b.isVolcano ? "rgba(251, 146, 60, 0.45)" : b.isNight ? "rgba(165, 243, 252, 0.55)" : "rgba(254, 249, 195, 0.7)";
      ctx.beginPath();
      ctx.arc(x - hw * 0.45, y - hh * 0.1, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Empty burrow hole cue
    if (grid[r][c].hp === 0 && !isHeroHere) {
      ctx.beginPath();
      ctx.ellipse(x, y + 2, hw * 0.34, hh * 0.32, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.3)";
      ctx.fill();
    }

    // Hover / target preview highlight
    if (isPreview) {
      const isFirstDrop = !heroPos;
      const willPop = !isFirstDrop && !previewIsSkill && grid[r][c].hp === 0;
      ctx.beginPath();
      ctx.moveTo(x, y - hh + 2);
      ctx.lineTo(x + hw - 2, y);
      ctx.lineTo(x, y + hh - 2);
      ctx.lineTo(x - hw + 2, y);
      ctx.closePath();
      ctx.fillStyle = previewIsSkill
        ? "rgba(239, 68, 68, 0.44)"
        : isFirstDrop
        ? "rgba(56, 189, 248, 0.45)"
        : willPop
        ? "rgba(254, 240, 138, 0.34)"
        : "rgba(251, 191, 36, 0.46)";
      ctx.fill();
      ctx.strokeStyle = previewIsSkill
        ? "#fca5a5"
        : isFirstDrop
        ? "#e0f2fe"
        : willPop
        ? "#fef08a"
        : "#fde047";
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  }

  function drawIslandUnderbelly() {
    const b = currentBiome();
    const leftPt = tileCenter(gridSize - 1, 0);
    const rightPt = tileCenter(0, gridSize - 1);
    const botPt = tileCenter(gridSize - 1, gridSize - 1);
    const hw = view.tw / 2;
    const hh = view.th / 2;
    const bh = view.blockH;
    const tipY = botPt.y + hh + bh + Math.max(28, view.th * 0.95);

    // Tapered floating rocky island spire underneath the grid!
    ctx.save();
    // Left shaded rock facet
    ctx.beginPath();
    ctx.moveTo(leftPt.x - hw, leftPt.y + bh);
    ctx.lineTo(botPt.x, botPt.y + hh + bh);
    ctx.lineTo(botPt.x - hw * 0.25, tipY);
    ctx.lineTo(leftPt.x - hw * 0.4, leftPt.y + bh + view.th * 0.55);
    ctx.closePath();
    ctx.fillStyle = b.underRock;
    ctx.fill();

    // Right deeper shaded rock facet
    ctx.beginPath();
    ctx.moveTo(rightPt.x + hw, rightPt.y + bh);
    ctx.lineTo(botPt.x, botPt.y + hh + bh);
    ctx.lineTo(botPt.x - hw * 0.25, tipY);
    ctx.lineTo(rightPt.x + hw * 0.35, rightPt.y + bh + view.th * 0.55);
    ctx.closePath();
    ctx.fillStyle = b.underRockDark;
    ctx.fill();

    // Hanging glowing vines / lava veins along the front cliff edge
    ctx.strokeStyle = b.vineColor;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    for (let i = 0; i < gridSize; i++) {
      const pL = tileCenter(gridSize - 1, i);
      const sway = Math.sin(time * 2.2 + i) * 3;
      ctx.beginPath();
      ctx.moveTo(pL.x - hw * 0.3, pL.y + hh * 0.65);
      ctx.quadraticCurveTo(pL.x - hw * 0.3 + sway, pL.y + hh + bh * 0.9, pL.x - hw * 0.25 + sway * 1.4, pL.y + hh + bh * 1.45);
      ctx.stroke();
    }

    // Small floating pebbles orbiting gently near the bottom spire
    for (let i = 0; i < 4; i++) {
      const px = botPt.x + (i - 1.5) * view.tw * 0.55;
      const py = tipY - 8 + Math.sin(time * 2 + i * 1.7) * 5;
      ctx.fillStyle = i % 2 === 0 ? b.cliffL2 : b.underRock;
      ctx.beginPath();
      ctx.moveTo(px, py - 5);
      ctx.lineTo(px + 7, py);
      ctx.lineTo(px, py + 6);
      ctx.lineTo(px - 6, py);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBackdrop() {
    const b = currentBiome();
    // Rich multi-stop biome sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, view.h);
    sky.addColorStop(0, b.sky[0]);
    sky.addColorStop(0.32, b.sky[1]);
    sky.addColorStop(0.58, b.sky[2]);
    sky.addColorStop(0.74, b.sky[3]);
    sky.addColorStop(1, b.sky[4]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, view.w, view.h);

    // Twinkling stars for Twilight & Volcano biomes
    if (b.isNight) {
      ctx.save();
      for (const st of starsBg) {
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.2 + st.phase));
        ctx.globalAlpha = tw;
        ctx.fillStyle = b.isVolcano ? "#fecaca" : "#fef9c3";
        ctx.beginPath();
        ctx.arc(st.x * view.w, st.y * view.h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Aurora ribbon for Crystal Twilight
    if (b.isNight && !b.isVolcano) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      const aur = ctx.createLinearGradient(0, view.h * 0.08, view.w, view.h * 0.28);
      aur.addColorStop(0, "#2dd4bf");
      aur.addColorStop(0.5, "#a855f7");
      aur.addColorStop(1, "#38bdf8");
      ctx.strokeStyle = aur;
      ctx.lineWidth = 26;
      ctx.beginPath();
      for (let x = 0; x <= view.w; x += 24) {
        const y = view.h * 0.16 + Math.sin(x * 0.014 + time * 0.9) * 16;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Sun or Moon with atmospheric halo
    const sx = b.sun.x * view.w;
    const sy = b.sun.y * view.h;
    const glow = ctx.createRadialGradient(sx, sy, b.sun.r * 0.2, sx, sy, b.sun.r * 3.4);
    glow.addColorStop(0, b.sun.glow);
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, b.sun.r * 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = b.sun.color;
    ctx.beginPath();
    ctx.arc(sx, sy, b.sun.r, 0, Math.PI * 2);
    ctx.fill();
    if (b.isNight && !b.isVolcano) {
      // Crescent moon cutout
      ctx.fillStyle = b.sky[1];
      ctx.beginPath();
      ctx.arc(sx - b.sun.r * 0.35, sy - b.sun.r * 0.15, b.sun.r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant floating background islands (parallax depth!)
    ctx.save();
    ctx.globalAlpha = 0.45;
    const farIslands = [
      { x: view.w * 0.14, y: view.h * 0.44 + Math.sin(time * 0.9) * 4, w: 68, h: 24 },
      { x: view.w * 0.86, y: view.h * 0.36 + Math.sin(time * 0.8 + 2) * 5, w: 54, h: 20 }
    ];
    for (const fi of farIslands) {
      ctx.fillStyle = b.farIslandColor;
      ctx.beginPath();
      ctx.moveTo(fi.x - fi.w / 2, fi.y);
      ctx.lineTo(fi.x + fi.w / 2, fi.y);
      ctx.lineTo(fi.x, fi.y + fi.h * 1.4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = b.farIslandTop;
      ctx.beginPath();
      ctx.ellipse(fi.x, fi.y, fi.w / 2, fi.h * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Shimmering horizon / sea bands
    ctx.save();
    ctx.fillStyle = b.isVolcano ? "rgba(251, 146, 60, 0.16)" : "rgba(255, 255, 255, 0.14)";
    for (let i = 0; i < 6; i++) {
      const wy = view.h * (0.72 + i * 0.048);
      const wx = ((time * 16 * (i % 2 ? 1 : -1) + i * 110) % (view.w + 160)) - 80;
      ctx.fillRect(wx, wy, 90 + i * 14, 3);
    }
    ctx.restore();

    // Fluffy drifting clouds
    ctx.save();
    ctx.fillStyle = b.cloudColor;
    for (const cl of clouds) {
      const cx = ((cl.x + time * cl.spd) % 1.25 - 0.12) * view.w;
      const cy = cl.y * view.h;
      const r = 18 * cl.s;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.9, cy - r * 0.25, r * 0.85, 0, Math.PI * 2);
      ctx.arc(cx + r * 1.7, cy, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Ambient floating motes (petals / fireflies / embers)
    ctx.save();
    ctx.fillStyle = b.moteColor;
    for (const m of ambientMotes) {
      const my = ((m.y - time * m.spdY) % 1 + 1) % 1;
      const mx = m.x + Math.sin(time * 1.6 + m.phase) * 0.025;
      ctx.beginPath();
      ctx.arc(mx * view.w, my * view.h, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Soft floating-island shadow on the sea below
    const mid = tileCenter((gridSize - 1) / 2, (gridSize - 1) / 2);
    ctx.beginPath();
    ctx.ellipse(mid.x, mid.y + view.blockH + view.th * (gridSize * 0.56), view.tw * gridSize * 0.42, view.th * gridSize * 0.24, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(10, 15, 30, 0.3)";
    ctx.fill();
  }

  function update(dt) {
    if (paused) return;
    time += dt;

    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - dt * 1.8);

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (grid[r][c].popAnim > 0) grid[r][c].popAnim = Math.max(0, grid[r][c].popAnim - dt * 4);
        if (grid[r][c].hitAnim > 0) grid[r][c].hitAnim = Math.max(0, grid[r][c].hitAnim - dt * 4);
      }
    }

    if (activeAnim) {
      activeAnim.t += dt;
      if (activeAnim.type === "jump" && activeAnim.isFirstDrop) {
        activeAnim.trailAcc += dt;
        if (activeAnim.trailAcc > 0.025) {
          activeAnim.trailAcc = 0;
          const p = Math.min(1, activeAnim.t / activeAnim.duration);
          const hx = activeAnim.startPos.x + (activeAnim.endPos.x - activeAnim.startPos.x) * p;
          const hy = activeAnim.startPos.y + (activeAnim.endPos.y - activeAnim.startPos.y) * p - Math.sin(p * Math.PI) * activeAnim.arcHeight;
          particles.push({ x: hx, y: hy, vx: (Math.random() - 0.5) * 30, vy: -20, r: 5, color: "#bae6fd", life: 0.25, maxLife: 0.25 });
        }
      }
      if (activeAnim.type === "dash") {
        activeAnim.ghostTimer += dt;
        if (activeAnim.t >= activeAnim.duration * 0.2) heroPose = 3;
        if (activeAnim.ghostTimer > 0.055) {
          activeAnim.ghostTimer = 0;
          const p = Math.min(1, activeAnim.t / activeAnim.duration);
          const hx = activeAnim.startPos.x + (activeAnim.endPos.x - activeAnim.startPos.x) * p;
          const hy = activeAnim.startPos.y + (activeAnim.endPos.y - activeAnim.startPos.y) * p;
          afterimages.push({ heroId: currentHero().id, pose: 3, x: hx, y: hy - view.tw * 0.26, life: 0.28, maxLife: 0.28 });
        }
      }
      if (activeAnim.type === "skill" && !activeAnim.unleashed && activeAnim.t >= activeAnim.duration * 0.36) {
        activeAnim.unleashed = true;
        activeAnim.onMid();
      }
      if (activeAnim.t >= activeAnim.duration) {
        const done = activeAnim.onComplete;
        activeAnim = null;
        done();
      }
    }

    particles = particles.filter((p) => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
      return p.life > 0;
    });
    shockwaves = shockwaves.filter((s) => (s.life -= dt) > 0);
    dyingSlimes = dyingSlimes.filter((d) => (d.life -= dt) > 0);
    afterimages = afterimages.filter((a) => (a.life -= dt) > 0);
    meteors = meteors.filter((m) => (m.life -= dt) > 0);
    lightPillars = lightPillars.filter((l) => (l.life -= dt) > 0);
    slashBlades = slashBlades.filter((b) => (b.life -= dt) > 0);
    if (magicCircle && (magicCircle.life -= dt) <= 0) magicCircle = null;
    if (cutIn && (cutIn.life -= dt) <= 0) cutIn = null;
    floatTexts = floatTexts.filter((f) => {
      f.life -= dt;
      f.y -= 38 * dt;
      return f.life > 0;
    });
  }

  function render() {
    ctx.clearRect(0, 0, view.w, view.h);
    drawBackdrop();

    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 2 * shakeMag, (Math.random() - 0.5) * 2 * shakeMag);
    }

    // Hover preview set
    const previewSet = new Set();
    let previewIsSkill = false;
    if (gameState === "playing" && hoverTile) {
      if (skillArmed && heroPos) {
        previewIsSkill = true;
        for (const t of getLineTiles(heroPos.r, heroPos.c, hoverTile.r, hoverTile.c)) {
          previewSet.add(`${t.r},${t.c}`);
        }
      } else {
        for (const t of getCrossTiles(hoverTile.r, hoverTile.c)) {
          previewSet.add(`${t.r},${t.c}`);
        }
      }
    }

    // 0. Draw rocky tapered underbelly of the floating island
    drawIslandUnderbelly();

    // 1. Draw Isometric Tiles (back-to-front)
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const isHeroHere = heroPos && heroPos.r === r && heroPos.c === c;
        drawIsoTile(r, c, isHeroHere, previewSet.has(`${r},${c}`), previewIsSkill);
      }
    }

    // 1b. Draw Bottom-Right Floating Launch Islet (biome-matched!)
    {
      const b = currentBiome();
      const islet = getStartIsletPos();
      const bobY = Math.sin(time * 2.4) * 3.5;
      const ix = islet.x;
      const iy = islet.y + bobY;
      const hw = view.tw * 0.42;
      const hh = view.th * 0.42;
      const bh = view.blockH * 0.78;

      // Sea shadow under launch islet
      ctx.beginPath();
      ctx.ellipse(ix, islet.y + bh + hh * 1.25, hw * 0.9, hh * 0.65, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
      ctx.fill();

      // Tapered rocky bottom tip of launch islet
      ctx.beginPath();
      ctx.moveTo(ix - hw, iy + bh);
      ctx.lineTo(ix, iy + hh + bh);
      ctx.lineTo(ix + hw, iy + bh);
      ctx.lineTo(ix, iy + hh + bh + 18);
      ctx.closePath();
      ctx.fillStyle = b.underRockDark;
      ctx.fill();

      // Left cliff
      ctx.beginPath();
      ctx.moveTo(ix - hw, iy);
      ctx.lineTo(ix, iy + hh);
      ctx.lineTo(ix, iy + hh + bh);
      ctx.lineTo(ix - hw, iy + bh);
      ctx.closePath();
      ctx.fillStyle = b.cliffL1;
      ctx.fill();
      ctx.strokeStyle = "rgba(20,12,6,0.55)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Right cliff
      ctx.beginPath();
      ctx.moveTo(ix + hw, iy);
      ctx.lineTo(ix, iy + hh);
      ctx.lineTo(ix, iy + hh + bh);
      ctx.lineTo(ix + hw, iy + bh);
      ctx.closePath();
      ctx.fillStyle = b.cliffR1;
      ctx.fill();
      ctx.strokeStyle = "rgba(15,10,5,0.6)";
      ctx.stroke();

      // Grass/stone top
      ctx.beginPath();
      ctx.moveTo(ix, iy - hh);
      ctx.lineTo(ix + hw, iy);
      ctx.lineTo(ix, iy + hh);
      ctx.lineTo(ix - hw, iy);
      ctx.closePath();
      ctx.fillStyle = b.tileA;
      ctx.fill();
      ctx.strokeStyle = !heroPos ? "#fde047" : b.tileRim;
      ctx.lineWidth = !heroPos ? 2.4 : 1.4;
      ctx.stroke();

      // Subtle launch pad ring
      ctx.beginPath();
      ctx.ellipse(ix, iy, hw * 0.46, hh * 0.44, 0, 0, Math.PI * 2);
      ctx.strokeStyle = !heroPos ? "rgba(253, 224, 71, 0.85)" : "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Magic Circle (Luna)
    if (magicCircle) {
      const a = magicCircle.life / magicCircle.maxLife;
      ctx.save();
      ctx.translate(magicCircle.x, magicCircle.y);
      ctx.scale(1, 0.54);
      ctx.rotate(time * 4);
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = magicCircle.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, magicCircle.r * (1.15 - a * 0.25), 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6;
        const r = magicCircle.r * 0.78;
        if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Isometric ground shockwaves
    for (const s of shockwaves) {
      const prog = 1 - s.life / s.maxLife;
      const radius = s.r + (s.maxR - s.r) * prog;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(1, 0.54);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = 1 - prog;
      ctx.lineWidth = 6 * (1 - prog) + 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Draw Slimes + Standing Hero in Painter's Depth Order (back-to-front)
    const slimeImg = images["slimes"];
    const heroImg = images[currentHero().id];
    const slimeSize = view.tw * 0.72;
    const heroSize = view.tw * 0.88;

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const cell = grid[r][c];
        const pos = tileCenter(r, c);

        if (cell.hp > 0) {
          // Lively rhythmic pyon-pyon mini-hop with squash & stretch!
          const hopCycle = (time * 2.1 + r * 0.67 + c * 1.13) % 1.4;
          const hopPhase = hopCycle < 0.55 ? hopCycle / 0.55 : 0; // active hop 40% of cycle, rest 60%
          const hopH = hopPhase > 0 ? Math.sin(hopPhase * Math.PI) * (view.tw * 0.14) : 0;
          const squashX = hopPhase > 0
            ? 1 - Math.sin(hopPhase * Math.PI) * 0.1
            : 1 + Math.sin(time * 5 + r + c) * 0.05;
          const squashY = hopPhase > 0
            ? 1 + Math.sin(hopPhase * Math.PI) * 0.13
            : 1 - Math.sin(time * 5 + r + c) * 0.05;

          const popScale = cell.popAnim > 0 ? 1 + Math.sin(cell.popAnim * Math.PI) * 0.35 : 1;
          const hitSquash = cell.hitAnim > 0 ? 1 - Math.sin(cell.hitAnim * Math.PI) * 0.28 : 1;
          const shadowScale = Math.max(0.62, 1 - hopH / (view.tw * 0.45));

          // Dynamic isometric shadow (shrinks as slime hops!)
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y + 3, view.tw * 0.24 * shadowScale, view.th * 0.22 * shadowScale, 0, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
          ctx.fill();

          let frame = 0;
          if (cell.maxHp === 1) frame = cell.hitAnim > 0.3 ? 3 : 0;
          else if (cell.maxHp === 2) frame = cell.hp < 2 ? 4 : 1;
          else frame = cell.hp < 3 ? 5 : 2;

          drawSpriteCell(
            slimeImg,
            frame,
            pos.x,
            pos.y - slimeSize * 0.26 - hopH,
            slimeSize,
            (popScale / hitSquash) * squashX,
            (popScale * hitSquash) * squashY
          );

          // Crisp HP pips above slime
          const pipR = Math.max(4, view.tw * 0.055);
          const spacing = pipR * 2.4;
          const startX = pos.x - ((cell.hp - 1) * spacing) / 2;
          const pipY = pos.y - slimeSize * 0.68 - hopH;
          for (let i = 0; i < cell.hp; i++) {
            ctx.beginPath();
            ctx.arc(startX + i * spacing, pipY, pipR, 0, Math.PI * 2);
            ctx.fillStyle = cell.hp === 3 ? "#ef4444" : cell.hp === 2 ? "#38bdf8" : "#4ade80";
            ctx.fill();
            ctx.lineWidth = 1.8;
            ctx.strokeStyle = "#1e1b4b";
            ctx.stroke();
          }
        }

        // Draw standing Hero at (r, c) with lively RPG idle hop!
        if (heroPos && heroPos.r === r && heroPos.c === c && !(activeAnim && (activeAnim.type === "jump" || activeAnim.type === "dash"))) {
          const isIdle = heroPose === 0;
          const idleHop = isIdle ? Math.abs(Math.sin(time * 5.2)) * 8 : 0;
          const bounce = heroPose === 4 ? Math.abs(Math.sin(time * 8.5)) * 16 : idleHop;
          const hScaleX = isIdle ? 1 - (idleHop / 8) * 0.06 + 0.03 : 1;
          const hScaleY = isIdle ? 1 + (idleHop / 8) * 0.07 - 0.03 : 1;
          const hShadow = Math.max(0.7, 1 - bounce / 36);

          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y + 4, view.tw * 0.24 * hShadow, view.th * 0.22 * hShadow, 0, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(15, 23, 42, 0.4)";
          ctx.fill();
          drawSpriteCell(heroImg, heroPose, pos.x, pos.y - heroSize * 0.32 - bounce, heroSize, hScaleX, hScaleY);
        }
      }
    }

    // Dying slimes
    for (const d of dyingSlimes) {
      const pos = tileCenter(d.r, d.c);
      const ratio = d.life / d.maxLife;
      ctx.save();
      ctx.globalAlpha = ratio;
      const frame = d.maxHp === 3 ? 5 : d.maxHp === 2 ? 4 : 3;
      drawSpriteCell(slimeImg, frame, pos.x, pos.y - 6, slimeSize, 1.35, 0.45 * ratio + 0.15);
      ctx.restore();
    }

    // Afterimages (Ninja Dash)
    for (const a of afterimages) {
      ctx.save();
      ctx.globalAlpha = (a.life / a.maxLife) * 0.55;
      drawSpriteCell(images[a.heroId], a.pose, a.x, a.y, heroSize);
      ctx.restore();
    }

    // Airborne / Dashing Hero
    if (activeAnim && (activeAnim.type === "jump" || activeAnim.type === "dash")) {
      const p = Math.min(1, activeAnim.t / activeAnim.duration);
      const ease = activeAnim.type === "dash" ? p : p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const hx = activeAnim.startPos.x + (activeAnim.endPos.x - activeAnim.startPos.x) * ease;
      const hyBase = activeAnim.startPos.y + (activeAnim.endPos.y - activeAnim.startPos.y) * ease;
      const arc = activeAnim.type === "jump" ? Math.sin(p * Math.PI) * activeAnim.arcHeight : 0;

      // Ground shadow beneath landing/flight
      if (!activeAnim.isFirstDrop || p > 0.35) {
        ctx.beginPath();
        ctx.ellipse(hx, hyBase + 4, view.tw * 0.22 * Math.max(0.35, 1 - arc / 240), view.th * 0.2 * Math.max(0.35, 1 - arc / 240), 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
        ctx.fill();
      }
      drawSpriteCell(heroImg, heroPose, hx, hyBase - heroSize * 0.32 - arc, heroSize);
    } else if (!heroPos && gameState === "playing") {
      // Hero waits on the bottom-right floating launch islet!
      const islet = getStartIsletPos();
      const bobY = Math.sin(time * 2.4) * 3.5;
      const ix = islet.x;
      const iy = islet.y + bobY;

      // Dotted parabolic jump preview arc when hovering a target tile
      if (hoverTile) {
        const target = tileCenter(hoverTile.r, hoverTile.c);
        const midX = (ix + target.x) / 2;
        const midY = Math.min(iy, target.y) - Math.max(95, view.tw * 1.15);
        ctx.save();
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(ix, iy - heroSize * 0.25);
        ctx.quadraticCurveTo(midX, midY, target.x, target.y - 6);
        ctx.stroke();
        ctx.restore();
      }

      // Shadow + Hero hopping eagerly on the launch islet!
      const eagerHop = Math.abs(Math.sin(time * 5.4)) * 9;
      const eShadow = Math.max(0.7, 1 - eagerHop / 32);
      ctx.beginPath();
      ctx.ellipse(ix, iy + 3, view.tw * 0.22 * eShadow, view.th * 0.2 * eShadow, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.38)";
      ctx.fill();
      drawSpriteCell(
        heroImg,
        0,
        ix,
        iy - heroSize * 0.32 - eagerHop,
        heroSize,
        1 - (eagerHop / 9) * 0.06 + 0.03,
        1 + (eagerHop / 9) * 0.07 - 0.03
      );
    }

    // Light Pillars (Sky Beam / Earthquake)
    for (const l of lightPillars) {
      const a = l.life / l.maxLife;
      ctx.save();
      ctx.globalAlpha = a * 0.78;
      const grad = ctx.createLinearGradient(l.x - l.w / 2, 0, l.x + l.w / 2, 0);
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(0.25, l.color);
      grad.addColorStop(0.5, l.core);
      grad.addColorStop(0.75, l.color);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(l.x - l.w / 2, l.y - l.h, l.w, l.h);
      ctx.restore();
    }

    // Slash Blades (Knight Spin Slash / Ninja Dash Slash)
    for (const b of slashBlades) {
      const a = b.life / b.maxLife;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.lineCap = "round";
      ctx.strokeStyle = b.glow;
      ctx.lineWidth = 14 * a + 4;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 5 * a + 1;
      ctx.stroke();
      ctx.restore();
    }

    // Meteors (Wizard Star Rain)
    for (const m of meteors) {
      const prog = 1 - m.life / m.maxLife;
      const mx = m.sx + (m.ex - m.sx) * prog;
      const my = m.sy + (m.ey - m.sy) * prog;
      ctx.save();
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 8 * (1 - prog * 0.4);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + 34, my - 64);
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating Damage Numbers
    for (const f of floatTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = `900 ${Math.max(16, Math.floor(view.tw * 0.24))}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = "#2b160a";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    ctx.restore();

    // Screen Flash
    if (screenFlash > 0) {
      ctx.save();
      ctx.globalAlpha = screenFlash;
      ctx.fillStyle = screenFlashColor;
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.restore();
    }

    // Dramatic Skill Cut-In Banner
    if (cutIn) {
      const prog = 1 - cutIn.life / cutIn.maxLife;
      const slideIn = Math.min(1, prog * 5);
      const fadeOut = Math.min(1, (1 - prog) * 4);
      const bandY = view.h * 0.14;
      const bandH = 54;
      ctx.save();
      ctx.globalAlpha = fadeOut;
      ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
      ctx.fillRect(0, bandY, view.w, bandH);
      ctx.fillStyle = cutIn.color;
      ctx.fillRect(0, bandY, view.w, 3);
      ctx.fillRect(0, bandY + bandH - 3, view.w, 3);

      const textX = view.w * (0.28 + 0.22 * slideIn);
      drawSpriteCell(images[cutIn.heroId], 3, textX - 88, bandY + bandH / 2, 58);
      ctx.font = `900 22px "Trebuchet MS", sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#0f172a";
      ctx.strokeText(cutIn.title, textX - 48, bandY + bandH / 2);
      ctx.fillStyle = "#fde047";
      ctx.fillText(cutIn.title, textX - 48, bandY + bandH / 2);
      ctx.restore();
    }
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  async function boot() {
    window.YTWrapper.init({
      onAudioChange(enabled) {
        window.SFX.setEnabled(enabled);
        syncMuteIcon(enabled);
      },
      onPause() {
        paused = true;
        window.SFX.setPaused(true);
      },
      onResume() {
        paused = false;
        window.SFX.setPaused(false);
        lastTs = 0;
      }
    });

    const saved = await window.YTWrapper.loadProgress(SAVE_KEY);
    if (saved) {
      if (saved.starsMap) starsMap = saved.starsMap;
      if (saved.scoresMap) scoresMap = saved.scoresMap;
    }

    buildHeroStrip();
    loadStage(0);
    window.YTWrapper.firstFrameReady();
    requestAnimationFrame(loop);

    await loadImages();
    window.YTWrapper.gameReady();
  }

  boot();
})();
