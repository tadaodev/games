/**
 * 12 handcrafted stages for Stomp Out!
 * Every stage is verified solvable with normal jumps + First-Drop Bonus (no skill required),
 * while character skills offer tactical shortcuts for ★3 Par clears.
 *
 * Grid values: 0 = empty, 1 = HP1 Green Slime, 2 = HP2 Helmet Slime, 3 = HP3 King Slime
 */
(function (global) {
  const STAGES = [
    {
      id: 1,
      name: "Sky Dive!",
      hint: "Move 1: Sky-Dive hits + for 2 DMG with NO pop-up!",
      par: 1,
      maxMoves: 5,
      grid: [
        [0, 1, 0],
        [1, 2, 1],
        [0, 1, 0]
      ]
    },
    {
      id: 2,
      name: "First Hop",
      hint: "Empty tiles pop up a Slime on Move 2+!",
      par: 2,
      maxMoves: 6,
      grid: [
        [1, 2, 0],
        [1, 1, 1],
        [0, 0, 0]
      ]
    },
    {
      id: 3,
      name: "Double Cross",
      hint: "Jump 2+ tiles away for a High Dive (ATK 2)!",
      par: 3,
      maxMoves: 7,
      grid: [
        [1, 2, 1],
        [0, 2, 0],
        [1, 2, 1]
      ]
    },
    {
      id: 4,
      name: "Helmet Squad",
      hint: "Blue Helmet Slimes have HP 2 — use High Dive!",
      par: 3,
      maxMoves: 8,
      grid: [
        [0, 2, 0, 0],
        [2, 2, 2, 0],
        [0, 2, 2, 2],
        [0, 0, 2, 0]
      ]
    },
    {
      id: 5,
      name: "Corner Trap",
      hint: "Try your Hero Skill — Skills NEVER pop up slimes!",
      par: 4,
      maxMoves: 9,
      grid: [
        [2, 1, 0, 1],
        [1, 0, 1, 2],
        [0, 1, 2, 1],
        [1, 2, 1, 0]
      ]
    },
    {
      id: 6,
      name: "King Awakens",
      hint: "Red King Slimes have HP 3! Hit them twice or use Skill!",
      par: 4,
      maxMoves: 10,
      grid: [
        [0, 2, 0, 0],
        [2, 3, 2, 0],
        [0, 2, 1, 0],
        [0, 0, 0, 0]
      ]
    },
    {
      id: 7,
      name: "Twin Crowns",
      hint: "Drop between enemies or switch Heroes to find your style!",
      par: 4,
      maxMoves: 10,
      grid: [
        [0, 2, 0, 1],
        [2, 3, 2, 2],
        [0, 2, 3, 1],
        [0, 0, 2, 0]
      ]
    },
    {
      id: 8,
      name: "Slime Fortress",
      hint: "Plan your landing tile to set up Distance ATK 2!",
      par: 5,
      maxMoves: 11,
      grid: [
        [2, 2, 2, 0],
        [2, 3, 1, 1],
        [2, 1, 2, 2],
        [0, 1, 2, 0]
      ]
    },
    {
      id: 9,
      name: "Grand Meadow",
      hint: "5x5 Board! Long jumps deal 2 DMG across the cross.",
      par: 5,
      maxMoves: 11,
      grid: [
        [0, 0, 2, 0, 0],
        [0, 2, 3, 2, 0],
        [2, 3, 2, 3, 2],
        [0, 2, 3, 2, 0],
        [0, 0, 2, 0, 0]
      ]
    },
    {
      id: 10,
      name: "Royal Guard",
      hint: "Break helmets first or sweep a whole half with Sora!",
      par: 6,
      maxMoves: 13,
      grid: [
        [0, 2, 0, 2, 0],
        [2, 3, 2, 3, 2],
        [0, 2, 0, 2, 0],
        [0, 1, 2, 1, 0],
        [0, 0, 1, 0, 0]
      ]
    },
    {
      id: 11,
      name: "Crossfire",
      hint: "Kage's Dash Slash cuts right through the middle!",
      par: 5,
      maxMoves: 14,
      grid: [
        [0, 2, 0, 2, 0],
        [2, 3, 2, 3, 2],
        [0, 2, 2, 2, 0],
        [0, 2, 3, 2, 0],
        [0, 0, 2, 0, 0]
      ]
    },
    {
      id: 12,
      name: "Slime Castle",
      hint: "Final Stage! Master Sky-Dive, Distance ATK & Skills!",
      par: 6,
      maxMoves: 15,
      grid: [
        [0, 2, 0, 2, 0],
        [2, 3, 2, 3, 2],
        [0, 2, 3, 2, 0],
        [2, 3, 2, 3, 2],
        [0, 2, 0, 2, 0]
      ]
    }
  ];

  global.STOMP_STAGES = STAGES;
})(window);
