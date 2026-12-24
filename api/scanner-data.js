export const config = { runtime: "edge" };

import { MARKET_FEEDS, fetchFeed, mergeItems } from "./_lib/rss.js";
import { filterIndianMarketNews, dropAdviceHeadlines } from "./_lib/newsScope.js";
import { MOMENTUM_MID, MOMENTUM_SMALL, newsKeysFor, headlineNames } from "./_lib/momentumUniverse.js";
import { momentumRow, rankMomentum, newsFor, MIN_LISTED } from "./_lib/momentumScore.js";
import { SECTOR_STOCKS } from "./_lib/sectorMembers.js";
import { toOhlc, miniCandles, latestCandleTag } from "../src/utils/miniPattern.js";
import { parseSymbols } from "../src/utils/scanSymbols.js";

// Scans all 50 NIFTY 50 stocks (daily Yahoo candles, fetched in parallel).
// The response is CDN-cached for 60 seconds so every screen and every
// visitor shares the same snapshot (same prices, same timestamp).
//
// Response:
//  results - breakout / breakdown / volume-spike matches (unchanged).
//  levels  - PRIOR-DAY high / low / close for every symbol and index that
//            returned real candles, used by Home's CPR Narrow Watchlist.
//            "Prior day" = the last completed session before today (IST).
//            A symbol with no real data is left out, never filled in.
//  movers  - every scanned stock that returned real candles: latest close,
//            % change vs the session before, volume vs the prior 15-session
//            average, prior-session high / low, EMA 20 / 50 (today and the
//            session before) and 5-session % change. Used by Home's Top
//            Gainers / Losers / Volume Shockers card and the trader modes.
//            fno is true only for symbols in FNO_STOCKS (NSE F&O segment).
//            Dec 18: also ATR 14 (atr14) and today's move in ATR multiples
//            (atrMove), and cap "large" (NIFTY 50). ?universe=midcap returns
//            the same rows (cap "mid") for the MIDCAPS list.
//  Dec 21: ?universe=momentum - "Today's Momentum Stocks": large (NIFTY 50),
//            mid and small cap lists (_lib/momentumUniverse.js), each stock
//            scored 0-100 from daily candles + market headlines
//            (_lib/momentumScore.js), ranked best first inside each group.
//  Dec 24: movers (main scan and ?symbols=) also carry "tail" (last 30 daily candles as
//            [open, high, low, close, volume]) and "rsiAvg" (Wilder averages), so the browser
//            re-works tags from the live quote with today's candle (src/market/liveScan.js).
//  breadth - advancing / declining / unchanged count over "movers" (the
//            scanned NIFTY 50 stocks, NOT the whole exchange). The stock
//            lists behind it are in "movers" (sorted by the client).
//  sectors - latest-session % change of NSE sector indices that returned
//            real candles, plus 5-session (1W) and 21-session (1M) % change
//            for the Sector Rotation view; any index with no data is left out.
//  benchmark - NIFTY 50 1D / 1W / 1M % change, the base for relative strength.
//
// ?sector=BANK (or IT, AUTO, PHARMA, FMCG, METAL, REALTY, ENERGY, PSU BANK):
//  one sector's main constituent stocks with LTP, % change and breakout
//  status (close above / below the prior 15-session high / low, or within
//  1% of it). A stock with no candles is left out and "scanned" says so.
// Rules: no backtick, no triple-equals, ASCII only.
// NIFTY 50 constituents (NSE list as of late 2025; re-check against NSE after
// each semi-annual rebalance). A symbol Yahoo does not answer is skipped, so
// "scanned" always reports how many stocks really returned candles.
var WATCHLIST = [
  "RELIANCE","HDFCBANK","BHARTIARTL","TCS","ICICIBANK","SBIN","INFY","BAJFINANCE",
  "HINDUNILVR","LT","ITC","MARUTI","M&M","HCLTECH","SUNPHARMA","KOTAKBANK",
  "AXISBANK","ULTRACEMCO","TITAN","NTPC","BAJAJFINSV","ADANIPORTS","ETERNAL","ONGC",
  "BEL","ADANIENT","POWERGRID","JSWSTEEL","WIPRO","TATASTEEL","BAJAJ-AUTO","COALINDIA",
  "NESTLEIND","ASIANPAINT","JIOFIN","TRENT","SBILIFE","HINDALCO","GRASIM","EICHERMOT",
  "HDFCLIFE","TECHM","SHRIRAMFIN","CIPLA","TATACONSUM","APOLLOHOSP","DRREDDY","INDIGO",
  "MAXHEALTH","TMPV"
];

