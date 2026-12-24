// BreakoutPro - scannerModel.js
// Pure filters for the Scanner screen. Input is the REAL scanner feed from /api/scanner-data
// (daily Yahoo candles for all NIFTY 50 stocks): "results" (breakout / breakdown /
// volume spike tags) and "movers" (close, % change, volume ratio, gap, EMA 20/50, RSI 14,
// 52-week high / low). Scans that need data the feed does not have (VWAP, MACD, Supertrend,
// opening range, delivery %) are not offered, so nothing is simulated.
// Rules: no backtick, no triple-equals, ASCII only.

export var SCANS = [
  { id:"breakout",  label:"Breakout",    desc:"Closed above its 15-session high" },
  { id:"breakdown", label:"Below Support", desc:"Closed below its 15-session low" },
  { id:"volume",    label:"Volume",      desc:"Volume 1.5x or more of the 15-session average" },
  { id:"gapup",     label:"Gap Up",      desc:"Opened 0.5% or more above the previous close" },
  { id:"gapdown",   label:"Gap Down",    desc:"Opened 0.5% or more below the previous close" },
  { id:"emacross",  label:"EMA Cross",   desc:"EMA 20 crossed EMA 50 in the latest session" },
  { id:"rsi",       label:"RSI",         desc:"RSI 14 at 70 or above, or 30 or below" },
  { id:"high52",    label:"52W High",    desc:"Within 3% of its 52-week high" },
  { id:"low52",     label:"52W Low",     desc:"Within 3% of its 52-week low" },
  { id:"momentum",  label:"Momentum",    desc:"Moved 2% or more in the latest session" },
  { id:"trend",     label:"Uptrend",     desc:"Price above EMA 20 above EMA 50" }
];

function num(v){ return typeof v == "number" && isFinite(v); }

function tagged(results, tag){
  var out = {};
  (results || []).forEach(function(r){ if(r && Array.isArray(r.tags) && r.tags.indexOf(tag) >= 0) out[r.sym] = r; });
  return out;
}

// Returns rows { sym, ltp, chgPct, note } for one scan, strongest first.
export function runScan(id, feed){
  var movers = (feed && feed.movers) || [];
  var results = (feed && feed.results) || [];
  var rows = [];
  function row(m, note, score){ rows.push({ sym:m.sym, ltp:m.ltp, chgPct:m.chgPct, note:note, score:score }); }

  if(id == "breakout" || id == "breakdown" || id == "volume"){
    var tag = id == "volume" ? "volspike" : id;
    var hit = tagged(results, tag);
    movers.forEach(function(m){
      var r = hit[m.sym];
      if(!r) return;
      if(id == "breakout") row(m, "Above " + r.priorHigh + " (15-session high)", num(m.chgPct) ? m.chgPct : 0);
      else if(id == "breakdown") row(m, "Below " + r.priorLow + " (15-session low)", num(m.chgPct) ? -m.chgPct : 0);
      else row(m, "Volume " + r.volRatio + "x average", r.volRatio || 0);
    });
  }
  movers.forEach(function(m){
    if(id == "gapup" && num(m.gapPct) && m.gapPct >= 0.5) row(m, "Gap +" + m.gapPct + "%", m.gapPct);
    if(id == "gapdown" && num(m.gapPct) && m.gapPct <= -0.5) row(m, "Gap " + m.gapPct + "%", -m.gapPct);
    if(id == "emacross" && num(m.ema20) && num(m.ema50) && num(m.ema20Prev) && num(m.ema50Prev)){
      if(m.ema20Prev <= m.ema50Prev && m.ema20 > m.ema50) row(m, "EMA 20 crossed above EMA 50", 1);
      else if(m.ema20Prev >= m.ema50Prev && m.ema20 < m.ema50) row(m, "EMA 20 crossed below EMA 50", 0);
    }
    if(id == "rsi" && num(m.rsi14) && (m.rsi14 >= 70 || m.rsi14 <= 30)) row(m, "RSI " + m.rsi14 + (m.rsi14 >= 70 ? " overbought" : " oversold"), Math.abs(m.rsi14 - 50));
    if(id == "high52" && num(m.high52) && num(m.ltp) && m.high52 > 0){
      var dh = ((m.high52 - m.ltp) / m.high52) * 100;
      if(dh <= 3) row(m, dh <= 0.05 ? "At 52W high " + m.high52 : dh.toFixed(1) + "% below 52W high " + m.high52, -dh);
    }
    if(id == "low52" && num(m.low52) && num(m.ltp) && m.low52 > 0){
      var dl = ((m.ltp - m.low52) / m.low52) * 100;
      if(dl <= 3) row(m, dl <= 0.05 ? "At 52W low " + m.low52 : dl.toFixed(1) + "% above 52W low " + m.low52, -dl);
    }
    if(id == "momentum" && num(m.chgPct) && Math.abs(m.chgPct) >= 2) row(m, (m.chgPct > 0 ? "Up " : "Down ") + Math.abs(m.chgPct) + "% today", Math.abs(m.chgPct));
    if(id == "trend" && num(m.ema20) && num(m.ema50) && num(m.ltp) && m.ltp > m.ema20 && m.ema20 > m.ema50) row(m, "Above EMA 20 (" + m.ema20 + ") and EMA 50 (" + m.ema50 + ")", num(m.chg5d) ? m.chg5d : 0);
  });
  rows.sort(function(a, b){ return b.score - a.score; });
  return rows;
}

