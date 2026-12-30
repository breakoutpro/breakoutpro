import { mtx } from "./moodI18n.js";

// BreakoutPro - screens/moodListen.js
// Dec 30 (his ask): Listen speaks a short, clear script about the market in the app's language.
// Built fresh from the page's current numbers each time Listen is pressed. English numbers are
// spelled out (25,079 -> "twenty five thousand seventy nine"); other languages get plain digits
// with no commas, which their phone voices read in that language.
// Pure functions, no React. Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }
var ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen",
  "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
var TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
function under1000(n){
  var out = [];
  if(n >= 100){ out.push(ONES[Math.floor(n / 100)] + " hundred"); n = n % 100; }
  if(n >= 20){ out.push(TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "")); }
  else if(n > 0 || !out.length){ out.push(ONES[n]); }
  return out.join(" ");
}
// Whole numbers in words, e.g. 25079 -> "twenty five thousand seventy nine".
export function numWordsEn(v){
  var n = Math.round(Math.abs(v)), parts = [];
  if(n == 0) return "zero";
  var units = [[1000000000, "billion"], [1000000, "million"], [1000, "thousand"]];
  units.forEach(function(u){ if(n >= u[0]){ parts.push(under1000(Math.floor(n / u[0])) + " " + u[1]); n = n % u[0]; } });
  if(n > 0) parts.push(under1000(n));
  return parts.join(" ");
}
// A percent such as 0.62 -> "zero point six two" (English) or "0.62".
function pctSay(lang, v){
  var t = Math.abs(v).toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  if(lang != "en") return t;
  var bits = t.split(".");
  return numWordsEn(Number(bits[0])) + (bits[1] ? " point " + bits[1].split("").map(function(d){ return ONES[Number(d)]; }).join(" ") : "");
}
function numSay(lang, v){ return lang == "en" ? numWordsEn(v) : String(Math.round(v)); }

// Dec 30 (his ask, round 2): the script names the sectors that moved the market, with their %.
// Order: 1 mood and how the market is, 2 the weakest (or strongest) sectors by name and % as the
// main drag (or lift), banks too, 3 VIX and rupee / dollar, 4 what works the other way, 5 the
// NIFTY level and what would change the mood. Each language has its own natural sentences
// (moodI18n "ls_" keys), not a word-for-word copy of the English.
// in: { lang, mood:{score}, niftyChg, rows (moodReasonsRanked), sectors:[{name, chgPct}], bankChg, levels (nextLevels) }
export function listenScript(inp){
  var x = inp || {}, L = x.lang || "en", out = [];
  var t = function(k, v){ return mtx(L, "ls_" + k, v); };
  var score = x.mood && isNum(x.mood.score) ? x.mood.score : null;
  var dir = isNum(x.niftyChg) && x.niftyChg != 0 ? (x.niftyChg < 0 ? -1 : 1) : (score != null ? (score <= 50 ? -1 : 1) : 0);
  if(score != null) out.push(t(score <= 40 ? "s1_weak" : (score > 60 ? "s1_strong" : "s1_mixed"), { s:numSay(L, score) }));
  var andW = t("and_w");
  var joinList = function(a){
    if(a.length < 2) return a.join("");
    return a.slice(0, -1).join(", ") + (andW == "," ? ", " : " " + andW + " ") + a[a.length - 1];
  };
  // 2. Sectors: the three that fell most on a falling day (rose most on a rising day), by name and %.
  var secs = (x.sectors || []).filter(function(s){ return s && s.name && isNum(s.chgPct) && (dir < 0 ? s.chgPct < 0 : s.chgPct > 0); })
    .sort(function(a, b){ return dir < 0 ? a.chgPct - b.chgPct : b.chgPct - a.chgPct; }).slice(0, 3);
  if(dir != 0 && secs.length){
    var item = function(s){ return s.name + (L == "en" ? (dir < 0 ? " down " : " up ") : " ") + t("pct", { p:pctSay(L, s.chgPct) }); };
    out.push(t(dir < 0 ? "s2_down" : "s2_up", { list:joinList(secs.map(item)) }));
  }
  if(dir < 0 && isNum(x.bankChg) && x.bankChg < 0) out.push(t("bank_weak"));
  if(dir > 0 && isNum(x.bankChg) && x.bankChg > 0) out.push(t("bank_strong"));
  // 3. VIX, then rupee and dollar, when they push the same way as the market.
  var row = function(k){ return (x.rows || []).filter(function(r){ return r.key == k && !r.missing; })[0]; };
  var lead = dir < 0 ? "down" : "up";
  var vix = row("vix"), fx = row("usdinr"), dxy = row("dollar");
  if(dir != 0 && vix && vix.tone == lead) out.push(t(vix.dir == "up" ? "x_vix_up" : "x_vix_down"));
  var fxOn = dir != 0 && fx && fx.tone == lead, dxyOn = dir != 0 && dxy && dxy.tone == lead;
  var good = dir > 0 ? "good" : "bad";
  if(fxOn && dxyOn) out.push(t("x_fx_" + good));
  else if(fxOn) out.push(t("x_rupee_" + good));
  else if(dxyOn) out.push(t("x_dollar_" + good));
  // 4. What works the other way: crude, foreign funds, world markets.
  var counter = ["crude", "fii", "global"].map(row).filter(function(r){ return r && dir != 0 && r.tone && r.tone != "flat" && r.tone != lead; })
    .map(function(r){ return t("c_" + r.key + "_" + r.dir); });
  if(counter.length) out.push(t(dir < 0 ? "s4_support" : "s4_pressure", { x:joinList(counter) }));
  // 5. The level, and what would change the mood.
  var lv = x.levels;
  if(lv){
    if(lv.state == "below") out.push(t("lv_below", { d:numSay(L, lv.down) }));
    else if(lv.state == "above") out.push(t("lv_above", { u:numSay(L, lv.up) }));
    else out.push(t("lv_inside", { d:numSay(L, lv.down), u:numSay(L, lv.up) }));
  }
  return out;
}

// Rough speaking time in seconds at the app's voice rate (0.95): about 2.4 English words a second.
export function listenSeconds(sentences){
  var words = (sentences || []).join(" ").split(/\s+/).filter(function(w){ return w; }).length;
  return Math.round(words / 2.4);
}
