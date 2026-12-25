import { closeSessionDay } from "./priceStamp.js";
import { latestCandleTag, toOhlc } from "../utils/miniPattern.js";

// BreakoutPro - src/market/liveScan.js
// Dec 24 (his ask): a Scanner tag must agree with the price shown beside it. Before this, the tags
// ("Below Support Level", "15D BREAKOUT", the candle pattern, volume x) came from Yahoo's DAILY
// candles while the price and % came from the live quote store. When Yahoo had not added the day's
// bar yet (early morning, and on some days for hours) the tag read the day before: JIOFIN showed
// "Below Support Level" beside a green +1.35%.
// Now every scanned stock that has a live quote is re-checked here with that SAME quote:
//   - today's candle = the quote's open / high / low / price / volume (when the daily bar is
//     missing), or the daily bar with the live price on top (when it is there)
//   - the 15-session high / low and average volume are the 15 sessions BEFORE today
//   - EMA 20 / 50 and RSI 14 are rolled forward one step from the last completed session
//   - the candle pattern and the mini candles use today's candle
// A stock with no live quote keeps the scanner's own values, labelled with their own date by
// priceStamp.js. A quote that is older than the daily bar never replaces it. Nothing is invented.
// Pure functions (no React), shared by Scanner and Home. Data only, no buy / sell words.
// Rules: no backtick, no triple-equals, ASCII only.

var LOOKBACK = 15;
var VOL_SPIKE = 1.5;

function num(v){ return typeof v == "number" && isFinite(v); }
function r2(v){ return Math.round(v * 100) / 100; }

// IST day index of "2026-12-24", or null.
export function isoDay(iso){
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if(!m) return null;
  return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000);
}
export function dayIso(day){ return new Date(day * 86400000).toISOString().slice(0, 10); }

function emaStep(price, base, n){
  if(!num(base)) return null;
  var k = 2 / (n + 1);
  return r2(price * k + base * (1 - k));
}

function rsiStep(price, prevClose, avg){
  if(!avg || !num(avg[0]) || !num(avg[1]) || !num(prevClose)) return null;
  var d = price - prevClose;
  var g = (avg[0] * 13 + (d > 0 ? d : 0)) / 14;
  var l = (avg[1] * 13 + (d < 0 ? -d : 0)) / 14;
  if(l == 0) return g > 0 ? 100 : null;
  return r2(100 - 100 / (1 + g / l));
}

function liveQuote(q){ return q && num(q.price) && q.price > 0 && q.status != "UNAVAILABLE"; }

