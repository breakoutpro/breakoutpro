// BreakoutPro - api/_lib/stockProfile.js
// 360 Stock Intelligence data for ONE NSE stock, from free Yahoo Finance endpoints:
//   - v7 quote (with the shared cookie + crumb): company name, market cap, first trade date,
//     52-week high / low as Yahoo reports them
//   - chart, range=max interval=1mo: all-time high / low since the start of Yahoo's history
//   - chart, range=1y interval=1d: 52-week high / low from candles, support / rejection zones
// A field Yahoo does not answer is returned as null and the app shows "Data unavailable".
// Nothing is estimated or filled in.
// Rules: no backtick, no triple-equals, ASCII only.

import { getCrumb } from "./marketFeed.js";
import { toYahooSymbol, fromYahooSymbol, isIndexKey } from "../../src/market/marketData.js";
import { extremes, supplyDemandZones, floorPivots, capCategory, formatCr } from "../../src/utils/stockZones.js";

var TIMEOUT_MS = 7000;
var CACHE = {};
var TTL_MS = 5 * 60 * 1000;

function isNum(v){ return typeof v == "number" && isFinite(v); }
function r2(v){ return Math.round(v * 100) / 100; }

function timed(url, init){
  var ctl = new AbortController();
  var t = setTimeout(function(){ ctl.abort(); }, TIMEOUT_MS);
  return fetch(url, Object.assign({}, init || {}, { signal:ctl.signal })).finally(function(){ clearTimeout(t); });
}

async function chart(ysym, range, interval){
  try{
    var r = await timed("https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(ysym) + "?range=" + range + "&interval=" + interval,
      { headers:{ "User-Agent":"Mozilla/5.0", "Accept":"application/json" } });
    if(!r.ok) return null;
    var j = await r.json();
    var res = j && j.chart && j.chart.result && j.chart.result[0];
    if(!res || !Array.isArray(res.timestamp)) return null;
    var q = (res.indicators && res.indicators.quote && res.indicators.quote[0]) || {};
    var out = [];
    for(var i = 0; i < res.timestamp.length; i++){
      var o = q.open && q.open[i], h = q.high && q.high[i], l = q.low && q.low[i], c = q.close && q.close[i], v = q.volume && q.volume[i];
      if(!isNum(h) || !isNum(l) || !isNum(c) || h <= 0 || l <= 0) continue;
      out.push({ t:res.timestamp[i] * 1000, o:isNum(o) ? o : c, h:h, l:l, c:c, v:isNum(v) ? v : 0 });
    }
    return { candles:out, meta:res.meta || {} };
  }catch(e){ return null; }
}

async function v7(ysym){
  try{
    var auth = await getCrumb({});
    var url = "https://query1.finance.yahoo.com/v7/finance/quote?symbols=" + encodeURIComponent(ysym) +
      "&fields=marketCap,sharesOutstanding,regularMarketPrice,firstTradeDateMilliseconds,longName,shortName,fullExchangeName";
    if(auth.crumb) url += "&crumb=" + encodeURIComponent(auth.crumb);
    var headers = { "User-Agent":"Mozilla/5.0", "Accept":"application/json" };
    if(auth.cookie) headers.Cookie = auth.cookie;
    var r = await timed(url, { headers:headers });
    if(!r.ok) return null;
    var j = await r.json();
    var row = j && j.quoteResponse && j.quoteResponse.result && j.quoteResponse.result[0];
    return row || null;
  }catch(e){ return null; }
}

// Fallback for market cap only: Google Finance's public quote page shows "Market cap" as text
// like "17.38T INR". Parsed strictly; anything unexpected returns null (shown as unavailable).
export function parseGoogleMcap(html){
  if(typeof html != "string") return null;
  var i = html.indexOf(">Market cap<");
  if(i < 0) return null;
  var seg = html.slice(i, i + 600).replace(/<[^>]*>/g, " ");
  var m = /Market cap\s+([0-9]+(?:\.[0-9]+)?)\s*([KMBT])\s*INR/.exec(seg);
  if(!m) return null;
  var mult = { K:1e3, M:1e6, B:1e9, T:1e12 }[m[2]];
  var v = parseFloat(m[1]) * mult;
  return isNum(v) && v > 0 ? v : null;
}

async function googleMcap(sym){
  try{
    var r = await timed("https://www.google.com/finance/quote/" + encodeURIComponent(sym) + ":NSE?hl=en",
      { headers:{ "User-Agent":"Mozilla/5.0", "Accept":"text/html" } });
    if(!r.ok) return null;
    return parseGoogleMcap(await r.text());
  }catch(e){ return null; }
}

