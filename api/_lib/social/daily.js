// BreakoutPro - api/_lib/social/daily.js
// Inputs for the Daily Market Banner (the 1080 x 1350 picture a trader downloads or shares from
// Home): NIFTY 50 / SENSEX / BANK NIFTY with point and % change, NIFTY 50 breadth, top 3 stock
// gainers and losers, NSE sector index gainers and losers, USD/INR, India VIX and the 3 newest
// Indian market headlines (with their publisher).
// Nothing is invented: a value no source gave stays null and the banner says "Data unavailable".
// The banner never gives reasons of its own for a move: the headline lines are the publishers'
// own titles, shown with the publisher's name.
// Rules: no backtick, no triple-equals, ASCII only.

import { NIFTY50_SYMBOLS } from "./newsPicker.js";
import { sessionAt } from "../../../src/alerts/alertEngine.js";

export var DAILY_INDICES = ["NIFTY", "SENSEX", "BANKNIFTY"];

// NSE sector indices (same list as /api/scanner-data) and USD/INR, from Yahoo daily candles.
export var DAILY_SECTORS = [
  { key:"IT", name:"Nifty IT", yahoo:"^CNXIT" },
  { key:"BANK", name:"Nifty Bank", yahoo:"^NSEBANK" },
  { key:"AUTO", name:"Nifty Auto", yahoo:"^CNXAUTO" },
  { key:"PHARMA", name:"Nifty Pharma", yahoo:"^CNXPHARMA" },
  { key:"FMCG", name:"Nifty FMCG", yahoo:"^CNXFMCG" },
  { key:"METAL", name:"Nifty Metal", yahoo:"^CNXMETAL" },
  { key:"REALTY", name:"Nifty Realty", yahoo:"^CNXREALTY" },
  { key:"ENERGY", name:"Nifty Energy", yahoo:"^CNXENERGY" },
  { key:"PSU BANK", name:"Nifty PSU Bank", yahoo:"^CNXPSUBANK" }
];
export var USDINR_YAHOO = "INR=X";

function fin(v){ return typeof v == "number" && isFinite(v); }
function r2(v){ return fin(v) ? Math.round(v * 100) / 100 : null; }

// Last close + % change vs the session before, from a Yahoo v8 chart response. Null when the
// response has fewer than two real closes.
export function lastTwoCloses(json){
  var res = json && json.chart && json.chart.result && json.chart.result[0];
  if(!res) return null;
  var ts = res.timestamp || [];
  var q = res.indicators && res.indicators.quote && res.indicators.quote[0] || {};
  var closes = q.close || [];
  var pts = [];
  for(var i = 0; i < ts.length; i++){ if(fin(closes[i]) && closes[i] > 0) pts.push({ t:ts[i] * 1000, c:closes[i] }); }
  if(pts.length < 2) return null;
  var last = pts[pts.length - 1], prev = pts[pts.length - 2];
  var meta = res.meta || {};
  var ltp = fin(meta.regularMarketPrice) && meta.regularMarketPrice > 0 ? meta.regularMarketPrice : last.c;
  return { ltp:r2(ltp), changePct:r2((ltp - prev.c) / prev.c * 100), asOf:last.t };
}

export async function yahooDaily(yahooSym, fetchImpl){
  var f = fetchImpl || fetch;
  var ctrl = null, timer = null;
  try{ ctrl = new AbortController(); timer = setTimeout(function(){ try{ ctrl.abort(); }catch(e){} }, 6000); }catch(e){ ctrl = null; }
  try{
    var r = await f("https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(yahooSym) + "?range=5d&interval=1d",
      { headers:{ "User-Agent":"Mozilla/5.0" }, signal:ctrl ? ctrl.signal : undefined });
    if(!r || !r.ok) return null;
    return lastTwoCloses(await r.json());
  }catch(e){ return null; }
  finally{ if(timer) clearTimeout(timer); }
}

// { IT:{ltp, changePct}, ..., USDINR:{ltp, changePct} } - only what Yahoo answered.
export async function dailyExtras(fetchImpl){
  var jobs = DAILY_SECTORS.map(function(s){ return yahooDaily(s.yahoo, fetchImpl); }).concat([yahooDaily(USDINR_YAHOO, fetchImpl)]);
  var got = await Promise.all(jobs);
  var out = {};
  DAILY_SECTORS.forEach(function(s, i){ if(got[i]) out[s.key] = got[i]; });
  if(got[DAILY_SECTORS.length]) out.USDINR = got[DAILY_SECTORS.length];
  return out;
}

// Point change from a price and its % change: price - price / (1 + pct / 100).
export function pointChange(ltp, pct){
  if(!fin(ltp) || !fin(pct) || pct <= -100) return null;
  return r2(ltp - ltp / (1 + pct / 100));
}

var DAYS = ["SUNDAY","MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY"];
function two(n){ return (n < 10 ? "0" : "") + n; }
export function istDateParts(ms){
  var d = new Date(ms + 330 * 60000);
  var hh = d.getUTCHours(), mm = d.getUTCMinutes(), h12 = hh % 12 == 0 ? 12 : hh % 12;
  return { time:h12 + ":" + two(mm) + " " + (hh >= 12 ? "PM" : "AM") + " IST", day:DAYS[d.getUTCDay()], date:two(d.getUTCDate()) + "-" + two(d.getUTCMonth() + 1) + "-" + d.getUTCFullYear(), iso:d.toISOString().slice(0, 10) };
}

