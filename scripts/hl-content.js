// 华丽的游戏 — ALL editable content for Grandma Huali's world (entered from
// the front door's 👵🏻 tile — the old name gate was removed by request). Every
// visible string is simplified Chinese (she reads fluently — text is first-class
// here, the opposite of Josh's non-reader law). Cultural facts (poems, idioms,
// zodiac order, festivals, measure words…) are restated as ground truth in
// tests/hl-content.test.js so no answer can ever silently go wrong.
// Works in the browser (window.HualiContent) AND Node tests (module.exports).

(function (global) {
  const CONTENT = {
    TITLE: "华丽的游戏",
    GREETING: "华丽，你好！欢迎回来！",

    // ---- Framework voice lines for zh games (mirrors PRAISE/TRYAGAIN) ----
    PRAISE: ["太棒了！", "真厉害！", "好极了！", "答对了！", "您真棒！"],
    TRYAGAIN: ["再试试。", "再想一想。", "差一点，再来。"],
    AGAIN_LABEL: "再来 🔁",

    // ---- Categories (7, mirrors Josh's launcher) ----
    CATEGORIES: [
      { id: "hlc-tiles", icon: "🀄", title: "麻将牌艺", color: "#c62828" },
      { id: "hlc-words", icon: "📜", title: "诗词成语", color: "#ad6800" },
      { id: "hlc-memory", icon: "🧠", title: "记忆锻炼", color: "#7a4fd0" },
      { id: "hlc-math", icon: "🧮", title: "心算算术", color: "#1769aa" },
      { id: "hlc-culture", icon: "🎆", title: "民俗文化", color: "#b23c17" },
      { id: "hlc-eyes", icon: "👁️", title: "眼明手快", color: "#2e7d32" },
      { id: "hlc-calm", icon: "🍵", title: "静心时光", color: "#00796b" },
    ],
    STICKERS_TITLE: "🏮 我的贴纸",
    STICKERS_TILE: "贴纸",
    NEW_STICKER: "新贴纸！",
    NEW_STICKER_SAY: "您得到一张新贴纸！",
    GOLD_CUP: "金奖杯！",
    GOLD_CUP_SAY: "这一类游戏全部完成！送您一座金奖杯！",
    newStickers(n) { return "看，" + (n === 2 ? "两" : CONTENT.cnNum(n)) + "张新贴纸！"; },
    SURPRISE_TILE: "随便玩",
    BRAND: "华丽的游戏",      // the top bar's name while inside her world
    HOME_LABEL: "回主页",     // 🏠 — a category screen back to HER home
    HOME_EXIT_LABEL: "回大门", // 🚪 — her home out to the front door

    // Deterministic sticker pool (Chinese motifs; picked by a stable hash).
    STICKER_POOL: ["🏮", "🧧", "🐉", "🐼", "🍵", "🥟", "🥮", "🌸", "💮", "🌕", "🐭", "🐮", "🐯", "🐰", "🐍", "🐴", "🐑", "🐵", "🐔", "🐶", "🐷", "🐲", "🦚", "🌺", "🍊"],

    // ---- 🀄 Tiles: suits + numbers (drawn as text tiles — no flaky glyphs) ----
    TILE_NUMBERS: ["一", "二", "三", "四", "五", "六", "七", "八", "九"],
    TILE_SUITS: ["万", "筒", "条"],

    // ---- 📜 Tang poems (each: title, author, 4 lines — verified classics) ----
    POEMS: [
      { title: "静夜思", author: "李白", lines: ["床前明月光", "疑是地上霜", "举头望明月", "低头思故乡"] },
      { title: "春晓", author: "孟浩然", lines: ["春眠不觉晓", "处处闻啼鸟", "夜来风雨声", "花落知多少"] },
      { title: "悯农", author: "李绅", lines: ["锄禾日当午", "汗滴禾下土", "谁知盘中餐", "粒粒皆辛苦"] },
      { title: "登鹳雀楼", author: "王之涣", lines: ["白日依山尽", "黄河入海流", "欲穷千里目", "更上一层楼"] },
      { title: "咏鹅", author: "骆宾王", lines: ["鹅鹅鹅", "曲项向天歌", "白毛浮绿水", "红掌拨清波"] },
    ],

    // ---- 📜 Idioms: the last character is blanked; distractors must NOT form
    // another real idiom (verified in the truth test) ----
    IDIOMS: [
      { text: "画蛇添足", blank: 3, wrong: ["手", "头"] },
      { text: "守株待兔", blank: 3, wrong: ["鱼", "鸟"] },
      { text: "井底之蛙", blank: 3, wrong: ["鱼", "龟"] },
      { text: "亡羊补牢", blank: 3, wrong: ["门", "窗"] },
      { text: "对牛弹琴", blank: 3, wrong: ["鼓", "琵"] },
      { text: "马到成功", blank: 3, wrong: ["家", "名"] },
      { text: "一箭双雕", blank: 3, wrong: ["鹰", "虎"] },
      { text: "拔苗助长", blank: 3, wrong: ["高", "大"] },
      { text: "半途而废", blank: 3, wrong: ["停", "退"] },
      { text: "雪中送炭", blank: 3, wrong: ["花", "衣"] },
    ],

    // ---- 📜 Measure words (量词) — each noun's ONE correct measure word ----
    MEASURE_WORDS: [
      { noun: "马", emoji: "🐴", mw: "匹" },
      { noun: "牛", emoji: "🐮", mw: "头" },
      { noun: "鱼", emoji: "🐟", mw: "条" },
      { noun: "鸟", emoji: "🐦", mw: "只" },
      { noun: "书", emoji: "📖", mw: "本" },
      { noun: "伞", emoji: "☂️", mw: "把" },
      { noun: "车", emoji: "🚗", mw: "辆" },
      { noun: "花", emoji: "🌸", mw: "朵", alsoOk: ["把"] }, // 一把花 is valid too — never a "wrong" choice (审计)
      { noun: "衣服", emoji: "👕", mw: "件" },
      // 鞋: 双 (a pair) is the taught answer — shown as a PAIR so it reads
      // unambiguously; 只 (one shoe) is also valid Chinese, so it's marked alsoOk
      // and never offered as a "wrong" distractor.
      { noun: "鞋", emoji: "👟👟", mw: "双", alsoOk: ["只"] },
    ],

    // ---- 📜 Antonym pairs (反义词) ----
    ANTONYMS: [
      { a: "大", b: "小" }, { a: "上", b: "下" }, { a: "左", b: "右" }, { a: "多", b: "少" },
      { a: "高", b: "矮" }, { a: "长", b: "短" }, { a: "快", b: "慢" }, { a: "冷", b: "热" },
    ],

    // ---- 📜 Character hunts: find the target among same-radical lookalikes ----
    HUNT_CHARS: ["福", "祝", "礼", "神", "视", "祖"],
    // Similar-looking character pairs (the classic 我我我找我我 eye puzzle).
    CHAR_PAIRS: [
      { a: "我", b: "找" }, { a: "大", b: "太" }, { a: "天", b: "夫" },
      { a: "己", b: "已" }, { a: "日", b: "目" }, { a: "王", b: "玉" },
    ],

    // ---- 🧠 Memory: the dish list to remember (记菜单) ----
    DISHES: ["红烧肉", "清蒸鱼", "麻婆豆腐", "饺子", "青菜", "米饭", "汤圆", "包子", "炒面", "馄饨"],
    // Ordered life sequences (先后顺序) — first → last.
    SEQUENCES: [
      { name: "种花", steps: ["播种", "浇水", "发芽", "开花"] },
      { name: "包饺子", steps: ["和面", "擀皮", "包馅", "下锅"] },
      { name: "一天", steps: ["早上", "中午", "下午", "晚上"] },
    ],
    // …and what stands in for each step's picture if it is ever lost
    STEP_EMOJI: [["🌰", "💧", "🌱", "🌸"], ["🥣", "🍞", "🥟", "🍲"], ["🌅", "☀️", "🌇", "🌙"]],
    // 泡茶 order (its own calm-culture game) + one icon per step (index-matched).
    TEA_STEPS: ["烧水", "放茶叶", "倒热水", "慢慢品"],
    TEA_EMOJI: ["🫖", "🍃", "💧", "🍵"],

    // ---- 🧮 Market items with honest prices (元) ----
    MARKET: [
      { name: "白菜", emoji: "🥬", price: 2 },
      { name: "胡萝卜", emoji: "🥕", price: 3 },
      { name: "苹果", emoji: "🍎", price: 5 },
      { name: "鸡蛋", emoji: "🥚", price: 4 },
      { name: "玉米", emoji: "🌽", price: 1 },
      { name: "橘子", emoji: "🍊", price: 6 },
    ],

    // ---- 🏮 Zodiac (生肖) — the canonical 12, in order ----
    ZODIAC: [
      { name: "鼠", emoji: "🐭" }, { name: "牛", emoji: "🐮" }, { name: "虎", emoji: "🐯" },
      { name: "兔", emoji: "🐰" }, { name: "龙", emoji: "🐲" }, { name: "蛇", emoji: "🐍" },
      { name: "马", emoji: "🐴" }, { name: "羊", emoji: "🐑" }, { name: "猴", emoji: "🐵" },
      { name: "鸡", emoji: "🐔" }, { name: "狗", emoji: "🐶" }, { name: "猪", emoji: "🐷" },
    ],

    // ---- 🏮 Festivals: sort the custom/food to its festival (2 sets, 3 bins) ----
    FESTIVAL_SETS: [
      { name: "festivals1", bins: [
        { label: "春节", emoji: "🧧", why: "春节吃饺子、贴春联、发红包。", items: ["饺子", "红包", "春联"] },
        { label: "端午节", emoji: "🛶", why: "端午节吃粽子、赛龙舟。", items: ["粽子", "龙舟", "艾草"] },
        { label: "中秋节", emoji: "🌕", why: "中秋节吃月饼、赏月。", items: ["月饼", "赏月", "嫦娥"] },
      ] },
      { name: "festivals2", bins: [
        { label: "元宵节", emoji: "🏮", why: "元宵节吃汤圆、看花灯。", items: ["汤圆", "花灯", "猜灯谜"] },
        { label: "重阳节", emoji: "⛰️", why: "重阳节登高、赏菊花。", items: ["登高", "菊花", "敬老"] },
        { label: "七夕节", emoji: "🌌", why: "七夕节看鹊桥、讲牛郎织女。", items: ["鹊桥", "牛郎织女", "乞巧"] }, // 春节 shared 汤圆/花灯-adjacent customs with 元宵节 (审计) — 七夕 has zero overlap
      ] },
    ],

    // ---- 🏮 Regional dishes (各地名菜): dish → its famous home city ----
    REGIONAL: [
      { dish: "烤鸭", city: "北京" },
      { dish: "麻辣火锅", city: "四川" },
      { dish: "点心", city: "广东" },
      { dish: "拉面", city: "兰州" },
      { dish: "小笼包", city: "上海" },
      { dish: "刀削面", city: "山西" },
    ],

    // ---- 🏮 Chinese seasons (四季): each item belongs to ONE season ----
    HL_SEASONS: [
      { name: "春", icon: "🌱", tint: "#e8f8e0", items: ["燕子", "桃花", "发芽"] },
      { name: "夏", icon: "☀️", tint: "#fff3c9", items: ["荷花", "西瓜", "知了"] },
      { name: "秋", icon: "🍂", tint: "#ffe1c4", items: ["菊花", "落叶", "大雁"] },
      { name: "冬", icon: "❄️", tint: "#dff1ff", items: ["雪花", "腊梅", "冰"] },
    ],

    // ---- 🏮 Opera masks (京剧脸谱) — a VISUAL pairing game (no lore claims) ----
    MASK_COLORS: ["#c62828", "#1a1a1a", "#f5f5f5", "#1769aa", "#f9a825", "#2e7d32"],

    // ---- 🏮 Classic folk riddles (猜灯谜) — traditional, public-domain 谜语.
    // Answers are the canonical ones; wrong choices must never also fit (the
    // truth test asserts they differ from the answer).
    RIDDLES: [
      { q: "麻屋子，红帐子，里头睡个白胖子。", a: "花生", emoji: "🥜", wrong: ["核桃", "鸡蛋"] },
      { q: "千条线，万条线，掉到水里看不见。", a: "雨", emoji: "🌧️", wrong: ["雪", "风"] },
      { q: "五个兄弟，住在一起，名字不同，高矮不齐。", a: "手指", emoji: "🖐️", wrong: ["筷子", "牙齿"] },
      { q: "有时落在山腰，有时挂在树梢，有时像面圆镜，有时像把镰刀。", a: "月亮", emoji: "🌙", wrong: ["太阳", "星星"] },
      { q: "身穿绿衣裳，肚里水汪汪，生的子儿多，个个黑脸膛。", a: "西瓜", emoji: "🍉", wrong: ["冬瓜", "葡萄"] },
      { q: "一个小姑娘，坐在水中央，身穿粉红袄，坐在绿船上。", a: "荷花", emoji: "💮", wrong: ["桃花", "菊花"] },
    ],

    // ---- 👁️ Eye games: pools ----
    // Only 🏮 is a 灯笼; the distractors are clearly NOT lanterns (a balloon and
    // a wind-chime — the old 🪔 oil-lamp read as lamp-like and could give pause).
    LANTERN_POOL: ["🏮", "🎈", "🎐"],
    // Each pond creature carries its correct 量词 so the count prompt stays on
    // message (the site teaches 鱼→条 elsewhere): 金鱼→条, 鸭子/乌龟→只, 荷花→朵.
    KOI_POOL: [
      { emoji: "🐟", name: "金鱼", mw: "条" }, { emoji: "🦆", name: "鸭子", mw: "只" },
      { emoji: "🐢", name: "乌龟", mw: "只" }, { emoji: "💮", name: "荷花", mw: "朵" },
    ],
    SPOT_POOL: ["🍵", "🏮", "🥟", "🌸", "🐼", "🧧", "🍊", "🥮", "🎐", "🐉"],
    // What each of those is CALLED. Sound is her primary instruction channel, so
    // anything spoken has to be a WORD — 什么变了 and 两幅找不同 used to say
    // `"对！" + emoji + "变成了" + emoji + "！"`, which a Chinese TTS voice reads
    // as "对！变成了！" (nothing at all for the pictures). Same defect Josh's
    // world already fixed by speaking "the fire extinguisher" instead of 🧯.
    // ONE owner, so all three SPOT_POOL games (什么变了 / 两幅找不同 / 找一找)
    // agree — and it doubles as the aria-label, which was also a bare emoji.
    // hl-content.test.js fails if a pool emoji has no name here.
    SPOT_NAMES: {
      "🍵": "茶杯", "🏮": "灯笼", "🥟": "饺子", "🌸": "樱花", "🐼": "熊猫",
      "🧧": "红包", "🍊": "橘子", "🥮": "月饼", "🎐": "风铃", "🐉": "龙",
    },
    // Two-clue hunt (按提示找): color + shape lattice, in Chinese.
    HL_HUNT_COLORS: [
      { key: "红色", hex: "#c62828" }, { key: "金色", hex: "#f9a825" }, { key: "绿色", hex: "#2e7d32" },
    ],
    HL_HUNT_SHAPES: ["圆形", "方形", "三角"],

    // ---- 🧠 Chinese percussion trio for the echo game (照样敲) ----
    ECHO_INSTRUMENTS: [
      { name: "鼓", emoji: "🥁", sound: "drum", color: "#c62828" },
      { name: "锣", emoji: "🔔", sound: "gong", color: "#f9a825" },
      { name: "木鱼", emoji: "🐟", sound: "woodfish", color: "#8d6e63" },
    ],

    // ---- 🍵 Calm: the pentatonic scale (五声音阶 — 宫商角徵羽) ----
    PENTATONIC: [
      { name: "宫", freq: 261.63 },  // do (C4)
      { name: "商", freq: 293.66 },  // re (D4)
      { name: "角", freq: 329.63 },  // mi (E4)
      { name: "徵", freq: 392.00 },  // sol (G4)
      { name: "羽", freq: 440.00 },  // la (A4)
    ],
    // Moon phases new → full (月亮圆缺), waxing order.
    MOON: ["🌑", "🌒", "🌓", "🌔", "🌕"],
    // What each phase is CALLED. Sound is her primary channel, and 月亮圆缺 was
    // the one quiz in her world that never restated its own answer — every
    // sibling says "对！是兔！" / "找到了！是四筒！" / "西瓜是夏天的" while the
    // moon game said only "月亮就是这样慢慢变圆的", so the game ABOUT phases
    // never once named a phase. This table is the single owner (spoken line +
    // the chip's aria, which was a bare "月相" on all three). Same shape as
    // SPOT_NAMES; hl-content.test.js fails if a phase has no name.
    MOON_NAMES: {
      "🌑": "新月", "🌒": "蛾眉月", "🌓": "上弦月", "🌔": "盈凸月", "🌕": "满月",
    },
    // Breathing (深呼吸) spoken pacing lines.
    BREATHE: { in: "吸气……", out: "呼气……", done: "真舒服。心静自然凉。" },
    // Chinese numerals, so a spoken ordinal is a WORD and not a digit glyph:
    // 描福字 used to say the bare "1".."7" it prints in the dot, which is the
    // digit-shaped cousin of speaking a picture.
    CN_NUM: ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"],
    // …and on past ten: 十三 for the thirteenth
    cnNum(n) { return (n > 10 ? (n > 19 ? CONTENT.CN_NUM[Math.floor(n / 10) - 1] : "") + "十" : "") + (n > 10 && n % 10 === 0 ? "" : CONTENT.CN_NUM[(n - 1) % 10]); },
    // 福, stroke by stroke, as it is really written: the shape of each of its 13
    // strokes and the line down its middle, in the order and the direction the brush
    // goes (a 1024 box, y running up). From hanzi-writer-data / Make Me a Hanzi,
    // used under the ARPHIC PUBLIC LICENSE (ARPHICPL.TXT at the repo root), unchanged.
    // Never edit one by hand; `name` is what the stroke is called.
    FU_STROKES: [
      { name: "点", mid: [[269,816],[364,767],[393,726]],
        shape: "M 298 770 Q 329 748 361 719 Q 377 706 395 707 Q 408 708 412 724 Q 416 742 404 775 Q 397 796 361 809 Q 277 830 264 823 Q 258 819 261 804 Q 265 791 298 770 Z" },
      { name: "横撇", mid: [[81,524],[139,511],[223,532],[307,563],[351,558],[324,493],[242,377],[178,304],[121,250],[39,191]],
        shape: "M 270 379 Q 298 416 329 460 Q 363 514 412 548 Q 428 558 415 574 Q 396 590 367 601 Q 345 611 327 599 Q 237 541 87 534 Q 74 537 71 528 Q 68 518 83 508 Q 120 480 138 483 Q 156 486 288 537 Q 306 544 310 536 Q 314 527 302 505 Q 220 358 48 203 Q 33 193 36 189 Q 39 186 52 191 Q 148 236 245 349 L 270 379 Z" },
      { name: "竖", mid: [[269,371],[287,312],[284,197],[272,75],[277,14]],
        shape: "M 245 349 Q 260 301 261 264 Q 261 174 242 99 Q 230 50 265 9 L 266 7 Q 282 -8 294 17 Q 307 56 307 99 Q 308 262 315 299 Q 322 324 313 334 Q 280 373 270 379 C 247 398 236 378 245 349 Z" },
      { name: "点", mid: [[335,396],[376,355],[386,336]],
        shape: "M 328 383 Q 364 323 383 320 Q 395 317 402 332 Q 405 342 399 362 Q 389 386 335 406 Q 328 409 325 399 Q 324 392 328 383 Z" },
      { name: "横", mid: [[529,740],[552,734],[601,736],[748,774],[797,774]],
        shape: "M 537 750 Q 500 743 527 727 Q 572 703 627 718 Q 694 734 766 750 Q 799 759 804 763 Q 813 772 808 780 Q 801 792 770 798 Q 739 804 709 791 Q 672 778 632 767 Q 589 757 537 750 Z" },
      { name: "竖", mid: [[499,619],[529,594],[564,446]],
        shape: "M 548 618 Q 538 624 505 628 Q 493 631 491 626 Q 485 619 493 605 Q 518 559 535 484 Q 539 462 552 447 Q 570 426 574 441 Q 577 448 577 460 L 575 491 Q 562 561 559 587 C 556 615 556 615 548 618 Z" },
      { name: "横折", mid: [[557,615],[569,606],[724,642],[752,636],[775,610],[753,546],[727,528]],
        shape: "M 771 520 Q 793 578 819 596 Q 834 614 820 630 Q 804 643 755 666 Q 740 673 671 646 Q 614 631 548 618 C 519 612 530 579 559 587 Q 565 588 576 592 Q 643 605 706 618 Q 722 622 729 615 Q 736 609 735 595 Q 729 555 721 522 C 714 493 760 492 771 520 Z" },
      { name: "横", mid: [[581,468],[592,477],[718,501],[764,504],[787,496]],
        shape: "M 577 460 Q 584 459 596 461 Q 656 474 785 488 Q 795 489 796 497 Q 796 504 771 520 C 755 531 750 529 721 522 Q 639 501 575 491 C 545 486 547 461 577 460 Z" },
      { name: "竖", mid: [[432,380],[460,358],[480,324],[505,117],[520,65]],
        shape: "M 476 375 Q 458 385 438 391 Q 431 394 426 388 Q 417 382 427 371 Q 469 304 473 152 Q 474 85 514 60 L 515 59 Q 533 53 535 85 L 535 86 L 533 119 Q 512 263 510 336 C 509 358 503 361 476 375 Z" },
      { name: "横折", mid: [[486,375],[495,366],[520,358],[819,414],[840,411],[862,397],[877,379],[876,369],[851,169],[842,123],[822,87],[823,30]],
        shape: "M 770 108 Q 780 83 804 33 Q 813 15 823 16 Q 839 19 849 45 Q 873 94 889 233 Q 899 335 923 364 Q 939 385 927 398 Q 905 420 856 441 Q 837 451 803 439 Q 677 393 476 375 C 446 372 480 333 510 336 Q 522 335 534 338 Q 573 347 625 356 L 667 364 Q 718 376 787 387 Q 815 391 827 379 Q 851 336 816 147 Q 815 131 806 128 Q 802 125 781 137 C 753 149 758 136 770 108 Z" },
      { name: "横", mid: [[553,224],[716,258],[763,253]],
        shape: "M 686 230 Q 725 237 758 242 Q 783 246 773 260 Q 761 275 735 279 Q 716 282 688 274 L 637 259 Q 591 246 551 234 Q 533 230 556 215 Q 566 208 586 211 Q 611 217 638 220 L 686 230 Z" },
      { name: "竖", mid: [[633,353],[661,330],[661,166],[645,142]],
        shape: "M 681 142 Q 682 190 686 230 L 688 274 Q 694 338 689 345 Q 679 355 667 364 C 643 382 617 385 625 356 Q 634 328 637 259 L 638 220 Q 638 184 639 134 C 640 104 680 112 681 142 Z" },
      { name: "横", mid: [[540,92],[551,104],[571,108],[771,132]],
        shape: "M 535 86 Q 544 85 555 86 Q 622 101 770 108 C 800 109 805 120 781 137 Q 771 144 766 148 Q 748 158 681 142 L 639 134 Q 581 127 533 119 C 503 114 505 88 535 86 Z" },
    ],
  };

  if (typeof module !== "undefined" && module.exports) module.exports = CONTENT;
  else global.HualiContent = CONTENT;
})(typeof window !== "undefined" ? window : globalThis);