var FNO_STOCKS = WATCHLIST.slice();

// Mid-cap stocks for Home's "Swing Trading (Large & Mid-Cap)" card (Dec 18).
// Well-known NIFTY Midcap names (NSE list as of late 2025; re-check after each
// semi-annual rebalance). Scanned only by ?universe=midcap, so the main
// NIFTY 50 scan does not get slower. A symbol Yahoo does not answer is skipped.
var MIDCAPS = [
  "PERSISTENT","COFORGE","MPHASIS","LUPIN","AUROPHARMA","ASHOKLEY","FEDERALBNK",
  "IDFCFIRSTB","AUBANK","GODREJPROP","PRESTIGE","MARICO","COLPAL","POLYCAB",
  "DIXON","VOLTAS","CUMMINSIND","BHARATFORG"
];

// NSE sector indices for Home's Sector Performance (Long-Term mode).
var SECTORS = [
  { sym:"IT", yahoo:"^CNXIT" },
  { sym:"BANK", yahoo:"^NSEBANK" },
  { sym:"AUTO", yahoo:"^CNXAUTO" },
  { sym:"PHARMA", yahoo:"^CNXPHARMA" },
  { sym:"FMCG", yahoo:"^CNXFMCG" },
  { sym:"METAL", yahoo:"^CNXMETAL" },
  { sym:"REALTY", yahoo:"^CNXREALTY" },
  { sym:"ENERGY", yahoo:"^CNXENERGY" },
  { sym:"PSU BANK", yahoo:"^CNXPSUBANK" }
];

// Main constituents of each NSE sector index: one shared list in _lib/sectorMembers.js
// (also used by the Range Intelligence sector badge). Used here only by ?sector=.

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