// "up" | "down" | "flat" | null from NIFTY 50 % change.
export function marketTone(pct){
  if(!fin(pct)) return null;
  if(pct > 0.05) return "up";
  if(pct < -0.05) return "down";
  return "flat";
}

// Tip-style headlines ("stocks to buy", "should you buy", "target price")
// stay off the banner: Breakout Pro shares news, not buy or sell calls.
var TIP_RE = /stocks? to buy|should you buy|buy,? sell|buy or sell|target price|multibagger|upside|bearish call|bullish call/i;
export function isTipHeadline(s){ return TIP_RE.test(String(s || "")); }

function cleanHeadline(s){
  var t = String(s || "").replace(/\s+/g, " ").trim();
  if(t.length > 70) t = t.slice(0, 67).replace(/[\s,;:]+\S*$/, "") + "...";
  return t;
}

// quotes: { SYM:{ price, changePct, asOf } } (marketQuotes), extras: dailyExtras(),
// news: latestNews().items, now: ms. Returns the banner data (no invented values).
export function buildDaily(quotes, extras, news, now){
  quotes = quotes || {}; extras = extras || {};
  var indices = DAILY_INDICES.map(function(s){
    var q = quotes[s];
    var ltp = q ? q.price : null, pct = q && fin(q.changePct) ? r2(q.changePct) : null;
    return { sym:s, ltp:fin(ltp) ? r2(ltp) : null, chg:pointChange(ltp, q ? q.changePct : null), changePct:pct };
  });
  var movers = NIFTY50_SYMBOLS.filter(function(s){ return quotes[s] && fin(quotes[s].changePct); })
    .map(function(s){ return { sym:s, changePct:r2(quotes[s].changePct) }; });
  var adv = 0, dec = 0;
  movers.forEach(function(m){ if(m.changePct > 0) adv++; else if(m.changePct < 0) dec++; });
  var sorted = movers.slice().sort(function(a, b){ return b.changePct - a.changePct; });
  var secs = DAILY_SECTORS.filter(function(s){ return extras[s.key] && fin(extras[s.key].changePct); })
    .map(function(s){ return { name:s.name.replace(/^Nifty /, ""), changePct:extras[s.key].changePct }; })
    .sort(function(a, b){ return b.changePct - a.changePct; });
  var vixQ = quotes.VIX;
  var nifty = quotes.NIFTY;
  var stamp = nifty && fin(nifty.asOf) && nifty.asOf > 0 ? nifty.asOf : now;
  var parts = istDateParts(stamp);
  var heads = (news || []).filter(function(n){ return n && n.title && !isTipHeadline(n.title); }).slice(0, 3).map(function(n){
    return { t:cleanHeadline(n.title), src:String(n.source || "").replace(/ Markets$/, "").slice(0, 30) };
  });
  return {
    day:parts.day, date:parts.date, iso:parts.iso, time:parts.time,
    live: sessionAt(now) == "OPEN",
    tone: marketTone(indices[0].changePct),
    indices:indices,
    breadth: movers.length >= 10 ? { adv:adv, dec:dec, scanned:movers.length } : null,
    gainers: sorted.filter(function(m){ return m.changePct > 0; }).slice(0, 3),
    losers: sorted.slice().reverse().filter(function(m){ return m.changePct < 0; }).slice(0, 3),
    secUp: secs.filter(function(s){ return s.changePct > 0; }).slice(0, 3),
    secDown: secs.slice().reverse().filter(function(s){ return s.changePct < 0; }).slice(0, 3),
    sectorsKnown: secs.length,
    usdinr: extras.USDINR ? { ltp:extras.USDINR.ltp, changePct:extras.USDINR.changePct } : null,
    vix: vixQ && fin(vixQ.price) ? { ltp:r2(vixQ.price), changePct:fin(vixQ.changePct) ? r2(vixQ.changePct) : null } : null,
    heads:heads
  };
}

// Banner title words, from data only.
// During market hours the words say "TRADES" (the session is not over), after it "ENDS".
export function dailyTitle(b){
  if(b.live){
    if(b.tone == "up") return { top:"MARKET", main:"TRADES HIGHER", tone:"up" };
    if(b.tone == "down") return { top:"MARKET", main:"TRADES LOWER", tone:"down" };
    if(b.tone == "flat") return { top:"MARKET", main:"TRADES FLAT", tone:"flat" };
    return { top:"MARKET", main:"UPDATE", tone:null };
  }
  if(b.tone == "up") return { top:"MARKET", main:"ENDS HIGHER", tone:"up" };
  if(b.tone == "down") return { top:"MARKET", main:"ENDS LOWER", tone:"down" };
  if(b.tone == "flat") return { top:"MARKET", main:"ENDS FLAT", tone:"flat" };
  return { top:"MARKET", main:"UPDATE", tone:null };
}
