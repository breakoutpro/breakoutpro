// BreakoutPro - state/scalperLevels.js
// Real data for Scalper Mode, from the existing /api/history endpoint
// (Yahoo Finance candles). Nothing here is simulated or hardcoded:
//  - Daily candles (3 months) -> prior-day high / low / close, CPR,
//    R1 / S1, LTP, day change, EMA 9 / EMA 21 and RSI 14 (daily).
//  - 5-minute candles (last 5 days) -> the most recent session, for the
//    chart. If intraday is unavailable the chart falls back to daily.
// Any missing value stays null and the screen shows
// "Data unavailable right now."
// Rules: no backtick, no triple-equals, ASCII only.

import { calcCpr } from "../utils/cprLevels";

var INDEX_MAP = {
  "NIFTY": {key:"NIFTY", label:"NIFTY 50", yahoo:"^NSEI", index:true},
  "NIFTY 50": {key:"NIFTY", label:"NIFTY 50", yahoo:"^NSEI", index:true},
  "NIFTY50": {key:"NIFTY", label:"NIFTY 50", yahoo:"^NSEI", index:true},
  "BANKNIFTY": {key:"BANKNIFTY", label:"BANK NIFTY", yahoo:"^NSEBANK", index:true},
  "BANK NIFTY": {key:"BANKNIFTY", label:"BANK NIFTY", yahoo:"^NSEBANK", index:true}
};

// "HCLTECH" -> {key:"HCLTECH", label:"HCLTECH", yahoo:"HCLTECH.NS"}
export function normalizeSymbol(sym){
  var s = String(sym || "NIFTY").toUpperCase().trim();
  if(INDEX_MAP[s]) return INDEX_MAP[s];
  s = s.replace(/\.NS$/, "").replace(/[^A-Z0-9&\-]/g, "");
  if(!s) return INDEX_MAP.NIFTY;
  // Index option contract, nearest expiry: "NIFTY-25600-CE" (no Yahoo symbol; levels come from its candles).
  if(/^(NIFTY|BANKNIFTY|FINNIFTY|SENSEX)-\d{3,6}-(CE|PE)$/.test(s)) return {key:s, label:s.replace(/-/g, " "), yahoo:null, index:false, option:true};
  if(s == "FINNIFTY") return {key:s, label:"FIN NIFTY", yahoo:"NIFTY_FIN_SERVICE.NS", index:true};
  if(s == "SENSEX") return {key:s, label:"SENSEX", yahoo:"^BSESN", index:true};
  return {key:s, label:s, yahoo:s + ".NS", index:false};
}

function istDate(sec){
  var d = new Date(sec*1000 + 330*60000);
  var m = d.getUTCMonth()+1, dd = d.getUTCDate();
  return d.getUTCFullYear() + "-" + (m<10?"0":"") + m + "-" + (dd<10?"0":"") + dd;
}

function ema(values, period){
  if(values.length < period) return null;
  var k = 2/(period+1);
  var e = 0;
  for(var i=0;i<period;i++) e += values[i];
  e = e/period;
  for(var j=period;j<values.length;j++) e = values[j]*k + e*(1-k);
  return e;
}

// Wilder RSI.
function rsi(values, period){
  if(values.length < period+1) return null;
  var g = 0, l = 0;
  for(var i=1;i<=period;i++){
    var d = values[i]-values[i-1];
    if(d>0) g += d; else l -= d;
  }
  g = g/period; l = l/period;
  for(var j=period+1;j<values.length;j++){
    var d2 = values[j]-values[j-1];
    g = (g*(period-1) + (d2>0?d2:0))/period;
    l = (l*(period-1) + (d2<0?-d2:0))/period;
  }
  if(l==0) return 100;
  return 100 - 100/(1 + g/l);
}

function getJson(url){
  return fetch(url).then(function(r){ return r.json(); }).catch(function(){ return null; });
}

export function buildDaily(candles, metaPrice){
  if(!candles || candles.length < 2) return null;
  var today = istDate(Date.now()/1000);
  var last = candles[candles.length-1];
  var lastIsToday = istDate(last.time)==today;
  var prev = lastIsToday ? candles[candles.length-2] : last;
  var ltp = metaPrice!=null && isFinite(Number(metaPrice)) ? Number(metaPrice) : last.close;
  var refClose = lastIsToday ? prev.close : (candles.length>2 ? candles[candles.length-2].close : null);
  var closes = candles.map(function(c){ return c.close; });
  var cpr = calcCpr(prev.high, prev.low, prev.close);
  return {
    prevDate: istDate(prev.time),
    prevHigh: prev.high, prevLow: prev.low, prevClose: prev.close,
    ltp: ltp,
    chgPct: refClose ? (ltp - refClose)/refClose*100 : null,
    cpr: cpr,
    ema9: ema(closes, 9),
    ema21: ema(closes, 21),
    rsi14: rsi(closes, 14)
  };
}

// Prior-day levels from intraday chart candles [{ t (sec), o, h, l, c }] - used for option
// premiums, which have no daily feed here. The last IST day on the chart is "today"; the day
// before it gives high / low / close and the CPR. Daily EMA / RSI are left out (null).
export function levelsFromCandles(candles){
  if(!candles || candles.length < 2) return null;
  var days = [], cur = null;
  candles.forEach(function(k){
    var d = istDate(k.t);
    if(!cur || cur.d != d){ cur = { d:d, h:k.h, l:k.l, c:k.c }; days.push(cur); }
    if(k.h > cur.h) cur.h = k.h;
    if(k.l < cur.l) cur.l = k.l;
    cur.c = k.c;
  });
  if(days.length < 2) return null;
  var prev = days[days.length - 2], ltp = candles[candles.length - 1].c;
  return {
    prevDate: prev.d, prevHigh: prev.h, prevLow: prev.l, prevClose: prev.c, ltp: ltp,
    chgPct: prev.c ? (ltp - prev.c) / prev.c * 100 : null,
    cpr: calcCpr(prev.h, prev.l, prev.c), ema9: null, ema21: null, rsi14: null
  };
}

// Most recent session of 5-minute candles.
export function lastSession(candles){
  if(!candles || candles.length==0) return [];
  var d = istDate(candles[candles.length-1].time);
  return candles.filter(function(c){ return istDate(c.time)==d; });
}

// Returns a promise of {daily, chart, chartKind:"5m"|"1D"|null}
export function loadScalperData(symInfo){
  if(!symInfo || !symInfo.yahoo) return Promise.resolve({daily:null, chart:[], chartKind:null});
  var base = "/api/history?symbol=" + encodeURIComponent(symInfo.yahoo);
  return Promise.all([
    getJson(base + "&range=3mo&interval=1d"),
    getJson(base + "&range=5d&interval=5m")
  ]).then(function(res){
    var d = res[0], i = res[1];
    var dc = d && d.candles ? d.candles : [];
    var daily = buildDaily(dc, d && d.meta ? d.meta.regularMarketPrice : null);
    var intra = lastSession(i && i.candles ? i.candles : []);
    if(intra.length >= 5) return {daily:daily, chart:intra, chartKind:"5m"};
    if(dc.length >= 5) return {daily:daily, chart:dc.slice(-40), chartKind:"1D"};
    return {daily:daily, chart:[], chartKind:null};
  });
}
