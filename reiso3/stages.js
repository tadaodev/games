/**
 * 霊掃 参（れいそう・さん） / REISO III — Spatial Hit & Blow Stage & Skill Definitions
 * N×N grid × Cross-Line Hit & Blow with Numer0n-style 0-turn pre-chant skills.
 */
(function (global) {
  "use strict";

  const REISO3_TOOLS = {
    flashlight: {
      id: "flashlight",
      name: "霊視の懐中電灯",
      shortName: "懐中電灯",
      iconImg: "../reiso/assets/icons/tool_flashlight.webp?v=1",
      desc: "縦または横の1列を選び、呪術具の有無（あり／なし）を透視。なしならその列を安全確定。（ターン消費なし）",
      targetMode: "axis"
    },
    rosary: {
      id: "rosary",
      name: "ロザリオ",
      shortName: "ロザリオ",
      iconImg: "../reiso/assets/icons/tool_rosary.webp?v=1",
      desc: "即座に発動し、安全な空マスを4箇所除外する。濃霧履歴も晴らす。（ターン消費なし）",
      targetMode: "instant"
    },
    barrier: {
      id: "barrier",
      name: "結界石",
      shortName: "結界石",
      iconImg: "../reiso/assets/icons/tool_barrier.webp?v=1",
      desc: "直前の照合で置いたピン1本を検証し、HIT（封印確定）／BLOW（縦横に気配）／外れを暴く。（ターン消費なし）",
      targetMode: "prevPin"
    },
    crystal: {
      id: "crystal",
      name: "霊感水晶",
      shortName: "水晶",
      iconImg: "../reiso/assets/icons/tool_crystal.webp?v=1",
      desc: "即座に未発見の呪術具1箇所を透視して封印確定させる。濃霧履歴も晴らす。（最大1個）",
      targetMode: "instant",
      maxPerLoadout: 1
    }
  };

  const REISO3_STAGES = [
    {
      id: "kisaragi",
      number: "第一怪",
      title: "きさらぎ駅",
      gridSize: 4,
      curseCount: 2,
      maxTurns: 6,
      allowLoadout: false,
      loadoutSlots: 0,
      location: "存在しない無人駅・深夜の車内",
      image: "../reiso/assets/ghost_kisaragi.webp?v=3",
      mapImage: "../reiso/assets/map_kisaragi.webp?v=1",
      gameoverVideo: "../reiso/assets/gameover_kisaragi.mp4?v=3",
      gameoverPoster: "../reiso/assets/gameover_kisaragi.webp?v=3",
      accentColor: "#38bdf8",
      dangerColor: "#e11d48",
      soundProfile: "kisaragi",
      gimmick: "flicker",
      gimmickBadge: "蛍光灯点滅",
      gimmickName: "蛍光灯の不安定な明滅",
      gimmickDesc: "危険度が高まるほど蛍光灯が激しく明滅し、視界と盤面が揺らぐ。",
      curses: ["錆びた駅鈴", "血染めの切符"],
      baseLoadout: {
        flashlight: 1,
        rosary: 0,
        barrier: 0,
        crystal: 0
      },
      defaultBonus: [],
      allowedBonusTools: [],
      briefing: "4×4盤面にピンを2本置いて照合。H＝完全一致、B＝同じ縦横に正解あり。",
      gameoverQuote: "「次は……きさらぎ……きさらぎ……お逃げになれませんよ」",
      clearQuote: "蛍光灯の唸りが止み、閉じた電車の扉の向こうから駅長の影が消えた。",
      ambientLogs: {
        low: [
          "遠くで鳴らないはずの踏切が「カン……カン……」と響いた。",
          "停まったままの電車の扉ガラス越しに、制帽の影がこちらを見ている。",
          "湿った線路の鉄の匂いと、獣じみた気配が漂っている。"
        ],
        mid: [
          "天井の蛍光灯が明滅し、アナウンスが逆再生で聞こえた。",
          "扉の隙間がわずかに開き、駅長の輪郭が歪んで見えた。",
          "心臓の鼓動がレールを叩く音と重なり始めた。"
        ],
        high: [
          "電車の扉が今にも大きく開きそうだ……！",
          "視界の端が砂嵐に侵食されている。もう猶予がない。",
          "切符を切る音とともに、扉の向こうで両手が持ち上がった。"
        ],
        critical: [
          "扉のロックが外れる音がした。次の一手で決めるしかない……！"
        ]
      }
    },
    {
      id: "kunekune",
      number: "第二怪",
      title: "くねくね",
      gridSize: 5,
      curseCount: 2,
      maxTurns: 7,
      allowLoadout: true,
      loadoutSlots: 2,
      location: "真夜中の田園・霧のあぜ道",
      image: "../reiso/assets/ghost_kunekune.webp",
      mapImage: "../reiso/assets/map_kunekune.webp?v=1",
      gameoverVideo: "../reiso/assets/gameover_kunekune.mp4?v=3",
      gameoverPoster: "../reiso/assets/gameover_kunekune.webp?v=3",
      accentColor: "#94a3b8",
      dangerColor: "#dc2626",
      soundProfile: "kunekune",
      gimmick: "fog_gaze",
      gimmickBadge: "濃霧履歴・視線",
      gimmickName: "濃霧履歴と視線歪み",
      gimmickDesc: "3手目以降、古い履歴が濃霧で隠れる（水晶・ロザリオで解除）。0H0BやB過多で視線が歪む。",
      curses: ["案山子の首", "泥まみれの鏡"],
      baseLoadout: {
        flashlight: 0,
        rosary: 0,
        barrier: 0,
        crystal: 0
      },
      defaultBonus: ["rosary", "barrier"],
      allowedBonusTools: ["flashlight", "rosary", "barrier", "crystal"],
      briefing: "5×5盤面にピンを2本置いて照合。除霊具を2枠持ち込める（水晶は最大1個）。",
      gameoverQuote: "……わかってしまった。あれが何なのか、理解してしまった。",
      clearQuote: "白い影は稲穂の向こうへ溶け、理解は霧と共に散った。",
      ambientLogs: {
        low: [
          "生ぬるい風が泥の匂いを運んでくる。何かが遠くで揺れている。",
          "蛙の鳴き声が、一斉にぷつりと途絶えた。",
          "見てはいけない。履歴の霧に惑わされず、照合を続けろ。"
        ],
        mid: [
          "田んぼの水面に映る白い影が、不自然に引き伸ばされている。",
          "関節の存在しない動きで、それがこちらへ向き直った。",
          "こめかみが軋む。意識が引き寄せられそうだ。"
        ],
        high: [
          "すぐそこのあぜ道で、白く細長い何かが激しくうねっている……！",
          "「あれが何なのか」分かりかけている。目を逸らせ！",
          "足元まで泥水が這い寄ってくる。急いで照合を終えろ。"
        ],
        critical: [
          "もう輪郭がはっきり見え始めている。次で終わらせろ……！"
        ]
      }
    },
    {
      id: "hasshaku",
      number: "第三怪",
      title: "八尺様",
      gridSize: 5,
      curseCount: 3,
      maxTurns: 8,
      allowLoadout: true,
      loadoutSlots: 3,
      location: "深い森の中・古い山小屋",
      image: "../reiso/assets/ghost_hasshaku.webp",
      mapImage: "../reiso/assets/map_hasshaku.webp?v=1",
      gameoverVideo: "../reiso/assets/gameover_hasshaku.mp4?v=3",
      gameoverPoster: "../reiso/assets/gameover_hasshaku.webp?v=3",
      accentColor: "#cbd5e1",
      dangerColor: "#b91c1c",
      soundProfile: "hasshaku",
      gimmick: "knock_seal",
      gimmickBadge: "ぽ…ぽ…封印",
      gimmickName: "ぽ…ぽ…列封印（3手毎）",
      gimmickDesc: "3手ごとに「ぽ…ぽ…」で1行または1列が次の1手だけ封印される。",
      knockInterval: 3,
      curses: ["砕けた地蔵の首", "呪いのわら人形", "黒髪の櫛"],
      baseLoadout: {
        flashlight: 0,
        rosary: 0,
        barrier: 0,
        crystal: 0
      },
      defaultBonus: ["crystal", "rosary", "barrier"],
      allowedBonusTools: ["flashlight", "rosary", "barrier", "crystal"],
      briefing: "5×5盤面に潜む3つの呪術具。除霊具を3枠持ち込める（水晶は最大1個）。",
      gameoverQuote: "「ぽ……ぽ……ぽ……見つけた」",
      clearQuote: "木々の向こうへ長い白い影が消え、山小屋に静かな朝霧が戻った。",
      ambientLogs: {
        low: [
          "山小屋を囲む森の奥から「ぽ……」と低い声が響いた。",
          "古い板床と囲炉裏の梁がミシッと重く軋んだ。背の高い影がある。",
          "破れた障子の隙間から、冷たい杉の匂いが流れ込んでくる。"
        ],
        mid: [
          "「ぽ……ぽ……」声がさっきより近い。森の木立を抜けてきている。",
          "縁側の影に、白い帽子の縁が見えた気がする。",
          "床を踏みしめる音ではない。もっと高い位置で何かが移動している。"
        ],
        high: [
          "「ぽっ、ぽっ、ぽっ……」山小屋の板戸を叩く音が激しくなっている！",
          "部屋の四隅から森の闇が滲み出し、空気が凍りついている。",
          "上を見上げるな。盤面に集中しろ……！"
        ],
        critical: [
          "白いワンピースが障子に張り付いている。次の一手でなければ……！"
        ]
      }
    }
  ];

  const REISO3_UPCOMING = [
    "第四怪　犬鳴トンネル（準備中）",
    "第五怪　杉沢村（準備中）",
    "第六怪　コトリバコ（準備中）",
    "第七怪〜第十怪（順次公開予定）"
  ];

  global.REISO3_TOOLS = REISO3_TOOLS;
  global.REISO3_STAGES = REISO3_STAGES;
  global.REISO3_UPCOMING = REISO3_UPCOMING;
})(window);
