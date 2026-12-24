// BreakoutPro - screens/home/homeRangeMoodModel.js
// Dec 24 (his ask): the first row on Home after the Top Securities strip, two equal half cards:
//   Left  - NIFTY Range Intelligence: "NIFTY in range", the nearest resistance with how many
//           points away, the nearest support, and a small bar with a dot for the price.
//   Right - Market Mood: "Neutral 55/100" and one reason line built from real inputs only
//           (India VIX change, the last FII cash report (under Rs 100 Cr either way = flat), BANK NIFTY against NIFTY, 3-day trend).
// Pure functions (no React, no fetching), so the tests can import them.
// DATA RULES: the range uses the same Range Intelligence maths as the stock screen
// (src/utils/rangeIntel.js) on NIFTY's real daily candles from the ONE market store
// (data.directionHistory.NIFTY, about 60 sessions) and NIFTY's price from the same store.
// The mood score is the existing deterministic MarketMoodEngine score. A card with no real
// data returns null and is not drawn at all (no "--", no "Data unavailable").
// Data words only: these describe prices, they are not a call to buy or sell.
// Rules: no backtick, no triple-equals, ASCII only (non-ASCII is escaped).

import { analyzeRange } from "../../utils/rangeIntel.js";

function isNum(v){ return typeof v == "number" && isFinite(v); }

// Within this % of a level the price counts as "near" it.
export var NEAR_LEVEL_PCT = 0.5;
// An FII net cash flow smaller than this (Rs crore, either way) reads as "FII flat".
export var FII_FLAT_CR = 100;

var EN = {
  rangeTitle:"Range Intelligence",
  moodTitle:"Market Mood",
  inRange:"NIFTY in range",
  nearRes:"NIFTY near resistance",
  nearSup:"NIFTY near support",
  aboveHigh:"NIFTY above 3-month high",
  belowLow:"NIFTY below 3-month low",
  res:"Resistance",
  sup:"Support",
  high3m:"3M high",
  low3m:"3M low",
  away:"away",
  strongUp:"Strong Up",
  up:"Up",
  neutral:"Neutral",
  down:"Down",
  strongDown:"Strong Down",
  vixEasing:"VIX easing",
  vixRising:"VIX rising",
  vixCalm:"VIX calm",
  vixHigh:"VIX high",
  fiiBuy:"FII buying",
  fiiSell:"FII selling",
  fiiFlat:"FII flat",
  bankWeak:"BANKNIFTY weak",
  bankStrong:"BANKNIFTY strong",
  trendUp:"3-day trend up",
  trendDown:"3-day trend down"
};

var TE = {
  inRange:"NIFTY \u0c30\u0c47\u0c02\u0c1c\u0c4d \u0c32\u0c4b \u0c09\u0c02\u0c26\u0c3f",
  nearRes:"NIFTY \u0c30\u0c46\u0c38\u0c3f\u0c38\u0c4d\u0c1f\u0c46\u0c28\u0c4d\u0c38\u0c4d \u0c26\u0c17\u0c4d\u0c17\u0c30",
  nearSup:"NIFTY \u0c38\u0c2a\u0c4b\u0c30\u0c4d\u0c1f\u0c4d \u0c26\u0c17\u0c4d\u0c17\u0c30",
  aboveHigh:"NIFTY 3 \u0c28\u0c46\u0c32\u0c32 \u0c39\u0c48 \u0c2a\u0c48\u0c28",
  belowLow:"NIFTY 3 \u0c28\u0c46\u0c32\u0c32 \u0c32\u0c4b \u0c15\u0c3f\u0c02\u0c26",
  away:"\u0c26\u0c42\u0c30\u0c02",
  strongUp:"\u0c2c\u0c32\u0c2e\u0c48\u0c28 \u0c2a\u0c46\u0c30\u0c41\u0c17\u0c41\u0c26\u0c32",
  up:"\u0c2a\u0c46\u0c30\u0c41\u0c17\u0c41\u0c26\u0c32",
  neutral:"\u0c28\u0c4d\u0c2f\u0c42\u0c1f\u0c4d\u0c30\u0c32\u0c4d",
  down:"\u0c24\u0c17\u0c4d\u0c17\u0c41\u0c26\u0c32",
  strongDown:"\u0c2c\u0c32\u0c2e\u0c48\u0c28 \u0c24\u0c17\u0c4d\u0c17\u0c41\u0c26\u0c32",
  vixEasing:"VIX \u0c24\u0c17\u0c4d\u0c17\u0c3f\u0c02\u0c26\u0c3f",
  vixRising:"VIX \u0c2a\u0c46\u0c30\u0c3f\u0c17\u0c3f\u0c02\u0c26\u0c3f",
  vixCalm:"VIX \u0c2a\u0c4d\u0c30\u0c36\u0c3e\u0c02\u0c24\u0c02",
  vixHigh:"VIX \u0c0e\u0c15\u0c4d\u0c15\u0c41\u0c35",
  fiiBuy:"FII \u0c15\u0c4a\u0c28\u0c41\u0c17\u0c4b\u0c32\u0c41",
  fiiFlat:"FII \u0c2b\u0c4d\u0c32\u0c3e\u0c1f\u0c4d",
  fiiSell:"FII \u0c05\u0c2e\u0c4d\u0c2e\u0c15\u0c3e\u0c32\u0c41",
  bankWeak:"BANKNIFTY \u0c2c\u0c32\u0c39\u0c40\u0c28\u0c02",
  bankStrong:"BANKNIFTY \u0c2c\u0c32\u0c02\u0c17\u0c3e",
  trendUp:"3 \u0c30\u0c4b\u0c1c\u0c41\u0c32 \u0c1f\u0c4d\u0c30\u0c46\u0c02\u0c21\u0c4d \u0c2a\u0c48\u0c15\u0c3f",
  trendDown:"3 \u0c30\u0c4b\u0c1c\u0c41\u0c32 \u0c1f\u0c4d\u0c30\u0c46\u0c02\u0c21\u0c4d \u0c15\u0c3f\u0c02\u0c26\u0c15\u0c3f"
};

