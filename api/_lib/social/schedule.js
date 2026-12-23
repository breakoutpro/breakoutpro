// BreakoutPro - api/_lib/social/schedule.js
// The two scheduled market posts that go to the Make.com webhook (SOCIAL_WEBHOOK_URL), which then
// posts to the linked platforms (Telegram, Instagram, LinkedIn):
//   * 9:10 AM IST  "Pre-Market Update": GIFT NIFTY, global markets, FII / DII net flows and the
//                  NIFTY 50 pivot levels worked out from the last full session's high, low and close.
//   * 9:30 AM to 3:30 PM IST, every hour  "Hourly Market Movers": the 3 biggest % gainers and the
//                  3 biggest % losers among NIFTY 50 stocks at that hour, with price, % move and
//                  volume pace (today's volume so far vs the 20-day average, scaled to the time of day).
// Plus the "Copy Title & Hashtags" text the admin Auto-Poster Studio shows under every poster.
// Data only, never a buy / sell call: every caption and poster carries the disclaimer, and pivot
// levels are labelled as arithmetic from yesterday's prices, not as advice.
// Nothing is invented: a value no source gave stays null and the poster says "Data unavailable".
// Rules: no backtick, no triple-equals, ASCII only.

import { NIFTY50_SYMBOLS, istMinutes, istDay } from "./newsPicker.js";
import { displaySym, fmtPrice, fmtPct, symTag, DISCLAIMER_EN, CTA_EN, TE } from "./captions.js";
import { sessionAt } from "../../../src/alerts/alertEngine.js";
import { toYahooSymbol } from "../../../src/market/marketData.js";
import { getGiftNifty } from "../giftNifty.js";
import { getFiiDii } from "../fiiDii.js";
import { marketQuotes } from "./data.js";

function fin(v){ return typeof v == "number" && isFinite(v); }
function r2(v){ return fin(v) ? Math.round(v * 100) / 100 : null; }
var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export function istDateLabel(ms){
  var d = new Date(ms + 330 * 60000);
  return d.getUTCDate() + " " + MON[d.getUTCMonth()] + " " + d.getUTCFullYear();
}
export function istClock(min){
  var hh = Math.floor(min / 60), mm = min % 60;
  var h12 = hh % 12 == 0 ? 12 : hh % 12;
  return h12 + ":" + (mm < 10 ? "0" : "") + mm + " " + (hh >= 12 ? "PM" : "AM");
}

// ---- schedule --------------------------------------------------------------------------------
// Each scheduled post has a 10-minute window, so a scheduler that calls exactly on time posts
// once, and a run that arrives very late (GitHub Actions often starts hours late) posts nothing.
export var PREMARKET_MIN = 9 * 60 + 10;           // 9:10 AM IST
export var MOVERS_FIRST_MIN = 9 * 60 + 30;        // 9:30 AM IST
export var MOVERS_LAST_MIN = 15 * 60 + 30;        // 3:30 PM IST
export var JOB_WINDOW_MIN = 10;

// Returns { job:"premarket" | "movers", slotMin } or null. Trading days only.
export function scheduledJob(now){
  var s = sessionAt(now);
  if(s == "WEEKEND" || s == "HOLIDAY") return null;
  var m = istMinutes(now);
  if(m >= PREMARKET_MIN && m < PREMARKET_MIN + JOB_WINDOW_MIN) return { job:"premarket", slotMin:PREMARKET_MIN };
  if(m >= MOVERS_FIRST_MIN && m < MOVERS_LAST_MIN + JOB_WINDOW_MIN){
    var off = (m - MOVERS_FIRST_MIN) % 60;
    if(off < JOB_WINDOW_MIN) return { job:"movers", slotMin:m - off };
  }
  return null;
}
// Market hours for the Studio's 30-minute auto poster (9:15 AM to 3:30 PM IST, trading days).
export function studioAutoOn(now){
  var s = sessionAt(now);
  if(s == "WEEKEND" || s == "HOLIDAY") return false;
  var m = istMinutes(now);
  return m >= 9 * 60 + 15 && m <= 15 * 60 + 30;
}

