// BreakoutPro - api/_lib/momentumScore.js
// Pure scoring for "Today's Momentum Stocks" (Dec 21, his ask): a daily
// list for swing traders and scalpers, ranked inside each cap group
// (large / mid / small) by one 0-100 score built only from real daily
// candles and real headlines. No network here, nothing estimated.
//
// Score parts (each capped):
//   highs   30  close above the prior 52-week high (30), else above the
//               prior 20-session high (20), else within 3% of the 52-week
//               high (8)
//   volume  20  today's volume vs the prior 20-session average, counted
//               only on an up day: 3x 20, 2x 15, 1.5x 10, 1.2x 5
//   candles 25  today's daily candle: close above the prior day high (8),
//               engulfing candle up (8), inside-bar break up (8), NR7 break
//               up (6), wide-range candle 1.5x ATR 14 (5), close in the top
//               25% of the day range (5)
//   trend   15  20 EMA above 50 EMA with the close above 20 EMA (8),
//               RSI 14 in the 55-75 zone (4), 5-session change above 0 (3)
//   news    10  latest market headlines that name the stock: 1 (6), 2 or more (10)
// Wording is data only: facts and scores, no buy / sell / target words.
// Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }
function r2(v){ return Math.round(v*100)/100; }

export var CAPS = { highs:30, volume:20, candles:25, trend:15, news:10 };
export var MIN_LISTED = 30; // a stock is "on today's list" at 30 or more

// Candle facts from daily candles (oldest first, last = latest session).
// atr14 is the ATR of the sessions before the latest one.
export function candleFacts(candles, atr14){
  var out = [];
  if(!candles || candles.length < 3) return out;
  var t = candles[candles.length-1], p = candles[candles.length-2], m = candles[candles.length-3];
  var range = t.high - t.low;
  if(t.close > p.high) out.push({ k:"pdh", pts:8, t:"Close above prior day high" });
  if(isNum(t.open) && isNum(p.open) && p.close < p.open && t.close > t.open && t.open <= p.close && t.close >= p.open){
    out.push({ k:"engulf", pts:8, t:"Engulfing candle (up)" });
  }
  if(p.high < m.high && p.low > m.low && t.close > m.high) out.push({ k:"inside", pts:8, t:"Inside-bar break (up)" });
  if(candles.length >= 8){
    var last7 = candles.slice(-8, -1);
    var pr = p.high - p.low;
    var narrowest = pr > 0 && last7.every(function(c){ return c == p || pr < c.high - c.low; });
    if(narrowest && t.close > p.high) out.push({ k:"nr7", pts:6, t:"NR7 range break (up)" });
  }
  if(isNum(atr14) && atr14 > 0 && range >= 1.5*atr14 && isNum(t.open) && t.close > t.open){
    out.push({ k:"wide", pts:5, t:"Wide-range candle (" + r2(range/atr14).toFixed(1) + "x ATR)" });
  }
  if(range > 0 && (t.close - t.low)/range >= 0.75 && isNum(t.open) && t.close > t.open){
    out.push({ k:"strong", pts:5, t:"Closed in top 25% of day range" });
  }
  return out;
}

// Highest high of the sessions before the latest one (last n of them).
export function priorHigh(candles, n){
  if(!candles || candles.length < 2) return null;
  var src = candles.slice(0, candles.length-1).slice(-n);
  if(!src.length) return null;
  return Math.max.apply(null, src.map(function(c){ return c.high; }));
}

// Average volume of the n sessions before the latest one.
export function priorAvgVolume(candles, n){
  if(!candles || candles.length < 2) return null;
  var src = candles.slice(0, candles.length-1).slice(-n);
  if(!src.length) return null;
  var a = src.reduce(function(s, c){ return s + (c.volume || 0); }, 0) / src.length;
  return a > 0 ? a : null;
}