var HI = {
  inRange:"NIFTY \u0930\u0947\u0902\u091c \u092e\u0947\u0902 \u0939\u0948",
  nearRes:"NIFTY \u0930\u0947\u091c\u093c\u093f\u0938\u094d\u091f\u0947\u0902\u0938 \u0915\u0947 \u092a\u093e\u0938",
  nearSup:"NIFTY \u0938\u092a\u094b\u0930\u094d\u091f \u0915\u0947 \u092a\u093e\u0938",
  aboveHigh:"NIFTY 3 \u092e\u0939\u0940\u0928\u0947 \u0915\u0947 \u0939\u093e\u0908 \u0915\u0947 \u090a\u092a\u0930",
  belowLow:"NIFTY 3 \u092e\u0939\u0940\u0928\u0947 \u0915\u0947 \u0932\u094b \u0915\u0947 \u0928\u0940\u091a\u0947",
  away:"\u0926\u0942\u0930",
  strongUp:"\u0924\u0947\u091c\u093c \u092c\u0922\u093c\u0924",
  up:"\u092c\u0922\u093c\u0924",
  neutral:"\u0928\u094d\u092f\u0942\u091f\u094d\u0930\u0932",
  down:"\u0917\u093f\u0930\u093e\u0935\u091f",
  strongDown:"\u0924\u0947\u091c\u093c \u0917\u093f\u0930\u093e\u0935\u091f",
  vixEasing:"VIX \u0918\u091f\u093e",
  vixRising:"VIX \u092c\u0922\u093c\u093e",
  vixCalm:"VIX \u0936\u093e\u0902\u0924",
  vixHigh:"VIX \u090a\u0901\u091a\u093e",
  fiiBuy:"FII \u0916\u0930\u0940\u0926\u093e\u0930\u0940",
  fiiFlat:"FII \u0938\u092a\u093e\u091f",
  fiiSell:"FII \u092c\u093f\u0915\u0935\u093e\u0932\u0940",
  bankWeak:"BANKNIFTY \u0915\u092e\u091c\u093c\u094b\u0930",
  bankStrong:"BANKNIFTY \u092e\u091c\u093c\u092c\u0942\u0924",
  trendUp:"3 \u0926\u093f\u0928 \u0915\u093e \u091f\u094d\u0930\u0947\u0902\u0921 \u090a\u092a\u0930",
  trendDown:"3 \u0926\u093f\u0928 \u0915\u093e \u091f\u094d\u0930\u0947\u0902\u0921 \u0928\u0940\u091a\u0947"
};

var PACKS = { en:EN, te:TE, hi:HI };