// ---- Yahoo daily candles ---------------------------------------------------------------------
export async function yahooChart(yahooSym, range, interval, fetchImpl){
  var f = fetchImpl || fetch;
  var ctrl = null, timer = null;
  try{ ctrl = new AbortController(); timer = setTimeout(function(){ try{ ctrl.abort(); }catch(e){} }, 6000); }catch(e){ ctrl = null; }
  try{
    var r = await f("https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(yahooSym) + "?range=" + range + "&interval=" + interval,
      { headers:{ "User-Agent":"Mozilla/5.0" }, signal:ctrl ? ctrl.signal : undefined });
    if(!r || !r.ok) return null;
    return await r.json();
  }catch(e){ return null; }
  finally{ if(timer) clearTimeout(timer); }
}
function bars(json){
  var res = json && json.chart && json.chart.result && json.chart.result[0];
  if(!res) return [];
  var ts = res.timestamp || [];
  var q = res.indicators && res.indicators.quote && res.indicators.quote[0] || {};
  var out = [];
  for(var i = 0; i < ts.length; i++){
    out.push({ t:ts[i] * 1000, o:q.open ? q.open[i] : null, h:q.high ? q.high[i] : null, l:q.low ? q.low[i] : null,
      c:q.close ? q.close[i] : null, v:q.volume ? q.volume[i] : null });
  }
  return out;
}

// The last full trading day before today (IST): { date, high, low, close } or null.
export function prevDayOhlc(json, now){
  var today = istDay(now);
  var list = bars(json).filter(function(b){
    return fin(b.h) && fin(b.l) && fin(b.c) && b.h > 0 && b.l > 0 && b.c > 0 && istDay(b.t) < today;
  });
  if(!list.length) return null;
  var b = list[list.length - 1];
  return { date:istDay(b.t), high:r2(b.h), low:r2(b.l), close:r2(b.c) };
}

// Classic floor-trader pivots from one day's high, low and close (plain arithmetic).
export function pivotLevels(high, low, close){
  if(!fin(high) || !fin(low) || !fin(close) || high < low) return null;
  var p = (high + low + close) / 3;
  return { s2:r2(p - (high - low)), s1:r2(2 * p - high), pivot:r2(p), r1:r2(2 * p - low), r2:r2(p + (high - low)) };
}

// Average daily volume of up to 20 full days before today, or null.
export function avgDailyVolume(json, now){
  var today = istDay(now);
  var vols = bars(json).filter(function(b){ return fin(b.v) && b.v > 0 && istDay(b.t) < today; }).map(function(b){ return b.v; });
  vols = vols.slice(-20);
  if(vols.length < 5) return null;
  var sum = 0; vols.forEach(function(v){ sum += v; });
  return sum / vols.length;
}

// Today's volume so far vs the average day, scaled to how much of the 9:15-3:30 session has passed.
// 2.0 means "twice the usual volume for this time of day". Null when a number is missing.
export function volumePace(volume, avgVolume, now){
  if(!fin(volume) || !fin(avgVolume) || avgVolume <= 0 || volume <= 0) return null;
  var m = istMinutes(now);
  var frac = (m - (9 * 60 + 15)) / 375;
  if(frac > 1) frac = 1;
  if(frac < 0.08) frac = 0.08;
  return Math.round(volume / (avgVolume * frac) * 10) / 10;
}

// ---- Pre-Market Update -----------------------------------------------------------------------
export var GLOBAL_MARKETS = [
  { key:"DOW", name:"Dow Jones", yahoo:"^DJI" },
  { key:"NASDAQ", name:"Nasdaq", yahoo:"^IXIC" },
  { key:"SP500", name:"S&P 500", yahoo:"^GSPC" },
  { key:"NIKKEI", name:"Nikkei 225", yahoo:"^N225" },
  { key:"HSI", name:"Hang Seng", yahoo:"^HSI" }
];

// Last value + % change vs the bar before, from a daily chart.
export function lastChange(json){
  var list = bars(json).filter(function(b){ return fin(b.c) && b.c > 0; });
  if(list.length < 2) return null;
  var res = json.chart.result[0], meta = res.meta || {};
  var last = list[list.length - 1], prev = list[list.length - 2];
  var ltp = fin(meta.regularMarketPrice) && meta.regularMarketPrice > 0 ? meta.regularMarketPrice : last.c;
  return { ltp:r2(ltp), changePct:r2((ltp - prev.c) / prev.c * 100) };
}

