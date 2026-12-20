/**
 * 霊掃（れいそう） / REISO — Stage & Tool Data Definitions
 * Data-driven structure designed for easy expansion up to 10 urban legend stages.
 */
(function (global) {
  "use strict";

  const REISO_TOOLS = {
    lineScan: {
      id: "lineScan",
      name: "霊視の懐中電灯",
      shortName: "懐中電灯",
      icon: "🔦",
      desc: "縦または横1列を走査（何回か使うと電池が切れる）。未破壊の呪術具の数を反応強度（0 / 1 / 2+）で検知。",
      costTurn: true,
      turnCost: 1,
      infinite: false,
      customizable: false
    },
    areaScan: {
      id: "areaScan",
      name: "霊感水晶",
      shortName: "水晶",
      icon: "🔮",
      desc: "指定マス周囲3×3の範囲内の未破壊呪術具の数を検知。広い盤面の絞り込みに有効。",
      costTurn: true,
      infinite: false,
      customizable: true
    },
    stake: {
      id: "stake",
      name: "破魔の杭",
      shortName: "破魔の杭",
      icon: "🔨",
      desc: "指定した1マスに打ち込み呪術具を破壊する。外れるとターンと杭を消費する。",
      costTurn: true,
      turnCost: 1,
      infinite: false,
      customizable: true
    },
    rosary: {
      id: "rosary",
      name: "ロザリオ",
      shortName: "ロザリオ",
      icon: "✝️",
      desc: "指定マスの縦1列＋横1列を1ターンで同時に貫通走査する。",
      costTurn: true,
      turnCost: 1,
      infinite: false,
      customizable: true
    },
    barrier: {
      id: "barrier",
      name: "結界石",
      shortName: "結界石",
      icon: "🪨",
      desc: "対角2マスで四隅に結界を展開（2ターン消費）。0なら内側、残り全数なら外側を暗転確定。",
      costTurn: true,
      turnCost: 2,
      infinite: false,
      customizable: true
    }
  };

  const REISO_STAGES = [
    {
      id: "kisaragi",
      number: "第一怪",
      title: "きさらぎ駅",
      subtitle: "5×5 / 呪術具 2個",
      location: "存在しない無人駅・深夜のホーム",
      gridSize: 5,
      maxTurns: 12,
      batteryRange: [6, 9],
      allowLoadout: false,
      loadoutSlots: 0,
      image: "./assets/ghost_kisaragi.webp?v=3",
      mapImage: "./assets/map_kisaragi.webp?v=1",
      gameoverVideo: "./assets/gameover_kisaragi.mp4?v=3",
      gameoverPoster: "./assets/gameover_kisaragi.webp?v=3",
      accentColor: "#38bdf8",
      dangerColor: "#e11d48",
      soundProfile: "kisaragi",
      gimmick: "flicker",
      gimmickBadge: "蛍光灯点滅",
      gimmickName: "蛍光灯の不安定な明滅",
      gimmickDesc: "危険度が高まるほど蛍光灯が激しく明滅し、視界と盤面が揺らぐ。",
      curses: [
        { id: "bell", name: "錆びた駅鈴", icon: "🔔" },
        { id: "ticket", name: "血染めの切符", icon: "🎫" }
      ],
      baseLoadout: {
        lineScan: Infinity,
        areaScan: 0,
        rosary: 0,
        barrier: 0,
        stake: 4
      },
      defaultBonus: [],
      allowedBonusTools: [],
      briefing: "懐中電灯で縦・横を照らし（何回か使うと電池が切れる）、2つの呪術具を砕け。",
      gameoverQuote: "「次は……きさらぎ……きさらぎ……お逃げになれませんよ」",
      clearQuote: "蛍光灯の唸りが止み、閉じた電車の扉の向こうから駅長の影が消えた。",
      ambientLogs: {
        low: [
          "遠くで鳴らないはずの踏切が「カン……カン……」と響いた。",
          "停まったままの電車の扉ガラス越しに、制帽の影がじっとこちらを見ている。",
          "湿った線路の鉄の匂いと、獣じみた気配が漂っている。"
        ],
        mid: [
          "天井の蛍光灯が激しく明滅し、アナウンスが逆再生で聞こえた。",
          "扉の隙間がわずかに開き、人間の骨格ではない駅長の顔が見えかけた。",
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
      subtitle: "6×6 / 呪術具 3個",
      location: "真夜中の田園・霧のあぜ道",
      gridSize: 6,
      maxTurns: 16,
      batteryRange: [6, 9],
      allowLoadout: true,
      loadoutSlots: 3,
      image: "./assets/ghost_kunekune.webp",
      mapImage: "./assets/map_kunekune.webp?v=1",
      gameoverVideo: "./assets/gameover_kunekune.mp4?v=3",
      gameoverPoster: "./assets/gameover_kunekune.webp?v=3",
      accentColor: "#94a3b8",
      dangerColor: "#dc2626",
      soundProfile: "kunekune",
      gimmick: "fog_gaze",
      gimmickBadge: "濃霧・視線",
      gimmickName: "濃霧と視線（見てはいけない）",
      gimmickDesc: "濃霧は懐中電灯が貫通せず概数（~）表示。水晶・ロザリオ・結界石・杭で霧を晴らせる。反応のある列の隣を続けて覗くと視線が合い危険が増す。",
      fogCountRange: [2, 3],
      curses: [
        { id: "scarecrow", name: "案山子の首", icon: "🌾" },
        { id: "mirror", name: "泥まみれの鏡", icon: "🪞" },
        { id: "doll", name: "縄のわら人形", icon: "🎎" }
      ],
      baseLoadout: {
        lineScan: Infinity,
        areaScan: 0,
        rosary: 0,
        barrier: 0,
        stake: 4
      },
      defaultBonus: ["areaScan", "rosary", "stake"],
      allowedBonusTools: ["areaScan", "rosary", "barrier", "stake"],
      briefing: "6×6の霧の盤面に呪術具が3つ。水晶・ロザリオ・結界石・杭から3枠を持ち込める。",
      gameoverQuote: "……わかってしまった。あれが何なのか、理解してしまった。",
      clearQuote: "白い影は稲穂の向こうへ溶け、理解は霧と共に散った。",
      ambientLogs: {
        low: [
          "生ぬるい風が泥の匂いを運んでくる。何かが遠くで揺れている。",
          "蛙の鳴き声が、一斉にぷつりと途絶えた。",
          "見てはいけない。輪郭を追わず、計器だけを見ろ。"
        ],
        mid: [
          "田んぼの水面に映る白い影が、不自然に引き伸ばされている。",
          "関節の存在しない動きで、それがこちらへ向き直った。",
          "こめかみが軋む。意識が引き寄せられそうだ。"
        ],
        high: [
          "すぐそこのあぜ道で、白く細長い何かが激しくうねっている……！",
          "「あれが何なのか」分かりかけている。目を逸らせ！",
          "足元まで泥水が這い寄ってくる。急いで破壊しろ。"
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
      subtitle: "7×7 / 呪術具 3個",
      location: "深い森の中・古い山小屋",
      gridSize: 7,
      maxTurns: 18,
      batteryRange: [7, 9],
      allowLoadout: true,
      loadoutSlots: 4,
      image: "./assets/ghost_hasshaku.webp",
      mapImage: "./assets/map_hasshaku.webp?v=1",
      gameoverVideo: "./assets/gameover_hasshaku.mp4?v=3",
      gameoverPoster: "./assets/gameover_hasshaku.webp?v=3",
      accentColor: "#cbd5e1",
      dangerColor: "#b91c1c",
      soundProfile: "hasshaku",
      gimmick: "knock_forest",
      gimmickBadge: "妨害音・深森",
      gimmickName: "ぽ…ぽ…妨害と深森外周",
      gimmickDesc: "3手ごとに「ぽ…ぽ…」の妨害で未確定の1行または1列が1手凍結される。外周マスで杭を外すと枝が折れ、2手分進行する。",
      knockInterval: 3,
      forestEdgePenalty: 2,
      curses: [
        { id: "jizo", name: "砕けた地蔵の首", icon: "🗿" },
        { id: "straw", name: "呪いのわら人形", icon: "🪆" },
        { id: "comb", name: "黒髪の櫛", icon: "🪮" }
      ],
      baseLoadout: {
        lineScan: Infinity,
        areaScan: 0,
        rosary: 0,
        barrier: 0,
        stake: 4
      },
      defaultBonus: ["rosary", "barrier", "areaScan", "stake"],
      allowedBonusTools: ["areaScan", "rosary", "barrier", "stake"],
      briefing: "深い森の山小屋に潜む3つの呪術具。電池の切れる前にロザリオや結界石で掃え。",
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

  // Future roster teaser (shown on stage select screen)
  const REISO_UPCOMING = [
    "第四怪　犬鳴トンネル（準備中）",
    "第五怪　杉沢村（準備中）",
    "第六怪　コトリバコ（準備中）",
    "第七怪〜第十怪（順次公開予定）"
  ];

  global.REISO_TOOLS = REISO_TOOLS;
  global.REISO_STAGES = REISO_STAGES;
  global.REISO_UPCOMING = REISO_UPCOMING;
})(window);
