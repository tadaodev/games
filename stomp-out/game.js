/**
 * Stomp Out! — Core Game Engine
 * Lights Out x Chibi Heroes with First-Drop Sky-Dive Bonus, Distance ATK Boost, and 5 Unique Hero Skills.
 */
(function () {
  const CELL_SPRITE = 160;
  const SAVE_KEY = "tocoon_stomp_out_v1";

  const HEROES = [
    {
      id: "knight",
      name: "Popo",
      role: "Knight",
      sprite: "./assets/sprites/knight.png",
      color: "#38bdf8",
      skillIcon: "⚔️",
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
      skillIcon: "💨",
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
      color: "#a855f7",
      skillIcon: "⭐",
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
      skillIcon: "🌋",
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
      color: "#fbbf24",
      skillIcon: "✨",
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
  const btnStages = document.getElementById("btn-stages");
  const elHalfPicker = document.getElementById("half-picker");
  const btnHalfTop = document.getElementById("btn-half-top");
  const btnHalfBottom = document.getElementById("btn-half-bottom");
  const btnHalfCancel = document.getElementById("btn-half-cancel");
  const elResultOverlay = document.getElementById("result-overlay");
  const elResultStars = document.getElementById("result-stars");
  const elResultTitle = document.getElementById("result-title");
  const elResultDesc = document.getElementById("result-desc");
  const btnRetryModal = document.getElementById("btn-retry-modal");
  const btnNextModal = document.getElementById("btn-next-modal");
  const elStageOverlay = document.getElementById("stage-overlay");
  const elStageGrid = document.getElementById("stage-grid");
  const btnCloseStages = document.getElementById("btn-close-stages");

  // Sprite cache
  const images = {};
  let spritesReady = false;

  // Game state
  let stageIdx = 0;
  let heroIdx = 0;
  let grid = []; // 2D array of { hp, maxHp, popAnim, hitAnim }
  let gridSize = 3;
  let heroPos = null; // null before Move 1 (off-screen sky dive)
  let moves = 0;
  let skillUses = 0;
  let skillArmed = false; // for Ninja target_line2
  let history = [];
  let gameState = "playing"; // playing | animating | victory | defeat
  let paused = false;
  let hoverTile = null;
  let starsMap = {}; // { [stageId]: 1..3 }

  // Animation & VFX
  let time = 0;
  let lastTs = 0;
  let shakeTimer = 0;
  let shakeMag = 0;
  let heroPose = 0; // 0:idle, 1:jump, 2:skill1, 3:skill2, 4:victory, 5:defeat
  let activeAnim = null;
  let particles = [];
  let floatTexts = [];
  let shockwaves = [];
  let dyingSlimes = [];
  let beamEffect = null;

  // Layout metrics (CSS pixels)
  let boardRect = { x: 0, y: 0, size: 400, cell: 100 };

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
          if (loaded === entries.length) {
            spritesReady = true;
            resolve();
          }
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
    const cssSize = Math.max(220, Math.floor(Math.min(rect.width, rect.height)));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = cssSize + "px";
    canvas.style.height = cssSize + "px";
    canvas.width = Math.floor(cssSize * dpr);
    canvas.height = Math.floor(cssSize * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pad = Math.floor(cssSize * 0.04);
    const inner = cssSize - pad * 2;
    boardRect = {
      x: pad,
      y: pad,
      size: inner,
      cell: inner / gridSize
    };
  }

  function tileCenter(r, c) {
    return {
      x: boardRect.x + (c + 0.5) * boardRect.cell,
      y: boardRect.y + (r + 0.5) * boardRect.cell
    };
  }

  function screenToTile(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const c = Math.floor((x - boardRect.x) / boardRect.cell);
    const r = Math.floor((y - boardRect.y) / boardRect.cell);
    if (r >= 0 && r < gridSize && c >= 0 && c < gridSize) {
      return { r, c };
    }
    return null;
  }

  function getCrossTiles(r, c) {
    const list = [{ r, c }];
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize) {
        list.push({ r: nr, c: nc });
      }
    }
    return list;
  }

  function getLineTiles(r0, c0, r1, c1) {
    // Bresenham line between (r0,c0) and (r1,c1), excluding start unless same
    const tiles = [];
    let x0 = c0, y0 = r0, x1 = c1, y1 = r1;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      if (!(y0 === r0 && x0 === c0)) {
        tiles.push({ r: y0, c: x0 });
      }
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
    if (tiles.length === 0) tiles.push({ r: r1, c: c1 });
    return tiles;
  }

  function calcJumpAtk(targetR, targetC) {
    if (!heroPos) return 2; // First-Drop Sky Dive Bonus!
    const dist = Math.max(Math.abs(targetR - heroPos.r), Math.abs(targetC - heroPos.c));
    return dist >= 2 ? 2 : 1;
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
    beamEffect = null;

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

  function updateUI() {
    const st = currentStage();
    const h = currentHero();
    elStageLabel.textContent = `STAGE ${st.id}`;
    elStageSub.textContent = st.name;
    elMovesVal.textContent = `${moves} / ${st.maxMoves}`;
    elParVal.textContent = String(st.par);

    btnUndo.disabled = history.length === 0 || gameState === "animating";

    // Skill button
    elSkillIcon.textContent = h.skillIcon;
    elSkillName.textContent = h.skillName;
    elSkillDesc.textContent = h.skillDesc;
    elSkillUses.textContent = `x${skillUses}`;
    const needsBoardLock = h.requiresOnBoard && !heroPos;
    btnSkill.disabled = gameState !== "playing" || skillUses <= 0 || needsBoardLock;
    btnSkill.classList.toggle("armed", skillArmed);

    // Status bar
    if (skillArmed) {
      elStatusBadge.className = "badge skill-mode";
      elStatusBadge.textContent = `${h.skillName.toUpperCase()} ARMED`;
      elStatusHint.textContent = "Tap destination tile to slice path!";
    } else if (!heroPos) {
      elStatusBadge.className = "badge sky";
      elStatusBadge.textContent = "SKY DIVE: 2 DMG · NO POP-UP";
      elStatusHint.textContent = st.hint;
    } else if (hoverTile) {
      const atk = calcJumpAtk(hoverTile.r, hoverTile.c);
      elStatusBadge.className = atk >= 2 ? "badge atk2" : "badge atk1";
      elStatusBadge.textContent = atk >= 2 ? "HIGH DIVE: ATK 2" : "SHORT HOP: ATK 1";
      elStatusHint.textContent = atk >= 2 ? "2+ tiles away = 2 DMG!" : "Jump 2+ tiles for ATK 2!";
    } else {
      elStatusBadge.className = "badge atk2";
      elStatusBadge.textContent = "DIST 2+ = ATK 2";
      elStatusHint.textContent = st.hint;
    }
  }

  function spawnParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 60 + Math.random() * 140;
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        r: 3 + Math.random() * 4,
        color,
        life: 0.45 + Math.random() * 0.2,
        maxLife: 0.65
      });
    }
  }

  function addFloatText(x, y, text, color = "#fff") {
    floatTexts.push({ x, y, text, color, life: 0.75, maxLife: 0.75 });
  }

  function triggerShake(mag = 6, dur = 0.2) {
    shakeMag = mag;
    shakeTimer = dur;
  }

  function applyDamageToTile(r, c, dmg, allowPopUp) {
    const cell = grid[r][c];
    const pos = tileCenter(r, c);
    if (cell.hp > 0) {
      const prevMax = cell.maxHp;
      cell.hp = Math.max(0, cell.hp - dmg);
      cell.hitAnim = 1;
      addFloatText(pos.x, pos.y - boardRect.cell * 0.2, `-${dmg}`, dmg >= 2 ? "#fbbf24" : "#fff");
      if (cell.hp === 0) {
        dyingSlimes.push({ r, c, maxHp: prevMax, life: 0.28, maxLife: 0.28 });
        spawnParticles(pos.x, pos.y, prevMax === 3 ? "#ef4444" : prevMax === 2 ? "#38bdf8" : "#4ade80", 12);
        window.SFX.defeatSlime();
      } else {
        spawnParticles(pos.x, pos.y, "#fde047", 6);
      }
    } else if (allowPopUp) {
      cell.hp = 1;
      cell.maxHp = 1;
      cell.popAnim = 1;
      addFloatText(pos.x, pos.y - boardRect.cell * 0.15, "POP!", "#86efac");
      spawnParticles(pos.x, pos.y, "#86efac", 7);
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
      if (!starsMap[st.id] || stars > starsMap[st.id]) {
        starsMap[st.id] = stars;
        window.YTWrapper.saveProgress(SAVE_KEY, { starsMap });
      }
      const totalStars = Object.values(starsMap).reduce((a, b) => a + b, 0);
      window.YTWrapper.sendScore(totalStars * 100);

      setTimeout(() => {
        if (gameState !== "victory") return;
        elResultStars.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
        elResultTitle.textContent = stageIdx === window.STOMP_STAGES.length - 1 ? "ALL STAGES CLEAR!" : "STAGE CLEAR!";
        elResultDesc.textContent = `Cleared in ${moves} move${moves === 1 ? "" : "s"} (★3 Par: ${st.par})`;
        btnNextModal.textContent = stageIdx === window.STOMP_STAGES.length - 1 ? "Play Stage 1 ▶" : "Next Stage ▶";
        btnNextModal.classList.remove("hidden");
        elResultOverlay.classList.remove("hidden");
      }, 550);
    } else if (moves >= st.maxMoves) {
      gameState = "defeat";
      heroPose = 5;
      window.SFX.fail();
      setTimeout(() => {
        if (gameState !== "defeat") return;
        elResultStars.textContent = "💫";
        elResultTitle.textContent = "OUT OF MOVES!";
        elResultDesc.textContent = "Try a different landing spot or Hero Skill!";
        btnNextModal.classList.add("hidden");
        elResultOverlay.classList.remove("hidden");
      }, 550);
    } else {
      gameState = "playing";
      heroPose = 0;
    }
    updateUI();
  }

  function executeJumpStomp(targetR, targetC) {
    pushHistory();
    const isFirstDrop = !heroPos;
    const atk = calcJumpAtk(targetR, targetC);
    const startPos = isFirstDrop
      ? { x: tileCenter(targetR, targetC).x, y: -boardRect.cell * 0.9 }
      : tileCenter(heroPos.r, heroPos.c);
    const endPos = tileCenter(targetR, targetC);

    moves++;
    gameState = "animating";
    heroPose = 1;
    window.SFX.jump(atk >= 2 || isFirstDrop);
    updateUI();

    activeAnim = {
      type: "jump",
      t: 0,
      duration: isFirstDrop ? 0.34 : atk >= 2 ? 0.34 : 0.24,
      startPos,
      endPos,
      arcHeight: isFirstDrop ? 0 : atk >= 2 ? boardRect.cell * 1.25 : boardRect.cell * 0.55,
      onComplete() {
        heroPos = { r: targetR, c: targetC };
        window.SFX.stomp(atk);
        triggerShake(atk >= 2 ? 8 : 4, atk >= 2 ? 0.22 : 0.14);
        shockwaves.push({
          x: endPos.x,
          y: endPos.y,
          r: boardRect.cell * 0.2,
          maxR: boardRect.cell * 1.45,
          color: isFirstDrop ? "#38bdf8" : atk >= 2 ? "#fbbf24" : "#e2e8f0",
          life: 0.32,
          maxLife: 0.32
        });

        const affected = getCrossTiles(targetR, targetC);
        for (const tile of affected) {
          applyDamageToTile(tile.r, tile.c, atk, !isFirstDrop);
        }
        checkEndState();
      }
    };
  }

  function runSkillAnimation(onUnleash) {
    gameState = "animating";
    heroPose = 2; // Skill 1: wind-up
    window.SFX.skill();
    updateUI();

    activeAnim = {
      type: "skill",
      t: 0,
      duration: 0.52,
      unleashed: false,
      onMid() {
        heroPose = 3; // Skill 2: unleash!
        onUnleash();
      },
      onComplete() {
        checkEndState();
      }
    };
  }

  function executeDashSlash(targetR, targetC) {
    pushHistory();
    skillArmed = false;
    skillUses--;
    moves++;
    const startTile = { ...heroPos };
    const startPos = tileCenter(startTile.r, startTile.c);
    const endPos = tileCenter(targetR, targetC);
    const lineTiles = getLineTiles(startTile.r, startTile.c, targetR, targetC);

    gameState = "animating";
    heroPose = 2;
    window.SFX.skill();
    updateUI();

    activeAnim = {
      type: "dash",
      t: 0,
      duration: 0.38,
      startPos,
      endPos,
      onComplete() {
        heroPos = { r: targetR, c: targetC };
        triggerShake(7, 0.2);
        beamEffect = {
          type: "line",
          x1: startPos.x, y1: startPos.y,
          x2: endPos.x, y2: endPos.y,
          color: "#ef4444",
          life: 0.32, maxLife: 0.32
        };
        for (const t of lineTiles) {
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
      runSkillAnimation(() => {
        const pos = tileCenter(heroPos.r, heroPos.c);
        triggerShake(9, 0.25);
        shockwaves.push({ x: pos.x, y: pos.y, r: 10, maxR: boardRect.cell * 1.6, color: "#fbbf24", life: 0.35, maxLife: 0.35 });
        const tiles = getCrossTiles(heroPos.r, heroPos.c);
        for (const t of tiles) {
          applyDamageToTile(t.r, t.c, 3, false);
        }
      });
    } else if (h.mode === "instant_random3") {
      runSkillAnimation(() => {
        const foes = [];
        for (let r = 0; r < gridSize; r++) {
          for (let c = 0; c < gridSize; c++) {
            if (grid[r][c].hp > 0) foes.push({ r, c });
          }
        }
        // Shuffle and pick up to 3
        for (let i = foes.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [foes[i], foes[j]] = [foes[j], foes[i]];
        }
        const picked = foes.slice(0, 3);
        triggerShake(6, 0.2);
        for (const t of picked) {
          const pos = tileCenter(t.r, t.c);
          shockwaves.push({ x: pos.x, y: pos.y, r: 6, maxR: boardRect.cell * 0.7, color: "#c084fc", life: 0.35, maxLife: 0.35 });
          applyDamageToTile(t.r, t.c, 2, false);
        }
      });
    } else if (h.mode === "instant_all1") {
      runSkillAnimation(() => {
        triggerShake(11, 0.32);
        shockwaves.push({
          x: boardRect.x + boardRect.size / 2,
          y: boardRect.y + boardRect.size / 2,
          r: 20,
          maxR: boardRect.size * 0.75,
          color: "#f97316",
          life: 0.4,
          maxLife: 0.4
        });
        for (let r = 0; r < gridSize; r++) {
          for (let c = 0; c < gridSize; c++) {
            if (grid[r][c].hp > 0) applyDamageToTile(r, c, 1, false);
          }
        }
      });
    } else if (h.mode === "pick_half2") {
      runSkillAnimation(() => {
        triggerShake(8, 0.28);
        const startRow = halfChoice === "top" ? 0 : Math.floor(gridSize / 2);
        const endRow = halfChoice === "top" ? Math.ceil(gridSize / 2) : gridSize;
        beamEffect = {
          type: "rect",
          x: boardRect.x,
          y: boardRect.y + startRow * boardRect.cell,
          w: boardRect.size,
          h: (endRow - startRow) * boardRect.cell,
          color: "#38bdf8",
          life: 0.4,
          maxLife: 0.4
        };
        for (let r = startRow; r < endRow; r++) {
          for (let c = 0; c < gridSize; c++) {
            if (grid[r][c].hp > 0) applyDamageToTile(r, c, 2, false);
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
    if (gameState !== "playing" || skillUses <= 0) return;
    if (h.requiresOnBoard && !heroPos) return;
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
    btnMute.textContent = next ? "🔊" : "🔇";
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

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function update(dt) {
    if (paused) return;
    time += dt;

    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
    }

    // Tile micro animations
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (grid[r][c].popAnim > 0) grid[r][c].popAnim = Math.max(0, grid[r][c].popAnim - dt * 4);
        if (grid[r][c].hitAnim > 0) grid[r][c].hitAnim = Math.max(0, grid[r][c].hitAnim - dt * 4);
      }
    }

    // Active move/skill animation
    if (activeAnim) {
      activeAnim.t += dt;
      if (activeAnim.type === "skill" && !activeAnim.unleashed && activeAnim.t >= activeAnim.duration * 0.38) {
        activeAnim.unleashed = true;
        activeAnim.onMid();
      }
      if (activeAnim.type === "dash" && activeAnim.t >= activeAnim.duration * 0.25) {
        heroPose = 3;
      }
      if (activeAnim.t >= activeAnim.duration) {
        const done = activeAnim.onComplete;
        activeAnim = null;
        done();
      }
    }

    // Particles
    particles = particles.filter((p) => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      return p.life > 0;
    });

    // Shockwaves
    shockwaves = shockwaves.filter((s) => {
      s.life -= dt;
      return s.life > 0;
    });

    // Dying slimes
    dyingSlimes = dyingSlimes.filter((d) => {
      d.life -= dt;
      return d.life > 0;
    });

    // Beam
    if (beamEffect) {
      beamEffect.life -= dt;
      if (beamEffect.life <= 0) beamEffect = null;
    }

    // Floating texts
    floatTexts = floatTexts.filter((f) => {
      f.life -= dt;
      f.y -= 36 * dt;
      return f.life > 0;
    });
  }

  function render() {
    const cssSize = boardRect.size + boardRect.x * 2;
    ctx.clearRect(0, 0, cssSize, cssSize);

    ctx.save();
    if (shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * 2 * shakeMag;
      const sy = (Math.random() - 0.5) * 2 * shakeMag;
      ctx.translate(sx, sy);
    }

    // Board frame background
    drawRoundedRect(boardRect.x - 8, boardRect.y - 8, boardRect.size + 16, boardRect.size + 16, 20);
    ctx.fillStyle = "#1b2540";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.stroke();

    // Preview tiles on hover
    let previewSet = new Set();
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

    // Draw tiles
    const gap = Math.max(4, Math.floor(boardRect.cell * 0.06));
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const tx = boardRect.x + c * boardRect.cell + gap / 2;
        const ty = boardRect.y + r * boardRect.cell + gap / 2;
        const tw = boardRect.cell - gap;
        const isAlt = (r + c) % 2 === 0;
        const isHeroHere = heroPos && heroPos.r === r && heroPos.c === c;
        const isPreview = previewSet.has(`${r},${c}`);

        // Tile base
        drawRoundedRect(tx, ty, tw, tw, Math.max(8, tw * 0.16));
        ctx.fillStyle = isAlt ? "#2d4c3e" : "#254034";
        ctx.fill();

        // Subtle inner grass highlight
        ctx.lineWidth = 2;
        ctx.strokeStyle = isHeroHere ? "#fbbf24" : "rgba(255,255,255,0.08)";
        ctx.stroke();

        // Empty burrow hole hint
        if (grid[r][c].hp === 0 && !isHeroHere) {
          ctx.beginPath();
          ctx.ellipse(tx + tw / 2, ty + tw * 0.62, tw * 0.2, tw * 0.1, 0, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(10, 20, 15, 0.38)";
          ctx.fill();
        }

        // Hover preview highlight
        if (isPreview) {
          drawRoundedRect(tx, ty, tw, tw, Math.max(8, tw * 0.16));
          const isFirstDrop = !heroPos;
          const willPop = !isFirstDrop && !previewIsSkill && grid[r][c].hp === 0;
          ctx.fillStyle = previewIsSkill
            ? "rgba(239, 68, 68, 0.34)"
            : isFirstDrop
            ? "rgba(56, 189, 248, 0.32)"
            : willPop
            ? "rgba(134, 239, 172, 0.25)"
            : "rgba(251, 191, 36, 0.32)";
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = previewIsSkill
            ? "#f87171"
            : isFirstDrop
            ? "#38bdf8"
            : willPop
            ? "#86efac"
            : "#fbbf24";
          ctx.stroke();
        }
      }
    }

    // Draw slimes
    const slimeImg = images["slimes"];
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const cell = grid[r][c];
        if (cell.hp <= 0) continue;
        const pos = tileCenter(r, c);
        const bob = Math.sin(time * 4.2 + r * 1.1 + c * 0.8) * 2.5;
        const popScale = cell.popAnim > 0 ? 1 + Math.sin(cell.popAnim * Math.PI) * 0.35 : 1;
        const hitSquash = cell.hitAnim > 0 ? 1 - Math.sin(cell.hitAnim * Math.PI) * 0.28 : 1;

        // Shadow
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y + boardRect.cell * 0.28, boardRect.cell * 0.28, boardRect.cell * 0.1, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.fill();

        // Pick sprite frame by maxHp and damaged state
        let frame = 0;
        if (cell.maxHp === 1) {
          frame = cell.hitAnim > 0.3 ? 3 : 0;
        } else if (cell.maxHp === 2) {
          frame = cell.hp < 2 ? 4 : 1;
        } else {
          frame = cell.hp < 3 ? 5 : 2;
        }

        const drawSize = boardRect.cell * 0.82;
        drawSpriteCell(
          slimeImg,
          frame,
          pos.x,
          pos.y + bob - boardRect.cell * 0.04,
          drawSize,
          popScale / hitSquash,
          popScale * hitSquash
        );

        // HP pips at top of tile
        const pipR = Math.max(4, boardRect.cell * 0.065);
        const spacing = pipR * 2.5;
        const startX = pos.x - ((cell.hp - 1) * spacing) / 2;
        const pipY = pos.y - boardRect.cell * 0.36;
        for (let i = 0; i < cell.hp; i++) {
          ctx.beginPath();
          ctx.arc(startX + i * spacing, pipY, pipR, 0, Math.PI * 2);
          ctx.fillStyle = cell.hp === 3 ? "#ef4444" : cell.hp === 2 ? "#38bdf8" : "#4ade80";
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = "#0f172a";
          ctx.stroke();
        }
      }
    }

    // Dying slimes squish animation
    for (const d of dyingSlimes) {
      const pos = tileCenter(d.r, d.c);
      const ratio = d.life / d.maxLife;
      ctx.save();
      ctx.globalAlpha = ratio;
      const frame = d.maxHp === 3 ? 5 : d.maxHp === 2 ? 4 : 3;
      drawSpriteCell(slimeImg, frame, pos.x, pos.y + (1 - ratio) * 10, boardRect.cell * 0.8, 1.35, 0.45 * ratio + 0.15);
      ctx.restore();
    }

    // Beam / Line VFX
    if (beamEffect) {
      const alpha = beamEffect.life / beamEffect.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha * 0.55;
      if (beamEffect.type === "rect") {
        ctx.fillStyle = beamEffect.color;
        ctx.fillRect(beamEffect.x, beamEffect.y, beamEffect.w, beamEffect.h);
      } else if (beamEffect.type === "line") {
        ctx.strokeStyle = beamEffect.color;
        ctx.lineWidth = boardRect.cell * 0.28;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(beamEffect.x1, beamEffect.y1);
        ctx.lineTo(beamEffect.x2, beamEffect.y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Shockwaves
    for (const s of shockwaves) {
      const prog = 1 - s.life / s.maxLife;
      const radius = s.r + (s.maxR - s.r) * prog;
      ctx.save();
      ctx.beginPath();
      ctx.arc(s.x, s.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = 1 - prog;
      ctx.lineWidth = 5 * (1 - prog) + 1;
      ctx.stroke();
      ctx.restore();
    }

    // Draw Hero
    const heroImg = images[currentHero().id];
    const heroSize = boardRect.cell * 0.92;
    if (activeAnim && (activeAnim.type === "jump" || activeAnim.type === "dash")) {
      const p = Math.min(1, activeAnim.t / activeAnim.duration);
      const ease = activeAnim.type === "dash" ? p : p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const hx = activeAnim.startPos.x + (activeAnim.endPos.x - activeAnim.startPos.x) * ease;
      const hyBase = activeAnim.startPos.y + (activeAnim.endPos.y - activeAnim.startPos.y) * ease;
      const arc = activeAnim.type === "jump" ? Math.sin(p * Math.PI) * activeAnim.arcHeight : 0;

      // Ground shadow under jump
      ctx.beginPath();
      ctx.ellipse(hx, hyBase + boardRect.cell * 0.3, boardRect.cell * 0.22 * (1 - arc / 260), boardRect.cell * 0.08, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.fill();

      drawSpriteCell(heroImg, heroPose, hx, hyBase - arc - boardRect.cell * 0.06, heroSize);
    } else if (heroPos) {
      const pos = tileCenter(heroPos.r, heroPos.c);
      const bounce = heroPose === 4 ? Math.abs(Math.sin(time * 8)) * 12 : Math.sin(time * 3.5) * 3;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + boardRect.cell * 0.3, boardRect.cell * 0.26, boardRect.cell * 0.09, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fill();
      drawSpriteCell(heroImg, heroPose, pos.x, pos.y - bounce - boardRect.cell * 0.06, heroSize);
    } else {
      // Waiting off-screen indicator at top center
      const hoverX = hoverTile ? tileCenter(hoverTile.r, hoverTile.c).x : boardRect.x + boardRect.size / 2;
      const floatY = boardRect.y + 18 + Math.sin(time * 5) * 5;
      drawSpriteCell(heroImg, 1, hoverX, floatY, heroSize * 0.62);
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

    // Floating damage / pop text
    for (const f of floatTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = `900 ${Math.max(15, Math.floor(boardRect.cell * 0.26))}px sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#0f172a";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    ctx.restore();
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Boot
  async function boot() {
    window.YTWrapper.init({
      onAudioChange(enabled) {
        window.SFX.setEnabled(enabled);
        btnMute.textContent = enabled ? "🔊" : "🔇";
      },
      onPause() {
        paused = true;
      },
      onResume() {
        paused = false;
        lastTs = 0;
      }
    });

    const saved = await window.YTWrapper.loadProgress(SAVE_KEY);
    if (saved && saved.starsMap) {
      starsMap = saved.starsMap;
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
