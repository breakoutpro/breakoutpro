// BreakoutPro - state/guardianModel.js
// Pure, rule-based logic for the AI Market Guardian dashboard. Inputs are
// REAL data only: prior-day index high / low / close from /api/scanner-data
// "levels", live index prices from the shared market feed, INDIA VIX, and
// the scanned NIFTY 50 movers / breadth / sectors. Anything missing gives
// null so the screen can say "Data unavailable". Nothing is predicted.
// Rules: no backtick, no triple-equals, ASCII only.

function fin(v){ return typeof v == "number" && isFinite(v); }
function r2(v){ return Math.round(v * 100) / 100; }

// Classic floor pivots + CPR from the prior session, and where the price
// sits against them. level: { prevHigh, prevLow, prevClose, ltp, prevDate }.
export function indexZones(level, livePrice){
  if(!level || !fin(level.prevHigh) || !fin(level.prevLow) || !fin(level.prevClose)) return null;
  var H = level.prevHigh, L = level.prevLow, C = level.prevClose;
  if(!(H > L)) return null;
  var P = (H + L + C) / 3, bc = (H + L) / 2, tc = 2 * P - bc;
  var cprLow = Math.min(bc, tc), cprHigh = Math.max(bc, tc);
  var R1 = 2 * P - L, S1 = 2 * P - H;
  var sup = { low:r2(Math.min(S1, L)), high:r2(Math.max(S1, L)) };
  var rej = { low:r2(Math.min(R1, H)), high:r2(Math.max(R1, H)) };
  var price = fin(livePrice) ? livePrice : (fin(level.ltp) ? level.ltp : null);
  var pos = null, tone = "warn";
  if(price != null){
    if(price > rej.high){ pos = "Above the rejection zone: breakout area"; tone = "up"; }
    else if(price >= rej.low){ pos = "Testing the rejection zone"; tone = "warn"; }
    else if(price > cprHigh){ pos = "Above CPR, below the rejection zone"; tone = "up"; }
    else if(price >= cprLow){ pos = "Inside CPR: range-bound"; tone = "warn"; }
    else if(price > sup.high){ pos = "Below CPR, above the support zone"; tone = "down"; }
    else if(price >= sup.low){ pos = "Testing the support zone"; tone = "warn"; }
    else { pos = "Below the support zone: breakdown area"; tone = "down"; }
  }
  return {
    pivot:r2(P), cpr:{ low:r2(cprLow), high:r2(cprHigh), widthPct:r2((cprHigh - cprLow) / P * 100) },
    r1:r2(R1), s1:r2(S1), support:sup, rejection:rej,
    price:price != null ? r2(price) : null, live:fin(livePrice), position:pos, tone:tone,
    prevDate:level.prevDate || null
  };
}

// Volatility alerts. vix: { ltp, chgPct } or null. movers: scanner rows.
// Returns [{ tone, text, sym? }], VIX first, then the biggest stock moves.
export function volatilityAlerts(vix, movers, max){
  var out = [];
  if(vix && fin(vix.ltp)){
    var v = r2(vix.ltp);
    if(v >= 20) out.push({ tone:"down", text:"INDIA VIX at " + v + ": high volatility, wide swings likely" });
    else if(v >= 16) out.push({ tone:"warn", text:"INDIA VIX at " + v + ": volatility is elevated" });
    else if(v <= 12) out.push({ tone:"up", text:"INDIA VIX at " + v + ": low volatility, calm market" });
    else out.push({ tone:"up", text:"INDIA VIX at " + v + ": normal volatility" });
    if(fin(vix.chgPct) && Math.abs(vix.chgPct) >= 5) out.push({ tone:vix.chgPct > 0 ? "down" : "up", text:"INDIA VIX " + (vix.chgPct > 0 ? "jumped " : "fell ") + Math.abs(r2(vix.chgPct)) + "% today" });
  }
  var st = [];
  (movers || []).forEach(function(m){
    if(!m || !m.sym) return;
    var big = fin(m.chgPct) && Math.abs(m.chgPct) >= 3;
    var vol = fin(m.volRatio) && m.volRatio >= 2;
    if(!big && !vol) return;
    var parts = [];
    if(big) parts.push((m.chgPct > 0 ? "up " : "down ") + Math.abs(r2(m.chgPct)) + "%");
    if(vol) parts.push("volume " + r2(m.volRatio) + "x average");
    st.push({ tone:big ? (m.chgPct > 0 ? "up" : "down") : "warn", text:m.sym + " " + parts.join(", "), sym:m.sym, score:(big ? Math.abs(m.chgPct) : 0) + (vol ? m.volRatio : 0) });
  });
  st.sort(function(a, b){ return b.score - a.score; });
  return out.concat(st.slice(0, max || 8));
}

// Breadth summary over the scanned stocks + best / worst sector.
export function breadthSummary(breadth, sectors){
  if(!breadth || !fin(breadth.adv) || !fin(breadth.dec)) return null;
  var total = breadth.total || (breadth.adv + breadth.dec + (breadth.unch || 0));
  var verdict = breadth.adv >= breadth.dec * 1.5 ? "Strong: most stocks are rising" : (breadth.dec >= breadth.adv * 1.5 ? "Weak: most stocks are falling" : "Mixed: no clear side");
  var tone = breadth.adv >= breadth.dec * 1.5 ? "up" : (breadth.dec >= breadth.adv * 1.5 ? "down" : "warn");
  var sec = (sectors || []).filter(function(s){ return s && fin(s.chgPct); }).slice().sort(function(a, b){ return b.chgPct - a.chgPct; });
  return {
    adv:breadth.adv, dec:breadth.dec, unch:breadth.unch || 0, total:total,
    ratio:breadth.dec > 0 ? r2(breadth.adv / breadth.dec) : null,
    verdict:verdict, tone:tone,
    best:sec.length ? sec[0] : null, worst:sec.length > 1 ? sec[sec.length - 1] : null, sectors:sec
  };
}

// Instant search over the scanned symbols (prefix matches first).
export function searchSymbols(query, movers, max){
  var q = String(query || "").trim().toUpperCase();
  if(!q) return [];
  var pre = [], mid = [];
  (movers || []).forEach(function(m){
    if(!m || !m.sym) return;
    var i = m.sym.indexOf(q);
    if(i == 0) pre.push(m); else if(i > 0) mid.push(m);
  });
  return pre.concat(mid).slice(0, max || 8);
}
