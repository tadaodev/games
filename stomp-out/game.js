/**
 * Stomp Out! — Isometric 3D Tactical Puzzle Engine
 * FFTA-inspired floating island, off-screen diagonal sky-dive, distance ATK boost,
 * 5 chibi heroes with 6-frame animations & dramatic custom skill VFX + cut-ins.
 */
(function () {
  const CELL_SPRITE = 160;
  const SAVE_KEY = "tocoon_stomp_out_v2";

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
      skillDesc: "3×3 area · 2 DMG · No Pop-up",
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
      skillDesc: "0-Move Dash · Path 2 DMG · No Pop-up",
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
      skillDesc: "Top 3 HP foes · 2 DMG · No Pop-up",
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
  const elLogoScreen = document.getElementById("logo-screen");
  const btnTitleBgm = document.getElementById("btn-title-bgm");
  const elTitleBgmLabel = document.getElementById("title-bgm-label");
  const btnTapStart = document.getElementById("btn-tap-start");
  const elTitleScreen = document.getElementById("title-screen");
  const elSelectHeroGrid = document.getElementById("select-hero-grid");
  const elDetailHeroName = document.getElementById("detail-hero-name");
  const elDetailHeroScore = document.getElementById("detail-hero-score");
  const elDetailSkillTitle = document.getElementById("detail-skill-title");
  const elDetailSkillTags = document.getElementById("detail-skill-tags");
  const previewCanvas = document.getElementById("skill-preview-canvas");
  const pCtx = previewCanvas.getContext("2d");
  const btnStartGame = document.getElementById("btn-start-game");
  const btnHeroMenu = document.getElementById("btn-hero-menu");
  const elActiveHeroChip = document.getElementById("active-hero-chip");
  const elActiveHeroThumb = document.getElementById("active-hero-thumb");
  const elActiveHeroName = document.getElementById("active-hero-name");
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
  const elFinaleOverlay = document.getElementById("finale-overlay");
  const elFinaleHeroArt = document.getElementById("finale-hero-art");
  const elFinaleHeroName = document.getElementById("finale-hero-name");
  const elFinaleRankBadge = document.getElementById("finale-rank-badge");
  const elFinaleTotalScore = document.getElementById("finale-total-score");
  const elFinaleBreakdown = document.getElementById("finale-breakdown");
  const btnFinaleHeroes = document.getElementById("btn-finale-heroes");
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
  let multiKillBonus = 0;
  let skillArmed = false;
  let history = [];
  let gameState = "playing";
  let paused = false;
  let hoverTile = null;
  let isDragging = false;
  let soraPreviewHalf = null;
  let actionCtx = null;
  let progressByHero = {}; // { [heroId]: { starsMap: {}, scoresMap: {} } }

  function getHeroProgress(hId = currentHero().id) {
    if (!progressByHero[hId]) {
      progressByHero[hId] = { starsMap: {}, scoresMap: {} };
    }
    return progressByHero[hId];
  }

  function getHeroTotals(hId) {
    const p = getHeroProgress(hId);
    const totalScore = Object.values(p.scoresMap).reduce((a, b) => a + b, 0);
    const totalStars = Object.values(p.starsMap).reduce((a, b) => a + b, 0);
    return { totalScore, totalStars };
  }

  // Animation & Rich VFX
  let time = 0;
  let lastTs = 0;
  let hitStopTimer = 0;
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

  // 4 Rich RPG World Biomes (3 stages each) with painted Nano Banana 3 backgrounds
  const BIOMES = [
    {
      name: "Emerald Sky",
      bgKey: "bg_meadow",
      bgSrc: "./assets/bg/bg_meadow.webp",
      tileKey: "tile_meadow",
      tileSrc: "./assets/tiles/tile_meadow.png",
      sky: ["#0284c7", "#38bdf8", "#7dd3fc", "#1d4ed8", "#1e3a8a"],
      tileA: "#74d152",
      tileA2: "#4ca635",
      tileB: "#5ec042",
      tileB2: "#3f912c",
      tileRim: "#2b5e1d",
      tileLip: "#3c8528",
      cliffL1: "#c49a62",
      cliffL2: "#9e7745",
      cliffR1: "#856235",
      cliffR2: "#634623",
      underRock: "#5c4223",
      underRockDark: "#3b2914",
      vineColor: "#4ade80",
      moteColor: "rgba(255, 250, 210, 0.85)",
      isNight: false,
      isVolcano: false
    },
    {
      name: "Sunset Ruins",
      bgKey: "bg_sunset",
      bgSrc: "./assets/bg/bg_sunset.webp",
      tileKey: "tile_sunset",
      tileSrc: "./assets/tiles/tile_sunset.png",
      sky: ["#7c2d12", "#ea580c", "#fb923c", "#f59e0b", "#451a03"],
      tileA: "#a3c04e",
      tileA2: "#738f2c",
      tileB: "#8eaa3f",
      tileB2: "#617a23",
      tileRim: "#465e1f",
      tileLip: "#587528",
      cliffL1: "#dfa56b",
      cliffL2: "#b87d45",
      cliffR1: "#966134",
      cliffR2: "#704521",
      underRock: "#663f1e",
      underRockDark: "#452912",
      vineColor: "#84cc16",
      moteColor: "rgba(254, 215, 170, 0.85)",
      isNight: false,
      isVolcano: false
    },
    {
      name: "Crystal Twilight",
      bgKey: "bg_twilight",
      bgSrc: "./assets/bg/bg_twilight.webp",
      tileKey: "tile_twilight",
      tileSrc: "./assets/tiles/tile_twilight.png",
      sky: ["#0f172a", "#312e81", "#4c1d95", "#1e1b4b", "#090d1f"],
      tileA: "#38d9c4",
      tileA2: "#169c8e",
      tileB: "#25c4b0",
      tileB2: "#128277",
      tileRim: "#0f4f4a",
      tileLip: "#0d736a",
      cliffL1: "#64748b",
      cliffL2: "#475569",
      cliffR1: "#3b4759",
      cliffR2: "#242e3d",
      underRock: "#1e293b",
      underRockDark: "#0f172a",
      vineColor: "#67e8f9",
      moteColor: "rgba(165, 243, 252, 0.9)",
      isNight: true,
      isVolcano: false
    },
    {
      name: "Slime Castle",
      bgKey: "bg_castle",
      bgSrc: "./assets/bg/bg_castle.webp",
      tileKey: "tile_castle",
      tileSrc: "./assets/tiles/tile_castle.png",
      sky: ["#1c0a0a", "#7f1d1d", "#991b1b", "#450a0a", "#140707"],
      tileA: "#7b8290",
      tileA2: "#525866",
      tileB: "#686f7d",
      tileB2: "#434957",
      tileRim: "#1f2430",
      tileLip: "#373e4d",
      cliffL1: "#57534e",
      cliffL2: "#3f3b37",
      cliffR1: "#332f2c",
      cliffR2: "#1c1917",
      underRock: "#262220",
      underRockDark: "#12100f",
      vineColor: "#fb923c",
      moteColor: "rgba(251, 146, 60, 0.92)",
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
      ...HEROES.map((h) => [h.id, h.sprite]),
      ...BIOMES.map((b) => [b.bgKey, b.bgSrc]),
      ...BIOMES.map((b) => [b.tileKey, b.tileSrc])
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
    return g.map((row) => row.map((c) => ({
      hp: c.hp,
      maxHp: c.maxHp,
      isBomb: !!c.isBomb,
      isSafe: !!c.isSafe,
      popAnim: 0,
      hitAnim: 0
    })));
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
    const tw = Math.min((cssW * 0.94) / gridSize, (cssH * 0.62) / (gridSize * ratio));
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
    const dy = y - view.originY + view.th * 0.16;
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
      skillUses,
      multiKillBonus
    });
  }

  function loadStage(idx) {
    stageIdx = Math.max(0, Math.min(window.STOMP_STAGES.length - 1, idx));
    const isGameplayVisible = elLogoScreen.classList.contains("hidden") && elTitleScreen.classList.contains("hidden");
    if (isGameplayVisible) {
      window.SFX.setBiome(Math.floor(stageIdx / 3));
      window.SFX.startBgm();
    }
    const st = currentStage();
    gridSize = st.grid.length;
    const safeSet = new Set((st.safeTiles || []).map(([sr, sc]) => `${sr},${sc}`));
    grid = st.grid.map((row, r) =>
      row.map((val, c) => {
        const isBomb = val === 4;
        const hp = isBomb ? 1 : val;
        return {
          hp,
          maxHp: hp,
          isBomb,
          isSafe: safeSet.has(`${r},${c}`),
          popAnim: hp > 0 ? 1 : 0,
          hitAnim: 0
        };
      })
    );
    heroPos = null;
    moves = 0;
    skillUses = currentHero().maxUses;
    multiKillBonus = 0;
    hitStopTimer = 0;
    actionCtx = null;
    skillArmed = false;
    isDragging = false;
    soraPreviewHalf = null;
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
    elFinaleOverlay.classList.add("hidden");
    elHalfPicker.classList.add("hidden");
    resizeCanvas();
    updateUI();
  }

  function buildHeroSelectScreen() {
    elSelectHeroGrid.innerHTML = "";
    HEROES.forEach((h, i) => {
      const { totalScore } = getHeroTotals(h.id);
      const card = document.createElement("button");
      card.className = "select-hero-card" + (i === heroIdx ? " active" : "");
      card.innerHTML = `
        <div class="select-hero-thumb" style="background-image:url('${h.sprite}')"></div>
        <span class="select-hero-name">${h.name}</span>
        <span class="select-hero-pts">${totalScore > 0 ? totalScore.toLocaleString() : "NEW"}</span>
      `;
      card.addEventListener("click", () => {
        window.SFX.click();
        heroIdx = i;
        buildHeroSelectScreen();
      });
      elSelectHeroGrid.appendChild(card);
    });

    const h = currentHero();
    const { totalScore, totalStars } = getHeroTotals(h.id);
    const maxStars = window.STOMP_STAGES.length * 3;
    const dmgVal = h.mode === "instant_all1" ? 1 : 2;
    elDetailHeroName.textContent = `${h.name} · ${h.role}`;
    elDetailHeroScore.textContent = `BEST: ${totalScore.toLocaleString()} pt · ★${totalStars}/${maxStars}`;
    elDetailSkillTitle.textContent = h.skillName;
    elDetailSkillTags.innerHTML = `
      <span class="tag-pill dmg">${dmgVal} DMG</span>
      <span class="tag-pill uses">x${h.maxUses}</span>
      <span class="tag-pill nopop">NO POP-UP</span>
    `;
    previewTimer = 0;
  }

  // Live 3x3 Isometric Skill Preview Renderer (Zero-Text Visual Skill Demo!)
  let previewTimer = 0;
  function renderSkillPreview(dt) {
    if (elTitleScreen.classList.contains("hidden")) return;
    previewTimer += dt;
    const w = 176;
    const h = 112;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (previewCanvas.width !== w * dpr || previewCanvas.height !== h * dpr) {
      previewCanvas.width = w * dpr;
      previewCanvas.height = h * dpr;
    }
    pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pCtx.clearRect(0, 0, w, h);

    // Sky backdrop
    const bgImg = images["bg_meadow"];
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      pCtx.drawImage(bgImg, 0, -24, w, w);
    } else {
      pCtx.fillStyle = "#2563eb";
      pCtx.fillRect(0, 0, w, h);
    }

    const hero = currentHero();
    const cycle = 2.5;
    const loopCount = Math.floor(previewTimer / cycle);
    const t = previewTimer % cycle;
    const isWindup = t >= 0.55 && t < 0.95;
    const isHit = t >= 0.95 && t < 1.85;
    const isWin = t >= 1.85;
    const hitProg = isHit ? (t - 0.95) / 0.9 : 0;

    // 3x3 Mini Isometric Geometry
    const tw = 44;
    const th = 23;
    const ox = w / 2;
    const oy = 32;
    const pt = (r, c) => ({ x: ox + (c - r) * (tw / 2), y: oy + (c + r) * (th / 2) });

    // Define demo setup per hero
    let heroTile = { r: 1, c: 1 };
    let targetTiles = [];
    let slimes = [];
    let dmgText = "-2";

    if (hero.mode === "instant_cross3") {
      heroTile = { r: 1, c: 1 };
      targetTiles = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          targetTiles.push({ r: 1 + dr, c: 1 + dc });
        }
      }
      slimes = targetTiles.map((p) => ({ ...p, frame: 1 })); // HP2 Helmets!
      dmgText = "-2";
    } else if (hero.mode === "target_line2") {
      heroTile = { r: 2, c: 0 };
      targetTiles = [{ r: 1, c: 1 }, { r: 0, c: 2 }];
      slimes = targetTiles.map((p) => ({ ...p, frame: 1 })); // HP2 Helmets!
      dmgText = "-2";
    } else if (hero.mode === "instant_random3") {
      heroTile = { r: 2, c: 1 };
      targetTiles = [{ r: 0, c: 0 }, { r: 0, c: 2 }, { r: 1, c: 1 }];
      slimes = targetTiles.map((p) => ({ ...p, frame: 1 }));
      dmgText = "-2";
    } else if (hero.mode === "instant_all1") {
      heroTile = { r: 1, c: 1 };
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        if (!(r === 1 && c === 1)) targetTiles.push({ r, c });
      }
      slimes = targetTiles.map((p) => ({ ...p, frame: 0 })); // HP1 Greens!
      dmgText = "-1";
    } else {
      // Sora: alternates TOP HALF and BOTTOM HALF each loop!
      heroTile = { r: 1, c: 1 };
      const topHalf = loopCount % 2 === 0;
      const rows = topHalf ? [0, 1] : [1, 2];
      for (const r of rows) for (let c = 0; c < 3; c++) {
        targetTiles.push({ r, c });
      }
      slimes = targetTiles.filter((p) => !(p.r === 1 && p.c === 1)).map((p) => ({ ...p, frame: 1 }));
      dmgText = "-2";
    }

    const targetSet = new Set(targetTiles.map((p) => `${p.r},${p.c}`));
    const shakeX = isHit && hitProg < 0.35 ? (Math.random() - 0.5) * 4 : 0;
    const shakeY = isHit && hitProg < 0.35 ? (Math.random() - 0.5) * 4 : 0;

    pCtx.save();
    pCtx.translate(shakeX, shakeY);

    // Draw 3x3 hand-painted tiles
    const tileImg = images["tile_meadow"];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const { x, y } = pt(r, c);
        if (tileImg && tileImg.complete && tileImg.naturalWidth > 0) {
          const dw = tw * 1.05;
          const dh = dw * (tileImg.naturalHeight / tileImg.naturalWidth);
          pCtx.drawImage(tileImg, x - dw / 2, y - th * 0.52, dw, dh);
        }
        if ((isWindup || isHit) && targetSet.has(`${r},${c}`)) {
          pCtx.beginPath();
          pCtx.moveTo(x, y - th / 2 + 1);
          pCtx.lineTo(x + tw / 2 - 1, y);
          pCtx.lineTo(x, y + th / 2 - 1);
          pCtx.lineTo(x - tw / 2 + 1, y);
          pCtx.closePath();
          pCtx.fillStyle = isHit ? "rgba(253, 224, 71, 0.55)" : "rgba(239, 68, 68, 0.42)";
          pCtx.fill();
          pCtx.strokeStyle = "#fde047";
          pCtx.lineWidth = 1.5;
          pCtx.stroke();
        }
      }
    }

    // Helper to draw sprite cell onto preview canvas
    const drawMini = (img, fIdx, cx, cy, sz, sx = 1, sy = 1) => {
      if (!img || !img.complete || img.naturalWidth === 0) return;
      const col = fIdx % 3;
      const row = Math.floor(fIdx / 3);
      pCtx.save();
      pCtx.translate(cx, cy);
      pCtx.scale(sx, sy);
      pCtx.drawImage(img, col * CELL_SPRITE, row * CELL_SPRITE, CELL_SPRITE, CELL_SPRITE, -sz / 2, -sz / 2, sz, sz);
      pCtx.restore();
    };

    // Draw slimes (alive before hit, squishing/vanishing on hit)
    const slimeImg = images["slimes"];
    for (const s of slimes) {
      if (isWin) continue;
      const pos = pt(s.r, s.c);
      if (!isHit) {
        const hop = Math.abs(Math.sin(previewTimer * 5 + s.r + s.c)) * 3;
        drawMini(slimeImg, s.frame, pos.x, pos.y - 8 - hop, 28);
      } else if (hitProg < 0.45) {
        pCtx.save();
        pCtx.globalAlpha = 1 - hitProg / 0.45;
        drawMini(slimeImg, s.frame + 3, pos.x, pos.y - 4, 28, 1.3, 0.5);
        pCtx.restore();
      }
    }

    // Draw Hero (with dash motion for Kage!)
    const heroImg = images[hero.id];
    let hPos = pt(heroTile.r, heroTile.c);
    if (hero.mode === "target_line2" && (isHit || isWin)) {
      const dest = pt(0, 2);
      const p = isWin ? 1 : Math.min(1, hitProg * 2.5);
      hPos = { x: hPos.x + (dest.x - hPos.x) * p, y: hPos.y + (dest.y - hPos.y) * p };
    }
    const hPose = isWin ? 4 : isHit ? 3 : isWindup ? 2 : 0;
    const hBob = hPose === 0 ? Math.abs(Math.sin(previewTimer * 5)) * 4 : 0;
    drawMini(heroImg, hPose, hPos.x, hPos.y - 12 - hBob, 38);

    // Custom Skill VFX on mini-board!
    if (isHit && hitProg < 0.75) {
      const a = 1 - hitProg / 0.75;
      pCtx.save();
      pCtx.globalAlpha = a;
      if (hero.mode === "instant_cross3") {
        pCtx.strokeStyle = "#fde047";
        pCtx.lineWidth = 4;
        pCtx.beginPath();
        pCtx.ellipse(hPos.x, hPos.y, 12 + hitProg * 42, 6 + hitProg * 22, 0, 0, Math.PI * 2);
        pCtx.stroke();
      } else if (hero.mode === "target_line2") {
        const s0 = pt(2, 0), s1 = pt(0, 2);
        pCtx.strokeStyle = "#ef4444";
        pCtx.lineWidth = 6 * a + 2;
        pCtx.lineCap = "round";
        pCtx.beginPath();
        pCtx.moveTo(s0.x, s0.y - 8);
        pCtx.lineTo(s1.x, s1.y - 8);
        pCtx.stroke();
      } else if (hero.mode === "instant_random3") {
        for (const s of slimes) {
          const sp = pt(s.r, s.c);
          pCtx.strokeStyle = "#fde047";
          pCtx.lineWidth = 4;
          pCtx.beginPath();
          pCtx.moveTo(sp.x + 26 * (1 - hitProg), sp.y - 48 * (1 - hitProg));
          pCtx.lineTo(sp.x, sp.y - 4);
          pCtx.stroke();
        }
      } else if (hero.mode === "instant_all1" || hero.mode === "pick_half2") {
        const col = hero.mode === "instant_all1" ? "#f97316" : "#38bdf8";
        for (const tTile of targetTiles) {
          const tp = pt(tTile.r, tTile.c);
          pCtx.fillStyle = col;
          pCtx.fillRect(tp.x - 6, tp.y - 65, 12, 65);
        }
      }

      // Floating damage number
      pCtx.font = '900 13px "Trebuchet MS", sans-serif';
      pCtx.textAlign = "center";
      pCtx.lineWidth = 3;
      pCtx.strokeStyle = "#2b160a";
      pCtx.fillStyle = "#fde047";
      const labelPos = pt(slimes[0].r, slimes[0].c);
      pCtx.strokeText(dmgText, labelPos.x, labelPos.y - 16 - hitProg * 14);
      pCtx.fillText(dmgText, labelPos.x, labelPos.y - 16 - hitProg * 14);
      pCtx.restore();
    }

    // Sora half-mode label badge
    if (hero.mode === "pick_half2") {
      pCtx.fillStyle = "rgba(15, 23, 42, 0.72)";
      pCtx.fillRect(4, 4, 72, 16);
      pCtx.font = '900 9px "Trebuchet MS", sans-serif';
      pCtx.fillStyle = "#fde047";
      pCtx.textAlign = "left";
      pCtx.fillText(loopCount % 2 === 0 ? "▲ TOP HALF" : "▼ BOT HALF", 8, 15);
    }

    pCtx.restore();
  }

  function openHeroSelect() {
    if (gameState === "animating") return;
    window.SFX.click();
    window.SFX.setMode("select");
    window.SFX.startBgm();
    buildHeroSelectScreen();
    elTitleScreen.classList.remove("hidden");
  }

  function buildStageGrid() {
    elStageGrid.innerHTML = "";
    const { starsMap } = getHeroProgress();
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
    const { totalScore } = getHeroTotals(h.id);
    elTotalScoreVal.textContent = totalScore.toLocaleString();

    elActiveHeroThumb.style.backgroundImage = `url('${h.sprite}')`;
    elActiveHeroName.textContent = h.name;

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
      elStatusBadge.textContent = "STOMP: 1 DMG · POP-UP!";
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

  function addFloatText(x, y, text, color = "#fff", big = false) {
    floatTexts.push({ x, y, text, color, life: big ? 1.05 : 0.85, maxLife: big ? 1.05 : 0.85, big });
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

  function beginActionEffect() {
    actionCtx = { kills: 0, kingKilled: false, bombQueue: [], bombsExploded: 0 };
  }

  function finishActionEffect(centerPos) {
    if (!actionCtx) return;
    while (actionCtx.bombQueue.length > 0) {
      const { r: br, c: bc } = actionCtx.bombQueue.shift();
      actionCtx.bombsExploded++;
      if (window.SFX.bombExplode) window.SFX.bombExplode();
      const bPos = tileCenter(br, bc);
      triggerShake(12, 0.3);
      triggerFlash("#fed7aa", 0.42);
      shockwaves.push({
        x: bPos.x,
        y: bPos.y,
        r: view.tw * 0.16,
        maxR: view.tw * 1.9,
        color: "#fb923c",
        life: 0.44,
        maxLife: 0.44
      });
      spawnParticles(bPos.x, bPos.y - 10, "#fb923c", 22, 220);
      spawnParticles(bPos.x, bPos.y - 10, "#fde047", 14, 170);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = br + dr;
          const nc = bc + dc;
          if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize && grid[nr][nc].hp > 0) {
            applyDamageToTile(nr, nc, 1, false);
          }
        }
      }
    }

    if (actionCtx.kills >= 2 || actionCtx.bombsExploded > 0 || actionCtx.kingKilled) {
      hitStopTimer = 0.045;
    }

    if (actionCtx.kills >= 2) {
      multiKillBonus += (actionCtx.kills - 1) * 100;
    }

    let callout = null;
    let calloutColor = "#fde047";
    if (actionCtx.bombsExploded >= 2) {
      callout = "CHAIN BOOM!";
      calloutColor = "#fb923c";
    } else if (actionCtx.kills >= 4) {
      callout = "MEGA STOMP!";
      calloutColor = "#fde047";
    } else if (actionCtx.kills === 3) {
      callout = "TRIPLE!";
      calloutColor = "#38bdf8";
    } else if (actionCtx.kills === 2) {
      callout = "DOUBLE!";
      calloutColor = "#4ade80";
    } else if (actionCtx.bombsExploded === 1) {
      callout = "BOOM!";
      calloutColor = "#fb923c";
    }

    if (callout && centerPos) {
      addFloatText(centerPos.x, centerPos.y - view.th * 1.05, callout, calloutColor, true);
    }

    actionCtx = null;
  }

  function applyDamageToTile(r, c, dmg, allowPopUp) {
    const cell = grid[r][c];
    const pos = tileCenter(r, c);
    if (cell.hp > 0) {
      const prevMax = cell.maxHp;
      const wasBomb = cell.isBomb;
      cell.hp = Math.max(0, cell.hp - dmg);
      cell.hitAnim = 1;
      addFloatText(pos.x, pos.y - view.th * 0.65, `-${dmg}`, dmg >= 2 ? "#fde047" : "#fff");
      if (cell.hp === 0) {
        cell.isBomb = false;
        dyingSlimes.push({ r, c, maxHp: prevMax, isBomb: wasBomb, life: 0.3, maxLife: 0.3 });
        spawnParticles(
          pos.x,
          pos.y - 10,
          wasBomb ? "#fb923c" : prevMax === 3 ? "#ef4444" : prevMax === 2 ? "#38bdf8" : "#4ade80",
          16,
          175
        );
        const killIdx = actionCtx ? actionCtx.kills++ : 0;
        if (actionCtx && prevMax === 3) actionCtx.kingKilled = true;
        window.SFX.defeatSlime(killIdx);
        if (wasBomb && actionCtx) {
          actionCtx.bombQueue.push({ r, c });
        }
      } else {
        spawnParticles(pos.x, pos.y - 10, "#fde047", 9, 130);
      }
    } else if (allowPopUp && !cell.isSafe) {
      cell.hp = 1;
      cell.maxHp = 1;
      cell.isBomb = false;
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
      window.SFX.victory(stageIdx === window.STOMP_STAGES.length - 1);
      const stars = moves <= st.par ? 3 : moves <= st.par + 2 ? 2 : moves <= st.par + 5 ? 1 : 0;
      const basePts = 1000;
      const remainingMoves = Math.max(0, st.maxMoves - moves);
      const turnBonus = remainingMoves * 300;
      const parBonus = moves <= st.par ? 500 : 0;
      const unusedSkillBonus = Math.round((skillUses / currentHero().maxUses) * 800);
      const noSkillClear = skillUses === currentHero().maxUses;
      const pureClearBonus = noSkillClear ? 1500 : 0;
      const stageScore = basePts + turnBonus + parBonus + unusedSkillBonus + pureClearBonus + multiKillBonus;

      const heroProg = getHeroProgress();
      const isNewBest = !heroProg.scoresMap[st.id] || stageScore > heroProg.scoresMap[st.id];
      if (!heroProg.starsMap[st.id] || stars > heroProg.starsMap[st.id]) {
        heroProg.starsMap[st.id] = stars;
      }
      if (isNewBest) {
        heroProg.scoresMap[st.id] = stageScore;
      }
      window.YTWrapper.saveProgress(SAVE_KEY, { progressByHero });
      // Send combined 5-hero total score to YouTube Playables global leaderboard
      const combinedTotal = HEROES.reduce((sum, h) => sum + getHeroTotals(h.id).totalScore, 0);
      window.YTWrapper.sendScore(combinedTotal);

      // Victory confetti
      spawnParticles(view.w * 0.3, view.h * 0.3, "#fde047", 18, 190);
      spawnParticles(view.w * 0.7, view.h * 0.3, "#38bdf8", 18, 190);

      setTimeout(() => {
        if (gameState !== "victory") return;
        const isFinalStage = stageIdx === window.STOMP_STAGES.length - 1;
        elResultStars.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
        elResultTitle.textContent = isFinalStage ? "ALL STAGES CLEAR!" : "STAGE CLEAR!";
        elResultDesc.textContent = `Cleared in ${moves} move${moves === 1 ? "" : "s"} (★3 Par: ${st.par})`;
        elResultScoreVal.innerHTML = `${stageScore.toLocaleString()}${isNewBest ? '<span class="new-best-tag">NEW BEST</span>' : ""}`;
        elScoreBreakdown.innerHTML = `
          <div class="score-line"><span>Stage Clear Base</span><span>+${basePts.toLocaleString()}</span></div>
          <div class="score-line"><span>Moves Saved (${remainingMoves} left)</span><span>+${turnBonus.toLocaleString()}</span></div>
          ${parBonus > 0 ? `<div class="score-line"><span>★3 Par Bonus</span><span>+${parBonus.toLocaleString()}</span></div>` : ""}
          <div class="score-line"><span>Unused Skill Bonus (x${skillUses})</span><span>+${unusedSkillBonus.toLocaleString()}</span></div>
          ${multiKillBonus > 0 ? `<div class="score-line"><span>Multi-Kill Bonus</span><span>+${multiKillBonus.toLocaleString()}</span></div>` : ""}
          ${noSkillClear ? `<div class="score-line bonus-x2"><span>NO-SKILL CLEAR BONUS</span><span>+${pureClearBonus.toLocaleString()}</span></div>` : ""}
        `;
        elScoreBox.classList.remove("hidden");
        btnNextModal.textContent = isFinalStage ? "Final Result ▶" : "Next Stage ▶";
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
        beginActionEffect();
        for (const tile of affected) {
          applyDamageToTile(tile.r, tile.c, atk, !isFirstDrop);
        }
        finishActionEffect(endPos);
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
        beginActionEffect();
        for (const t of lineTiles) {
          const p = tileCenter(t.r, t.c);
          spawnParticles(p.x, p.y - 12, "#f87171", 12, 160);
          applyDamageToTile(t.r, t.c, 2, false);
        }
        finishActionEffect(endPos);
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
      // Popo: Golden 360° Spin Slash — 3x3 area for 2 DMG!
      runSkillAnimation(h.mode, () => {
        const pos = tileCenter(heroPos.r, heroPos.c);
        triggerShake(10, 0.28);
        triggerFlash("#fef08a", 0.4);
        shockwaves.push({ x: pos.x, y: pos.y, r: 10, maxR: view.tw * 1.85, color: "#fde047", life: 0.42, maxLife: 0.42 });
        shockwaves.push({ x: pos.x, y: pos.y, r: 4, maxR: view.tw * 1.35, color: "#ffffff", life: 0.32, maxLife: 0.32 });
        const tiles = [];
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = heroPos.r + dr;
            const nc = heroPos.c + dc;
            if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize) {
              tiles.push({ r: nr, c: nc });
            }
          }
        }
        beginActionEffect();
        for (const t of tiles) {
          const tp = tileCenter(t.r, t.c);
          slashBlades.push({
            x1: pos.x, y1: pos.y - 16,
            x2: tp.x, y2: tp.y - 16,
            color: "#fde047", glow: "#f97316",
            life: 0.38, maxLife: 0.38
          });
          applyDamageToTile(t.r, t.c, 2, false);
        }
        finishActionEffect(pos);
      });
    } else if (h.mode === "instant_random3") {
      // Luna: Magic Circle + Deterministic Top-3 HP Shooting Star Meteors!
      const pos = heroPos ? tileCenter(heroPos.r, heroPos.c) : { x: view.w / 2, y: view.h * 0.42 };
      magicCircle = { x: pos.x, y: pos.y, r: view.tw * 0.72, color: "#c084fc", life: 0.65, maxLife: 0.65 };

      runSkillAnimation(h.mode, () => {
        const foes = [];
        for (let r = 0; r < gridSize; r++) {
          for (let c = 0; c < gridSize; c++) {
            if (grid[r][c].hp > 0) foes.push({ r, c, hp: grid[r][c].hp });
          }
        }
        foes.sort((a, b) => (b.hp - a.hp) || (a.r - b.r) || (a.c - b.c));
        const picked = foes.slice(0, 3);
        triggerShake(8, 0.25);
        triggerFlash("#e9d5ff", 0.35);
        beginActionEffect();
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
        finishActionEffect(pos);
      });
    } else if (h.mode === "instant_all1") {
      // Don: Massive Earthquake + Magma Pillars on all enemy tiles!
      runSkillAnimation(h.mode, () => {
        triggerShake(14, 0.42);
        triggerFlash("#fed7aa", 0.45);
        const center = tileCenter((gridSize - 1) / 2, (gridSize - 1) / 2);
        shockwaves.push({ x: center.x, y: center.y, r: 16, maxR: view.tw * gridSize * 0.65, color: "#f97316", life: 0.48, maxLife: 0.48 });
        beginActionEffect();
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
        finishActionEffect(center);
      });
    } else if (h.mode === "pick_half2") {
      // Sora: Radiant Heavenly Sky Beams descending onto chosen half!
      runSkillAnimation(h.mode, () => {
        triggerShake(10, 0.34);
        triggerFlash("#e0f2fe", 0.5);
        const startRow = halfChoice === "top" ? 0 : Math.floor(gridSize / 2);
        const endRow = halfChoice === "top" ? Math.ceil(gridSize / 2) : gridSize;
        beginActionEffect();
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
        const midRow = (startRow + endRow - 1) / 2;
        finishActionEffect(tileCenter(midRow, (gridSize - 1) / 2));
      });
    }
  }

  // Input Handlers (Press-and-drag aim preview; release on tile to execute, drag off to cancel)
  canvas.addEventListener("pointermove", (e) => {
    if (gameState !== "playing" || paused) return;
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
    isDragging = true;
    hoverTile = screenToTile(e.clientX, e.clientY);
    updateUI();
  });

  window.addEventListener("pointerup", (e) => {
    if (!isDragging) return;
    isDragging = false;
    if (gameState !== "playing" || paused) {
      hoverTile = null;
      return;
    }
    const tile = screenToTile(e.clientX, e.clientY);
    hoverTile = null;
    if (!tile) {
      updateUI();
      return;
    }
    if (skillArmed) {
      executeDashSlash(tile.r, tile.c);
    } else {
      executeJumpStomp(tile.r, tile.c);
    }
  });

  window.addEventListener("pointercancel", () => {
    if (!isDragging) return;
    isDragging = false;
    hoverTile = null;
    updateUI();
  });

  btnSkill.addEventListener("click", () => {
    const h = currentHero();
    if (gameState !== "playing" || skillUses <= 0 || !heroPos) return;
    window.SFX.click();

    if (h.mode === "target_line2") {
      skillArmed = !skillArmed;
      updateUI();
    } else if (h.mode === "pick_half2") {
      soraPreviewHalf = null;
      elHalfPicker.classList.remove("hidden");
    } else {
      triggerInstantSkill();
    }
  });

  btnHalfTop.addEventListener("pointerenter", () => { soraPreviewHalf = "top"; });
  btnHalfTop.addEventListener("focus", () => { soraPreviewHalf = "top"; });
  btnHalfTop.addEventListener("pointerleave", () => { if (soraPreviewHalf === "top") soraPreviewHalf = null; });
  btnHalfTop.addEventListener("blur", () => { if (soraPreviewHalf === "top") soraPreviewHalf = null; });

  btnHalfBottom.addEventListener("pointerenter", () => { soraPreviewHalf = "bottom"; });
  btnHalfBottom.addEventListener("focus", () => { soraPreviewHalf = "bottom"; });
  btnHalfBottom.addEventListener("pointerleave", () => { if (soraPreviewHalf === "bottom") soraPreviewHalf = null; });
  btnHalfBottom.addEventListener("blur", () => { if (soraPreviewHalf === "bottom") soraPreviewHalf = null; });

  btnHalfTop.addEventListener("click", () => {
    soraPreviewHalf = null;
    elHalfPicker.classList.add("hidden");
    triggerInstantSkill("top");
  });
  btnHalfBottom.addEventListener("click", () => {
    soraPreviewHalf = null;
    elHalfPicker.classList.add("hidden");
    triggerInstantSkill("bottom");
  });
  btnHalfCancel.addEventListener("click", () => {
    window.SFX.click();
    soraPreviewHalf = null;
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
    multiKillBonus = prev.multiKillBonus || 0;
    skillArmed = false;
    isDragging = false;
    soraPreviewHalf = null;
    elHalfPicker.classList.add("hidden");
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

  function syncTitleBgmBtn() {
    const running = window.SFX.enabled && window.SFX.isRunning();
    btnTitleBgm.classList.toggle("playing", running);
    elTitleBgmLabel.textContent = running ? "MUSIC ON" : "PLAY MUSIC";
  }

  // Unlock & start Title Overture on first tap anywhere on the logo screen (or music button)
  elLogoScreen.addEventListener("pointerdown", (e) => {
    if (e.target === btnTapStart || btnTapStart.contains(e.target)) return;
    window.SFX.setMode("title");
    window.SFX.startBgm();
    setTimeout(syncTitleBgmBtn, 80);
  });

  btnTitleBgm.addEventListener("click", (e) => {
    e.stopPropagation();
    if (window.SFX.isRunning() && window.SFX.enabled) {
      window.SFX.setEnabled(false);
      syncMuteIcon(false);
    } else {
      window.SFX.setEnabled(true);
      syncMuteIcon(true);
      window.SFX.setMode("title");
      window.SFX.startBgm();
      window.SFX.click();
    }
    setTimeout(syncTitleBgmBtn, 80);
  });

  btnTapStart.addEventListener("click", () => {
    window.SFX.setMode("select");
    window.SFX.startChime();
    window.SFX.startBgm();
    elLogoScreen.classList.add("hidden");
    buildHeroSelectScreen();
    elTitleScreen.classList.remove("hidden");
  });

  btnStartGame.addEventListener("click", () => {
    window.SFX.startChime();
    elTitleScreen.classList.add("hidden");
    loadStage(stageIdx);
  });

  btnHeroMenu.addEventListener("click", openHeroSelect);
  elActiveHeroChip.addEventListener("click", openHeroSelect);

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
  function showGrandFinaleResult() {
    const h = currentHero();
    const { totalScore, totalStars } = getHeroTotals(h.id);
    const maxStars = window.STOMP_STAGES.length * 3;
    const clearedCount = Object.keys(getHeroProgress(h.id).scoresMap).length;
    const rank = totalStars >= maxStars - 3 ? "S" : totalStars >= Math.floor(maxStars * 0.67) ? "A" : totalStars >= Math.floor(maxStars * 0.4) ? "B" : "C";

    elFinaleHeroArt.style.backgroundImage = `url('${h.sprite}')`;
    elFinaleHeroName.textContent = `${h.name} · ${h.role}`;
    elFinaleRankBadge.textContent = `RANK ${rank}`;
    elFinaleTotalScore.textContent = totalScore.toLocaleString();
    elFinaleBreakdown.innerHTML = `
      <div class="score-line"><span>Stages Cleared</span><span>${clearedCount} / ${window.STOMP_STAGES.length}</span></div>
      <div class="score-line"><span>Total Stars</span><span>★ ${totalStars} / ${maxStars}</span></div>
      <div class="score-line"><span>Hero Rank</span><span>${rank}</span></div>
    `;
    elResultOverlay.classList.add("hidden");
    elFinaleOverlay.classList.remove("hidden");
  }

  btnNextModal.addEventListener("click", () => {
    window.SFX.click();
    if (stageIdx + 1 >= window.STOMP_STAGES.length) {
      showGrandFinaleResult();
    } else {
      loadStage(stageIdx + 1);
    }
  });

  btnFinaleHeroes.addEventListener("click", () => {
    window.SFX.startChime();
    elFinaleOverlay.classList.add("hidden");
    stageIdx = 0;
    window.SFX.setMode("select");
    window.SFX.startBgm();
    buildHeroSelectScreen();
    elTitleScreen.classList.remove("hidden");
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

  function drawIsoTile(r, c, isHeroHere, isPreview, previewIsSkill, isSoraPreview = false) {
    const b = currentBiome();
    const { x, y } = tileCenter(r, c);
    const hw = view.tw / 2;
    const hh = view.th / 2;
    const isAlt = (r + c) % 2 === 0;
    const tileImg = images[b.tileKey];

    if (tileImg && tileImg.complete && tileImg.naturalWidth > 0) {
      // Hand-painted isometric terrain cube sprite!
      const dw = view.tw * 1.04;
      const dh = dw * (tileImg.naturalHeight / tileImg.naturalWidth);
      ctx.drawImage(tileImg, x - dw / 2, y - hh * 1.04, dw, dh);

      // Subtle checkerboard shade on alternating top diamonds for crisp puzzle readability
      if (!isAlt) {
        ctx.beginPath();
        ctx.moveTo(x, y - hh + 1);
        ctx.lineTo(x + hw - 1, y);
        ctx.lineTo(x, y + hh - 1);
        ctx.lineTo(x - hw + 1, y);
        ctx.closePath();
        ctx.fillStyle = "rgba(0, 0, 0, 0.08)";
        ctx.fill();
      }
    } else {
      // Fallback polygon while sprite loads
      ctx.beginPath();
      ctx.moveTo(x, y - hh);
      ctx.lineTo(x + hw, y);
      ctx.lineTo(x, y + hh);
      ctx.lineTo(x - hw, y);
      ctx.closePath();
      ctx.fillStyle = isAlt ? b.tileA : b.tileB;
      ctx.fill();
    }

    // Crystal Safe Tile rune inlay (NEVER pops up slimes!)
    if (grid[r][c].isSafe) {
      const shimmer = 0.55 + Math.sin(time * 3.4 + r * 1.3 + c * 0.9) * 0.25;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, y - hh * 0.68);
      ctx.lineTo(x + hw * 0.68, y);
      ctx.lineTo(x, y + hh * 0.68);
      ctx.lineTo(x - hw * 0.68, y);
      ctx.closePath();
      ctx.fillStyle = `rgba(56, 189, 248, ${0.28 + shimmer * 0.16})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.65 + shimmer * 0.3})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Inner crystal diamond sparkle
      ctx.beginPath();
      ctx.moveTo(x, y - hh * 0.34);
      ctx.lineTo(x + hw * 0.28, y);
      ctx.lineTo(x, y + hh * 0.34);
      ctx.lineTo(x - hw * 0.28, y);
      ctx.closePath();
      ctx.fillStyle = `rgba(224, 242, 254, ${0.42 + shimmer * 0.3})`;
      ctx.fill();
      ctx.restore();
    }

    // Active Hero golden tile rim
    if (isHeroHere) {
      ctx.beginPath();
      ctx.moveTo(x, y - hh + 2);
      ctx.lineTo(x + hw - 2, y);
      ctx.lineTo(x, y + hh - 2);
      ctx.lineTo(x - hw + 2, y);
      ctx.closePath();
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.8;
      ctx.stroke();
    }

    // Sora half-board live preview highlight (cyan-gold)
    if (isSoraPreview) {
      ctx.beginPath();
      ctx.moveTo(x, y - hh + 2);
      ctx.lineTo(x + hw - 2, y);
      ctx.lineTo(x, y + hh - 2);
      ctx.lineTo(x - hw + 2, y);
      ctx.closePath();
      ctx.fillStyle = "rgba(56, 189, 248, 0.48)";
      ctx.fill();
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    // Hover / target preview highlight
    if (isPreview) {
      const isFirstDrop = !heroPos;
      const isSafeEmpty = !isFirstDrop && !previewIsSkill && grid[r][c].hp === 0 && grid[r][c].isSafe;
      const willPop = !isFirstDrop && !previewIsSkill && grid[r][c].hp === 0 && !grid[r][c].isSafe;
      ctx.beginPath();
      ctx.moveTo(x, y - hh + 2);
      ctx.lineTo(x + hw - 2, y);
      ctx.lineTo(x, y + hh - 2);
      ctx.lineTo(x - hw + 2, y);
      ctx.closePath();
      ctx.fillStyle = previewIsSkill
        ? "rgba(239, 68, 68, 0.44)"
        : isFirstDrop || isSafeEmpty
        ? "rgba(56, 189, 248, 0.42)"
        : willPop
        ? "rgba(74, 222, 128, 0.34)"
        : "rgba(251, 191, 36, 0.44)";
      ctx.fill();
      ctx.strokeStyle = previewIsSkill
        ? "#fca5a5"
        : isFirstDrop || isSafeEmpty
        ? "#e0f2fe"
        : willPop
        ? "#86efac"
        : "#fde047";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Cool cyan shield glint on Crystal Safe empty tiles during Move 2+ preview
      if (isSafeEmpty) {
        ctx.save();
        const sg = view.tw * 0.13;
        ctx.strokeStyle = "#e0f2fe";
        ctx.fillStyle = "rgba(56, 189, 248, 0.72)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y - sg * 1.15);
        ctx.lineTo(x + sg * 0.9, y - sg * 0.45);
        ctx.lineTo(x + sg * 0.65, y + sg * 0.55);
        ctx.lineTo(x, y + sg * 1.05);
        ctx.lineTo(x - sg * 0.65, y + sg * 0.55);
        ctx.lineTo(x - sg * 0.9, y - sg * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Zero-text translucent green ghost slime silhouette with "+" on willPop tiles
      if (willPop) {
        ctx.save();
        ctx.globalAlpha = 0.88;
        const gx = x;
        const gy = y - view.th * 0.14;
        const gr = view.tw * 0.17;
        ctx.beginPath();
        ctx.arc(gx, gy, gr, Math.PI, 0);
        ctx.quadraticCurveTo(gx + gr, gy + gr * 0.65, gx, gy + gr * 0.65);
        ctx.quadraticCurveTo(gx - gr, gy + gr * 0.65, gx - gr, gy);
        ctx.closePath();
        ctx.fillStyle = "rgba(74, 222, 128, 0.58)";
        ctx.fill();
        ctx.strokeStyle = "#dcfce7";
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        const pSz = gr * 0.44;
        ctx.beginPath();
        ctx.moveTo(gx - pSz, gy + gr * 0.05);
        ctx.lineTo(gx + pSz, gy + gr * 0.05);
        ctx.moveTo(gx, gy + gr * 0.05 - pSz);
        ctx.lineTo(gx, gy + gr * 0.05 + pSz);
        ctx.stroke();
        ctx.restore();
      }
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
    const bgImg = images[b.bgKey];

    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      // Painterly Nano Banana 3 background with subtle living breath zoom
      const zoom = 1.03 + Math.sin(time * 0.35) * 0.012;
      const scale = Math.max(view.w / bgImg.naturalWidth, view.h / bgImg.naturalHeight) * zoom;
      const dw = bgImg.naturalWidth * scale;
      const dh = bgImg.naturalHeight * scale;
      const dx = (view.w - dw) / 2;
      const dy = (view.h - dh) / 2;
      ctx.drawImage(bgImg, dx, dy, dw, dh);

      // Subtle atmospheric vignette so the playable island pops forward cleanly
      const vig = ctx.createRadialGradient(view.w * 0.5, view.h * 0.48, view.w * 0.18, view.w * 0.5, view.h * 0.5, view.w * 0.78);
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, "rgba(10, 15, 30, 0.32)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, view.w, view.h);
    } else {
      // Fallback gradient while image loads
      const sky = ctx.createLinearGradient(0, 0, 0, view.h);
      sky.addColorStop(0, b.sky[0]);
      sky.addColorStop(0.5, b.sky[2]);
      sky.addColorStop(1, b.sky[4]);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, view.w, view.h);
    }

    // Ambient floating motes (sunlit pollen / fireflies / volcanic embers)
    ctx.save();
    ctx.fillStyle = b.moteColor;
    for (const m of ambientMotes) {
      const my = ((m.y - time * m.spdY) % 1 + 1) % 1;
      const mx = m.x + Math.sin(time * 1.6 + m.phase) * 0.025;
      ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(time * 2.5 + m.phase));
      ctx.beginPath();
      ctx.arc(mx * view.w, my * view.h, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Soft floating-island drop shadow below the board
    const mid = tileCenter((gridSize - 1) / 2, (gridSize - 1) / 2);
    ctx.beginPath();
    ctx.ellipse(mid.x, mid.y + view.blockH + view.th * (gridSize * 0.58), view.tw * gridSize * 0.44, view.th * gridSize * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(10, 15, 30, 0.34)";
    ctx.fill();
  }

  function update(dt) {
    if (paused) return;
    if (hitStopTimer > 0) {
      hitStopTimer = Math.max(0, hitStopTimer - dt);
      return;
    }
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

    // Hover preview set & Sora half-board preview set
    const previewSet = new Set();
    const soraPreviewSet = new Set();
    let previewIsSkill = false;
    if (gameState === "playing" && !elHalfPicker.classList.contains("hidden") && soraPreviewHalf) {
      const startRow = soraPreviewHalf === "top" ? 0 : Math.floor(gridSize / 2);
      const endRow = soraPreviewHalf === "top" ? Math.ceil(gridSize / 2) : gridSize;
      for (let r = startRow; r < endRow; r++) {
        for (let c = 0; c < gridSize; c++) {
          soraPreviewSet.add(`${r},${c}`);
        }
      }
    }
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

    // 1. Draw Isometric Tiles (back-to-front)
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const isHeroHere = heroPos && heroPos.r === r && heroPos.c === c;
        const key = `${r},${c}`;
        drawIsoTile(r, c, isHeroHere, previewSet.has(key), previewIsSkill, soraPreviewSet.has(key));
      }
    }

    // 1b. Draw Bottom-Right Floating Launch Islet (hand-painted biome tile block!)
    {
      const b = currentBiome();
      const islet = getStartIsletPos();
      const bobY = Math.sin(time * 2.4) * 3.5;
      const ix = islet.x;
      const iy = islet.y + bobY;
      const hw = view.tw * 0.42;
      const hh = view.th * 0.42;
      const tileImg = images[b.tileKey];

      // Soft shadow beneath floating launch islet
      ctx.beginPath();
      ctx.ellipse(ix, islet.y + view.th * 1.15, hw * 0.95, hh * 0.55, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
      ctx.fill();

      if (tileImg && tileImg.complete && tileImg.naturalWidth > 0) {
        const dw = view.tw * 0.86;
        const dh = dw * (tileImg.naturalHeight / tileImg.naturalWidth);
        ctx.drawImage(tileImg, ix - dw / 2, iy - hh * 1.04, dw, dh);
      }

      // Subtle glowing launch ring on top of launch islet
      ctx.beginPath();
      ctx.ellipse(ix, iy, hw * 0.48, hh * 0.46, 0, 0, Math.PI * 2);
      ctx.strokeStyle = !heroPos ? "rgba(253, 224, 71, 0.9)" : "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 2;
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
    const slimeSize = gridSize >= 5 ? view.tw * 0.64 : view.tw * 0.72;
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

          if (cell.isBomb) {
            // Subtle pulsing crimson-orange warning ring on tile
            const warnPulse = 0.5 + 0.5 * Math.sin(time * 7 + r + c);
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(pos.x, pos.y + 1, view.tw * (0.31 + warnPulse * 0.05), view.th * (0.31 + warnPulse * 0.05), 0, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(251, 146, 60, ${0.5 + warnPulse * 0.4})`;
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.restore();

            // Fiery Bomb Slime procedural chibi body + sparking fuse!
            const bx = pos.x;
            const by = pos.y - slimeSize * 0.16 - hopH;
            const br = slimeSize * 0.33;
            ctx.save();
            ctx.translate(bx, by);
            ctx.scale((popScale / hitSquash) * squashX, (popScale * hitSquash) * squashY);

            // Fuse cord
            ctx.strokeStyle = "#fde68a";
            ctx.lineWidth = 3;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(0, -br * 0.88);
            ctx.quadraticCurveTo(br * 0.32, -br * 1.38, br * 0.58, -br * 1.18);
            ctx.stroke();

            // Animated sparking flame tip
            const sparkR = br * (0.26 + 0.1 * Math.sin(time * 24 + r * 3 + c));
            ctx.fillStyle = "#f97316";
            ctx.beginPath();
            ctx.arc(br * 0.6, -br * 1.18, sparkR, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#fef08a";
            ctx.beginPath();
            ctx.arc(br * 0.6, -br * 1.18, sparkR * 0.52, 0, Math.PI * 2);
            ctx.fill();

            // Bomb cap
            ctx.fillStyle = "#475569";
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 2;
            ctx.fillRect(-br * 0.24, -br * 0.96, br * 0.48, br * 0.22);
            ctx.strokeRect(-br * 0.24, -br * 0.96, br * 0.48, br * 0.22);

            // Glowing crimson-orange slime dome
            const bGrad = ctx.createRadialGradient(-br * 0.28, -br * 0.35, br * 0.12, 0, 0, br * 1.1);
            bGrad.addColorStop(0, "#fb923c");
            bGrad.addColorStop(0.55, "#dc2626");
            bGrad.addColorStop(1, "#7f1d1d");
            ctx.beginPath();
            ctx.arc(0, 0, br, Math.PI, 0);
            ctx.quadraticCurveTo(br, br * 0.66, 0, br * 0.66);
            ctx.quadraticCurveTo(-br, br * 0.66, -br, 0);
            ctx.closePath();
            ctx.fillStyle = bGrad;
            ctx.fill();
            ctx.strokeStyle = "#2b0a0a";
            ctx.lineWidth = 2.4;
            ctx.stroke();

            // Gloss highlight
            ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
            ctx.beginPath();
            ctx.ellipse(-br * 0.35, -br * 0.32, br * 0.2, br * 0.11, -0.5, 0, Math.PI * 2);
            ctx.fill();

            // Fierce cute glowing eyes
            ctx.fillStyle = "#fef08a";
            ctx.beginPath();
            ctx.arc(-br * 0.3, br * 0.04, br * 0.14, 0, Math.PI * 2);
            ctx.arc(br * 0.3, br * 0.04, br * 0.14, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#1e1b4b";
            ctx.beginPath();
            ctx.arc(-br * 0.28, br * 0.06, br * 0.07, 0, Math.PI * 2);
            ctx.arc(br * 0.28, br * 0.06, br * 0.07, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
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
          }

          // Crisp HP pips at slime front base so pips never overlap back-row sprites
          const pipR = Math.max(4, view.tw * 0.055);
          const spacing = pipR * 2.4;
          const startX = pos.x - ((cell.hp - 1) * spacing) / 2;
          const pipY = pos.y + view.th * 0.18 - hopH * 0.5;
          for (let i = 0; i < cell.hp; i++) {
            ctx.beginPath();
            ctx.arc(startX + i * spacing, pipY, pipR, 0, Math.PI * 2);
            ctx.fillStyle = cell.isBomb ? "#fb923c" : cell.hp === 3 ? "#ef4444" : cell.hp === 2 ? "#38bdf8" : "#4ade80";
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

    // Kage Dash Slash Preview Line Above Sprites
    if (gameState === "playing" && skillArmed && heroPos && hoverTile) {
      const sp = tileCenter(heroPos.r, heroPos.c);
      const ep = tileCenter(hoverTile.r, hoverTile.c);
      const lift = view.th * 0.24;
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.68)";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y - lift);
      ctx.lineTo(ep.x, ep.y - lift);
      ctx.stroke();
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 4.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y - lift);
      ctx.lineTo(ep.x, ep.y - lift);
      ctx.stroke();
      ctx.setLineDash([]);
      const pulse = 1 + Math.sin(time * 8) * 0.12;
      const rr = view.tw * 0.22 * pulse;
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ep.x, ep.y - lift, rr, 0, Math.PI * 2);
      ctx.stroke();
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

    // Floating Damage Numbers & Multi-Kill Callouts
    for (const f of floatTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      const baseSz = Math.max(16, Math.floor(view.tw * 0.24));
      const fontSz = f.big ? Math.floor(baseSz * 1.35) : baseSz;
      ctx.font = `900 ${fontSz}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = f.big ? 6 : 4.5;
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
    renderSkillPreview(dt);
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
    if (saved && saved.progressByHero) {
      progressByHero = saved.progressByHero;
    }

    buildHeroSelectScreen();
    loadStage(0);
    window.SFX.setMode("title");
    window.SFX.startBgm();
    setTimeout(syncTitleBgmBtn, 120);
    window.YTWrapper.firstFrameReady();
    requestAnimationFrame(loop);

    await loadImages();
    window.YTWrapper.gameReady();
  }

  boot();
})();
