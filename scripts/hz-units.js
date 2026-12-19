/* His class's L1 认写字表, and where he stands with each character.

   Shared by two pages, so they can never disagree: Word Cards (wordcards.html)
   practises and records, and the grown-ups' 📊 page on Josh's home
   (scripts/main.js) shows the count per unit. Pure, no DOM; dual export.

   UNITS: unit by unit, exactly as printed: [会认 (read), 会写 (write)]. Units
   1-5 are the list the owner re-sent in 2026-12 (unit 5 has 后, 从 and 又 where
   the first photo had 们, 要 and 去); 6-8 are the first photo. Every character on
   it is a Word Cards card (on the 中文 cards or in 新字), and a test holds this
   table to its own independent transcription of the photo.

   A character's record (Word Cards' wc-hz-seen) is { d: [the last few DAYS he
   got it right first time], m: 1 if ever missed }. KNOWN: right on HZ_KNOWN
   different days and not on 还要练. SHAKY: practised, not yet known. NEW: never
   practised. Different DAYS, not taps: three right in one sitting is
   short-term memory, three across a week is learning. */
(function (root) {
  "use strict";
const UNITS = [
  ["一二三四五人六七八个我九十几岁你好喜欢是小兔虫", "一二三八人六十七小"],
  ["爸妈哥了山水爷奶画鸟猫很大这家妹的喜有弟姐爱", "四五了山水大个"],
  ["太阳月石也风雨雪因为出来星云天空里住白飞上下头两", "月风雨云出天白上下"],
  ["只什么鸡鸭说蓝黑红色会可以马不黄彩羽毛吗在羊尖牙鱼", "只什么飞虫毛不羊在"],
  ["玩和牛动为日看见后半从又打还他到海边穿衣今晚开心起", "牛也日半去衣开心"],
  ["吃都饿香土豆瓜米果种树长多最气高种子没早中午喝肉", "今吃土米长子气早中"],
  ["学生课校点分文书饭唱同狗本草第带给写字手发灯光", "点生分文本书百字手光"],
  ["春听绿花甜冷热夏冬现过节做秋火走行动西房谁朵金叶", "听花冬火秋走朵叶"],
];
  const HZ_KNOWN = 3;
  const DAY = /^\d{4}-\d\d-\d\d$/;
  // A stored record, checked: a hand-edited or half-written save must give a
  // smaller number, never a broken page. Null if it is not a record at all.
  function cleanEntry(e) {
    if (!e || typeof e !== "object" || Array.isArray(e)) return null;
    const d = Array.isArray(e.d) ? e.d.filter((x, k, a) => typeof x === "string" && DAY.test(x) && a.indexOf(x) === k) : [];
    // A record that holds no right day and no miss says nothing about him: it
    // is junk, and he has not practised that character. (Word Cards never
    // writes one — every mark is a day or a miss.)
    if (!d.length && !e.m) return null;
    return { d: d.slice(-HZ_KNOWN), m: e.m ? 1 : 0 };
  }
  // "known", "shaky" or "new" — the ONE rule.
  function stateOf(entry, inPile) {
    if (!entry) return "new";
    return entry.d.length >= HZ_KNOWN && !inPile ? "known" : "shaky";
  }
  // A unit's 会认 row (n from 0) without repeats — what "of N" counts.
  function unitChars(n) {
    return UNITS[n] ? [...UNITS[n][0]].filter((h, k, a) => a.indexOf(h) === k) : [];
  }
  const api = { UNITS, HZ_KNOWN, cleanEntry, stateOf, unitChars };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.HzUnits = api;
})(typeof window !== "undefined" ? window : null);