// m: one "movers" row from /api/scanner-data (with tail + rsiAvg). q: the live quote for m.sym.
// Returns a new row worked out from the live quote, or m itself when the quote cannot be used.
export function liveMover(m, q, now){
  if(!m || !liveQuote(q) || !Array.isArray(m.tail) || m.tail.length < LOOKBACK) return m;
  var cDay = isoDay(m.date);
  if(cDay == null) return m;
  var qDay = closeSessionDay(num(q.asOf) && q.asOf > 0 ? q.asOf : (num(now) ? now : Date.now()));
  if(qDay < cDay) return m;
  var behind = qDay > cDay;
  var tail = m.tail;
  var last = tail[tail.length - 1];
  var hist = behind ? tail : tail.slice(0, -1);
  if(hist.length < LOOKBACK) return m;
  var prev = hist[hist.length - 1];
  var prevC = num(q.prevClose) && q.prevClose > 0 ? q.prevClose : prev[3];
  var p = q.price;
  var o = behind ? (num(q.open) && q.open > 0 ? q.open : null) : last[0];
  var h = Math.max(p, num(q.high) ? q.high : p, behind ? p : last[1]);
  var l = Math.min(p, num(q.low) && q.low > 0 ? q.low : p, behind ? p : last[2]);
  if(o != null){ h = Math.max(h, o); l = Math.min(l, o); }
  var v = num(q.volume) && q.volume > 0 ? q.volume : (behind ? null : (last[4] || null));

  var lb = hist.slice(-LOOKBACK);
  var hi = Math.max.apply(null, lb.map(function(c){ return c[1]; }));
  var lo = Math.min.apply(null, lb.map(function(c){ return c[2]; }));
  var avgV = lb.reduce(function(s, c){ return s + (c[4] || 0); }, 0) / lb.length;
  var volRatio = v != null && avgV > 0 ? r2(v / avgV) : null;
  var chgPct = num(q.changePct) ? r2(q.changePct) : (prevC ? r2((p - prevC) / prevC * 100) : null);

  var tags = [];
  if(p > hi) tags.push("breakout");
  if(p < lo) tags.push("breakdown");
  if(volRatio != null && volRatio >= VOL_SPIKE) tags.push("volspike");

  var base20 = behind ? m.ema20 : m.ema20Prev, base50 = behind ? m.ema50 : m.ema50Prev;
  var avg = m.rsiAvg ? (behind ? m.rsiAvg.last : m.rsiAvg.prev) : null;
  var back5 = hist.length >= 5 ? hist[hist.length - 5] : null;

  // Today's candle for the pattern and the mini candles (needs a real open).
  var rows = hist.map(function(c){ return { open:c[0], high:c[1], low:c[2], close:c[3] }; });
  var candleTag = null, mini = null;
  if(o != null){
    rows.push({ open:o, high:h, low:l, close:p });
    var ohlc = toOhlc(rows);
    candleTag = latestCandleTag(ohlc);
    mini = ohlc.slice(-5).map(function(c){ return [r2(c.o), r2(c.h), r2(c.l), r2(c.c)]; });
  }

  return Object.assign({}, m, {
    date:dayIso(qDay), ltp:r2(p), prevClose:r2(prevC), chgPct:chgPct, volRatio:volRatio,
    prevHigh:r2(prev[1]), prevLow:r2(prev[2]),
    ema20:num(base20) ? emaStep(p, base20, 20) : m.ema20, ema20Prev:num(base20) ? base20 : m.ema20Prev,
    ema50:num(base50) ? emaStep(p, base50, 50) : m.ema50, ema50Prev:num(base50) ? base50 : m.ema50Prev,
    rsi14:avg ? rsiStep(p, prev[3], avg) : (behind ? null : m.rsi14),
    chg5d:back5 && back5[3] ? r2((p - back5[3]) / back5[3] * 100) : null,
    open:o != null ? r2(o) : null, gapPct:o != null && prevC ? r2((o - prevC) / prevC * 100) : null,
    high52:num(m.high52) ? Math.max(m.high52, r2(h)) : m.high52, low52:num(m.low52) ? Math.min(m.low52, r2(l)) : m.low52,
    mini:mini || (behind ? null : m.mini), candleTag:o != null ? candleTag : null,
    priorHigh:r2(hi), priorLow:r2(lo), avgVolume:Math.round(avgV), volume:v,
    tags:tags, liveTags:true
  });
}

// scan: { movers, rows | results } (the scanner store or a custom scan). quotes: useQuotes().quotes.
// Returns { movers, rows } where every stock with a live quote has its tags re-worked from that
// quote; "rows" keeps the /api/scanner-data "results" shape (only tagged stocks).
export function liveScan(scan, quotes, now){
  var movers = (scan && scan.movers) || [];
  var server = (scan && (scan.rows || scan.results)) || [];
  quotes = quotes || {};
  var byServer = {};
  server.forEach(function(r){ if(r && r.sym) byServer[r.sym] = r; });
  var outMovers = [], rows = [], seen = {};
  movers.forEach(function(m){
    if(!m || !m.sym) return;
    var lm = liveMover(m, quotes[m.sym], now);
    outMovers.push(lm);
    seen[m.sym] = true;
    if(lm.liveTags){
      if(lm.tags.length) rows.push({ sym:lm.sym, ltp:lm.ltp, chgPct:lm.chgPct, priorHigh:lm.priorHigh, priorLow:lm.priorLow,
        volume:lm.volume, avgVolume:lm.avgVolume, volRatio:lm.volRatio, tags:lm.tags.slice(), live:true });
    } else if(byServer[m.sym]) rows.push(byServer[m.sym]);
  });
  server.forEach(function(r){ if(r && r.sym && !seen[r.sym]) rows.push(r); });
  return { movers:outMovers, rows:rows };
}