// Text pack for the app language; a missing string falls back to English.
export function rangeMoodText(lang){
  var p = PACKS[lang] || EN;
  if(p == EN) return EN;
  var out = {};
  Object.keys(EN).forEach(function(k){ out[k] = p[k] != null ? p[k] : EN[k]; });
  return out;
}

// 26250.4 -> "26,250"
export function fmtLevel(v){
  if(!isNum(v)) return "";
  return Math.round(v).toLocaleString("en-IN");
}

// Dec 24 live check (9:20 AM): NIFTY 25,435 sat inside a tested support band centred at 25,511, and
// the next tested support was 22,276, 3,000 points away. So a tested level counts by price, not by
// which list found it (a broken support is the resistance overhead, a cleared resistance is the
// floor): resistance = the nearest tested level above the price, support = the nearest below.
// Dec 24 (his ask, 10:45 AM): at 25,328 the only tested support left was 22,276 again. A level more
// than MAX_LEVEL_PCT away is not "near", so the card then uses the nearest swing low / high of the
// recent daily candles (a candle whose low / high is beyond its 2 neighbours on each side), and only
// with none of those the 3-month high / low. Pure, for tests.
// levels: [{ level }]; swings: { highs:[n], lows:[n] } (optional).
// Returns { res, resKind, sup, supKind } (kind "level" | "swing" | "edge" | null).
export var MAX_LEVEL_PCT = 2.5;

function nearestAbove(list, ltp, maxPct){
  var best = null;
  (list || []).forEach(function(v){
    if(!isNum(v) || v <= ltp) return;
    if(maxPct != null && (v - ltp) / ltp * 100 > maxPct) return;
    if(best == null || v < best) best = v;
  });
  return best;
}
function nearestBelow(list, ltp, maxPct){
  var best = null;
  (list || []).forEach(function(v){
    if(!isNum(v) || v >= ltp) return;
    if(maxPct != null && (ltp - v) / ltp * 100 > maxPct) return;
    if(best == null || v > best) best = v;
  });
  return best;
}

// Swing highs / lows of daily candles: a candle whose high (low) is above (below) the 2 candles on
// each side. The last 2 candles cannot be confirmed yet and are left out. Pure.
export function swingPoints(candles, k){
  var n = k || 2, cs = (candles || []).filter(function(c){ return c && isNum(c.h) && isNum(c.l); });
  var highs = [], lows = [];
  for(var i = n; i < cs.length - n; i++){
    var hi = true, lo = true;
    for(var j = 1; j <= n; j++){
      if(!(cs[i].h > cs[i - j].h && cs[i].h > cs[i + j].h)) hi = false;
      if(!(cs[i].l < cs[i - j].l && cs[i].l < cs[i + j].l)) lo = false;
    }
    if(hi) highs.push(cs[i].h);
    if(lo) lows.push(cs[i].l);
  }
  return { highs:highs, lows:lows };
}

export function pickLevels(levels, ltp, high3m, low3m, swings){
  var lv = (levels || []).map(function(x){ return x && isNum(x.level) ? x.level : null; }).filter(isNum);
  var sw = swings || { highs:[], lows:[] };
  var out = { res:null, resKind:null, sup:null, supKind:null };
  var r = nearestAbove(lv, ltp, MAX_LEVEL_PCT);
  if(r != null){ out.res = r; out.resKind = "level"; }
  else if((r = nearestAbove(sw.highs, ltp, null)) != null){ out.res = r; out.resKind = "swing"; }
  else if(isNum(high3m) && high3m > ltp){ out.res = high3m; out.resKind = "edge"; }
  var s = nearestBelow(lv, ltp, MAX_LEVEL_PCT);
  if(s != null){ out.sup = s; out.supKind = "level"; }
  else if((s = nearestBelow(sw.lows, ltp, null)) != null){ out.sup = s; out.supKind = "swing"; }
  else if(isNum(low3m) && low3m < ltp){ out.sup = low3m; out.supKind = "edge"; }
  return out;
}

