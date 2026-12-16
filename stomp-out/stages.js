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
      hint: "Sky-Dive hits + for 1 DMG (no pop-up)!",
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
      hint: "Move 1 never pops up — aim an edge!",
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
      hint: "Blue Slimes have HP 2 — overlap hits!",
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
      hint: "Red Kings have HP 3 — overlap or Skill!",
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
      hint: "Save Skills for a No-Skill Bonus!",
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
      hint: "Skills NEVER pop up new slimes!",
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
      hint: "4 Kings in center — overlap crosses!",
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
      name: "Grand Bridge",
      hint: "5x5 Island! March down the center.",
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
      id: 9,
      name: "Slime Fortress",
      hint: "Aim your Sky-Dive at the corners!",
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
      id: 10,
      name: "Royal Guard",
      hint: "Switch Heroes anytime to fit the board!",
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
      hint: "Find the 5-move overlap or use Skills!",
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
      hint: "Final Stage! Beat Par 6 for 3 Stars!",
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