// Home "Today's Breakouts" (Dec 24, his ask: "TITAN breakout, volume 2.3x" on Home without opening
// Scanner): stocks above their 15-session high or below their 15-session low first (biggest move
// first), then volume 1.5x+ of the 15-session average (biggest ratio first). Only rows whose tags
// were worked out from the live quote; at most n. Row: { sym, kind, volRatio, chgPct, words }.
// words: [{ t, tone }] - plain data words, no advice.
// Dec 25 (his ask, PC Home): how many stocks the live re-check covered and for which day, so the
// Breakouts card can say "No breakouts on 24 Dec" from real data instead of being hidden.
// Returns { checked, date } or null when no stock was re-checked yet.
export function breakoutScanInfo(live){
  var n = 0, date = null;
  ((live && live.movers) || []).forEach(function(m){
    if(!m || !m.liveTags) return;
    n++;
    if(m.date && (!date || m.date > date)) date = m.date;
  });
  if(n) return { checked:n, date:date };
  // No live quote: the scanner's own daily-candle check of the newest session.
  ((live && live.movers) || []).forEach(function(m){ if(m && m.date && (!date || m.date > date)) date = m.date; });
  ((live && live.movers) || []).forEach(function(m){ if(m && m.date == date) n++; });
  return n ? { checked:n, date:date } : null;
}

// Dec 25 (his ask, PC Home: "Breakouts card missing"): when no stock has a live quote to re-check
// (holiday, quote feed down) the PC card falls back to the scanner's own tags from the LAST
// session's daily candles (/api/scanner-data), same shape as todayBreakouts, each row carrying its
// session date so the card says "on 24 Dec". Only rows of the newest session. Phone does not use it.
export function lastSessionBreakouts(live, n){
  var movers = (live && live.movers) || [];
  if(movers.some(function(m){ return m && m.liveTags; })) return [];
  var dateOf = {}, newest = null;
  movers.forEach(function(m){ if(m && m.sym && m.date){ dateOf[m.sym] = m.date; if(!newest || m.date > newest) newest = m.date; } });
  if(!newest) return [];
  var rows = ((live && (live.rows || live.results)) || []).filter(function(r){ return r && r.sym && r.tags && r.tags.length && dateOf[r.sym] == newest; });
  var tagged = rows.map(function(r){ return { sym:r.sym, tags:r.tags, liveTags:true, volRatio:r.volRatio, chgPct:r.chgPct, date:newest }; });
  return todayBreakouts({ movers:tagged }, n);
}

export function todayBreakouts(live, n){
  var out = [];
  ((live && live.movers) || []).forEach(function(m){
    if(!m || !m.liveTags || !m.tags || !m.tags.length) return;
    var t = m.tags;
    var kind = t.indexOf("breakout") >= 0 ? "up" : (t.indexOf("breakdown") >= 0 ? "down" : "vol");
    var words = [];
    if(kind == "up") words.push({ t:"15D Breakout", tone:"up" });
    if(kind == "down") words.push({ t:"Below 15D Low", tone:"down" });
    if(t.indexOf("volspike") >= 0 && num(m.volRatio)) words.push({ t:"Volume " + m.volRatio.toFixed(1) + "x", tone:"warn" });
    out.push({ sym:m.sym, kind:kind, volRatio:m.volRatio, chgPct:m.chgPct, date:m.date, words:words });
  });
  out.sort(function(a, b){
    var ra = a.kind == "vol" ? 1 : 0, rb = b.kind == "vol" ? 1 : 0;
    if(ra != rb) return ra - rb;
    if(ra == 0) return Math.abs(num(b.chgPct) ? b.chgPct : 0) - Math.abs(num(a.chgPct) ? a.chgPct : 0);
    return (num(b.volRatio) ? b.volRatio : 0) - (num(a.volRatio) ? a.volRatio : 0);
  });
  return out.slice(0, n || 3);
}
