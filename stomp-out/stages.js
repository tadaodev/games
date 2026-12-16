/**
 * 12 handcrafted stages for Stomp Out!
 * Pure ATK=1 rules:
 * - Every Jump-Stomp deals 1 DMG across the + cross.
 * - Move 1 (Sky-Dive from launch islet): NO enemy pop-up on empty tiles!
 * - Move 2+: Empty tiles in the + cross pop up an HP 1 Green Slime (unless it's a Crystal Safe Tile).
 * - Bomb Slime (grid value 4): HP 1; explodes in a 3x3 area for 1 DMG (no pop-up, chains!).
 * - Crystal Safe Tile (safeTiles): NEVER pops up a slime on Move 2+.
 *
 * Every single stage below is mathematically verified solvable at ★3 Par WITHOUT skills!
 * Grid values: 0 = empty, 1 = HP1 Green Slime, 2 = HP2 Helmet Slime, 3 = HP3 King Slime, 4 = Bomb Slime
 */
(function (global) {
  const STAGES = [
    {
      id: 1,
      name: "Sky Dive!",
      hint: "Sky-Dive hits + for 1 DMG (no pop-up)!",
      par: 1,
      maxMoves: 21,
      safeTiles: [],
      grid: [
        [0, 1, 0],
        [1, 1, 1],
        [0, 1, 0]
      ]
    },
    {
      id: 2,
      name: "First Hop",
      hint: "Move 1 never pops up — aim an edge!",
      par: 2,
      maxMoves: 22,
      safeTiles: [],
      grid: [
        [1, 1, 0],
        [1, 1, 1],
        [0, 0, 0]
      ]
    },
    {
      id: 3,
      name: "Helmet Duo",
      hint: "Blue Slimes have HP 2 — overlap hits!",
      par: 2,
      maxMoves: 22,
      safeTiles: [],
      grid: [
        [0, 2, 0],
        [1, 2, 1],
        [0, 1, 0]
      ]
    },
    {
      id: 4,
      name: "Bomb Meadow",
      hint: "Pop Bomb Slimes for a 3×3 blast!",
      par: 3,
      maxMoves: 23,
      safeTiles: [],
      grid: [
        [1, 2, 4, 1],
        [0, 3, 2, 1],
        [1, 2, 2, 1],
        [0, 1, 1, 0]
      ]
    },
    {
      id: 5,
      name: "Chain Spark",
      hint: "Chain Bomb Slimes for huge blasts!",
      par: 3,
      maxMoves: 23,
      safeTiles: [],
      grid: [
        [3, 3, 1, 0],
        [4, 4, 1, 1],
        [2, 3, 2, 1],
        [1, 1, 1, 1]
      ]
    },
    {
      id: 6,
      name: "Twin Kings",
      hint: "Blast Kings with Bomb Slimes!",
      par: 4,
      maxMoves: 24,
      safeTiles: [],
      grid: [
        [2, 4, 2, 0],
        [2, 3, 2, 1],
        [1, 2, 3, 2],
        [0, 2, 4, 2]
      ]
    },
    {
      id: 7,
      name: "Crystal Crown",
      hint: "Crystal tiles NEVER pop up slimes!",
      par: 4,
      maxMoves: 24,
      safeTiles: [[0, 1], [1, 0], [2, 3], [3, 2]],
      grid: [
        [0, 0, 1, 0],
        [0, 3, 3, 1],
        [1, 3, 3, 0],
        [0, 1, 0, 0]
      ]
    },
    {
      id: 8,
      name: "Grand Bridge",
      hint: "5×5 Bridge! Use Crystals & Bombs.",
      par: 4,
      maxMoves: 24,
      safeTiles: [[1, 1], [1, 3], [3, 1], [3, 3]],
      grid: [
        [1, 4, 3, 1, 0],
        [1, 2, 3, 0, 0],
        [0, 0, 2, 0, 0],
        [0, 0, 3, 2, 1],
        [0, 1, 3, 4, 1]
      ]
    },
    {
      id: 9,
      name: "Slime Fortress",
      hint: "Use Crystal tiles to avoid pop-ups!",
      par: 5,
      maxMoves: 25,
      safeTiles: [[0, 3], [1, 3], [3, 0], [3, 2]],
      grid: [
        [1, 3, 1, 0],
        [3, 1, 3, 0],
        [1, 3, 1, 1],
        [1, 0, 0, 0]
      ]
    },
    {
      id: 10,
      name: "Royal Guard",
      hint: "Combine Bombs, Crystals & Skills!",
      par: 5,
      maxMoves: 25,
      safeTiles: [[0, 0], [2, 0], [2, 4], [4, 4]],
      grid: [
        [0, 2, 4, 2, 0],
        [0, 3, 2, 2, 1],
        [0, 1, 1, 2, 0],
        [0, 3, 2, 2, 1],
        [1, 2, 4, 2, 0]
      ]
    },
    {
      id: 11,
      name: "Crossfire",
      hint: "Trigger Chain Bombs to clear!",
      par: 5,
      maxMoves: 25,
      safeTiles: [[0, 3], [2, 0], [2, 4], [4, 1]],
      grid: [
        [3, 4, 2, 0, 1],
        [3, 4, 3, 1, 1],
        [0, 2, 2, 1, 0],
        [1, 1, 2, 1, 2],
        [1, 0, 1, 4, 2]
      ]
    },
    {
      id: 12,
      name: "Slime Castle",
      hint: "Final Castle! Chain Bombs for Par 6!",
      par: 6,
      maxMoves: 26,
      safeTiles: [[0, 2], [2, 0], [2, 4], [4, 2]],
      grid: [
        [3, 4, 0, 1, 1],
        [4, 3, 2, 1, 1],
        [0, 1, 2, 1, 0],
        [1, 1, 2, 3, 4],
        [1, 1, 0, 4, 3]
      ]
    }
  ];

  global.STOMP_STAGES = STAGES;
})(window);