// One scored row. mv = the scanner's mover row (ltp, chgPct, ema20, ema50,
// rsi14, atr14, chg5d); news = { count, title, source, link } or null.
export function momentumRow(sym, cap, candles, mv, news){
  if(!candles || candles.length < 22 || !mv) return null;
  var t = candles[candles.length-1];
  var facts = [];
  var parts = { highs:0, volume:0, candles:0, trend:0, news:0 };

  var hi52 = candles.length >= 200 ? priorHigh(candles, 250) : null;
  var hi20 = priorHigh(candles, 20);
  if(isNum(hi52) && t.close > hi52){ parts.highs = 30; facts.push({ k:"hi52", t:"Close above 52-week high" }); }
  else if(isNum(hi20) && t.close > hi20){ parts.highs = 20; facts.push({ k:"hi20", t:"Close above 20-session high" }); }
  else if(isNum(hi52) && hi52 > 0 && (hi52 - t.close)/hi52 <= 0.03){ parts.highs = 8; facts.push({ k:"near52", t:"Within 3% of 52-week high" }); }

  var av = priorAvgVolume(candles, 20);
  var vr = av && t.volume > 0 ? t.volume / av : null;
  if(isNum(vr) && isNum(mv.chgPct) && mv.chgPct > 0){
    var vp = vr >= 3 ? 20 : vr >= 2 ? 15 : vr >= 1.5 ? 10 : vr >= 1.2 ? 5 : 0;
    if(vp){ parts.volume = vp; facts.push({ k:"vol", t:"Volume " + r2(vr).toFixed(1) + "x 20-day average" }); }
  }

  var cf = candleFacts(candles, mv.atr14);
  var cp = cf.reduce(function(s, f){ return s + f.pts; }, 0);
  parts.candles = Math.min(CAPS.candles, cp);
  cf.forEach(function(f){ facts.push({ k:f.k, t:f.t }); });

  var tp = 0;
  if(isNum(mv.ema20) && isNum(mv.ema50) && mv.ema20 > mv.ema50 && t.close > mv.ema20){ tp += 8; facts.push({ k:"ema", t:"20 EMA above 50 EMA" }); }
  if(isNum(mv.rsi14) && mv.rsi14 >= 55 && mv.rsi14 <= 75){ tp += 4; facts.push({ k:"rsi", t:"RSI " + Math.round(mv.rsi14) + " (55-75 zone)" }); }
  if(isNum(mv.chg5d) && mv.chg5d > 0){ tp += 3; }
  parts.trend = Math.min(CAPS.trend, tp);

  var nc = news && isNum(news.count) ? news.count : 0;
  if(nc >= 2) parts.news = 10; else if(nc == 1) parts.news = 6;
  if(nc) facts.push({ k:"news", t:nc + (nc == 1 ? " headline" : " headlines") + " in latest market news" });

  var score = parts.highs + parts.volume + parts.candles + parts.trend + parts.news;
  return {
    sym:sym, cap:cap, date:t.date,
    ltp:mv.ltp, chgPct:mv.chgPct, chg5d:mv.chg5d,
    volRatio:isNum(vr) ? r2(vr) : null,
    rsi14:mv.rsi14, ema20:mv.ema20, ema50:mv.ema50,
    high52:isNum(hi52) ? r2(hi52) : null, high20:isNum(hi20) ? r2(hi20) : null,
    score:score, parts:parts, facts:facts,
    news:nc ? { count:nc, title:news.title || null, source:news.source || null, link:news.link || null } : null
  };
}

// Best first: score, then today's % change, then volume ratio.
export function rankMomentum(rows){
  return (rows || []).filter(Boolean).slice().sort(function(a, b){
    if(b.score != a.score) return b.score - a.score;
    var ac = isNum(a.chgPct) ? a.chgPct : -999, bc = isNum(b.chgPct) ? b.chgPct : -999;
    if(bc != ac) return bc - ac;
    var av = isNum(a.volRatio) ? a.volRatio : 0, bv = isNum(b.volRatio) ? b.volRatio : 0;
    return bv - av;
  }).map(function(r, i){ return Object.assign({}, r, { rank:i+1 }); });
}

// Headlines (already kept to Indian market news) that name the stock.
export function newsFor(items, keys, match){
  var hits = (items || []).filter(function(it){ return it && match(it.title, keys); });
  if(!hits.length) return null;
  return { count:hits.length, title:hits[0].title, source:hits[0].source || null, link:hits[0].link || null };
}