// Pure: inputs -> the poster's data. gift: getGiftNifty() result, flows: getFiiDii() result,
// global: { KEY: { ltp, changePct } }, niftyPrev: prevDayOhlc() of NIFTY 50.
export function buildPremarket(parts, now){
  parts = parts || {};
  var g = parts.gift && parts.gift.ok && parts.gift.value ? parts.gift.value : null;
  var fl = parts.flows && parts.flows.ok ? parts.flows : null;
  var np = parts.niftyPrev || null;
  return {
    dateLabel:istDateLabel(now),
    gift: g && fin(g.ltp) ? { ltp:r2(g.ltp), changePct:fin(g.chgPct) ? r2(g.chgPct) : null } : null,
    global: GLOBAL_MARKETS.map(function(m){
      var v = parts.global ? parts.global[m.key] : null;
      return { key:m.key, name:m.name, ltp:v ? v.ltp : null, changePct:v ? v.changePct : null };
    }),
    fii: fl && fl.fii && fin(fl.fii.net) ? r2(fl.fii.net) : null,
    dii: fl && fl.dii && fin(fl.dii.net) ? r2(fl.dii.net) : null,
    flowDate: fl && fl.date ? String(fl.date).slice(0, 20) : null,
    nifty: np ? { date:istDateLabel(Date.parse(np.date + "T06:00:00Z")), close:np.close, levels:pivotLevels(np.high, np.low, np.close) } : null
  };
}

export async function fetchPremarket(now, deps){
  deps = deps || {};
  var jobs = [
    Promise.resolve().then(deps.gift || getGiftNifty).catch(function(){ return null; }),
    Promise.resolve().then(deps.flows || getFiiDii).catch(function(){ return null; }),
    yahooChart("^NSEI", "10d", "1d", deps.fetchImpl)
  ].concat(GLOBAL_MARKETS.map(function(m){ return yahooChart(m.yahoo, "5d", "1d", deps.fetchImpl); }));
  var got = await Promise.all(jobs);
  var global = {};
  GLOBAL_MARKETS.forEach(function(m, i){ var v = got[3 + i] ? lastChange(got[3 + i]) : null; if(v) global[m.key] = v; });
  return buildPremarket({ gift:got[0], flows:got[1], niftyPrev:got[2] ? prevDayOhlc(got[2], now) : null, global:global }, now);
}

// ---- Hourly Market Movers --------------------------------------------------------------------
// quotes: { SYM:{ price, changePct, volume } } (marketQuotes). Returns the poster's data without
// volume pace (added by fetchMovers once the averages are known).
export function buildMovers(quotes, now, n){
  quotes = quotes || {};
  n = n || 3;
  var list = NIFTY50_SYMBOLS.filter(function(s){ return quotes[s] && fin(quotes[s].changePct) && fin(quotes[s].price); })
    .map(function(s){ return { sym:s, price:r2(quotes[s].price), changePct:r2(quotes[s].changePct), volume:fin(quotes[s].volume) ? quotes[s].volume : null, pace:null }; });
  var up = list.filter(function(x){ return x.changePct > 0; }).sort(function(a, b){ return b.changePct - a.changePct; }).slice(0, n);
  var down = list.filter(function(x){ return x.changePct < 0; }).sort(function(a, b){ return a.changePct - b.changePct; }).slice(0, n);
  var idx = ["NIFTY", "BANKNIFTY"].map(function(s){
    var q = quotes[s];
    return { sym:s, ltp:q && fin(q.price) ? r2(q.price) : null, changePct:q && fin(q.changePct) ? r2(q.changePct) : null };
  });
  var m = istMinutes(now);
  return { dateLabel:istDateLabel(now), timeLabel:istClock(m) + " IST", indices:idx, gainers:up, losers:down, scanned:list.length };
}

export async function fetchMovers(now, deps){
  deps = deps || {};
  var quotes = await Promise.resolve().then(deps.quotes || function(){ return marketQuotes(); }).catch(function(){ return {}; });
  var mv = buildMovers(quotes, now);
  var picks = mv.gainers.concat(mv.losers);
  var charts = await Promise.all(picks.map(function(p){ return yahooChart(toYahooSymbol(p.sym) || (p.sym + ".NS"), "2mo", "1d", deps.fetchImpl); }));
  picks.forEach(function(p, i){ p.pace = volumePace(p.volume, charts[i] ? avgDailyVolume(charts[i], now) : null, now); });
  return mv;
}

