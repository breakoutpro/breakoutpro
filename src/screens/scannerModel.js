// BreakoutPro - scannerModel.js
// Pure filters for the Scanner screen. Input is the REAL scanner feed from /api/scanner-data
// (daily Yahoo candles for the top 20 NIFTY 50 stocks): "results" (breakout / breakdown /
// volume spike tags) and "movers" (close, % change, volume ratio, gap, EMA 20/50, RSI 14,
// 52-week high / low). Scans that need data the feed does not have (VWAP, MACD, Supertrend,
// opening range, delivery %) are not offered, so nothing is simulated.
// Rules: no backtick, no triple-equals, ASCII only.

export var SCANS = [
  { id:"breakout",  label:"Breakout",    desc:"Closed above its 15-session high" },
  { id:"breakdown", label:"Breakdown",   desc:"Closed below its 15-session low" },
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
      if(m.ema20Prev <= m.ema50Prev && m.ema20 > m.ema50) row(m, "Bullish: EMA 20 crossed above EMA 50", 1);
      else if(m.ema20Prev >= m.ema50Prev && m.ema20 < m.ema50) row(m, "Bearish: EMA 20 crossed below EMA 50", 0);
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
