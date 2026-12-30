import { mtx } from "./moodI18n.js";

// BreakoutPro - screens/moodListen.js
// Dec 30 (his ask): Listen says the page in about 30 seconds, in this order and nothing else -
// the mood score, the top 3 reasons, crude and dollar, the key level, and what would change it.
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

// in: { lang, mood:{score, wordKey}, view (reasonsView), niftyChg, rows (moodReasonsRanked), levels (nextLevels) }
// out: the sentences to speak, in order.
export function listenScript(inp){
  var x = inp || {}, L = x.lang || "en", out = [];
  if(x.mood && isNum(x.mood.score)) out.push(mtx(L, "s_mood", { s:numSay(L, x.mood.score), w:mtx(L, "w_" + x.mood.wordKey) }));
  var top = x.view && x.view.main ? x.view.main.filter(function(r){ return !r.missing; }).slice(0, 3) : [];
  if(top.length){
    var said = top.map(function(r){ return mtx(L, "r_" + r.key + "_" + (r.dir || "flat")); }).join(", ");
    var k = isNum(x.niftyChg) ? (x.niftyChg < 0 ? "s_r_down" : (x.niftyChg > 0 ? "s_r_up" : "s_r_flat")) : "s_r_flat";
    out.push(mtx(L, k, { r:said }));
  }
  var byKey = function(key){ return (x.rows || []).filter(function(r){ return r.key == key && isNum(r.chg) && r.chg != 0; })[0]; };
  var crude = byKey("crude"), dollar = byKey("dollar");
  if(crude) out.push(mtx(L, crude.chg > 0 ? "s_crude_up" : "s_crude_down", { p:pctSay(L, crude.chg) }));
  if(dollar) out.push(mtx(L, dollar.chg > 0 ? "s_dollar_up" : "s_dollar_down", { p:pctSay(L, dollar.chg) }));
  var lv = x.levels;
  if(lv){
    if(lv.state == "below") out.push(mtx(L, "s_lv_below", { n:numSay(L, lv.downPts), d:numSay(L, lv.down) }));
    else if(lv.state == "above") out.push(mtx(L, "s_lv_above", { n:numSay(L, lv.upPts), u:numSay(L, lv.up) }));
    else out.push(mtx(L, "s_lv_inside", { p:numSay(L, lv.price), d:numSay(L, lv.down), u:numSay(L, lv.up) }));
  }
  return out;
}

// Rough speaking time in seconds at the app's voice rate (0.95): about 2.4 English words a second.
export function listenSeconds(sentences){
  var words = (sentences || []).join(" ").split(/\s+/).filter(function(w){ return w; }).length;
  return Math.round(words / 2.4);
}