// ---- captions and the Studio's "Copy Title & Hashtags" text ----------------------------------
export var STUDIO_TAGS = ["#Nifty50", "#BankNifty", "#StockMarketIndia", "#BreakoutStocks", "#IntradayTrading", "#BreakoutPro"];
var PRE_TE = "\u0c2a\u0c4d\u0c30\u0c40-\u0c2e\u0c3e\u0c30\u0c4d\u0c15\u0c46\u0c1f\u0c4d \u0c05\u0c2a\u0c4d\u200c\u0c21\u0c47\u0c1f\u0c4d";
var HOUR_TE = "\u0c17\u0c02\u0c1f \u0c2e\u0c3e\u0c30\u0c4d\u0c15\u0c46\u0c1f\u0c4d \u0c05\u0c2a\u0c4d\u200c\u0c21\u0c47\u0c1f\u0c4d";
var LEVELS_TE = "\u0c28\u0c3f\u0c28\u0c4d\u0c28\u0c1f\u0c3f \u0c39\u0c48, \u0c32\u0c4b, \u0c15\u0c4d\u0c32\u0c4b\u0c1c\u0c4d \u0c28\u0c41\u0c02\u0c21\u0c3f \u0c2a\u0c3f\u0c35\u0c1f\u0c4d \u0c32\u0c46\u0c35\u0c46\u0c32\u0c4d\u0c38\u0c4d";

function crore(v){ return fin(v) ? (v > 0 ? "+" : "") + "Rs " + Math.round(v).toLocaleString("en-IN") + " cr" : "Data unavailable"; }
function idxLine(i){ return displaySym(i.sym) + " " + (fmtPrice(i.ltp) || "Data unavailable") + (fmtPct(i.changePct) ? " (" + fmtPct(i.changePct) + ")" : ""); }
function moverLine(x){ return displaySym(x.sym) + " Rs " + fmtPrice(x.price) + " " + fmtPct(x.changePct) + (fin(x.pace) ? " | Vol " + x.pace + "x" : ""); }
export function levelsLine(lv){
  if(!lv) return "";
  return "S2 " + fmtPrice(lv.s2) + " | S1 " + fmtPrice(lv.s1) + " | Pivot " + fmtPrice(lv.pivot) + " | R1 " + fmtPrice(lv.r1) + " | R2 " + fmtPrice(lv.r2);
}

export function premarketCaptions(pm){
  var lv = pm.nifty ? pm.nifty.levels : null;
  var glob = pm.global.filter(function(g){ return fin(g.changePct); }).map(function(g){ return g.name + " " + fmtPct(g.changePct); });
  var gift = pm.gift ? "GIFT NIFTY " + fmtPrice(pm.gift.ltp) + (fmtPct(pm.gift.changePct) ? " (" + fmtPct(pm.gift.changePct) + ")" : "") : "GIFT NIFTY: Data unavailable";
  var flows = "FII net " + crore(pm.fii) + " | DII net " + crore(pm.dii) + (pm.flowDate ? " (" + pm.flowDate + ")" : "");
  var tags = ["#Nifty50", "#GiftNifty", "#StockMarketIndia", "#PreMarket", "#BreakoutPro"];
  var title = "Pre-Market Update " + pm.dateLabel + ": " + gift;
  var lvText = lv ? "NIFTY 50 pivot levels (from the " + pm.nifty.date + " high, low, close): " + levelsLine(lv) : "";
  var en = ["[PRE-MARKET UPDATE] 9:10 AM | " + pm.dateLabel, gift, glob.length ? "Global markets: " + glob.join(", ") : "", flows, lvText,
    CTA_EN, DISCLAIMER_EN, tags.join(" ")].filter(Boolean).join("\n\n");
  var te = [PRE_TE + " | " + pm.dateLabel, gift, glob.length ? glob.join(", ") : "", flows, lv ? LEVELS_TE + ": " + levelsLine(lv) : "",
    TE.CTA + ": breakoutpro.in", TE.DISC, tags.join(" ")].filter(Boolean).join("\n\n");
  var short = "Pre-market " + pm.dateLabel + " | " + gift + (lv ? " | NIFTY pivot " + fmtPrice(lv.pivot) : "") + " | Not advice. breakoutpro.in " + tags.slice(0, 3).join(" ");
  return { en:en, te:te, short:short.slice(0, 280), tags:tags, title:title, levels:lvText };
}