// ---- One-screen Live Signal Matrix -----------------------------------------
// Every scanned stock in ONE table with colour-coded signal badges, filtered
// by multi-select chips (the same 11 scans as above). Same data, same rules:
// nothing is shown that the daily feed does not contain.

export var MATRIX_CHIPS = [
  { id:"breakout",  label:"Breakout" },
  { id:"breakdown", label:"Below Support" },
  { id:"volume",    label:"Volume" },
  { id:"gapup",     label:"Gap Up" },
  { id:"gapdown",   label:"Gap Down" },
  { id:"emacross",  label:"EMA Cross" },
  { id:"rsi",       label:"RSI" },
  { id:"high52",    label:"52W High" },
  { id:"low52",     label:"52W Low" },
  { id:"momentum",  label:"Momentum" },
  { id:"trend",     label:"Uptrend" }
];

function r1(v){ return Math.round(v * 10) / 10; }
function sgn(v){ return (v > 0 ? "+" : "") + r1(v) + "%"; }

// Badges for one mover row. tone: "up" | "down" | "warn". chip: MATRIX_CHIPS id.
export function signalsFor(m, hit){
  var out = [];
  function add(chip, label, tone){ out.push({ chip:chip, label:label, tone:tone }); }
  if(!m) return out;
  var r = hit && hit[m.sym];
  var tags = r && Array.isArray(r.tags) ? r.tags : [];
  if(tags.indexOf("breakout") >= 0) add("breakout", "15D BREAKOUT", "up");
  if(tags.indexOf("breakdown") >= 0) add("breakdown", "BELOW 15D LOW", "down");
  if(num(m.volRatio) && m.volRatio >= 1.5) add("volume", "VOL " + m.volRatio.toFixed(1) + "x", "warn");
  if(num(m.gapPct) && m.gapPct >= 0.5) add("gapup", "GAP UP " + sgn(m.gapPct), "up");
  if(num(m.gapPct) && m.gapPct <= -0.5) add("gapdown", "GAP DOWN " + sgn(m.gapPct), "down");
  if(num(m.prevClose) && num(m.ltp) && num(m.ema20) && num(m.ema20Prev)){
    if(m.prevClose <= m.ema20Prev && m.ltp > m.ema20) add("emacross", "20 EMA CROSS", "up");
    else if(m.prevClose >= m.ema20Prev && m.ltp < m.ema20) add("emacross", "BELOW 20 EMA", "down");
  }
  if(num(m.ema20) && num(m.ema50) && num(m.ema20Prev) && num(m.ema50Prev)){
    if(m.ema20Prev <= m.ema50Prev && m.ema20 > m.ema50) add("emacross", "EMA 20/50 CROSS UP", "up");
    else if(m.ema20Prev >= m.ema50Prev && m.ema20 < m.ema50) add("emacross", "EMA 20/50 CROSS DOWN", "down");
  }
  if(num(m.rsi14)){
    if(m.rsi14 >= 70) add("rsi", "RSI " + Math.round(m.rsi14), "warn");
    else if(m.rsi14 > 60) add("rsi", "RSI > 60", "up");
    else if(m.rsi14 <= 30) add("rsi", "RSI " + Math.round(m.rsi14), "warn");
    else if(m.rsi14 < 40) add("rsi", "RSI < 40", "down");
  }
  if(num(m.high52) && num(m.ltp) && m.high52 > 0 && (m.high52 - m.ltp) / m.high52 * 100 <= 3) add("high52", "NEAR 52W HIGH", "up");
  if(num(m.low52) && num(m.ltp) && m.low52 > 0 && (m.ltp - m.low52) / m.low52 * 100 <= 3) add("low52", "NEAR 52W LOW", "down");
  if(num(m.chgPct) && Math.abs(m.chgPct) >= 2) add("momentum", "MOMENTUM " + sgn(m.chgPct), m.chgPct > 0 ? "up" : "down");
  if(num(m.ema20) && num(m.ema50) && num(m.ltp) && m.ltp > m.ema20 && m.ema20 > m.ema50) add("trend", "UPTREND", "up");
  // Most telling filters first, so a card's first 4 tags read like
  // "15D BREAKOUT, VOL 2.4x, RSI 78, NEAR 52W HIGH" (Dec 18).
  return out.map(function(s, i){ return { s:s, i:i }; }).sort(function(a, b){
    var d = TAG_ORDER.indexOf(a.s.chip) - TAG_ORDER.indexOf(b.s.chip);
    return d || a.i - b.i;
  }).map(function(x){ return x.s; });
}

