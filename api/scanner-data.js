export const config = { runtime: "edge" };

// Reuses the exact same real NIFTY 50 constituent symbols already used
// elsewhere in the app (src/data/indexConstituents.js) - not a new list.
// Limited to the first 20 (roughly the highest-weight names in that file)
// to keep total fetch time reasonable; this is a real subset of a real
// index, not an invented watchlist.
//
// Response:
//  results - breakout / breakdown / volume-spike matches (unchanged).
//  levels  - PRIOR-DAY high / low / close for every symbol and index that
//            returned real candles, used by Home's CPR Narrow Watchlist.
//            "Prior day" = the last completed session before today (IST).
//            A symbol with no real data is left out, never filled in.
// Rules: no backtick, no triple-equals, ASCII only.
var WATCHLIST = [
  "RELIANCE","TCS","HDFCBANK","ICICIBANK","INFY","HINDUNILVR","ITC","SBIN",
  "BHARTIARTL","BAJFINANCE","KOTAKBANK","LT","HCLTECH","AXISBANK","ASIANPAINT",
  "MARUTI","SUNPHARMA","TITAN","ULTRACEMCO","WIPRO"
];

// Index levels for CPR only (not scanned for breakouts).
var INDICES = [
  { sym:"NIFTY", name:"NIFTY 50", yahoo:"^NSEI" },
  { sym:"BANKNIFTY", name:"BANK NIFTY", yahoo:"^NSEBANK" }
];

var LOOKBACK_SESSIONS = 15;
var VOLUME_SPIKE_RATIO = 1.5;

function r2(v){ return Math.round(v*100)/100; }

// YYYY-MM-DD of a unix-seconds timestamp in IST (UTC+05:30).
function istDate(sec){
  var d = new Date(sec*1000 + 330*60000);
  var m = d.getUTCMonth()+1, dd = d.getUTCDate();
  return d.getUTCFullYear() + "-" + (m<10?"0":"") + m + "-" + (dd<10?"0":"") + dd;
}

async function fetchCandles(yahooSym){
  try{
    var r = await fetch(
      "https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(yahooSym) + "?range=1mo&interval=1d",
      { headers:{ "User-Agent":"Mozilla/5.0" }, signal: AbortSignal.timeout(7000) }
    );
    if(!r.ok) return null;
    var data = await r.json();
    var result = data && data.chart && data.chart.result && data.chart.result[0];
    if(!result) return null;
    var timestamps = result.timestamp || [];
    var quote = (result.indicators && result.indicators.quote && result.indicators.quote[0]) || {};
    var highs = quote.high || [], lows = quote.low || [];
    var closes = quote.close || [], volumes = quote.volume || [];
    var candles = [];
    for(var i=0;i<timestamps.length;i++){
      if(closes[i]==null || highs[i]==null || lows[i]==null) continue;
      candles.push({ date:istDate(timestamps[i]), high:highs[i], low:lows[i], close:closes[i], volume:volumes[i]||0 });
    }
    return candles.length ? candles : null;
  }catch(e){ return null; }
}

// Prior completed session. If the newest candle is today's (IST), today's
// session is still forming (or just closed), so the prior day is the one
// before it. Otherwise (pre-open, weekend, holiday) the newest candle IS
// the last completed session.
function priorDay(sym, name, type, candles){
  if(!candles || candles.length < 2) return null;
  var todayIst = istDate(Date.now()/1000);
  var last = candles[candles.length-1];
  var prev = last.date==todayIst ? candles[candles.length-2] : last;
  if(!prev || !(prev.high > prev.low)) return null;
  return {
    sym: sym, name: name, type: type,
    prevDate: prev.date,
    prevHigh: r2(prev.high), prevLow: r2(prev.low), prevClose: r2(prev.close),
    ltp: r2(last.close)
  };
}

// Deterministic classification from real, already-fetched candle data only.
// No randomness, no invented numbers - a symbol either has enough real
// history to classify or it is excluded entirely.
function classify(sym, candles){
  if(!candles || candles.length < 6) return null;
  var today = candles[candles.length-1];
  var lookback = candles.slice(0, candles.length-1).slice(-LOOKBACK_SESSIONS);
  if(lookback.length < 5) return null;

  var priorHigh = Math.max.apply(null, lookback.map(function(c){ return c.high; }));
  var priorLow = Math.min.apply(null, lookback.map(function(c){ return c.low; }));
  var avgVol = lookback.reduce(function(s,c){ return s + c.volume; }, 0) / lookback.length;
  var volRatio = avgVol > 0 ? today.volume / avgVol : null;
  var prevClose = lookback[lookback.length-1].close;
  var chgPct = prevClose ? ((today.close - prevClose) / prevClose) * 100 : null;

  var tags = [];
  if(today.close > priorHigh) tags.push("breakout");
  if(today.close < priorLow) tags.push("breakdown");
  if(volRatio!=null && volRatio >= VOLUME_SPIKE_RATIO) tags.push("volspike");
  if(!tags.length) return null;

  return {
    sym: sym,
    ltp: r2(today.close),
    chgPct: chgPct!=null ? r2(chgPct) : null,
    priorHigh: r2(priorHigh),
    priorLow: r2(priorLow),
    volume: today.volume,
    avgVolume: Math.round(avgVol),
    volRatio: volRatio!=null ? r2(volRatio) : null,
    tags: tags
  };
}

export default async function handler(req){
  try{
    var stockJobs = WATCHLIST.map(function(s){ return fetchCandles(s + ".NS"); });
    var indexJobs = INDICES.map(function(x){ return fetchCandles(x.yahoo); });
    var stockData = await Promise.all(stockJobs);
    var indexData = await Promise.all(indexJobs);

    var results = [];
    var levels = [];
    for(var i=0;i<WATCHLIST.length;i++){
      if(!stockData[i]) continue;
      var c = classify(WATCHLIST[i], stockData[i]);
      if(c) results.push(c);
      var lv = priorDay(WATCHLIST[i], WATCHLIST[i], "stock", stockData[i]);
      if(lv) levels.push(lv);
    }
    for(var j=0;j<INDICES.length;j++){
      var li = priorDay(INDICES[j].sym, INDICES[j].name, "index", indexData[j]);
      if(li) levels.push(li);
    }

    return new Response(JSON.stringify({
      ok:true,
      generatedAt: Date.now(),
      scanned: WATCHLIST.length,
      matched: results.length,
      results: results,
      levels: levels
    }), {
      status:200,
      headers:{
        "Content-Type":"application/json",
        "Access-Control-Allow-Origin":"*",
        "Cache-Control":"public, max-age=60"
      }
    });
  }catch(e){
    return new Response(JSON.stringify({ ok:false, reason:"scanner_error", results:[], levels:[] }), {
      status:200,
      headers:{ "Content-Type":"application/json", "Access-Control-Allow-Origin":"*" }
    });
  }
}