function isoDay(ms){
  if(!isNum(ms)) return null;
  var d = new Date(ms + 19800000);
  var m = d.getUTCMonth() + 1, dd = d.getUTCDate();
  return d.getUTCFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (dd < 10 ? "0" : "") + dd;
}

export async function buildProfile(symbol){
  var ysym = toYahooSymbol(symbol);
  if(!ysym || isIndexKey(String(symbol || "").toUpperCase())) return { ok:false, reason:"bad_symbol" };
  var sym = fromYahooSymbol(ysym);
  var hit = CACHE[sym];
  if(hit && Date.now() - hit.at < TTL_MS) return hit.body;

  var got = await Promise.all([ v7(ysym), chart(ysym, "max", "1mo"), chart(ysym, "1y", "1d") ]);
  var quote = got[0], mon = got[1], day = got[2];
  if(!day || !day.candles.length) return { ok:false, reason:"no_data", sym:sym };

  var dc = day.candles;
  var last = dc[dc.length - 1];
  var meta = day.meta || {};
  var ltp = isNum(meta.regularMarketPrice) ? meta.regularMarketPrice : last.c;
  var prevClose = dc.length > 1 ? dc[dc.length - 2].c : null;

  // 52-week range from the daily candles (includes the forming session).
  var wk = extremes(dc);
  // All-time high / low from monthly candles since Yahoo's history starts, plus the daily
  // candles (so a new high made this month counts even before the month closes).
  var all = mon && mon.candles.length ? extremes(dc.concat(mon.candles)) : null;
  var historyFrom = mon && mon.candles.length ? isoDay(mon.candles[0].t) : null;

  var mcap = quote && isNum(quote.marketCap) && quote.marketCap > 0 ? quote.marketCap : null;
  if(mcap == null && quote && isNum(quote.sharesOutstanding) && quote.sharesOutstanding > 0 && isNum(ltp)) mcap = quote.sharesOutstanding * ltp;
  var mcapSource = mcap != null ? "Yahoo Finance" : null;
  if(mcap == null){ mcap = await googleMcap(sym); if(mcap != null) mcapSource = "Google Finance"; }
  var mcapCr = mcap != null ? mcap / 1e7 : null;
  var firstTrade = quote && isNum(quote.firstTradeDateMilliseconds) ? quote.firstTradeDateMilliseconds :
                   (isNum(meta.firstTradeDate) ? meta.firstTradeDate * 1000 : null);

  var prior = dc.length > 1 ? dc[dc.length - 2] : null;
  var zones = supplyDemandZones(dc, ltp, { k:3, max:3 });

  var body = {
    ok:true, sym:sym, yahoo:ysym, source:"yahoo", fetchedAt:Date.now(),
    name: (quote && (quote.longName || quote.shortName)) || meta.longName || meta.shortName || null,
    exchange: (quote && quote.fullExchangeName) || meta.fullExchangeName || meta.exchangeName || null,
    ltp:r2(ltp), prevClose:isNum(prevClose) ? r2(prevClose) : null,
    chgPct: isNum(prevClose) && prevClose > 0 ? r2(((ltp - prevClose) / prevClose) * 100) : null,
    asOf: isNum(meta.regularMarketTime) ? meta.regularMarketTime * 1000 : last.t,
    marketCapCr: mcapCr != null ? Math.round(mcapCr) : null,
    marketCapText: formatCr(mcapCr),
    marketCapSource: mcapSource,
    capCategory: capCategory(mcapCr),
    firstTradeDate: isoDay(firstTrade),
    week52: wk ? { high:wk.high, highOn:isoDay(wk.highAt), low:wk.low, lowOn:isoDay(wk.lowAt) } : null,
    allTime: all ? { high:all.high, highOn:isoDay(all.highAt), low:all.low, lowOn:isoDay(all.lowAt), since:historyFrom } : null,
    zones: zones.ok ? { resistance:zones.resistance, support:zones.support, atr:zones.atr, basis:"Swing highs/lows of the last 1 year of daily candles" } : null,
    pivots: prior ? Object.assign({ basis:"Prior session " + isoDay(prior.t) }, floorPivots(prior.h, prior.l, prior.c)) : null
  };
  CACHE[sym] = { at:Date.now(), body:body };
  return body;
}