// NIFTY range card model, or null when there is no real data.
// data: the market store payload ({ indices, directionHistory }).
// Returns { state, ltp, res, resPts, resKind, sup, supPts, supKind, pos } where state is
// "in_range" | "near_res" | "near_sup" | "above_high" | "below_low", res / sup are price levels
// (res null above the 3-month high, sup null below the 3-month low), resKind / supKind say
// whether the level is a tested level ("level") or the 3-month high / low ("edge"), and pos is
// the price's place on the bar from support (0) to resistance (100).
export function niftyRange(data){
  var q = data && data.indices ? data.indices.NIFTY : null;
  var ltp = q && isNum(q.ltp) && q.ltp > 0 ? q.ltp : null;
  var dh = data && data.directionHistory ? data.directionHistory.NIFTY : null;
  var candles = dh && dh.candles ? dh.candles : null;
  if(ltp == null || !candles || !candles.length) return null;
  var m = analyzeRange(candles, ltp);
  if(!m || !m.ok) return null;

  var lv = pickLevels((m.resistance || []).concat(m.support || []), ltp, m.high, m.low, swingPoints(candles, 2));
  var res = lv.res, resKind = lv.resKind, sup = lv.sup, supKind = lv.supKind;

  var state;
  if(res == null) state = "above_high";
  else if(sup == null) state = "below_low";
  else {
    var dr = ((res - ltp) / ltp) * 100, ds = ((ltp - sup) / ltp) * 100;
    if(ds <= NEAR_LEVEL_PCT && ds <= dr) state = "near_sup";
    else if(dr <= NEAR_LEVEL_PCT) state = "near_res";
    else state = "in_range";
  }

  // Bar: support .. resistance; outside the 3-month box the bar is the box and the dot sits at its end.
  var lo = sup != null ? sup : m.low, hi = res != null ? res : m.high;
  var pos = hi > lo ? Math.round(((ltp - lo) / (hi - lo)) * 100) : 50;
  pos = Math.max(0, Math.min(100, pos));
  return {
    state:state, ltp:ltp,
    res:res, resPts:res != null ? Math.round(res - ltp) : null, resKind:resKind,
    sup:sup, supPts:sup != null ? Math.round(ltp - sup) : null, supKind:supKind,
    high3m:m.high, low3m:m.low, pos:pos
  };
}

// Score bands (his rule): 0-40 red, 41-60 yellow, 61-100 green. The word follows the same bands.
export function moodTone(score){
  if(!isNum(score)) return null;
  if(score <= 40) return "down";
  if(score <= 60) return "neutral";
  return "up";
}

export function moodWordKey(score){
  if(!isNum(score)) return null;
  if(score <= 20) return "strongDown";
  if(score <= 40) return "down";
  if(score <= 60) return "neutral";
  if(score <= 80) return "up";
  return "strongUp";
}

// Reason keys (at most 3), from real inputs only, in his order: VIX, FII, BANK NIFTY; the 3-day
// trend fills in when fewer than two of those have something to say.
// data: market store payload; fii: the FII / DII store's data ({ fii:{ net } }) or null.
export function moodReasons(data, fii){
  var out = [];
  var idx = data && data.indices ? data.indices : {};
  var vix = idx.VIX;
  if(vix && isNum(vix.ltp)){
    if(isNum(vix.chgPct) && vix.chgPct <= -1) out.push("vixEasing");
    else if(isNum(vix.chgPct) && vix.chgPct >= 1) out.push("vixRising");
    else if(vix.ltp < 14) out.push("vixCalm");
    else if(vix.ltp >= 18) out.push("vixHigh");
  }
  var f = fii && fii.fii && isNum(fii.fii.net) ? fii.fii.net : null;
  if(f != null) out.push(Math.abs(f) < FII_FLAT_CR ? "fiiFlat" : (f > 0 ? "fiiBuy" : "fiiSell"));
  var n = idx.NIFTY, b = idx.BANKNIFTY;
  if(n && b && isNum(n.chgPct) && isNum(b.chgPct)){
    if(b.chgPct <= -0.3 && b.chgPct < n.chgPct) out.push("bankWeak");
    else if(b.chgPct >= 0.3 && b.chgPct > n.chgPct) out.push("bankStrong");
  }
  var ctx = data ? data.context3d : null;
  if(out.length < 2 && ctx && isNum(ctx.return3dPct)){
    if(ctx.return3dPct >= 0.5) out.push("trendUp");
    else if(ctx.return3dPct <= -0.5) out.push("trendDown");
  }
  return out.slice(0, 3);
}

// Mood card model, or null when there is no real score.
export function homeMood(mood, data, fii){
  var s = mood && isNum(mood.score) ? Math.max(0, Math.min(100, Math.round(mood.score))) : null;
  if(s == null) return null;
  return { score:s, tone:moodTone(s), wordKey:moodWordKey(s), reasons:moodReasons(data, fii) };
}