var TAG_ORDER = ["breakout", "breakdown", "volume", "rsi", "high52", "low52", "gapup", "gapdown", "momentum", "emacross", "trend"];

// All scanned stocks with their badges, most signals first, then the
// biggest move. Row: { sym, ltp, chgPct, volRatio, rsi14, signals, chips }.
export function matrixRows(feed){
  var movers = (feed && feed.movers) || [];
  var hit = {};
  ((feed && (feed.results || feed.rows)) || []).forEach(function(r){ if(r && r.sym) hit[r.sym] = r; });
  var rows = movers.map(function(m){
    var sig = signalsFor(m, hit);
    var chips = {};
    sig.forEach(function(x){ chips[x.chip] = true; });
    return { sym:m.sym, ltp:m.ltp, chgPct:m.chgPct, volRatio:m.volRatio, rsi14:m.rsi14, signals:sig, chips:chips,
      mini:Array.isArray(m.mini) ? m.mini : null, candleTag:m.candleTag || null, date:m.date || null };
  });
  rows.sort(function(a, b){
    if(b.signals.length != a.signals.length) return b.signals.length - a.signals.length;
    return Math.abs(num(b.chgPct) ? b.chgPct : 0) - Math.abs(num(a.chgPct) ? a.chgPct : 0);
  });
  return rows;
}

// selected: array of chip ids. mode "any" keeps a stock with at least one
// selected signal, "all" only stocks with every selected signal. No chips
// selected = every stock.
export function filterMatrix(rows, selected, mode){
  if(!selected || !selected.length) return rows || [];
  return (rows || []).filter(function(r){
    var n = 0;
    selected.forEach(function(id){ if(r.chips[id]) n++; });
    return mode == "all" ? n == selected.length : n > 0;
  });
}

// How many stocks carry each chip (shown on the chip).
export function chipCounts(rows){
  var out = {};
  MATRIX_CHIPS.forEach(function(ch){ out[ch.id] = 0; });
  (rows || []).forEach(function(r){ Object.keys(r.chips).forEach(function(k){ out[k] = (out[k] || 0) + 1; }); });
  return out;
}

// ---- Live Scanner, Dec 23 ----------------------------------------------------
// Strict % change order: highest green gain first (#1), then down the list.
// A stock with no % change goes last. Returns a new array; "rows" is untouched.
export var TOP_N = 10;
export function byGain(rows){
  return (rows || []).slice().sort(function(a, b){
    var x = num(a.chgPct) ? a.chgPct : null, y = num(b.chgPct) ? b.chgPct : null;
    if(x == null && y == null) return 0;
    if(x == null) return 1;
    if(y == null) return -1;
    return y - x;
  });
}
export function topGainers(rows, n){ return byGain(rows).slice(0, n || TOP_N); }