async function fetchCandles(yahooSym, range){
  try{
    var r = await fetch(
      "https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(yahooSym) + "?range=" + (range || "1y") + "&interval=1d",
      { headers:{ "User-Agent":"Mozilla/5.0" }, signal: AbortSignal.timeout(7000) }
    );
    if(!r.ok) return null;
    var data = await r.json();
    var result = data && data.chart && data.chart.result && data.chart.result[0];
    if(!result) return null;
    var timestamps = result.timestamp || [];
    var quote = (result.indicators && result.indicators.quote && result.indicators.quote[0]) || {};
    var highs = quote.high || [], lows = quote.low || [], opens = quote.open || [];
    var closes = quote.close || [], volumes = quote.volume || [];
    var candles = [];
    for(var i=0;i<timestamps.length;i++){
      if(closes[i]==null || highs[i]==null || lows[i]==null) continue;
      candles.push({ date:istDate(timestamps[i]), open:opens[i]!=null ? opens[i] : null, high:highs[i], low:lows[i], close:closes[i], volume:volumes[i]||0 });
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

// Exponential moving average of closes. Returns [emaLatest, emaPrevious]
// or [null, null] when there are not enough candles to seed it.
function ema(closes, n){
  if(closes.length < n + 1) return [null, null];
  var k = 2 / (n + 1);
  var e = 0;
  for(var i=0;i<n;i++) e += closes[i];
  e = e / n;
  var prev = e;
  for(var j=n;j<closes.length;j++){ prev = e; e = closes[j]*k + e*(1-k); }
  return [r2(e), r2(prev)];
}

// Wilder ATR(n) of daily candles (true range uses the prior close); null
// without enough candles. The last value is the latest session's ATR, built
// from the sessions BEFORE today so today's move is measured against it.
function atr(candles, n){
  n = n || 14;
  var src = candles.slice(0, candles.length-1);
  if(src.length < n + 1) return null;
  var trs = [];
  for(var i=1;i<src.length;i++){
    var h = src[i].high, l = src[i].low, pc = src[i-1].close;
    trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
  }
  var a = 0;
  for(var j=0;j<n;j++) a += trs[j];
  a = a / n;
  for(var k=n;k<trs.length;k++) a = (a*(n-1) + trs[k]) / n;
  return a > 0 ? r2(a) : null;
}

// Wilder RSI(14) of closes; null without enough candles.
function rsi(closes, n){
  n = n || 14;
  if(closes.length < n + 1) return null;
  var g = 0, l = 0;
  for(var i=1;i<=n;i++){ var d = closes[i]-closes[i-1]; if(d > 0) g += d; else l -= d; }
  g = g / n; l = l / n;
  for(var j=n+1;j<closes.length;j++){
    var dd = closes[j]-closes[j-1];
    g = (g*(n-1) + (dd > 0 ? dd : 0)) / n;
    l = (l*(n-1) + (dd < 0 ? -dd : 0)) / n;
  }
  if(l == 0) return 100;
  return r2(100 - 100/(1 + g/l));
}

// Wilder RSI(14) averages [avgGain, avgLoss] after the latest close and after the close before it,
// so the browser can roll RSI forward with the live price (src/market/liveScan.js). Null without data.
function rsiAvgs(closes, n){
  n = n || 14;
  if(closes.length < n + 2) return null;
  var g = 0, l = 0;
  for(var i=1;i<=n;i++){ var d = closes[i]-closes[i-1]; if(d > 0) g += d; else l -= d; }
  g = g / n; l = l / n;
  var pg = g, pl = l;
  for(var j=n+1;j<closes.length;j++){
    pg = g; pl = l;
    var dd = closes[j]-closes[j-1];
    g = (g*(n-1) + (dd > 0 ? dd : 0)) / n;
    l = (l*(n-1) + (dd < 0 ? -dd : 0)) / n;
  }
  return { last:[Math.round(g*10000)/10000, Math.round(l*10000)/10000], prev:[Math.round(pg*10000)/10000, Math.round(pl*10000)/10000] };
}

// Dec 24 (his ask: Scanner tags must match the live price): the last TAIL_N real daily candles as
// [open, high, low, close, volume]. The browser rebuilds today's candle from the live quote on top of
// these, so a tag ("Below 15D Low", candle pattern, volume x) is worked out from the same price that
// is shown beside it, even when the provider has not added today's daily bar yet.
var TAIL_N = 30;
function tailOf(candles){
  return candles.slice(-TAIL_N).map(function(c){ return [r2(c.open!=null ? c.open : c.close), r2(c.high), r2(c.low), r2(c.close), c.volume || 0]; });
}

// One row per stock with real candles. Nothing here is estimated.
// withTail: add tail (last 30 candles) and rsiAvg for the live re-check in the browser.
function mover(sym, candles, withTail){
  if(!candles || candles.length < 6) return null;
  var today = candles[candles.length-1];
  var prev = candles[candles.length-2];
  var lookback = candles.slice(0, candles.length-1).slice(-LOOKBACK_SESSIONS);
  var avgVol = lookback.reduce(function(s,c){ return s + c.volume; }, 0) / lookback.length;
  var volRatio = avgVol > 0 && today.volume > 0 ? today.volume / avgVol : null;
  var chgPct = prev.close ? ((today.close - prev.close) / prev.close) * 100 : null;
  var back5 = candles.length > 5 ? candles[candles.length-6] : null;
  var chg5d = back5 && back5.close ? ((today.close - back5.close) / back5.close) * 100 : null;
  var closes = candles.map(function(c){ return c.close; });
  var e20 = ema(closes, 20), e50 = ema(closes, 50);
  var yr = candles.slice(-250);
  var hi52 = Math.max.apply(null, yr.map(function(c){ return c.high; }));
  var lo52 = Math.min.apply(null, yr.map(function(c){ return c.low; }));
  var gapPct = today.open!=null && prev.close ? ((today.open - prev.close) / prev.close) * 100 : null;
  var atr14 = atr(candles, 14);
  var atrMove = atr14 && prev.close ? (today.close - prev.close) / atr14 : null;
  // Live Scanner mini candles (Dec 22): last 5 real daily candles and the latest candle's pattern tag.
  var ohlc = toOhlc(candles.slice(-40));
  return {
    sym: sym,
    fno: FNO_STOCKS.indexOf(sym) >= 0,
    date: today.date,
    ltp: r2(today.close),
    prevClose: r2(prev.close),
    chgPct: chgPct!=null ? r2(chgPct) : null,
    volRatio: volRatio!=null ? r2(volRatio) : null,
    prevHigh: r2(prev.high),
    prevLow: r2(prev.low),
    ema20: e20[0], ema20Prev: e20[1],
    ema50: e50[0], ema50Prev: e50[1],
    chg5d: chg5d!=null ? r2(chg5d) : null,
    open: today.open!=null ? r2(today.open) : null,
    gapPct: gapPct!=null ? r2(gapPct) : null,
    rsi14: rsi(closes, 14),
    atr14: atr14,
    atrMove: atrMove!=null ? r2(atrMove) : null,
    high52: r2(hi52), low52: r2(lo52),
    days: yr.length,
    mini: miniCandles(ohlc, 5),
    candleTag: latestCandleTag(ohlc),
    tail: withTail ? tailOf(candles) : undefined,
    rsiAvg: withTail ? rsiAvgs(closes, 14) : undefined
  };
}

// % change of the latest close against the close n sessions earlier (null without enough data).
function chgBack(candles, n){
  if(!candles || candles.length < n + 1) return null;
  var last = candles[candles.length-1], base = candles[candles.length-1-n];
  if(!base || !base.close) return null;
  return r2(((last.close - base.close) / base.close) * 100);
}

function sectorRow(x, candles){
  if(!candles || candles.length < 2) return null;
  var last = candles[candles.length-1], prev = candles[candles.length-2];
  if(!prev.close) return null;
  return { sym:x.sym, date:last.date, ltp:r2(last.close), chgPct:r2(((last.close - prev.close) / prev.close) * 100), chg1w:chgBack(candles, 5), chg1m:chgBack(candles, 21) };
}

// Breakout status of one stock from its own daily candles (same 15-session rule as the scanner).
function sectorStockRow(sym, candles){
  if(!candles || candles.length < 7) return null;
  var today = candles[candles.length-1], prev = candles[candles.length-2];
  var lookback = candles.slice(0, candles.length-1).slice(-LOOKBACK_SESSIONS);
  var hi = Math.max.apply(null, lookback.map(function(c){ return c.high; }));
  var lo = Math.min.apply(null, lookback.map(function(c){ return c.low; }));
  var avgVol = lookback.reduce(function(s,c){ return s + c.volume; }, 0) / lookback.length;
  var status = "range";
  if(today.close > hi) status = "breakout";
  else if(today.close < lo) status = "breakdown";
  else if(hi > 0 && (hi - today.close) / hi <= 0.01) status = "nearhigh";
  else if(lo > 0 && (today.close - lo) / lo <= 0.01) status = "nearlow";
  return {
    sym:sym, date:today.date, ltp:r2(today.close), prevClose:r2(prev.close),
    chgPct:prev.close ? r2(((today.close - prev.close) / prev.close) * 100) : null,
    rangeHigh:r2(hi), rangeLow:r2(lo),
    volRatio:avgVol > 0 && today.volume > 0 ? r2(today.volume / avgVol) : null,
    status:status
  };
}

async function sectorResponse(key){
  var list = SECTOR_STOCKS[key];
  var sec = SECTORS.filter(function(x){ return x.sym == key; })[0];
  if(!list || !sec){
    return new Response(JSON.stringify({ ok:false, reason:"bad_sector", sectors:Object.keys(SECTOR_STOCKS) }), { status:200, headers:{ "Content-Type":"application/json", "Access-Control-Allow-Origin":"*" } });
  }
  var data = await Promise.all(list.map(function(s){ return fetchCandles(s + ".NS", "3mo"); }));
  var idx = await fetchCandles(sec.yahoo, "3mo");
  var rows = [];
  for(var i=0;i<list.length;i++){ var row = sectorStockRow(list[i], data[i]); if(row) rows.push(row); }
  return new Response(JSON.stringify({
    ok:true, generatedAt:Date.now(), sector:key, universe:list.length, scanned:rows.length,
    index:sectorRow(sec, idx), stocks:rows
  }), { status:200, headers:{ "Content-Type":"application/json", "Access-Control-Allow-Origin":"*", "Cache-Control":"public, max-age=30, s-maxage=60, stale-while-revalidate=120" } });
}

// ?universe=midcap - the same "movers" rows (EMA 20 / 50, RSI 14, ATR 14)
// for MIDCAPS only. Used by Home's Swing Trading card.
async function midcapResponse(){
  var data = await Promise.all(MIDCAPS.map(function(s){ return fetchCandles(s + ".NS"); }));
  var rows = [];
  for(var i=0;i<MIDCAPS.length;i++){
    var mv = mover(MIDCAPS[i], data[i]);
    if(mv){ mv.cap = "mid"; rows.push(mv); }
  }
  return new Response(JSON.stringify({ ok:true, generatedAt:Date.now(), universe:MIDCAPS.length, scanned:rows.length, movers:rows }), {
    status:200,
    headers:{ "Content-Type":"application/json", "Access-Control-Allow-Origin":"*", "Cache-Control":"public, max-age=60, s-maxage=120, stale-while-revalidate=300" }
  });
}

// ?symbols=AAA,BBB (Dec 23) - "My Custom Scan" on the Live Scanner: the same
// "movers" rows (candle pattern, volume vs average, RSI 14, % change) and the
// breakout / volume tags for any NSE stocks the user added (large, mid or
// small cap). At most CUSTOM_MAX (src/utils/scanSymbols.js) symbols per call. A symbol Yahoo does not
// answer is listed in "missing", never filled in.
async function customResponse(list){
  var data = await Promise.all(list.map(function(s){ return fetchCandles(s + ".NS"); }));
  var movers = [], results = [], missing = [];
  for(var i=0;i<list.length;i++){
    var mv = mover(list[i], data[i], true);
    if(!mv){ missing.push(list[i]); continue; }
    mv.custom = true;
    movers.push(mv);
    var c = classify(list[i], data[i]);
    if(c) results.push(c);
  }
  return new Response(JSON.stringify({ ok:true, generatedAt:Date.now(), universe:list.length, scanned:movers.length, results:results, movers:movers, missing:missing }), {
    status:200,
    headers:{ "Content-Type":"application/json", "Access-Control-Allow-Origin":"*", "Cache-Control":"public, max-age=30, s-maxage=60, stale-while-revalidate=120" }
  });
}

// Market headlines (Indian share-market only, no tip / call headlines) for the
// news part of the momentum score. A feed that does not answer is skipped.
async function momentumNews(){
  try{
    var got = await Promise.all(MARKET_FEEDS.map(function(f){ return fetchFeed(f.url, f.source, { timeoutMs:6000, limit:40 }); }));
    var ok = got.filter(function(g){ return g.ok; });
    var items = dropAdviceHeadlines(filterIndianMarketNews(mergeItems(ok.map(function(g){ return g.items; }), 120)));
    return { items:items, sources:ok.map(function(g){ return g.source; }) };
  }catch(e){ return { items:[], sources:[] }; }
}

// Yahoo daily candles for a list, in chunks so Yahoo is not hit with 120
// requests at once.
async function candlesFor(list, chunk){
  var out = [];
  for(var i=0;i<list.length;i+=chunk){
    var part = await Promise.all(list.slice(i, i+chunk).map(function(s){ return fetchCandles(s + ".NS"); }));
    out = out.concat(part);
  }
  return out;
}

// ?universe=momentum - Today's Momentum Stocks (Dec 21). Three groups, each
// ranked best first. On a weekend / holiday the latest candle is the last
// completed session, and every row carries its session date.
async function momentumResponse(){
  var groups = [
    { cap:"large", list:WATCHLIST },
    { cap:"mid", list:MOMENTUM_MID },
    { cap:"small", list:MOMENTUM_SMALL }
  ];
  var all = [];
  groups.forEach(function(g){ g.list.forEach(function(s){ all.push({ sym:s, cap:g.cap }); }); });
  var res = await Promise.all([ candlesFor(all.map(function(x){ return x.sym; }), 40), momentumNews() ]);
  var data = res[0], news = res[1];
  var out = { large:[], mid:[], small:[] };
  var scanned = { large:0, mid:0, small:0 };
  var session = null;
  for(var i=0;i<all.length;i++){
    var c = data[i];
    if(!c) continue;
    var mv = mover(all[i].sym, c);
    var nw = news.items.length ? newsFor(news.items, newsKeysFor(all[i].sym), headlineNames) : null;
    var row = momentumRow(all[i].sym, all[i].cap, c, mv, nw);
    if(!row) continue;
    scanned[all[i].cap]++;
    out[all[i].cap].push(row);
    if(!session || row.date > session) session = row.date;
  }
  var ranked = { large:rankMomentum(out.large), mid:rankMomentum(out.mid), small:rankMomentum(out.small) };
  return new Response(JSON.stringify({
    ok:true, generatedAt:Date.now(), session:session, minListed:MIN_LISTED,
    universe:{ large:WATCHLIST.length, mid:MOMENTUM_MID.length, small:MOMENTUM_SMALL.length },
    scanned:scanned, newsSources:news.sources, newsCount:news.items.length,
    groups:ranked
  }), {
    status:200,
    headers:{ "Content-Type":"application/json", "Access-Control-Allow-Origin":"*", "Cache-Control":"public, max-age=60, s-maxage=120, stale-while-revalidate=600" }
  });
}

export default async function handler(req){
  try{
    var sectorKey = null;
    try{ sectorKey = new URL(req.url).searchParams.get("sector"); }catch(e){}
    if(sectorKey) return await sectorResponse(String(sectorKey).toUpperCase().slice(0, 20));
    var uni = null;
    try{ uni = new URL(req.url).searchParams.get("universe"); }catch(e){}
    if(uni == "midcap") return await midcapResponse();
    if(uni == "momentum") return await momentumResponse();
    var symRaw = null;
    try{ symRaw = new URL(req.url).searchParams.get("symbols"); }catch(e){}
    if(symRaw != null){
      var syms = parseSymbols(symRaw);
      if(!syms.length) return new Response(JSON.stringify({ ok:false, reason:"no_symbols", results:[], movers:[], missing:[] }), { status:200, headers:{ "Content-Type":"application/json", "Access-Control-Allow-Origin":"*" } });
      return await customResponse(syms);
    }
    var stockJobs = WATCHLIST.map(function(s){ return fetchCandles(s + ".NS"); });
    var indexJobs = INDICES.map(function(x){ return fetchCandles(x.yahoo); });
    var sectorJobs = SECTORS.map(function(x){ return fetchCandles(x.yahoo); });
    var stockData = await Promise.all(stockJobs);
    var indexData = await Promise.all(indexJobs);
    var sectorData = await Promise.all(sectorJobs);

    var results = [];
    var levels = [];
    var movers = [];
    var breadth = { adv:0, dec:0, unch:0, total:0 };
    var sectors = [];
    for(var i=0;i<WATCHLIST.length;i++){
      if(!stockData[i]) continue;
      var c = classify(WATCHLIST[i], stockData[i]);
      if(c) results.push(c);
      var lv = priorDay(WATCHLIST[i], WATCHLIST[i], "stock", stockData[i]);
      if(lv) levels.push(lv);
      var mv = mover(WATCHLIST[i], stockData[i], true);
      if(mv){
        mv.cap = "large";
        movers.push(mv);
        if(mv.chgPct!=null){
          breadth.total++;
          if(mv.chgPct > 0) breadth.adv++;
          else if(mv.chgPct < 0) breadth.dec++;
          else breadth.unch++;
        }
      }
    }
    for(var k=0;k<SECTORS.length;k++){
      var sr = sectorRow(SECTORS[k], sectorData[k]);
      if(sr) sectors.push(sr);
    }
    for(var j=0;j<INDICES.length;j++){
      var li = priorDay(INDICES[j].sym, INDICES[j].name, "index", indexData[j]);
      if(li) levels.push(li);
    }
    var nifty = indexData[0];
    var benchmark = nifty && nifty.length > 1 ? { sym:"NIFTY", date:nifty[nifty.length-1].date, chgPct:chgBack(nifty, 1), chg1w:chgBack(nifty, 5), chg1m:chgBack(nifty, 21) } : null;

    return new Response(JSON.stringify({
      ok:true,
      generatedAt: Date.now(),
      universe: WATCHLIST.length,
      scanned: movers.length,
      matched: results.length,
      results: results,
      levels: levels,
      movers: movers,
      breadth: breadth.total > 0 ? breadth : null,
      sectors: sectors,
      benchmark: benchmark
    }), {
      status:200,
      headers:{
        "Content-Type":"application/json",
        "Access-Control-Allow-Origin":"*",
        "Cache-Control":"public, max-age=30, s-maxage=60, stale-while-revalidate=120"
      }
    });
  }catch(e){
    return new Response(JSON.stringify({ ok:false, reason:"scanner_error", results:[], levels:[], movers:[], breadth:null, sectors:[] }), {
      status:200,
      headers:{ "Content-Type":"application/json", "Access-Control-Allow-Origin":"*" }
    });
  }
}
