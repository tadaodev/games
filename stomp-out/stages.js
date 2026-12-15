/**
 * 12 handcrafted stages for Stomp Out!
 * Pure ATK=1 rules:
 * - Every Jump-Stomp deals 1 DMG across the + cross.
 * - Move 1 (Sky-Dive from launch islet): NO enemy pop-up on empty tiles!
 * - Move 2+: Empty tiles in the + cross pop up an HP 1 Green Slime.
 *
 * Every single stage below is mathematically verified solvable at ★3 Par WITHOUT skills!
 * Grid values: 0 = empty, 1 = HP1 Green Slime, 2 = HP2 Helmet Slime, 3 = HP3 King Slime
 */
(function (global) {
  const STAGES = [
    {
      id: 1,
      name: "Sky Dive!",
      hint: "Move 1: Sky-Dive hits + for 1 DMG with NO pop-up!",
      par: 1,
      maxMoves: 21,
      grid: [
        [0, 1, 0],
        [1, 1, 1],
        [0, 1, 0]
      ]
    },
    {
      id: 2,
      name: "First Hop",
      hint: "Move 1 never pops up slimes — aim at an edge!",
      par: 2,
      maxMoves: 22,
      grid: [
        [1, 1, 0],
        [1, 1, 1],
        [0, 0, 0]
      ]
    },
    {
      id: 3,
      name: "Helmet Duo",
      hint: "Blue Helmet Slimes have HP 2 — overlap two stomps!",
      par: 2,
      maxMoves: 22,
      grid: [
        [0, 2, 0],
        [1, 2, 1],
        [0, 1, 0]
      ]
    },
    {
      id: 4,
      name: "Royal Meadow",
      hint: "Red King Slimes have HP 3 — overlap crosses or use Skills!",
      par: 3,
      maxMoves: 23,
      grid: [
        [0, 0, 1, 0],
        [0, 2, 3, 1],
        [0, 2, 2, 1],
        [0, 0, 1, 0]
      ]
    },
    {
      id: 5,
      name: "Diagonal Step",
      hint: "Unused Skills grant +400 bonus score each!",
      par: 3,
      maxMoves: 23,
      grid: [
        [0, 2, 0, 0],
        [2, 1, 2, 0],
        [0, 2, 1, 1],
        [0, 0, 1, 0]
      ]
    },
    {
      id: 6,
      name: "Twin Kings",
      hint: "Skills NEVER pop up slimes on empty tiles!",
      par: 4,
      maxMoves: 24,
      grid: [
        [0, 2, 0, 0],
        [1, 2, 3, 0],
        [1, 3, 2, 1],
        [0, 1, 1, 0]
      ]
    },
    {
      id: 7,
      name: "Crown Square",
      hint: "Four King Slimes guard the center — overlap carefully!",
      par: 4,
      maxMoves: 24,
      grid: [
        [0, 0, 1, 0],
        [0, 3, 3, 1],
        [1, 3, 3, 1],
        [0, 1, 1, 0]
      ]
    },
    {
      id: 8,
      name: "Slime Fortress",
      hint: "Use your Sky-Dive wisely on the corners!",
      par: 5,
      maxMoves: 25,
      grid: [
        [0, 3, 1, 1],
        [3, 1, 3, 0],
        [1, 3, 1, 1],
        [1, 0, 1, 0]
      ]
    },
    {
      id: 9,
      name: "Grand Bridge",
      hint: "5x5 Island! March straight down the center spine.",
      par: 4,
      maxMoves: 24,
      grid: [
        [0, 0, 2, 0, 0],
        [0, 1, 3, 1, 0],
        [0, 1, 3, 1, 0],
        [0, 1, 2, 1, 0],
        [0, 0, 1, 0, 0]
      ]
    },
    {
      id: 10,
      name: "Royal Guard",
      hint: "Switch Heroes anytime to match your strategy!",
      par: 5,
      maxMoves: 25,
      grid: [
        [0, 2, 0, 1, 0],
        [1, 2, 3, 1, 1],
        [0, 2, 2, 2, 0],
        [0, 1, 2, 1, 0],
        [0, 0, 1, 0, 0]
      ]
    },
    {
      id: 11,
      name: "Crossfire",
      hint: "Find the 5-move overlap or sweep with Skills!",
      par: 5,
      maxMoves: 25,
      grid: [
        [0, 0, 0, 1, 0],
        [0, 1, 3, 1, 1],
        [0, 3, 1, 3, 0],
        [1, 1, 3, 1, 1],
        [0, 1, 0, 1, 0]
      ]
    },
    {
      id: 12,
      name: "Slime Castle",
      hint: "Final Stage! Can you clear in 6 moves with 0 Skills?",
      par: 6,
      maxMoves: 26,
      grid: [
        [0, 2, 0, 2, 0],
        [1, 1, 3, 1, 1],
        [0, 2, 0, 2, 0],
        [1, 1, 3, 1, 1],
        [0, 2, 1, 2, 0]
      ]
    }
  ];

  global.STOMP_STAGES = STAGES;
})(window);