export function moversCaptions(mv){
  var tags = ["#Nifty50", "#StockMarketIndia", "#TopGainers", "#TopLosers", "#BreakoutPro"];
  mv.gainers.concat(mv.losers).slice(0, 4).forEach(function(x){ var t = symTag(displaySym(x.sym)); if(t && tags.indexOf(t) < 0) tags.push(t); });
  var g = mv.gainers.map(moverLine), l = mv.losers.map(moverLine);
  var idx = mv.indices.filter(function(i){ return fin(i.ltp); }).map(idxLine);
  var title = "Hourly Market Movers " + mv.timeLabel + ": " + (mv.gainers[0] ? displaySym(mv.gainers[0].sym) + " " + fmtPct(mv.gainers[0].changePct) + " leads gainers" : "no gainers") +
    ", " + (mv.losers[0] ? displaySym(mv.losers[0].sym) + " " + fmtPct(mv.losers[0].changePct) + " leads losers" : "no losers");
  var note = "NIFTY 50 stocks. % move vs yesterday's close. Vol = volume pace vs 20-day average.";
  var en = ["[HOURLY MARKET MOVERS] " + mv.timeLabel + " | " + mv.dateLabel, idx.join("\n"),
    g.length ? "Top gainers:\n" + g.join("\n") : "Top gainers: Data unavailable", l.length ? "Top losers:\n" + l.join("\n") : "Top losers: Data unavailable",
    note, CTA_EN, DISCLAIMER_EN, tags.join(" ")].filter(Boolean).join("\n\n");
  var te = [HOUR_TE + " | " + mv.timeLabel, idx.join("\n"), g.length ? TE.GAINERS + ":\n" + g.join("\n") : "", l.length ? TE.LOSERS + ":\n" + l.join("\n") : "",
    TE.CTA + ": breakoutpro.in", TE.DISC, tags.join(" ")].filter(Boolean).join("\n\n");
  var short = title + " | Not advice. breakoutpro.in #Nifty50 #BreakoutPro";
  return { en:en, te:te, short:short.slice(0, 280), tags:tags, title:title, levels:"" };
}

// Studio copy box: { title, levels, hashtags, text } for any payload kind.
// caps: the payload's captions, payload: the payload itself.
export function studioPost(payload, caps){
  var tags = STUDIO_TAGS.slice();
  var title = caps && caps.title ? caps.title : "";
  var levels = caps && caps.levels ? caps.levels : "";
  if(payload.k == "news" && payload.s){
    var q = payload.q;
    title = (payload.s.tone == "good" ? "Good News: " : "Bad News: ") + payload.s.headline;
    levels = displaySym(payload.s.sym) + (q && fmtPrice(q.ltp) ? " " + fmtPrice(q.ltp) : "") + (q && fmtPct(q.changePct) ? " (" + fmtPct(q.changePct) + ")" : "");
    var st = symTag(displaySym(payload.s.sym)); if(st && tags.indexOf(st) < 0) tags.push(st);
  } else if(payload.k == "wrap" && payload.w){
    var n = null; payload.w.indices.forEach(function(i){ if(i.sym == "NIFTY") n = i; });
    title = "Market Wrap " + payload.w.dateLabel + (n && fmtPrice(n.ltp) ? ": NIFTY 50 closes at " + fmtPrice(n.ltp) + (fmtPct(n.changePct) ? " (" + fmtPct(n.changePct) + ")" : "") : "");
    levels = payload.w.indices.filter(function(i){ return fin(i.ltp); }).map(idxLine).join(" | ");
  } else if(payload.k == "movers" && payload.m){
    levels = payload.m.gainers.concat(payload.m.losers).map(moverLine).join("\n");
    payload.m.gainers.concat(payload.m.losers).slice(0, 4).forEach(function(x){ var t = symTag(displaySym(x.sym)); if(t && tags.indexOf(t) < 0) tags.push(t); });
  } else if(payload.k == "daily" && caps){
    title = String(caps.short || "").split(" | ")[0];
  }
  var text = [title, levels, "Data only, not investment advice. breakoutpro.in", tags.join(" ")].filter(Boolean).join("\n\n");
  return { title:title, levels:levels, hashtags:tags, text:text };
}
