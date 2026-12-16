import { buildCprWatchlist, CPR_NARROW_PCT } from "../../utils/cprLevels.js";

// BreakoutPro - home/homeHubModel.js
// Pure helpers for the Market Intelligence Home (Dec 2026 redesign):
//   moodBadge     - Market Mood badge from the deterministic mood engine
//   breadthBadge  - NSE Breadth badge (advancing / declining NIFTY 50 stocks)
//   flowBadge     - FII / DII net cash flow badge (NSE daily report)
//   vixBadge      - India VIX volatility band
//   radarRows     - Live Breakout Radar: top setups with reason badges
//   optionsBias   - Bullish / Bearish / Rangebound read of the option chain
//   wallPosition  - where spot and max pain sit between Put Wall and Call Wall
// Everything comes from values the app already fetched. Missing data ->
// null / "na", never a made-up number.
// Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }

// Mood engine labels -> language keys.
export function moodKey(label){
  var l = String(label || "").toLowerCase();
  if(!l || l == "unavailable") return null;
  if(l.indexOf("strong bull") >= 0) return "strongBull";
  if(l.indexOf("strong bear") >= 0) return "strongBear";
  if(l.indexOf("bull") >= 0) return "bull";
  if(l.indexOf("bear") >= 0) return "bear";
  return "neutral";
}

// tone: "up" | "down" | "flat" | "na"
export function moodBadge(mood){
  if(!mood || !isNum(mood.score)) return { tone:"na", key:null, score:null };
  var k = moodKey(mood.label);
  if(!k) return { tone:"na", key:null, score:null };
  var tone = (k == "bull" || k == "strongBull") ? "up" : ((k == "bear" || k == "strongBear") ? "down" : "flat");
  return { tone:tone, key:k, score:mood.score };
}

export function breadthBadge(b){
  if(!b || !isNum(b.total) || b.total <= 0) return { tone:"na", adv:null, dec:null, total:null };
  var ratio = b.dec > 0 ? b.adv / b.dec : (b.adv > 0 ? 99 : 1);
  var tone = ratio >= 1.5 ? "up" : (ratio <= 0.67 ? "down" : "flat");
  return { tone:tone, adv:b.adv, dec:b.dec, total:b.total };
}

// fd: the useFiiDii() store. Values are Rs crore.
export function flowBadge(fd){
  if(!fd || fd.state != "live" || !fd.data) return { tone:"na", fii:null, dii:null, date:null };
  var fii = fd.data.fii && isNum(fd.data.fii.net) ? fd.data.fii.net : null;
  var dii = fd.data.dii && isNum(fd.data.dii.net) ? fd.data.dii.net : null;
  if(fii == null && dii == null) return { tone:"na", fii:null, dii:null, date:null };
  var tot = (fii || 0) + (dii || 0);
  return { tone:tot > 0 ? "up" : (tot < 0 ? "down" : "flat"), fii:fii, dii:dii, date:fd.data.date || null };
}

// India VIX bands used across the app's mood engine: under 13 calm,
// 13 to 18 normal, above 18 elevated.
export function vixBadge(q){
  if(!q || !isNum(q.ltp)) return { tone:"na", band:null, ltp:null, chgPct:null };
  var band = q.ltp < 13 ? "low" : (q.ltp <= 18 ? "normal" : "high");
  return { tone:band == "high" ? "down" : (band == "low" ? "up" : "flat"), band:band, ltp:q.ltp, chgPct:isNum(q.chgPct) ? q.chgPct : null };
}

// Live Breakout Radar. Only stocks the daily scan tagged. Breakouts and
// breakdowns come first, then pure volume surges; inside each group the
// biggest volume ratio first. Reasons (all from real values):
//   res   close above the 15-session high (Resistance Breakout)
//   sup   close below the 15-session low (Support Breakdown)
//   vol   volume ratio 1.5x+ vs the 15-session average (value = ratio)
//   cpr   prior-day CPR narrower than CPR_NARROW_PCT (Narrow CPR Ready)
export function radarRows(scan, n){
  var rows = (scan && scan.rows) || [];
  var narrow = {};
  buildCprWatchlist((scan && scan.levels) || []).rows.forEach(function(r){
    if(isNum(r.width) && r.width < CPR_NARROW_PCT) narrow[r.sym] = r.width;
  });
  var list = rows.filter(function(r){ return r && r.sym && r.tags && r.tags.length; }).map(function(r){
    var t = r.tags;
    var reasons = [];
    if(t.indexOf("breakout") >= 0) reasons.push({ k:"res" });
    if(t.indexOf("breakdown") >= 0) reasons.push({ k:"sup" });
    if(t.indexOf("volspike") >= 0 && isNum(r.volRatio)) reasons.push({ k:"vol", v:r.volRatio });
    if(narrow[r.sym] != null) reasons.push({ k:"cpr", v:narrow[r.sym] });
    var dir = t.indexOf("breakout") >= 0 ? "up" : (t.indexOf("breakdown") >= 0 ? "down" : (isNum(r.chgPct) && r.chgPct < 0 ? "down" : "up"));
    var rank = (t.indexOf("breakout") >= 0 || t.indexOf("breakdown") >= 0) ? 0 : 1;
    return { sym:r.sym, ltp:isNum(r.ltp) ? r.ltp : null, chgPct:isNum(r.chgPct) ? r.chgPct : null,
      volRatio:isNum(r.volRatio) ? r.volRatio : null, dir:dir, rank:rank, reasons:reasons };
  }).filter(function(r){ return r.reasons.length > 0; });
  list.sort(function(a, b){
    if(a.rank != b.rank) return a.rank - b.rank;
    return (b.volRatio == null ? -1 : b.volRatio) - (a.volRatio == null ? -1 : a.volRatio);
  });
  return list.slice(0, n || 5);
}

// Bias from the option chain: PCR (OI) above 1.2 = Bullish (more put
// writing), below 0.8 = Bearish, otherwise Rangebound. If spot is already
// outside the Put Wall / Call Wall range the walls decide.
export function optionsBias(s){
  if(!s || !isNum(s.pcr)) return null;
  var spot = isNum(s.spot) ? s.spot : null;
  var cw = s.callWall && isNum(s.callWall.strike) ? s.callWall.strike : null;
  var pw = s.putWall && isNum(s.putWall.strike) ? s.putWall.strike : null;
  if(spot != null && cw != null && spot > cw) return "bull";
  if(spot != null && pw != null && spot < pw) return "bear";
  if(s.pcr > 1.2) return "bull";
  if(s.pcr < 0.8) return "bear";
  return "range";
}

// 0..100 positions of spot and max pain on a Put Wall -> Call Wall bar.
// Null when the walls are missing or not in order.
export function wallPosition(s){
  if(!s || !s.putWall || !s.callWall) return null;
  var lo = s.putWall.strike, hi = s.callWall.strike;
  if(!isNum(lo) || !isNum(hi) || hi <= lo) return null;
  function at(v){ return isNum(v) ? Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)) : null; }
  return { lo:lo, hi:hi, spot:at(s.spot), maxPain:at(s.maxPain) };
}
