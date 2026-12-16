// BreakoutPro - RangeIntelligence.jsx
// Multi-Timeframe Split View Candlestick Station (Angel One style) for
// NIFTY / BANK NIFTY / SENSEX / FINNIFTY and any NSE stock.
//
// WHERE EVERY NUMBER COMES FROM:
// - Candles (every timeframe: 1m 3m 5m 10m 15m 75m and 1D) are REAL OHLC
//   candles from /api/market?action=procandles (api/_lib/proCandles.js:
//   Dhan intraday / historical candles, Yahoo's chart feed as the server's
//   backup). Intraday timeframes refresh every 20 s while NSE is open (same
//   cadence as the Pro chart); daily candles are cached for 10 minutes.
//   Fetches are shared per symbol+timeframe, so the single view and the
//   Multi-TF panes never ask twice for the same series. While a series is
//   loading or the server has none, the pane says so and draws nothing.
// - Volume bars are drawn only when the server reports real volume
//   (stocks); index candles carry none and draw none.
// - Index CMP / day high / low / open / prev close: mm.data.indices.* (the
//   shared market-mood feed). Stock CMP / day high / low / open / prev
//   close: the shared quote store (src/market/useQuotes.js); if the quote
//   has no day high/low yet, the latest real daily candle supplies them.
//   CPR, the range summary and S1/R1 are calculated from those same
//   real session numbers (identical formulas for indices and stocks).
// - Candlestick patterns: src/utils/candlePatterns.js over the real
//   candles; the forming candle is left out while the market is open.
// - "Range Channel" chart mode draws the real candles with today's
//   high/low/CPR levels, same numbers as the Range Summary.
//
// Nothing on this screen is simulated: there is no per-strike option
// premium candle feed, so there is no option-premium view.
// Rules: no backtick literals, ASCII only.

import { useState, useEffect, useLayoutEffect, useRef, useMemo } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useStockSearch } from "../../market/instruments";
import { useQuotes } from "../../market/useQuotes";
import { badgeText } from "../../market/QuoteBadge";
import { getMarketStatus } from "../../utils/marketStatus";
import PatternInfoModal from "../../components/PatternInfoModal";
import { t as tx, useLang, termHelp } from "../../i18n/translations";
import { detectCandlePatterns, summarizePatterns, ALL_PATTERN_NAMES } from "../../utils/candlePatterns";

var INSTRUMENTS = [
  { key:"NIFTY", label:"NIFTY 50" },
  { key:"BANKNIFTY", label:"BANK NIFTY" },
  { key:"SENSEX", label:"SENSEX" },
  { key:"FINNIFTY", label:"FINNIFTY" }
];

// Top F&O quick-pick pills shown in the header - a mix of the 4 real
// indices and a few of the most-traded stocks from the symbol universe.
var QUICK_PICKS = [
  { key:"NIFTY", kind:"index", label:"NIFTY 50" },
  { key:"BANKNIFTY", kind:"index", label:"BANK NIFTY" },
  { key:"RELIANCE", kind:"equity", label:"RELIANCE" },
  { key:"HDFCBANK", kind:"equity", label:"HDFCBANK" },
  { key:"TCS", kind:"equity", label:"TCS" },
  { key:"ICICIBANK", kind:"equity", label:"ICICIBANK" },
  { key:"SBIN", kind:"equity", label:"SBIN" }
];

// Search results: the 4 charted indices first, then any NSE stock from the
// full instrument list (src/market/instruments.js). No prices live here.
function toSearchItems(query, hits, limit){
  var q = (query||"").trim().toUpperCase();
  if(!q) return [];
  var out = [];
  for(var i=0;i<INSTRUMENTS.length;i++){
    var ins = INSTRUMENTS[i];
    if(ins.key.indexOf(q)>=0 || ins.label.toUpperCase().indexOf(q)>=0) out.push({ key:ins.key, kind:"index", label:ins.label, sub:"Index" });
  }
  for(var j=0;j<hits.length;j++){
    var h = hits[j];
    if(h.index) continue;
    out.push({ key:h.sym, kind:"equity", label:h.sym, sub:h.name || "Equity" });
  }
  return out.slice(0, limit||8);
}

// Screen timeframes. Every key is a timeframe the procandles API serves
// (api/_lib/proCandles.js TF_SPEC); there is no 60 minute candle there, so
// the hourly slot is the real 75 minute candle (NSE's 5 x 75 min session).
var TIMEFRAMES = [
  { key:"1m", label:"1m", minutes:1, kind:"intraday" },
  { key:"3m", label:"3m", minutes:3, kind:"intraday" },
  { key:"5m", label:"5m", minutes:5, kind:"intraday" },
  { key:"10m", label:"10m", minutes:10, kind:"intraday" },
  { key:"15m", label:"15m", minutes:15, kind:"intraday" },
  { key:"75m", label:"75m", minutes:75, kind:"intraday" },
  { key:"1D", label:"1D", minutes:375, kind:"daily" }
];
var SPLIT_TF_KEYS = ["5m", "10m", "15m", "75m"];
// Full timeframe row for the SINGLE view selector - every timeframe reads
// the same real candle pipeline and the same pattern-detection engine
// (candlePatterns.js).
var SINGLE_TF_KEYS = ["1m", "3m", "5m", "10m", "15m", "75m", "1D"];

var CHART_MODES = ["Candlestick", "Line", "Area", "Range Channel"];

var SENT_GREEN = "#16A34A";
var SENT_RED = "#DC2626";
var SENT_YELLOW = "#EAB308";

function tfByKey(key){
  for(var i=0;i<TIMEFRAMES.length;i++){ if(TIMEFRAMES[i].key==key) return TIMEFRAMES[i]; }
  return TIMEFRAMES[0];
}
function fmtNum(v){
  return v==null ? "--" : v.toLocaleString("en-IN");
}

// ---------------------------------------------------------------------
// Real CPR / pivot - same methodology already shipped on Home.
// ---------------------------------------------------------------------
function computeCPR(idx){
  if(!idx || idx.ltp==null || idx.high==null || idx.low==null || idx.high<=idx.low) return null;
  var pivot = (idx.high + idx.low + idx.ltp) / 3;
  var bc = (idx.high + idx.low) / 2;
  var tc = (2 * pivot) - bc;
  var r1 = (2*pivot) - idx.low;
  var s1 = (2*pivot) - idx.high;
  var r2 = pivot + (idx.high - idx.low);
  var s2 = pivot - (idx.high - idx.low);
  var widthPct = (Math.abs(tc - bc) / pivot) * 100;
  return {
    pivot: Math.round(pivot*100)/100,
    bc: Math.round(Math.min(bc,tc)*100)/100,
    tc: Math.round(Math.max(bc,tc)*100)/100,
    r1: Math.round(r1*100)/100,
    s1: Math.round(s1*100)/100,
    r2: Math.round(r2*100)/100,
    s2: Math.round(s2*100)/100,
    widthPct: Math.round(widthPct*10000)/10000,
    status: widthPct < 0.15 ? "Narrow CPR" : "Wide CPR",
    note: widthPct < 0.15 ? "Potential volatile move" : "Range-bound bias"
  };
}

function computeRange(idx){
  if(!idx || idx.ltp==null || idx.high==null || idx.low==null || idx.high<=idx.low) return null;
  var width = idx.high - idx.low;
  var rawPosPct = ((idx.ltp - idx.low) / width) * 100;
  var posPct = Math.round(Math.max(0, Math.min(100, rawPosPct)) * 10) / 10;
  var distToHigh = Math.round((idx.high - idx.ltp) * 100) / 100;
  var distToLow = Math.round((idx.ltp - idx.low) * 100) / 100;
  var distToHighPct = Math.round((distToHigh / idx.ltp) * 10000) / 100;
  var distToLowPct = Math.round((distToLow / idx.ltp) * 10000) / 100;
  var zone = posPct<=20?"Near Low":(posPct<=40?"Lower Range":(posPct<=60?"Mid Range":(posPct<=80?"Upper Range":"Near High")));
  var state = posPct>=80 ? "Breakout Watch" : (posPct<=20 ? "Breakdown Watch" : "Balanced");
  return {
    ltp:idx.ltp, high:idx.high, low:idx.low, width:Math.round(width*100)/100,
    widthPct: Math.round((width/idx.ltp)*10000)/100,
    posPct:posPct, zone:zone, distToHigh:distToHigh, distToLow:distToLow,
    distToHighPct:distToHighPct, distToLowPct:distToLowPct, state:state
  };
}

// ---------------------------------------------------------------------
// IST session clock - local UI convenience only (9:15-15:30 IST, Mon-Fri).
// Never used to overwrite the server's own freshness/status fields.
// ---------------------------------------------------------------------
function getIST(){
  try{
    return new Date(new Date().toLocaleString("en-US", { timeZone:"Asia/Kolkata" }));
  }catch(e){
    return new Date();
  }
}
function sessionInfo(now){
  var day = now.getDay();
  var mins = now.getHours()*60 + now.getMinutes() + (now.getSeconds()/60);
  var openMin = 9*60 + 15;
  var closeMin = 15*60 + 30;
  var isWeekday = day>=1 && day<=5;
  var isOpen = isWeekday && mins>=openMin && mins<closeMin;
  var elapsed = Math.max(0, Math.min(closeMin-openMin, mins-openMin));
  return { isOpen:isOpen, elapsedMin:elapsed, openMin:openMin, closeMin:closeMin, totalMin:closeMin-openMin };
}
function fmtCountdown(s){
  if(s==null) return null;
  var m = Math.floor(s/60), sec = s%60;
  return (m<10?"0":"")+m+":"+(sec<10?"0":"")+sec;
}
// ---------------------------------------------------------------------
// Real candles: /api/market?action=procandles&symbol=SYM&tf=TF
// Response { ok, source, volumeAvailable, candles:[[timeSec,o,h,l,c,v]...] }.
// One shared cache + in-flight promise per symbol|timeframe, so every pane
// and view reading the same series shares a single request.
// ---------------------------------------------------------------------
var CANDLE_POLL_MS = 20000;          // intraday refresh while NSE is open (same as ProChart)
var CANDLE_TTL_INTRADAY = 20000;
var CANDLE_TTL_DAILY = 600000;       // daily candles: 10 minutes
var INTRADAY_KEEP = 300;             // newest candles kept per intraday series
var DAILY_KEEP = 250;                // about one year of sessions
var _candleCache = {};
var NO_CANDLES = [];
var _candleInflight = {};

function isNum(v){ return typeof v=="number" && isFinite(v); }
function istDayOf(tsSec){ return Math.floor((tsSec + 19800) / 86400); }
function pad2(n){ return (n<10?"0":"")+n; }
var MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function istParts(tsSec){
  var d = new Date((tsSec + 19800) * 1000);
  return { day:pad2(d.getUTCDate()), mon:MONTHS_SHORT[d.getUTCMonth()], year:d.getUTCFullYear(), hh:pad2(d.getUTCHours()), mm:pad2(d.getUTCMinutes()) };
}

// Server answer -> chart candles { i, ts, o, h, l, c, volume?, daily, label }.
// Intraday labels are the IST clock ("10:45") for the latest session and
// "15 Dec 10:45" for earlier sessions; daily labels are "15 Dec". Volume is
// attached only when the server reports real volume for the series.
function toRangeCandles(j, tf){
  if(!j || !j.ok || !Array.isArray(j.candles)) return [];
  var daily = tf=="1D";
  var rows = [];
  j.candles.forEach(function(r){
    if(!Array.isArray(r) || r.length<5) return;
    if(!isNum(r[0]) || !isNum(r[1]) || !isNum(r[2]) || !isNum(r[3]) || !isNum(r[4])) return;
    rows.push(r);
  });
  var keep = daily ? DAILY_KEEP : INTRADAY_KEEP;
  if(rows.length>keep) rows = rows.slice(rows.length-keep);
  if(!rows.length) return [];
  var lastDay = istDayOf(rows[rows.length-1][0]);
  var withVol = !!j.volumeAvailable;
  return rows.map(function(r, i){
    var p = istParts(r[0]);
    var label = daily ? (p.day+" "+p.mon) : (istDayOf(r[0])==lastDay ? (p.hh+":"+p.mm) : (p.day+" "+p.mon+" "+p.hh+":"+p.mm));
    var c = { i:i, ts:r[0], o:r[1], h:Math.max(r[2], r[1], r[4]), l:Math.min(r[3], r[1], r[4]), c:r[4], daily:daily, label:label };
    if(withVol && isNum(r[5]) && r[5]>=0) c.volume = r[5];
    return c;
  });
}

function candleSig(arr){
  if(!arr.length) return "0";
  var z = arr[arr.length-1];
  return arr.length+":"+arr[0].ts+":"+z.ts+":"+z.o+":"+z.h+":"+z.l+":"+z.c+":"+(z.volume==null?"":z.volume);
}

// Cached fetch. force=true skips the TTL (used by the live poll). A failed
// refresh keeps the last good series instead of blanking the chart.
function loadRangeCandles(sym, tf, force){
  var k = sym+"|"+tf;
  var hit = _candleCache[k];
  var ttl = tf=="1D" ? CANDLE_TTL_DAILY : CANDLE_TTL_INTRADAY;
  if(!force && hit && Date.now()-hit.at < ttl) return Promise.resolve(hit.val);
  if(_candleInflight[k]) return _candleInflight[k];
  var p = fetch("/api/market?action=procandles&symbol="+encodeURIComponent(sym)+"&tf="+encodeURIComponent(tf))
    .then(function(r){ return r.json(); })
    .then(function(j){
      var arr = toRangeCandles(j, tf);
      if(!arr.length) return hit ? hit.val : { state:"unavailable", candles:[], source:null };
      if(hit && hit.sig==candleSig(arr)){ hit.at = Date.now(); return hit.val; }
      var val = { state:"ok", candles:arr, source:j.source || null, volume:!!j.volumeAvailable };
      _candleCache[k] = { at:Date.now(), sig:candleSig(arr), val:val };
      return val;
    })
    .catch(function(){ return hit ? hit.val : { state:"unavailable", candles:[], source:null }; })
    .then(function(v){ delete _candleInflight[k]; return v; });
  _candleInflight[k] = p;
  return p;
}

// Hook: real candles for one symbol across the given timeframes.
// Returns { [tf]: { state:"loading"|"ok"|"unavailable", candles, source } }.
// Intraday series refresh every 20 s, only while NSE is open and the tab
// is visible.
function useRangeCandles(sym, tfs){
  var key = sym ? sym+"#"+tfs.join(",") : "";
  var [store, setStore] = useState({});
  useEffect(function(){
    if(!key) return;
    var list = tfs.slice();
    var alive = true;
    function pull(force, onlyIntraday){
      list.forEach(function(tf){
        if(onlyIntraday && tf=="1D") return;
        loadRangeCandles(sym, tf, force).then(function(v){
          if(!alive) return;
          setStore(function(prev){
            if(prev[sym+"|"+tf]==v) return prev;
            var next = Object.assign({}, prev);
            next[sym+"|"+tf] = v;
            return next;
          });
        });
      });
    }
    pull(false, false);
    var hasIntraday = list.some(function(tf){ return tf!="1D"; });
    var timer = hasIntraday ? setInterval(function(){
      try{ if(typeof document!="undefined" && document.hidden) return; }catch(e){}
      if(getMarketStatus().status!="open") return;
      pull(true, true);
    }, CANDLE_POLL_MS) : null;
    return function(){ alive = false; if(timer) clearInterval(timer); };
    // eslint-disable-next-line
  }, [key]);
  // Same object between renders until a series actually changes, so the
  // pattern detection downstream does not rerun on every clock tick.
  return useMemo(function(){
    var out = {};
    tfs.forEach(function(tf){
      var k = sym+"|"+tf;
      var c = _candleCache[k];
      out[tf] = store[k] || (c ? c.val : { state: sym ? "loading" : "unavailable", candles:NO_CANDLES, source:null });
    });
    return out;
    // eslint-disable-next-line
  }, [store, key]);
}

// Session numbers for a stock, in the same shape as mm.data.indices.*:
// the live quote first; the latest real daily candle fills a missing day
// high/low/open, the one before it a missing previous close.
function equitySession(q, daily){
  var last = daily && daily.length ? daily[daily.length-1] : null;
  var prev = daily && daily.length>1 ? daily[daily.length-2] : null;
  var ltp = q && isNum(q.price) ? q.price : (last ? last.c : null);
  if(ltp==null) return null;
  var qHL = q && isNum(q.high) && isNum(q.low);
  var high = qHL ? q.high : (last ? last.h : null);
  var low = qHL ? q.low : (last ? last.l : null);
  if(high!=null) high = Math.max(high, ltp);
  if(low!=null) low = Math.min(low, ltp);
  return {
    ltp:ltp, high:high, low:low,
    open: q && isNum(q.open) ? q.open : (last ? last.o : null),
    prevClose: q && isNum(q.prevClose) ? q.prevClose : (prev ? prev.c : null)
  };
}

// Standard 9-period EMA over an array of {c:...} candles - pure real
// arithmetic on the real closes being plotted. Computed once over the FULL series so
// the line stays continuous as the visible zoom/pan window slides, exactly
// like a real charting library.
function computeEMA(arr, period){
  if(!arr || !arr.length) return [];
  var k = 2/(period+1);
  var out = new Array(arr.length);
  var prev = arr[0].c;
  out[0] = prev;
  for(var i=1;i<arr.length;i++){
    prev = arr[i].c*k + prev*(1-k);
    out[i] = prev;
  }
  return out;
}

// ---------------------------------------------------------------------
// detectPattern(candles) - thin wrapper kept for the existing call sites
// (the header pattern pill for each timeframe pane). ALL real
// detection logic now lives in one reusable module (src/utils/
// candlePatterns.js) instead of being duplicated here - this just asks
// that module for the pattern belonging to the LAST candle in the given
// array, which is exactly what every caller below already expects.
// ---------------------------------------------------------------------
function detectPattern(candles){
  if(!candles || !candles.length) return null;
  var hit = patternAtIndex(candles, candles.length-1);
  if(!hit) return null;
  return { name:hit.name, dir:hit.dir, desc:hit.reason };
}

// Exact-index lookup used both by detectPattern() above and by the
// chart's crosshair tooltip (hoveredPattern below) - single source of
// truth, see src/utils/candlePatterns.js for every rule and formula.
function patternAtIndex(candles, index){
  var all = detectCandlePatterns(candles);
  for(var i=0; i<all.length; i++){
    if(all[i].index==index) return all[i];
  }
  return null;
}

// ---------------------------------------------------------------------
// Range Intelligence UI-layer-only helpers: these never detect or compute
// a pattern themselves - they just relabel/color a pattern name that
// candlePatterns.js already returned. displayPatternName() maps the raw
// structural names "W Pattern"/"M Pattern" to the trader-friendly strings
// the spec calls for, everywhere a pattern name is shown (chart popover
// header, Pattern Summary Panel, pattern table). patternBias() is the
// fixed bullish/bearish/neutral direction map for the pattern table's
// Bias column.
// ---------------------------------------------------------------------
function displayPatternName(name){
  if(name=="W Pattern") return "W PATTERN - Double Bottom";
  if(name=="M Pattern") return "M PATTERN - Double Top";
  return name;
}
var BULLISH_PATTERN_NAMES = { "Hammer":1, "Inverted Hammer":1, "Bullish Engulfing":1, "Bullish Harami":1, "Morning Star":1, "Piercing Line":1, "Three White Soldiers":1, "W Pattern":1 };
var BEARISH_PATTERN_NAMES = { "Shooting Star":1, "Hanging Man":1, "Bearish Engulfing":1, "Bearish Harami":1, "Evening Star":1, "Dark Cloud Cover":1, "Three Black Crows":1, "M Pattern":1 };
function patternBias(name){
  if(BULLISH_PATTERN_NAMES[name]) return "Bullish";
  if(BEARISH_PATTERN_NAMES[name]) return "Bearish";
  return "Neutral";
}

// ---------------------------------------------------------------------
// Candle Confirmation - presentation-layer-only short explanations, same
// kind of helper as displayPatternName()/patternBias() above: it does not
// detect or classify anything, it only labels a name candlePatterns.js
// already returned. One short trader-friendly line per pattern name (not
// the longer "reason"/educational text used elsewhere) per the "keep it
// compact, no long paragraphs" requirement.
// ---------------------------------------------------------------------
var CANDLE_CONFIRMATION_NOTES = {
  "Bullish Engulfing": "Buyers have taken control of the latest candle.",
  "Bearish Engulfing": "Sellers have taken control of the latest candle.",
  "Hammer": "Sellers pushed lower but buyers regained control into the close.",
  "Inverted Hammer": "Buyers attempted a push higher after selling pressure.",
  "Shooting Star": "Buyers pushed higher but sellers regained control into the close.",
  "Hanging Man": "A caution sign after an uptrend - sellers tested control.",
  "Morning Star": "A bullish reversal sequence completed over three candles.",
  "Evening Star": "A bearish reversal sequence completed over three candles.",
  "Piercing Line": "Buyers reversed more than half of the prior down move.",
  "Dark Cloud Cover": "Sellers reversed more than half of the prior up move.",
  "Three White Soldiers": "Three straight strong up candles show sustained buying.",
  "Three Black Crows": "Three straight strong down candles show sustained selling.",
  "Bullish Harami": "Momentum is stalling after a down move - buyers stepping in.",
  "Bearish Harami": "Momentum is stalling after an up move - sellers stepping in.",
  "W Pattern": "Price tested a level twice and held - a potential double bottom.",
  "M Pattern": "Price tested a level twice and failed - a potential double top.",
  "Doji": "Indecision - wait for the next candle.",
  "Spinning Top": "Indecision - buyers and sellers are evenly matched."
};
var CANDLE_CONFIRMATION_NO_PATTERN_NOTE = "Waiting for a confirmed price-action signal.";

// ---------------------------------------------------------------------
// CandleChart - TradingView-style pane: right price ruler, bottom time
// ruler, CPR band + High/Low lines, mouse wheel zoom, drag pan, touch pan
// + pinch-zoom, crosshair with floating OHLC tooltip. Y-axis auto-scales
// from the VISIBLE slice only. "compact" shrinks paddings/fonts so the
// same component works as a 2x2 split-view pane at ~190px tall.
// ---------------------------------------------------------------------
// ---------------------------------------------------------------------
// Responsive candle geometry - keyed off the chart's ACTUAL rendered pixel
// width (measured via ResizeObserver below), never the browser window
// width. This is what makes a phone's full-width single chart AND a
// quarter-width desktop split-view pane both look right: a narrow pane on
// a big laptop screen still gets the "mobile" treatment it visually needs,
// and vice versa. Each tier targets a real body-width + gap (the actual
// legibility complaint), and the candle COUNT is derived from that target
// rather than the other way around - exactly how TradingView/Angel One
// keep bars crisp at any panel size instead of cramming a fixed count into
// whatever width happens to be available.
// ---------------------------------------------------------------------
// zoomMin is the floor for how far the user can zoom IN (mouse wheel /
// pinch) - deliberately higher than a bare minimum so 2-3 candles can
// never end up stretched across the whole pane looking "giant" (the
// professional-chart complaint). min (the default/reset view) stays
// separate and is already comfortably above this floor.
// Candle geometry per pane width (professional-chart proportions):
//   body/gap  - the DEFAULT slot is body+gap px per candle; the body is the
//               slim ~55-60% of the slot, so candles read as thin bars with
//               clear air between them (Angel One / TradingView style).
//   ceiling   - the thickest a body may ever get (deep zoom-in).
//   rightMargin - "future space": empty px between the newest candle and the
//               price-axis border, so the latest bar never touches the axis.
//               Overridable per chart via props.rightMargin.
function tierConfigFor(chW){
  if(chW < 480) return { body:5, gap:3, min:24, max:60, ceiling:14, zoomMin:10, rightMargin:34 };  // phone-width panels
  if(chW < 820) return { body:4, gap:3, min:34, max:90, ceiling:15, zoomMin:12, rightMargin:40 };  // tablet / medium panes
  return { body:4, gap:3, min:50, max:140, ceiling:16, zoomMin:14, rightMargin:52 };               // laptop/desktop width
}
function defaultVisibleCount(chW, padL, padR, candlesLen, rightMarginOverride){
  var tier = tierConfigFor(chW);
  var margin = rightMarginOverride!=null ? rightMarginOverride : tier.rightMargin;
  var plotW = Math.max(10, chW - padL - padR - margin);
  var raw = Math.round(plotW / (tier.body + tier.gap));
  var count = Math.max(tier.min, Math.min(tier.max, raw));
  return Math.max(1, Math.min(candlesLen || count, count));
}

// ---------------------------------------------------------------------
// Chart-local helpers for the candle inspector (readout + axis tags).
// They only FORMAT fields that already exist on a candle: c.ts (epoch
// seconds from the candle feed) -> exact IST date and, for intraday, time
// (IST has no DST, so +05:30 is exact). Volume is shown only when the
// candle carries real volume.
// ---------------------------------------------------------------------
function candleTimeText(c, short){
  if(!c) return "";
  if(typeof c.ts=="number" && isFinite(c.ts)){
    var p = istParts(c.ts);
    if(c.daily) return p.day+" "+p.mon+(short ? "" : " "+p.year);
    return p.day+" "+p.mon+(short ? "" : " "+p.year)+" "+p.hh+":"+p.mm+(short ? "" : " IST");
  }
  return c.label ? String(c.label) : "";
}
function candleVolumeText(c){
  if(c && typeof c.volume=="number" && isFinite(c.volume) && c.volume>=0) return c.volume.toLocaleString("en-IN");
  return null;
}

var _riClipSeq = 0;
function CandleChart(props){
  var theme = props.theme;
  var candles = props.candles || [];
  var mode = props.mode || "Candlestick";
  var dayHigh = props.dayHigh, dayLow = props.dayLow, cpr = props.cpr, ltp = props.ltp;
  var compact = !!props.compact;
  // fill: the chart stretches to exactly fill its (flex/grid) parent's real
  // box via CSS 100%/100% + preserveAspectRatio="none", instead of a fixed
  // pixel height. chH below stays a virtual coordinate-space constant used
  // only for internal math (padding ratios, font sizes) - the actual
  // rendered pixel height comes from the parent container's flex sizing,
  // which is how the chart canvas expands to fill all remaining viewport
  // height instead of a guessed calc(100vh - Npx).
  var fill = !!props.fill;

  var svgRef = useRef(null);
  var wrapRef = useRef(null);
  // Interaction state (all chart-local): gestRef holds the in-flight
  // mouse/touch gesture, viewRef the FLOAT view window (so slow trackpad
  // wheel deltas accumulate instead of rounding away), lastTouchRef lets
  // mouse handlers ignore the compatibility mouse events a browser fires
  // after a tap, and H always points at the latest handler closures so the
  // native listeners (attached once) never go stale.
  var gestRef = useRef({ mode:"none", timer:null, mouse:null });
  var viewRef = useRef({ countF:0, endF:0 });
  var lastTouchRef = useRef(0);
  var H = useRef({});
  var clipIdRef = useRef(null);
  if(!clipIdRef.current){ _riClipSeq++; clipIdRef.current = "ricp"+_riClipSeq; }

  // Measure the wrapper's ACTUAL rendered pixel box (not the browser window)
  // so the SVG's virtual coordinate space can be set to real pixels 1:1 -
  // this is what makes candle-width math below mean what it says instead of
  // being stretched/squashed by preserveAspectRatio scaling a fixed 640-unit
  // canvas onto whatever real width the container happens to have.
  var [measuredW, setMeasuredW] = useState(0);
  var [measuredH, setMeasuredH] = useState(0);
  var measuredOnceRef = useRef(false);
  useLayoutEffect(function(){
    var el = wrapRef.current;
    if(!el) return;
    function measure(){
      var w = el.clientWidth, h = el.clientHeight;
      if(w>0) setMeasuredW(w);
      if(h>0) setMeasuredH(h);
    }
    measure();
    var ro = null;
    if(typeof ResizeObserver!="undefined"){
      ro = new ResizeObserver(function(){ measure(); });
      ro.observe(el);
    } else {
      window.addEventListener("resize", measure);
    }
    return function(){
      if(ro) ro.disconnect(); else window.removeEventListener("resize", measure);
    };
  }, []);

  var chW = measuredW>0 ? Math.round(measuredW) : (compact ? 320 : 900);
  var chH = props.height || (measuredH>0 ? Math.round(measuredH) : (compact ? 200 : 340));
  // padT keeps a small top band free so the highest candle never touches
  // the readout overlay.
  var padL = 6, padR = compact ? 52 : 62, padT = compact ? 20 : 24, padB = compact ? 18 : 26;
  var marginPx = props.rightMargin!=null ? props.rightMargin : tierConfigFor(chW).rightMargin;
  var plotW = chW - padL - padR;
  var plotH = chH - padT - padB;
  var fs = compact ? 8 : 9;

  // Responsive default visible-candle window (see tierConfigFor/
  // defaultVisibleCount above) - keyed off the real measured width, so a
  // phone screen shows ~25-35 healthy-bodied candles and a laptop-width
  // panel shows ~55-65 slim ones, without cramming either into the other's
  // density.
  var defaultCount = defaultVisibleCount(chW, padL, padR, candles.length, marginPx);
  var [visibleCount, setVisibleCount] = useState(defaultCount);
  var [viewEnd, setViewEnd] = useState(candles.length);
  // selAbs = ABSOLUTE index into candles of the inspected candle (hover on
  // desktop, tap / long-press-drag on touch). Absolute, so the selection
  // stays glued to the same candle while zooming or panning.
  var [selAbs, setSelAbs] = useState(null);

  useEffect(function(){
    setVisibleCount(defaultVisibleCount(chW, padL, padR, candles.length, marginPx));
    setViewEnd(candles.length);
    setSelAbs(null);
    // eslint-disable-next-line
  }, [candles.length, mode]);

  // Re-apply the responsive default exactly once, the moment the real
  // container width is first measured (before that, chW falls back to a
  // generic guess) - keeps the initial paint from briefly showing the wrong
  // density on a phone vs a laptop. Later resizes intentionally do NOT reset
  // the user's chosen zoom/pan, matching how a real charting library behaves.
  useEffect(function(){
    if(measuredW>0 && !measuredOnceRef.current){
      measuredOnceRef.current = true;
      setVisibleCount(defaultVisibleCount(Math.round(measuredW), padL, padR, candles.length, marginPx));
      setViewEnd(candles.length);
    }
    // eslint-disable-next-line
  }, [measuredW]);

  // The view window is FRACTIONAL (vcF candles wide, ending at veF) so zoom
  // and pan are smooth and a zoom stays pinned under the cursor/fingers to
  // the pixel. vs/ve are the integer candle range that touches the window
  // (up to one partially visible candle each side, clipped at the plot edge).
  var vcF = Math.max(Math.min(2, candles.length||2), Math.min(visibleCount, candles.length || 2));
  var veF = Math.max(vcF, Math.min(viewEnd, candles.length));
  var vs = Math.max(0, Math.floor(veF - vcF + 1e-6));
  // Never draw a candle right of the reserved right margin (x > rightX): only
  // candles whose slot ends at or before the window end are included.
  var ve = Math.min(candles.length, Math.max(vs + 1, Math.floor(veF + 1e-6)));
  var visible = candles.slice(vs, ve);
  var hoverIdx = (selAbs!=null && selAbs>=vs && selAbs<ve) ? (selAbs - vs) : null;
  if(Math.abs(viewRef.current.countF - vcF)>1e-6 || Math.abs(viewRef.current.endF - veF)>1e-6){
    viewRef.current = { countF:vcF, endF:veF };
  }

  // Y-axis viewport: fit ONLY the candles currently in view, not the full
  // day's High/Low. Previously dayHigh/dayLow were always folded into the
  // domain, so a zoomed-in/recent window (price sitting well inside the
  // day's range) still forced the axis to stretch across the ENTIRE day's
  // span - candles would end up compressed into a small band with large
  // blank areas above/below. Support/Resistance/CMP lines (levelLines,
  // drawn further below) already no-op when their price falls outside the
  // current [yMin,yMax] window, so this only changes how tightly the
  // viewport hugs the visible candles - no candle/indicator math changes.
  var minPrice, maxPrice;
  if(visible.length){
    var lows = visible.map(function(c){ return c.l; });
    var highs = visible.map(function(c){ return c.h; });
    minPrice = Math.min.apply(null, lows);
    maxPrice = Math.max.apply(null, highs);
  } else {
    // No candles to size from yet (e.g. still loading) - fall back to the
    // day's range so the empty chart isn't a degenerate 0-height domain.
    minPrice = dayLow!=null ? dayLow : 0;
    maxPrice = dayHigh!=null ? dayHigh : 1;
  }
  var priceRange = Math.max(maxPrice - minPrice, 0.01);
  // Padding is a max() of a proportional share of the VISIBLE range and a
  // small absolute floor tied to the day's REAL high/low span - the floor
  // is what stops a tight/few-candle window (small visible price range)
  // from reading as an exaggerated, zoomed-in-to-noise vertical scale; it
  // never changes any OHLC value, only how much empty margin frames them.
  var dayRangeKnown = (dayHigh!=null && dayLow!=null) ? (dayHigh-dayLow) : null;
  var padFloor = dayRangeKnown!=null ? Math.max(dayRangeKnown*0.025, 0.01) : 0.01;
  var padAmt = Math.max(priceRange*0.10, padFloor);
  var yMin = minPrice - padAmt;
  var yMax = maxPrice + padAmt;

  function yFor(v){
    return padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
  }
  // When the visible series is too SHORT to naturally fill the pane at a
  // normal, un-stretched candle spacing (e.g. a 75m timeframe with only a
  // handful of bars for the day), candles are spaced at their natural
  // width and right-aligned - newest candle near the right edge, blank
  // chart area on the left - instead of being stretched thin across the
  // FULL plot width (the "5 candles spread across the whole chart, one
  // candle looks giant" complaint). A series long enough to fill the pane
  // keeps the original full-width, evenly distributed spacing unchanged.
  var chartTier = tierConfigFor(chW);
  var naturalSlot = chartTier.body + chartTier.gap;
  // Zoom model: a candle's X position is rightX - (candlesFromNewest * slot),
  // always. The slot is the tier's natural width at the default window
  // (dcEff candles) and scales inversely with the visible count:
  //   zoom OUT (more candles) -> narrower slot, more history in the same width
  //   zoom IN  (fewer candles) -> wider slot, smoothly
  // so the span the data occupies stays the default span - the candles are
  // NEVER stretched across the plot just to fill empty space. Bodies follow
  // the slot at the tier's slim body:slot ratio and are capped (see barW).
  // rightX leaves a fixed "future space" margin (marginPx) between the newest
  // candle and the price-axis border at every zoom level.
  var dcEff = Math.max(1, Math.min(defaultCount, candles.length));
  var floorN = Math.min(chartTier.zoomMin, candles.length || 3);
  var MIN_SLOT = 2.2;
  function slotFor(cF){
    return Math.max(MIN_SLOT, naturalSlot * dcEff / Math.max(1, cF));
  }
  var rightX = padL + plotW - marginPx;
  var slotNow = slotFor(vcF);
  function xFor(idx){
    if(visible.length<=1) return padL + plotW/2;
    return rightX - (veF - 1 - (vs + idx))*slotNow;
  }

  // -------------------------------------------------------------------
  // Interaction model.
  //   Desktop: wheel / trackpad two-finger scroll = zoom around the pointer
  //   (horizontal-dominant scroll = pan, ctrl+wheel / trackpad pinch =
  //   finer zoom); drag = pan; hover = crosshair + readout.
  //   Touch: pinch = zoom around the fingers (two-finger drag pans too);
  //   quick one-finger drag = pan; tap = select candle (stays selected);
  //   press-and-hold ~0.3s then drag = scrub the crosshair across candles.
  // Zoom changes how many candles are visible (so candle spacing/width are
  // recomputed by the existing slot/bar math) - it never scales the image.
  // -------------------------------------------------------------------
  var slotSvg = slotNow;
  function relXFor(clientX){
    var rect = svgRef.current ? svgRef.current.getBoundingClientRect() : null;
    if(!rect || rect.width<=0) return null;
    return (clientX - rect.left) / rect.width * chW;
  }
  function svgPerPx(){
    var rect = svgRef.current ? svgRef.current.getBoundingClientRect() : null;
    return rect && rect.width>0 ? chW/rect.width : 1;
  }
  function absIdxForClientX(clientX){
    var relX = relXFor(clientX);
    if(relX==null || visible.length==0) return null;
    var a = visible.length<=1 ? vs : (veF - 1 - (rightX - relX)/slotNow);
    var i = Math.round(a);
    if(i<vs || i>ve-1) return null;
    return i;
  }
  // Float ABSOLUTE candle index under a horizontal pixel for a window of cF
  // candles ending at eF - the same geometry xFor() draws with.
  function absAt(relX, cF, eF){
    return (eF - 1) - (rightX - relX)/slotFor(cF);
  }
  // Single place that commits a view window. The zoom-in floor stays the
  // tier-aware 10-14 candles (never lets 2-3 candles balloon), and a series
  // shorter than the floor backs off to what actually exists.
  function applyView(countF, endF){
    var n = candles.length;
    var floor = Math.min(tierConfigFor(chW).zoomMin, n || 3);
    var c = Math.max(floor, Math.min(countF, n || floor));
    var e = Math.max(c, Math.min(endF, n));
    viewRef.current = { countF:c, endF:e };
    setVisibleCount(c);
    setViewEnd(e);
  }
  // Zoom to newCountF candles while keeping candle anchorAbs under the
  // horizontal pixel relX (the cursor / midpoint between the fingers).
  function zoomAnchored(newCountF, anchorAbs, relX){
    var n = candles.length;
    var floor = Math.min(tierConfigFor(chW).zoomMin, n || 3);
    var c = Math.max(floor, Math.min(newCountF, n || floor));
    // keep candle anchorAbs at pixel relX:  anchorAbs = e' - 1 - (rightX-relX)/slot'
    applyView(c, anchorAbs + 1 + (rightX - relX)/slotFor(c));
  }
  function isCtl(e){
    return !!(e.target && e.target.closest && e.target.closest("[data-ri-ctl]"));
  }
  function recentTouch(){ return (Date.now() - lastTouchRef.current) < 700; }

  function onWheelN(e){
    e.preventDefault(); // native non-passive listener: this really blocks page scroll
    if(!candles.length) return;
    var unit = e.deltaMode==1 ? 16 : (e.deltaMode==2 ? 400 : 1);
    var dx = e.deltaX*unit, dy = e.deltaY*unit;
    var v = viewRef.current;
    if(!e.ctrlKey && Math.abs(dx) > Math.abs(dy)){
      applyView(v.countF, v.endF + (dx*svgPerPx())/Math.max(0.5, slotSvg));
      return;
    }
    if(dy==0) return;
    var relX = relXFor(e.clientX);
    if(relX==null) return;
    var factor = Math.exp(dy*(e.ctrlKey ? 0.012 : 0.0018)); // dy>0 = zoom out (more candles)
    var anchor = absAt(relX, v.countF, v.endF);
    zoomAnchored(v.countF*factor, anchor, relX);
  }
  function onMouseDownN(e){
    if(isCtl(e) || e.button!=0 || recentTouch()) return false;
    var v = viewRef.current;
    gestRef.current.mouse = { x:e.clientX, endF:v.endF, countF:v.countF };
    if(wrapRef.current) wrapRef.current.style.cursor = "grabbing";
    return true;
  }
  function onMouseDragN(e){
    var m = gestRef.current.mouse;
    if(!m) return;
    var dx = (e.clientX - m.x) * svgPerPx();
    applyView(m.countF, m.endF - dx/Math.max(0.5, slotSvg));
    setSelAbs(absIdxForClientX(e.clientX));
  }
  function onMouseUpN(){
    gestRef.current.mouse = null;
    if(wrapRef.current) wrapRef.current.style.cursor = "crosshair";
  }
  function onMouseMoveN(e){
    if(gestRef.current.mouse || recentTouch() || isCtl(e)) return;
    setSelAbs(absIdxForClientX(e.clientX));
  }
  function onMouseLeaveN(){
    if(gestRef.current.mouse || recentTouch()) return;
    setSelAbs(null);
  }

  function touchDist(t){
    var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY;
    return Math.sqrt(dx*dx + dy*dy);
  }
  function beginPinch(e){
    var g = gestRef.current, v = viewRef.current;
    var mid = (e.touches[0].clientX + e.touches[1].clientX)/2;
    var relMid = relXFor(mid);
    g.mode = "pinch";
    g.dist0 = touchDist(e.touches);
    g.countF0 = v.countF;
    g.anchorAbs = absAt(relMid==null ? rightX : relMid, v.countF, v.endF);
  }
  function rebasePan(t){
    var g = gestRef.current, v = viewRef.current;
    g.mode = "pan"; g.x0 = t.clientX; g.endF0 = v.endF; g.countF0 = v.countF; g.moved = true;
  }
  function onTouchStartN(e){
    if(isCtl(e)) return;
    lastTouchRef.current = Date.now();
    var g = gestRef.current;
    if(g.timer){ clearTimeout(g.timer); g.timer = null; }
    if(e.touches.length>=2){ beginPinch(e); return; }
    var t = e.touches[0], v = viewRef.current;
    g.mode = "pending"; g.x0 = t.clientX; g.y0 = t.clientY; g.endF0 = v.endF; g.countF0 = v.countF; g.moved = false;
    g.timer = setTimeout(function(){
      g.timer = null;
      if(g.mode=="pending"){
        g.mode = "scrub";
        setSelAbs(H.current.absIdx(g.x0));
      }
    }, 320);
  }
  function onTouchMoveN(e){
    if(isCtl(e)) return;
    if(e.cancelable) e.preventDefault();
    lastTouchRef.current = Date.now();
    var g = gestRef.current;
    if(e.touches.length>=2){
      if(g.mode!="pinch"){ if(g.timer){ clearTimeout(g.timer); g.timer = null; } beginPinch(e); }
      var d = touchDist(e.touches);
      var mid = (e.touches[0].clientX + e.touches[1].clientX)/2;
      var relNow = relXFor(mid);
      zoomAnchored(g.countF0 * (g.dist0/Math.max(1,d)), g.anchorAbs, relNow==null ? rightX : relNow);
      return;
    }
    var t = e.touches[0];
    if(!t) return;
    if(g.mode=="pinch"){ rebasePan(t); return; }
    if(g.mode=="pending"){
      if(Math.abs(t.clientX-g.x0)>8 || Math.abs(t.clientY-g.y0)>8){
        if(g.timer){ clearTimeout(g.timer); g.timer = null; }
        rebasePan(t);
      }
      return;
    }
    if(g.mode=="pan"){
      var dx = (t.clientX - g.x0) * svgPerPx();
      applyView(g.countF0, g.endF0 - dx/Math.max(0.5, slotSvg));
    } else if(g.mode=="scrub"){
      var a = absIdxForClientX(t.clientX);
      if(a!=null) setSelAbs(a);
    }
  }
  function onTouchEndN(e){
    if(isCtl(e)) return;
    lastTouchRef.current = Date.now();
    var g = gestRef.current;
    if(e.touches && e.touches.length>0){
      // pinch -> one finger left: carry on as a pan from where it is, no jump
      if(g.timer){ clearTimeout(g.timer); g.timer = null; }
      rebasePan(e.touches[0]);
      return;
    }
    if(g.timer){ clearTimeout(g.timer); g.timer = null; }
    if(g.mode=="pending" && e.type=="touchend"){
      // a tap: select the candle under the finger (tap it again to deselect);
      // a tap outside the candles clears the selection.
      if(e.cancelable) e.preventDefault(); // suppress the browser's follow-up mouse events
      var a = absIdxForClientX(g.x0);
      setSelAbs(function(prev){ return a==null ? null : (prev==a ? null : a); });
    }
    g.mode = "none";
  }
  function resetView(){
    var dc = defaultVisibleCount(chW, padL, padR, candles.length, marginPx);
    viewRef.current = { countF:dc, endF:candles.length };
    setVisibleCount(dc);
    setViewEnd(candles.length);
    setSelAbs(null);
  }

  H.current = {
    wheel:onWheelN, mouseDown:onMouseDownN, mouseDrag:onMouseDragN, mouseUp:onMouseUpN,
    mouseMove:onMouseMoveN, mouseLeave:onMouseLeaveN,
    touchStart:onTouchStartN, touchMove:onTouchMoveN, touchEnd:onTouchEndN,
    absIdx:absIdxForClientX
  };

  // ALL pointer input is attached natively to the chart wrapper (once).
  // React's synthetic onWheel / touch handlers are passive, so their
  // preventDefault() is ignored and the page scrolls/zooms underneath the
  // chart; native {passive:false} listeners are the only way to make
  // "zooming the chart never scrolls the page" true. H keeps every
  // listener calling the newest closure.
  useEffect(function(){
    var el = wrapRef.current;
    if(!el) return;
    function wheel(e){ H.current.wheel(e); }
    function winMove(e){ H.current.mouseDrag(e); }
    function winUp(e){
      H.current.mouseUp(e);
      window.removeEventListener("mousemove", winMove);
      window.removeEventListener("mouseup", winUp);
    }
    function down(e){
      if(H.current.mouseDown(e)){
        window.addEventListener("mousemove", winMove);
        window.addEventListener("mouseup", winUp);
      }
    }
    function move(e){ H.current.mouseMove(e); }
    function leave(e){ H.current.mouseLeave(e); }
    function ts(e){ H.current.touchStart(e); }
    function tm(e){ H.current.touchMove(e); }
    function te(e){ H.current.touchEnd(e); }
    el.addEventListener("wheel", wheel, { passive:false });
    el.addEventListener("mousedown", down);
    el.addEventListener("mousemove", move);
    el.addEventListener("mouseleave", leave);
    el.addEventListener("touchstart", ts, { passive:false });
    el.addEventListener("touchmove", tm, { passive:false });
    el.addEventListener("touchend", te, { passive:false });
    el.addEventListener("touchcancel", te, { passive:false });
    return function(){
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("mousedown", down);
      el.removeEventListener("mousemove", move);
      el.removeEventListener("mouseleave", leave);
      el.removeEventListener("touchstart", ts);
      el.removeEventListener("touchmove", tm);
      el.removeEventListener("touchend", te);
      el.removeEventListener("touchcancel", te);
      window.removeEventListener("mousemove", winMove);
      window.removeEventListener("mouseup", winUp);
      if(gestRef.current.timer){ clearTimeout(gestRef.current.timer); gestRef.current.timer = null; }
    };
  }, []);

  // 9 EMA - computed once over the FULL candle series (not just the visible
  // slice) so the line stays continuous while zooming/panning, then sliced
  // down to whatever is currently visible for drawing.
  var ema9Full = useMemo(function(){ return computeEMA(candles, 9); }, [candles]);
  var ema9Visible = ema9Full.slice(vs, ve);

  // Real candlestick-pattern detection - runs ONCE over the full candle
  // array whenever it changes (new bar / new timeframe / live update),
  // via the single reusable detector in src/utils/candlePatterns.js. Every
  // other pattern-aware bit of this chart (the on-chart markers below, the
  // crosshair tooltip, and the detectPattern()/patternAtIndex() wrappers
  // used by the rest of this screen) reads from this SAME array instead of
  // re-running its own detection.
  var allPatterns = useMemo(function(){ return detectCandlePatterns(candles); }, [candles]);
  // Kept available (per spec) even though the chart itself no longer
  // renders a permanent marker layer from this - pattern inspection now
  // happens entirely through the existing hover/touch crosshair below
  // (hoveredPattern), which is the single on-chart pattern UI.
  var visiblePatterns = useMemo(function(){
    return allPatterns.filter(function(p){ return p.index>=vs && p.index<ve; });
  }, [allPatterns, vs, ve]);

  var levelLines = [];
  if(ltp!=null) levelLines.push({ v:ltp, label:"CMP", color:theme.c.blue, pill:true });
  if(dayHigh!=null) levelLines.push({ v:dayHigh, label:"High", color:SENT_RED });
  if(dayLow!=null) levelLines.push({ v:dayLow, label:"Low", color:SENT_GREEN });
  if(cpr && cpr.s1!=null) levelLines.push({ v:cpr.s1, label:"S1", color:theme.c.text3 });
  if(cpr && cpr.r1!=null) levelLines.push({ v:cpr.r1, label:"R1", color:theme.c.text3 });

  // TradingView-grade price ruler: subtle horizontal gridlines at a "nice"
  // round price step (e.g. every 5/10/20/50 depending on the instrument's
  // own price scale), with a muted tick label on the right gutter for each
  // - distinct from the bold colored CMP/High/Low/S1/R1 pills above, which
  // stay layered on top so the current price still reads as the one
  // prominent highlight.
  function niceStep(range, targetTicks){
    var raw = range / Math.max(1, targetTicks);
    var mag = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 0.0001))));
    var norm = raw / mag;
    var step = norm<1.5 ? 1 : (norm<3 ? 2 : (norm<7 ? 5 : 10));
    return step * mag;
  }
  var gridStep = niceStep(yMax - yMin, compact ? 4 : 6);
  var gridTicks = [];
  if(gridStep>0){
    var gStart = Math.ceil(yMin / gridStep) * gridStep;
    for(var gp=gStart; gp<=yMax; gp+=gridStep){ gridTicks.push(Math.round(gp*100)/100); }
  }

  // The inspected candle is always read straight from the underlying candle
  // array by its absolute index - the readout can only ever show that
  // candle's real fields.
  // Right-gutter price pills (CMP/High/Low/S1/R1) can land on nearly the same
  // price; nudge the secondary pills apart (CMP stays exactly on its price)
  // so labels never overlap each other or the plain axis ticks.
  var PILL_H = 15;
  var pillY = levelLines.map(function(l){ return yFor(l.v); });
  var pillOn = levelLines.map(function(l,i){ return pillY[i]>=padT-6 && pillY[i]<=padT+plotH+6; });
  // Keep every pill (CMP included) fully below the top band and above
  // the x-axis; the level line itself still sits on the exact price.
  pillY = pillY.map(function(y){ return Math.max(padT+7, Math.min(padT+plotH-7, y)); });
  (function(){
    var idxs = [];
    for(var q=0; q<levelLines.length; q++){ if(pillOn[q]) idxs.push(q); }
    for(var pass=0; pass<8; pass++){
      idxs.sort(function(a,b){ return pillY[a]-pillY[b]; });
      for(var k=1; k<idxs.length; k++){
        var u = idxs[k-1], v = idxs[k];
        var gap = pillY[v]-pillY[u];
        if(gap < PILL_H){
          var need = PILL_H - gap;
          if(levelLines[v].pill && !levelLines[u].pill) pillY[u] -= need;
          else pillY[v] += need;
        }
      }
      for(var m2=0; m2<idxs.length; m2++){
        if(!levelLines[idxs[m2]].pill) pillY[idxs[m2]] = Math.max(padT+7, Math.min(padT+plotH-7, pillY[idxs[m2]]));
      }
    }
  })();
  var hovered = (selAbs!=null && candles[selAbs]) ? candles[selAbs] : null;
  // Looked up from the SAME full-series detection result used for the
  // on-chart markers below (allPatterns), keyed to this exact candle's
  // absolute index, so the tooltip and the markers can never disagree.
  var hoveredPattern = hovered ? (function(){
    var absIdx = selAbs;
    for(var i=0; i<allPatterns.length; i++){ if(allPatterns[i].index==absIdx) return allPatterns[i]; }
    return null;
  })() : null;
  var hoveredPatternColor = hoveredPattern ? (hoveredPattern.dir=="bull"?SENT_GREEN:(hoveredPattern.dir=="bear"?SENT_RED:SENT_YELLOW)) : null;
  var hoveredPctChg = hovered && hovered.o ? Math.round(((hovered.c-hovered.o)/hovered.o)*10000)/100 : null;
  // Slim Angel One/TradingView candle geometry, computed from the SAME
  // real-pixel tier used to pick the default count above: body = slot width
  // minus the tier's target gap, so the gap stays a clean 2-2.5px at any
  // density, and a zoom ceiling still stops a lightly-populated pane (e.g.
  // 75m with only a handful of visible bars) from stretching candles into
  // giant blocks. At the default window (see slotFor above) the
  // slot is the tier's own natural width instead of plotW/count, so a
  // short series keeps normal-looking candles with blank space on the
  // left rather than a handful of stretched, oversized bars.
  var sizingTier = chartTier;
  var slotW = slotNow;
  // Body = the tier's slim body:slot ratio of the CURRENT slot (so spacing and
  // body scale together), never thinner than 1.5px and never thicker than the
  // tier ceiling - zoom-in widens the spacing without fat blocks. The wick
  // stays 1px and full-length, so it reads clearly at every density.
  var barW = Math.max(1.5, Math.min(sizingTier.ceiling, slotW * (sizingTier.body / naturalSlot)));

  // Volume histogram - lower slice of the same plot area, scaled to the
  // largest REAL volume in the visible window. Drawn only when the candles
  // carry real volume (index candles have none and draw none).
  var volBandH = plotH * 0.12;
  var volBaseY = padT + plotH;
  var visMaxVol = 0;
  for(var vv=0; vv<visible.length; vv++){
    var vVal = visible[vv].volume;
    if(typeof vVal=="number" && isFinite(vVal) && vVal>visMaxVol) visMaxVol = vVal;
  }
  function volBarHeight(v){
    if(!(visMaxVol>0) || typeof v!="number" || !isFinite(v)) return 0;
    return Math.max(1, (v/visMaxVol) * volBandH);
  }

  var inPlot = [];
  for(var vi=0; vi<visible.length; vi++){
    var vx = xFor(vi);
    if(vx>=padL+8 && vx<=padL+plotW) inPlot.push(vi);
  }
  var labelCount = Math.min(compact ? 4 : 6, inPlot.length);
  var xLabels = [];
  for(var li=0; li<labelCount; li++){
    var pos = labelCount==1 ? inPlot[0] : inPlot[Math.round((li/(labelCount-1)) * (inPlot.length-1))];
    xLabels.push(pos);
  }

  // ---- readout (selected candle) ----
  // readout="strip": a reserved band ABOVE the plot (single-mode chart), so
  // the readout never covers candles and the plot keeps the same size.
  // Otherwise (the small multi-pane charts) it stays the existing floating
  // overlay, shown only while a candle is selected.
  var stripMode = props.readout=="strip";
  var wideStrip = chW >= 620;
  var stripH = stripMode ? (compact || !wideStrip ? 30 : 32) : 0;
  var roFs = compact ? 9 : 10;
  var volText = hovered ? candleVolumeText(hovered) : null;
  var viewIsDefault = (Math.abs(vcF-defaultCount)<0.5 && Math.abs(veF-candles.length)<0.5 && selAbs==null);
  var readoutBody = hovered ? (
    <div style={{display:"flex",flexDirection:"column",gap:1,minWidth:0}}>
      <div style={{display:"flex",gap:compact?5:8,alignItems:"center",whiteSpace:"nowrap",overflow:"hidden"}}>
        <span style={{fontWeight:800,color:theme.c.text1}}>{candleTimeText(hovered, false)}</span>
        {hoveredPctChg!=null ? (
          <span style={{color: hoveredPctChg>=0 ? SENT_GREEN : SENT_RED, fontWeight:700}}>{hoveredPctChg>=0?"+":""}{hoveredPctChg}%</span>
        ) : null}
        <span style={{color:hoveredPattern?hoveredPatternColor:theme.c.text3,fontWeight:700,overflow:"hidden",textOverflow:"ellipsis"}}>
          {hoveredPattern ? displayPatternName(hoveredPattern.name) : tx("ri.no_pattern")}
        </span>
      </div>
      <div style={{display:"flex",gap:compact?5:8,whiteSpace:"nowrap",overflow:"hidden",color:theme.c.text2}}>
        <span>O <b style={{color:theme.c.text1}}>{fmtNum(hovered.o)}</b></span>
        <span>H <b style={{color:SENT_RED}}>{fmtNum(hovered.h)}</b></span>
        <span>L <b style={{color:SENT_GREEN}}>{fmtNum(hovered.l)}</b></span>
        <span>C <b style={{color:theme.c.text1}}>{fmtNum(hovered.c)}</b></span>
        <span>Vol <b style={{color:theme.c.text1}}>{volText!=null ? volText : "n/a"}</b></span>
      </div>
    </div>
  ) : null;
  var resetBtn = (
    <button type="button" data-ri-ctl="1" onClick={resetView} aria-label={tx("ri.reset_aria")} title={tx("ri.reset_title")}
      style={{flex:"0 0 auto",background:"transparent",border:"1px solid "+theme.c.border,color:theme.c.text2,fontSize:roFs,fontWeight:700,borderRadius:5,padding:"2px 7px",cursor:"pointer",opacity:viewIsDefault?0.5:1,lineHeight:"14px"}}>
      &#8634; {tx("ri.latest_btn")}
    </button>
  );

  // Layout: with a strip the chart sits in a flex column UNDER the readout
  // band (svg absolutely fills its flex box). Without a strip (the small
  // multi-pane charts) the element tree and sizing are exactly what they
  // were before this change, so those layouts cannot shift.
  var wrapStyle = stripMode
    ? {position:"relative",width:"100%",flex: fill ? "1 1 0" : "0 0 auto",height: fill ? undefined : chH,minHeight:0,touchAction:"none",userSelect:"none",WebkitUserSelect:"none",MozUserSelect:"none",msUserSelect:"none",cursor:"crosshair"}
    : {position:"relative",width:"100%",height: fill ? "100%" : chH,touchAction:"none",userSelect:"none",WebkitUserSelect:"none",MozUserSelect:"none",msUserSelect:"none",cursor:"crosshair"};
  var svgStyle = stripMode
    ? (fill ? {position:"absolute",left:0,top:0,width:"100%",height:"100%",display:"block",touchAction:"none",userSelect:"none",WebkitUserSelect:"none"} : {width:"100%",height:chH,display:"block",touchAction:"none",userSelect:"none",WebkitUserSelect:"none"})
    : {width:"100%",height: fill ? "100%" : chH,display:"block",touchAction:"none",userSelect:"none",WebkitUserSelect:"none"};
  var stripEl = stripMode ? (
    <div aria-live="polite" style={{flex:"0 0 auto",height:stripH,boxSizing:"border-box",display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:6,fontSize:roFs,lineHeight:"13px",color:theme.c.text2,overflow:"hidden",paddingBottom:2}}>
      <div style={{flex:"1 1 auto",minWidth:0}}>
        {readoutBody ? readoutBody : (
          <span style={{color:theme.c.text3}}>{compact ? tx("ri.hint_compact") : tx("ri.hint_full")}</span>
        )}
      </div>
      {resetBtn}
    </div>
  ) : null;
  var chartEl = (
      <div ref={wrapRef} style={wrapStyle}>
      <svg ref={svgRef} viewBox={"0 0 "+chW+" "+chH} preserveAspectRatio={fill ? "none" : "xMidYMid meet"} role="img" aria-label={tx("ri.chart_aria")}
        style={svgStyle}>
        <rect x="0" y="0" width={chW} height={chH} fill="transparent"/>
        {gridTicks.map(function(gp,i){
          var y = yFor(gp);
          if(y<padT-1 || y>padT+plotH+1) return null;
          return <line key={"grid"+i} x1={padL} y1={y} x2={padL+plotW} y2={y} stroke={theme.c.border} strokeWidth="1" opacity="0.22"/>;
        })}
        {cpr && cpr.bc!=null && cpr.tc!=null ? (
          <rect x={padL} y={yFor(Math.max(cpr.bc,cpr.tc))} width={plotW} height={Math.max(0,yFor(Math.min(cpr.bc,cpr.tc))-yFor(Math.max(cpr.bc,cpr.tc)))} fill={theme.c.blue} opacity="0.10"/>
        ) : null}
        {levelLines.map(function(lvl,i){
          var y = yFor(lvl.v);
          if(y<padT-2 || y>padT+plotH+2) return null;
          return (
            <line key={i} x1={padL} y1={y} x2={padL+plotW} y2={y} stroke={lvl.color} strokeWidth="1" strokeDasharray={lvl.pill?"5,4":"3,3"} opacity={lvl.pill?0.6:0.35}/>
          );
        })}
        <defs><clipPath id={clipIdRef.current}><rect x={padL} y={0} width={plotW} height={padT+plotH+1}/></clipPath></defs>
        <g clipPath={"url(#"+clipIdRef.current+")"}>
        {visMaxVol>0 && (mode=="Candlestick" || mode=="Range Channel") ? visible.map(function(c,i){
          var x = xFor(i);
          var isUp = c.c>=c.o;
          var vh = volBarHeight(c.volume);
          if(!vh) return null;
          return (
            <rect key={"v"+i} x={x-barW/2} y={volBaseY-vh} width={barW} height={vh} fill={isUp ? theme.c.up : theme.c.down} opacity="0.28"/>
          );
        }) : null}
        {mode=="Candlestick" || mode=="Range Channel" ? visible.map(function(c,i){
          var x = xFor(i);
          var isUp = c.c>=c.o;
          // A near-zero body (doji-like) gets a subtle neutral gray instead
          // of green/red - purely a rendering choice (this threshold is NOT
          // the real Doji pattern-detection rule in candlePatterns.js, which
          // is untouched) so an indecision candle visually reads as neutral
          // the way a professional candlestick chart draws it. The wick uses
          // the same color as the body, per standard OHLC convention.
          var cRange = Math.max(0.0001, c.h-c.l);
          var cBodyPct = Math.abs(c.c-c.o)/cRange;
          var col = cBodyPct<=0.08 ? theme.c.text3 : (isUp ? SENT_GREEN : SENT_RED);
          return (
            <g key={i}>
              <line x1={x} y1={yFor(c.h)} x2={x} y2={yFor(c.l)} stroke={col} strokeWidth="1"/>
              <rect x={x-barW/2} y={Math.min(yFor(c.o),yFor(c.c))} width={barW} height={Math.max(1,Math.abs(yFor(c.o)-yFor(c.c)))} fill={col}/>
            </g>
          );
        }) : null}
        {mode=="Candlestick" && ema9Visible.length>1 ? (
          <polyline fill="none" stroke="#3B82F6" strokeWidth="1.2" opacity="0.5" points={ema9Visible.map(function(v,i){ return xFor(i)+","+yFor(v); }).join(" ")}/>
        ) : null}
        {mode=="Line" ? (
          <polyline fill="none" stroke={theme.c.blue} strokeWidth="2" points={visible.map(function(c,i){ return xFor(i)+","+yFor(c.c); }).join(" ")}/>
        ) : null}
        {mode=="Area" ? (
          <g>
            <polyline fill="none" stroke={theme.c.blue} strokeWidth="2" points={visible.map(function(c,i){ return xFor(i)+","+yFor(c.c); }).join(" ")}/>
            <polygon fill={theme.c.blue} opacity="0.12" points={
              visible.map(function(c,i){ return xFor(i)+","+yFor(c.c); }).join(" ") + " " + xFor(visible.length-1)+","+(padT+plotH)+" "+xFor(0)+","+(padT+plotH)
            }/>
          </g>
        ) : null}
        </g>
        {/* No permanent pattern markers are drawn on the chart (TradingView-
            style: the candles themselves are the whole normal view).
            Detection still runs in full (allPatterns/visiblePatterns/
            patternSummary all stay populated) - a pattern is only ever
            surfaced to the trader through the hover/touch crosshair
            tooltip below (hoveredPattern), the one on-chart pattern UI. */}
        {hovered && hoverIdx!=null ? (
          <g>
            <line x1={xFor(hoverIdx)} y1={padT} x2={xFor(hoverIdx)} y2={padT+plotH} stroke={theme.c.text3} strokeWidth="1" strokeDasharray="2,2"/>
            <line x1={padL} y1={yFor(hovered.c)} x2={padL+plotW} y2={yFor(hovered.c)} stroke={theme.c.text3} strokeWidth="1" strokeDasharray="2,2"/>
          </g>
        ) : null}
        <line x1={padL} y1={padT+plotH} x2={padL+plotW} y2={padT+plotH} stroke={theme.c.border} strokeWidth="1"/>
        <line x1={padL+plotW} y1={padT} x2={padL+plotW} y2={padT+plotH} stroke={theme.c.border} strokeWidth="1"/>
        {gridTicks.map(function(gp,i){
          var y = yFor(gp);
          if(y<padT-6 || y>padT+plotH+6) return null;
          // Skip a plain tick that would sit right under a colored pill
          // (CMP/High/Low/S1/R1) so the two label styles don't collide.
          var nearLevel = levelLines.some(function(lvl,li){ return pillOn[li] && Math.abs(pillY[li]-y) < 10; });
          if(nearLevel) return null;
          return (
            <text key={"gtxt"+i} x={padL+plotW+4} y={y+3} fontSize={fs-1} fill={theme.c.text3} opacity="0.75">{fmtNum(gp)}</text>
          );
        })}
        {levelLines.map(function(lvl,i){
          if(!pillOn[i]) return null;
          var y = pillY[i];
          var w = compact ? 48 : 56;
          return (
            <g key={"lbl"+i}>
              <rect x={padL+plotW+2} y={y-7} width={w} height={14} rx={lvl.pill?4:2} fill={lvl.pill?lvl.color:theme.c.card} stroke={lvl.pill?"none":theme.c.border} strokeWidth="1"/>
              <text x={padL+plotW+2+w/2} y={y+4} fontSize={fs} fontWeight="700" fill={lvl.pill?"#fff":lvl.color} textAnchor="middle">{lvl.label+" "+fmtNum(Math.round(lvl.v))}</text>
            </g>
          );
        })}
        {xLabels.map(function(pos,i){
          var c = visible[pos];
          if(!c) return null;
          var label = c.label ? c.label : ("#"+(vs+pos+1));
          return (
            <text key={i} x={xFor(pos)} y={chH-6} fontSize={fs} fill={theme.c.text3} textAnchor="middle">{label}</text>
          );
        })}
        {hovered && hoverIdx!=null ? (function(){
          // Axis tags that follow the crosshair: time under the selected
          // candle, its close price in the right gutter.
          var tx = xFor(hoverIdx);
          var tText = candleTimeText(hovered, true);
          var tW = Math.max(30, tText.length*5.4 + 10);
          var tLeft = Math.max(1, Math.min(chW - tW - 1, tx - tW/2));
          var cy = yFor(hovered.c);
          var pText = fmtNum(hovered.c);
          var gutW = compact ? 48 : 56;
          return (
            <g pointerEvents="none">
              <rect x={tLeft} y={padT+plotH+2} width={tW} height={14} rx={3} fill={theme.c.text2}/>
              <text x={tLeft+tW/2} y={padT+plotH+12} fontSize={fs} fontWeight="700" fill={theme.c.card} textAnchor="middle">{tText}</text>
              <rect x={padL+plotW+2} y={cy-7} width={gutW} height={14} rx={3} fill={theme.c.text2}/>
              <text x={padL+plotW+2+gutW/2} y={cy+4} fontSize={fs} fontWeight="700" fill={theme.c.card} textAnchor="middle">{pText}</text>
            </g>
          );
        })() : null}
      </svg>
      {!stripMode && hovered ? (
        <div style={{position:"absolute",left:4,top:3,background:theme.c.card+"F2",border:"1px solid "+theme.c.border,borderRadius:5,padding:compact?"2px 5px":"3px 7px",fontSize:roFs-1,lineHeight:"12px",color:theme.c.text1,pointerEvents:"none",maxWidth:"calc(100% - 70px)",boxSizing:"border-box"}}>
          {readoutBody}
        </div>
      ) : null}
      {!stripMode && !viewIsDefault && !hovered ? (
        <div style={{position:"absolute",left:4,top:3}}>{resetBtn}</div>
      ) : null}
      </div>
  );
  if(!stripMode) return chartEl;
  return (
    <div style={{position:"relative",width:"100%",height: fill ? "100%" : (chH+stripH),display:"flex",flexDirection:"column",minHeight:0}}>
      {stripEl}
      {chartEl}
    </div>
  );
}

// ---------------------------------------------------------------------
// One synchronized chart pane: header (timeframe pill + countdown + AI
// badge), then the CandleChart canvas. Used by both the desktop 2x2
// matrix and the mobile stacked split view.
// ---------------------------------------------------------------------
function ChartPane(props){
  var theme = props.theme;
  var T1=theme.c.text1, T2=theme.c.text2, BD=theme.c.border, CARD=theme.c.card;
  var tf = props.tf;
  var candles = props.candles || [];
  var status = props.status || (candles.length ? "ok" : "unavailable");
  var pattern = props.pattern;
  var idx = props.idx;
  var cpr = props.cpr;
  var countdownSec = props.countdownSec;
  var marketOpen = props.marketOpen;
  var compact = props.compact;
  var onPickTf = props.onPickTf;
  var tfList = props.tfList || TIMEFRAMES.filter(function(t){ return t.kind=="intraday"; });
  var onPatternClick = props.onPatternClick;

  var patternColor = pattern ? (pattern.dir=="bull"?SENT_GREEN:(pattern.dir=="bear"?SENT_RED:SENT_YELLOW)) : T2;

  return (
    <div style={{background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"3px 6px",display:"flex",flexDirection:"column",gap:2,minWidth:0,minHeight:0,height:"100%",maxHeight:"100%",boxSizing:"border-box",overflow:"hidden"}}>
      <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"nowrap",flexShrink:0,overflow:"hidden"}}>
        {onPickTf ? (
          <div style={{display:"flex",gap:3,flexShrink:0}}>
            {tfList.map(function(t){
              var active = t.key==tf.key;
              return (
                <button key={t.key} onClick={function(){ onPickTf(t.key); }} style={{background:active?theme.c.blue:"transparent",border:"1px solid "+(active?theme.c.blue:BD),color:active?"#fff":T2,fontSize:9,fontWeight:700,borderRadius:5,padding:"2px 6px",cursor:"pointer"}}>{t.label}</button>
              );
            })}
          </div>
        ) : (
          <span style={{fontSize:10,fontWeight:800,color:T1,background:theme.c.card2,border:"1px solid "+BD,borderRadius:5,padding:"2px 7px"}}>{tf.label}</span>
        )}
        <span style={{fontSize:9,fontWeight:700,color: marketOpen ? T2 : theme.c.text3,display:"flex",alignItems:"center",gap:3}}>
          <span>&#9203;</span>{marketOpen ? fmtCountdown(countdownSec) : "Closed"}
        </span>
        <span
          onClick={pattern && onPatternClick ? function(){ onPatternClick(pattern.name); } : undefined}
          title={pattern ? tx("ri.tap_info") : undefined}
          style={{marginLeft:"auto",fontSize:9,fontWeight:800,color:patternColor,background:patternColor+"18",border:"1px solid "+patternColor+"55",borderRadius:5,padding:"2px 6px",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",maxWidth:compact?90:220,cursor:pattern && onPatternClick ? "pointer":"default"}}>
          {pattern ? pattern.name : tx("ri.no_pattern_caps")}
        </span>
      </div>
      <div style={{flex:"1 1 auto",minHeight:0,position:"relative"}}>
        {status=="ok" && candles.length>0 ? (
          <CandleChart theme={theme} candles={candles} mode="Candlestick" dayHigh={idx.high} dayLow={idx.low} cpr={cpr} ltp={idx.ltp} compact={compact} fill={true}/>
        ) : (
          <CandleStatusNote theme={theme} status={status} compact={true}/>
        )}
      </div>
    </div>
  );
}

// Empty-pane message: nothing is drawn while candles load or when the
// server has none for this symbol/timeframe.
function CandleStatusNote(props){
  var theme = props.theme;
  var text = props.status=="loading" ? "Loading candles..." : "Data unavailable";
  return (
    <div style={{padding: props.compact ? "20px 8px" : "40px 12px",textAlign:"center",fontSize: props.compact ? 11 : 12,color:theme.c.text2}}>{text}</div>
  );
}

// ---------------------------------------------------------------------
// Range Intelligence single-mode UI additions (used ONLY by layoutMode
// "single"). Every one of these is a pure
// presentational component: it takes the already-computed range/cpr/
// patternSummary props and renders them with the theme's existing color
// tokens - none of them run any new range/CPR/pattern calculation.
// ---------------------------------------------------------------------
function RangeSnapshot(props){
  var theme = props.theme, range = props.range, cpr = props.cpr;
  var T1=theme.c.text1, T3=theme.c.text3, CARD=theme.c.card, BD=theme.c.border;
  var UP=theme.c.up, DOWN=theme.c.down, BLUE=theme.c.blue, T2=theme.c.text2;
  if(!range || !cpr) return null;
  var stateColor = range.state=="Breakout Watch" ? UP : (range.state=="Breakdown Watch" ? DOWN : T2);
  function cell(label, value, color){
    return (
      <div style={{flexShrink:0}}>
        <div style={{fontSize:8,color:T3,lineHeight:1}}>{label}</div>
        <div style={{fontSize:12,fontWeight:800,color:color||T1,lineHeight:1.25}}>{value}</div>
      </div>
    );
  }
  return (
    <div style={{background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"8px 10px",display:"flex",flexWrap:"wrap",gap:12,alignItems:"center"}}>
      {cell("CMP", fmtNum(range.ltp), BLUE)}
      {cell(tx("ri.day_high"), fmtNum(range.high), DOWN)}
      {cell(tx("ri.day_low"), fmtNum(range.low), UP)}
      {cell(tx("ri.range"), fmtNum(range.width))}
      {cell(tx("ri.position"), range.posPct+"%")}
      {cell(tx("ri.zone"), tx("home.zone."+range.zone, range.zone))}
      {cell(tx("ri.support"), fmtNum(cpr.s1), UP)}
      {cell(tx("ri.resistance"), fmtNum(cpr.r1), DOWN)}
      <span style={{flexShrink:0,fontSize:9,fontWeight:800,color:stateColor,background:stateColor+"18",border:"1px solid "+stateColor+"55",borderRadius:6,padding:"3px 8px",whiteSpace:"nowrap"}}>{tx("home.state."+range.state, range.state)}</span>
    </div>
  );
}

function PatternSummaryPanel(props){
  var theme = props.theme, patternSummary = props.patternSummary, dataNote = props.dataNote;
  var T1=theme.c.text1, T2=theme.c.text2, T3=theme.c.text3, CARD=theme.c.card, BD=theme.c.border;
  var UP=theme.c.up, DOWN=theme.c.down;
  if(!patternSummary || !patternSummary.totalCandles){
    return (
      <div style={{background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"10px 12px"}}>
        <div style={{fontSize:10,fontWeight:800,color:T2,letterSpacing:0.4}}>{tx("ri.pat_title")}</div>
        <div style={{fontSize:11,color:T3,marginTop:6}}>{tx("ri.pat_unavail")}</div>
      </div>
    );
  }
  var current = patternSummary.current;
  var currentName = current ? displayPatternName(current.name) : tx("ri.no_pattern");
  var sessionCount = current ? patternSummary.counts[current.name] : "-";
  var lastDetected = current ? current.time : "-";
  var signalType = current ? (current.dir=="bull" ? "Bullish" : (current.dir=="bear" ? "Bearish" : "Neutral")) : "Neutral";
  var signalColor = signalType=="Bullish" ? UP : (signalType=="Bearish" ? DOWN : T2);
  var wm = (current && (current.name=="W Pattern" || current.name=="M Pattern")) ? displayPatternName(current.name) : null;
  var lowData = patternSummary.totalCandles < 5;
  // Counts cover every real candle loaded for this timeframe (several
  // sessions for intraday), so the label says Count, not Today.
  var countLabel = tx("ri.col.count");
  var dataStatusLine = dataNote || "";

  function kv(label, value, color){
    return (
      <div style={{minWidth:72}}>
        <div style={{fontSize:8,color:T3,lineHeight:1}}>{label}</div>
        <div style={{fontSize:11,fontWeight:800,color:color||T1,lineHeight:1.3}}>{value}</div>
      </div>
    );
  }

  return (
    <div style={{background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"10px 12px",display:"flex",flexDirection:"column",gap:8}}>
      <div style={{fontSize:10,fontWeight:800,color:T2,letterSpacing:0.4}}>{tx("ri.pat_title")}</div>
      <div style={{display:"flex",flexWrap:"wrap",gap:10}}>
        {kv(tx("ri.current_pattern"), currentName, signalColor)}
        {kv(countLabel, sessionCount)}
        {kv(tx("ri.last_detected"), lastDetected)}
        {kv(tx("ri.signal_type"), tx("ri.bias."+signalType, signalType), signalColor)}
      </div>
      {dataStatusLine ? (<div style={{fontSize:9,color:T3}}>{dataStatusLine}</div>) : null}
      <div style={{fontSize:10,color:T3,borderTop:"1px solid "+BD,paddingTop:6}}>
        {tx("ri.wm_status")} {wm ? wm : tx("ri.no_wm")}
      </div>
      {lowData ? (
        <div style={{fontSize:9,color:theme.c.gold||T3,fontWeight:700}}>{tx("ri.low_data")}</div>
      ) : null}
      {/* Responsive row-grid instead of a <table> - a real <table> sizes its
          columns to fit the longest Pattern name (e.g. "Three White
          Soldiers", "W PATTERN - Double Bottom") on ONE line and only then
          shrinks, which pushed the whole table wider than its container at
          any narrow width (mobile, or the ~260-400px desktop right column)
          - the actual root cause of the "Pattern Intelligence table extends
          beyond the viewport" clipping. A CSS grid with minmax(0, ...)
          columns shrinks to the real container width instead, letting the
          Pattern name wrap onto a second line rather than forcing overflow.
          Same 4 columns, same data, nothing removed. */}
      <div style={{display:"flex",flexDirection:"column",fontSize:9,minWidth:0}}>
        <div style={{display:"grid",gridTemplateColumns:"minmax(0,1.6fr) minmax(0,0.6fr) minmax(0,0.9fr) minmax(0,0.8fr)",gap:4,color:T3,textAlign:"left"}}>
          <div style={{fontWeight:700,padding:"3px 4px"}}>{tx("ri.col.pattern")}</div>
          <div style={{fontWeight:700,padding:"3px 4px"}}>{tx("ri.col.count")}</div>
          <div style={{fontWeight:700,padding:"3px 4px"}}>{tx("ri.col.latest")}</div>
          <div style={{fontWeight:700,padding:"3px 4px"}}>{tx("ri.col.bias")}</div>
        </div>
        {ALL_PATTERN_NAMES.map(function(name){
          var bias = patternBias(name);
          var biasColor = bias=="Bullish" ? UP : (bias=="Bearish" ? DOWN : T2);
          return (
            <div key={name} style={{display:"grid",gridTemplateColumns:"minmax(0,1.6fr) minmax(0,0.6fr) minmax(0,0.9fr) minmax(0,0.8fr)",gap:4,borderTop:"1px solid "+BD,alignItems:"start"}}>
              <div style={{padding:"3px 4px",color:T1,wordBreak:"break-word",overflowWrap:"break-word"}}>{name=="W Pattern"||name=="M Pattern" ? displayPatternName(name) : name}</div>
              <div style={{padding:"3px 4px",color:T1,fontWeight:700}}>{patternSummary.counts[name]}</div>
              <div style={{padding:"3px 4px",color:T2,wordBreak:"break-word",overflowWrap:"break-word"}}>{patternSummary.latest[name] || "-"}</div>
              <div style={{padding:"3px 4px",color:biasColor,fontWeight:700}}>{tx("ri.bias."+bias, bias)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RangePositionDetail(props){
  var theme = props.theme, range = props.range, cpr = props.cpr;
  var T1=theme.c.text1, T2=theme.c.text2, T3=theme.c.text3, CARD=theme.c.card, BD=theme.c.border;
  var UP=theme.c.up, DOWN=theme.c.down, BLUE=theme.c.blue;
  if(!range || !cpr) return null;
  function row(label, value, color){
    return (
      <div style={{display:"flex",justifyContent:"space-between",fontSize:11,padding:"3px 0",borderBottom:"1px solid "+BD}}>
        <span style={{color:T3}}>{label}</span>
        <span style={{color:color||T1,fontWeight:700}}>{value}</span>
      </div>
    );
  }
  return (
    <div style={{background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"10px 12px"}}>
      <div style={{fontSize:10,fontWeight:800,color:T2,letterSpacing:0.4,marginBottom:6}}>{tx("ri.rp_title")}</div>
      <div style={{position:"relative",height:10,margin:"4px 0 10px"}}>
        <div style={{position:"absolute",top:4,left:0,right:0,height:2,background:BD}}></div>
        <div style={{position:"absolute",top:0,left:"calc("+range.posPct+"% - 5px)",width:10,height:10,borderRadius:"50%",background:BLUE,border:"1px solid "+CARD}}></div>
      </div>
      {row(tx("ri.zone"), tx("home.zone."+range.zone, range.zone))}
      {row(tx("ri.status"), tx("home.state."+range.state, range.state), range.state=="Breakout Watch" ? UP : (range.state=="Breakdown Watch" ? DOWN : T2))}
      {row(tx("ri.support_s1"), fmtNum(cpr.s1), UP)}
      {row(tx("ri.resistance_r1"), fmtNum(cpr.r1), DOWN)}
      {row(tx("ri.dist_high"), fmtNum(range.distToHigh)+" ("+range.distToHighPct+"%)")}
      {row(tx("ri.dist_low"), fmtNum(range.distToLow)+" ("+range.distToLowPct+"%)")}
      <div style={{display:"flex",justifyContent:"space-between",fontSize:11,padding:"3px 0"}}>
        <span title={termHelp("CPR")} style={{color:T3}}>CPR</span>
        <span style={{color:cpr.status=="Narrow CPR"?SENT_YELLOW:T2,fontWeight:700}}>{tx("ri.cpr."+cpr.status, cpr.status)} - {tx("ri.cprnote."+cpr.note, cpr.note)}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
// CandleConfirmationCard - additional confirmation layer shown below
// Support/Resistance/Range Position. Reads "pattern" exactly as produced
// by detectPattern()/candlePatterns.js for the LAST CLOSED candle of the
// currently selected single-view timeframe (patternByTf[tfKey] in the
// main component below) - this component does not detect, recompute, or
// guess a pattern of its own, and never upgrades a null/no-match result
// into a fabricated signal. dir ("bull"/"bear"/"neutral") comes straight
// from the detector's own output, same as every other pattern-color spot
// in this file (pillColor, PatternSummaryPanel's
// signalColor) - this never reclassifies bull/bear/neutral itself.
// ---------------------------------------------------------------------
function CandleConfirmationCard(props){
  var theme = props.theme, pattern = props.pattern, tfLabel = props.tfLabel;
  var CARD = theme.c.card, BD = theme.c.border, T1 = theme.c.text1, T2 = theme.c.text2, T3 = theme.c.text3;
  var dir = pattern ? pattern.dir : null;
  var dotColor = dir=="bull" ? SENT_GREEN : (dir=="bear" ? SENT_RED : T2);
  var dot = dir=="bull" ? "\ud83d\udfe2" : (dir=="bear" ? "\ud83d\udd34" : "\u26aa");
  var label = pattern ? displayPatternName(pattern.name) : tx("ri.cc_none_label");
  var statusText = pattern ? (tx("ri.cc_confirmed") + (tfLabel ? " \u2022 " + tfLabel : "")) : tx("ri.cc_waiting");
  var explanation = pattern ? tx("ri.note."+pattern.name, CANDLE_CONFIRMATION_NOTES[pattern.name] || tx("ri.cc_default")) : tx("ri.cc_no_pattern", CANDLE_CONFIRMATION_NO_PATTERN_NOTE);
  return (
    <div style={{background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"10px 12px"}}>
      <div style={{fontSize:10,fontWeight:800,color:T2,letterSpacing:0.4,marginBottom:6}}>{tx("ri.cc_title")}</div>
      <div style={{display:"flex",alignItems:"center",gap:6}}>
        <span style={{fontSize:13,lineHeight:1}}>{dot}</span>
        <span style={{fontSize:12,fontWeight:800,color:dotColor}}>{label}</span>
      </div>
      <div style={{fontSize:10,color:T3,fontWeight:700,marginTop:3}}>{statusText}</div>
      <div style={{fontSize:10,color:T1,lineHeight:1.4,marginTop:4}}>{explanation}</div>
    </div>
  );
}

function RangeHelpBox(props){
  var theme = props.theme, open = props.open, onToggle = props.onToggle;
  var T2=theme.c.text2, T3=theme.c.text3, CARD=theme.c.card, BD=theme.c.border;
  return (
    <div style={{background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"8px 10px"}}>
      <div onClick={onToggle} style={{display:"flex",justifyContent:"space-between",alignItems:"center",cursor:"pointer"}}>
        <span style={{fontSize:10,fontWeight:800,color:T2}}>{tx("ri.help_title")}</span>
        <span style={{fontSize:11,color:T3}}>{open ? "-" : "+"}</span>
      </div>
      {open ? (
        <div style={{fontSize:10,color:T2,lineHeight:1.5,marginTop:6}}>
          {tx("ri.help_body")}
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------
// SingleModeView - the entire restructured layout for layoutMode
// "single" only. One shared JSX tree, responsive purely via CSS grid
// (gridTemplateAreas switched on isMobileWidth, following the same
// theme.winW-driven responsive pattern already used elsewhere in this
// file) - no separate mobile/desktop components, no zoom/transform
// hacks. Mobile stacks everything in DOM order (header -> CMP/Range
// summary -> chart -> pattern panel -> range position detail -> help);
// desktop keeps the identical DOM order but reflows it into a 2-column
// grid via named grid-area placement.
// ---------------------------------------------------------------------
function SingleModeView(props){
  var theme = props.theme, idx = props.idx, range = props.range, cpr = props.cpr;
  var singleCandles = props.singleCandles, chartMode = props.chartMode, candleStatus = props.candleStatus, dataNote = props.dataNote;
  var patternSummary = props.patternSummary;
  var singlePattern = props.singlePattern, singleTfLabel = props.singleTfLabel;
  var isMobileWidth = props.isMobileWidth;
  var helpOpen = props.helpOpen, setHelpOpen = props.setHelpOpen;
  var CARD = theme.c.card, BD = theme.c.border, T1 = theme.c.text1, T2 = theme.c.text2, T3 = theme.c.text3;

  // "confirm" (Candle Confirmation) sits directly below "detail" (Support/
  // Resistance/Range Position) in DOM order on mobile, and in the same
  // right-hand column just under it on desktop - an additional
  // confirmation layer, not a replacement for the range classification.
  var gridStyle = isMobileWidth ? {
    display:"grid",
    gridTemplateColumns:"1fr",
    gridTemplateAreas: "\"header\" \"snapshot\" \"chart\" \"panel\" \"detail\" \"confirm\" \"help\"",
    gap:8
  } : {
    display:"grid",
    gridTemplateColumns:"minmax(0,2fr) minmax(260px,1fr)",
    gridTemplateAreas: "\"header header\" \"snapshot snapshot\" \"chart panel\" \"chart detail\" \"chart confirm\" \"chart help\"",
    gap:10,
    alignItems:"start"
  };

  var current = patternSummary.current;
  var pillColor = current ? (current.dir=="bull"?SENT_GREEN:(current.dir=="bear"?SENT_RED:T2)) : T2;

  return (
    <div style={gridStyle}>
      <div style={{gridArea:"header"}}>
        <div style={{fontSize:13,fontWeight:800,color:T1}}>Range Intelligence</div>
      </div>
      <div style={{gridArea:"snapshot"}}>
        <RangeSnapshot theme={theme} range={range} cpr={cpr}/>
      </div>
      <div style={{gridArea:"chart",display:"flex",flexDirection:"column",gap:6,minHeight:0}}>
        {/* Mobile gets its own compact, fixed-feeling chart box instead of
            the desktop "clamp(360px, 60vh, 640px)" box - on a phone that
            desktop sizing reads as 60% of the whole viewport height,
            which is what made the chart look oversized/giant and pushed
            the range-detail bar and everything below it far down the
            page. A real mobile trading app's chart pane sits in roughly
            this 220-300px band regardless of phone height. Desktop keeps
            its original sizing unchanged. */}
        <div style={{height: isMobileWidth ? "clamp(250px, calc(34vh + 30px), 330px)" : "clamp(360px, 60vh, 640px)",background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"6px 8px",boxSizing:"border-box",display:"flex",flexDirection:"column"}}>
          {candleStatus=="ok" && singleCandles.length>0 ? (
            <CandleChart theme={theme} candles={singleCandles} mode={chartMode} dayHigh={idx.high} dayLow={idx.low} cpr={cpr} ltp={idx.ltp} compact={isMobileWidth} fill={true} readout="strip"/>
          ) : (
            <CandleStatusNote theme={theme} status={candleStatus}/>
          )}
        </div>
        {range && cpr ? (
          /* flexWrap:"wrap" (was nowrap+overflowX:"auto") - on a narrow
             viewport this bar now wraps Dist R1/Dist S1/the pattern pill
             onto a second line instead of scrolling them off-screen past
             the visible 28px-tall strip, which is the "Support/Resistance
             values are cut off" symptom (the values were never gone, just
             scrolled past a fixed-height clipped strip). minHeight (not a
             hard height/maxHeight) lets the bar grow to fit 1 or 2 lines. */
          <div style={{flexShrink:0,minHeight:28,boxSizing:"border-box",background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"4px 10px",display:"flex",alignItems:"center",gap:10,rowGap:4,flexWrap:"wrap"}}>
            <div style={{flexShrink:0}}>
              <div style={{fontSize:8,color:T3,lineHeight:1}}>CMP</div>
              <div style={{fontSize:11,fontWeight:800,color:T1,lineHeight:1.1}}>{fmtNum(range.ltp)}</div>
            </div>
            <div style={{flex:"1 1 90px",minWidth:90}}>
              <div style={{position:"relative",height:8}}>
                <div style={{position:"absolute",top:3,left:0,right:0,height:2,background:BD}}></div>
                <div style={{position:"absolute",top:0,left:"calc("+range.posPct+"% - 4px)",width:8,height:8,borderRadius:"50%",background:theme.c.blue,border:"1px solid "+CARD}}></div>
              </div>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:8,color:T3,lineHeight:1}}>
                <span>L {fmtNum(range.low)}</span>
                <span>H {fmtNum(range.high)}</span>
              </div>
            </div>
            <span style={{flexShrink:0,fontSize:9,fontWeight:800,color:cpr.status=="Narrow CPR"?SENT_YELLOW:T2,background:(cpr.status=="Narrow CPR"?SENT_YELLOW:T2)+"18",borderRadius:6,padding:"2px 7px",whiteSpace:"nowrap"}}>{tx("ri.cpr."+cpr.status, cpr.status)}</span>
            <div style={{flexShrink:0,textAlign:"right"}}>
              <div style={{fontSize:8,color:T3,lineHeight:1}}>{tx("ri.dist_r1")}</div>
              <div style={{fontSize:11,fontWeight:800,color:theme.c.down,lineHeight:1.1}}>{fmtNum(Math.round((cpr.r1-idx.ltp)*100)/100)}</div>
            </div>
            <div style={{flexShrink:0,textAlign:"right"}}>
              <div style={{fontSize:8,color:T3,lineHeight:1}}>{tx("ri.dist_s1")}</div>
              <div style={{fontSize:11,fontWeight:800,color:theme.c.up,lineHeight:1.1}}>{fmtNum(Math.round((idx.ltp-cpr.s1)*100)/100)}</div>
            </div>
            <span style={{flexShrink:0,fontSize:8,fontWeight:700,color:pillColor,background:pillColor+"14",border:"1px solid "+pillColor+"40",borderRadius:5,padding:"2px 6px",whiteSpace:"nowrap"}}>
              {current ? displayPatternName(current.name) : tx("ri.no_pattern")}
            </span>
          </div>
        ) : null}
      </div>
      <div style={{gridArea:"panel"}}>
        <PatternSummaryPanel theme={theme} patternSummary={patternSummary} dataNote={dataNote}/>
      </div>
      <div style={{gridArea:"detail"}}>
        <RangePositionDetail theme={theme} range={range} cpr={cpr}/>
      </div>
      <div style={{gridArea:"confirm"}}>
        <CandleConfirmationCard theme={theme} pattern={singlePattern} tfLabel={singleTfLabel}/>
      </div>
      <div style={{gridArea:"help"}}>
        <RangeHelpBox theme={theme} open={helpOpen} onToggle={function(){ setHelpOpen(!helpOpen); }}/>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
// Main screen
// ---------------------------------------------------------------------
export default function RangeIntelligence(props){
  useLang();
  var theme = useTheme();
  var BG=theme.c.bg, CARD=theme.c.card, BD=theme.c.border;
  var T1=theme.c.text1, T2=theme.c.text2, T3=theme.c.text3;
  var UP=theme.c.up, DOWN=theme.c.down, BLUE=theme.c.blue;

  var mm = props.mm || {};
  var indices = (mm.data && mm.data.indices) || {};

  var [selected, setSelected] = useState({ key:"NIFTY", kind:"index" });
  // "single" | "split". Kept in memory only (never persisted), and any other
  // value reads as "single", so the screen can never land in a removed mode.
  var [layoutModeRaw, setLayoutMode] = useState("single");
  var layoutMode = layoutModeRaw=="split" ? "split" : "single";
  var [tfKey, setTfKey] = useState("5m");
  var [chartMode, setChartMode] = useState("Candlestick");
  var [mobileTopTf, setMobileTopTf] = useState("5m");
  var [mobileBottomTf, setMobileBottomTf] = useState("15m");
  var [nowTick, setNowTick] = useState(function(){ return getIST(); });
  // Name of the pattern whose educational popup is currently open, or null.
  // Purely a UI-display concern - carries no trading action.
  var [patternModal, setPatternModal] = useState(null);
  var [searchQuery, setSearchQuery] = useState("");
  var [searchOpen, setSearchOpen] = useState(false);
  var [infoOpen, setInfoOpen] = useState(false);
  // Collapsed-by-default "What is Range Intelligence?" toggle - single-mode
  // only, purely a UI-display concern.
  var [helpOpen, setHelpOpen] = useState(false);
  var searchRef = useRef(null);

  var isMobileWidth = (theme.winW || 430) < 768;
  // The app's fixed bottom TabBar (Home/Pulse/Scanner/Learn/More) renders on
  // top of every non-desktop screen, including this one - it is NOT excluded
  // for rangeintel. Reserve exactly its footprint (its own 56px content
  // height plus the device's own safe-area inset) at the bottom of this
  // screen's 100vh so the docked Range Summary bar/chart never sits under
  // it. Uses a slightly wider breakpoint than the mobile split-view stack
  // above since the app's own isDesktop check also treats "md" (tablet)
  // widths as non-desktop.
  var reserveBottomNav = (theme.winW || 430) < 1024;
  var isIndex = selected.kind=="index";

  useEffect(function(){
    var t = setInterval(function(){ setNowTick(getIST()); }, 1000);
    return function(){ clearInterval(t); };
  }, []);

  // Real candles for exactly the timeframes on screen (plus 1D for a stock,
  // whose latest daily candle backs up a quote without day high/low).
  var neededTfs = layoutMode=="split"
    ? (isMobileWidth ? [mobileTopTf, mobileBottomTf] : SPLIT_TF_KEYS.slice())
    : [tfKey];
  if(!isIndex && neededTfs.indexOf("1D")<0) neededTfs.push("1D");
  var candleSets = useRangeCandles(selected.key, neededTfs);

  var equityQ = useQuotes(!isIndex ? [selected.key] : []);
  var equityQuote = !isIndex ? equityQ.quotes[selected.key] : null;
  var equityDaily = !isIndex && candleSets["1D"] ? candleSets["1D"].candles : null;
  var equityIdx = useMemo(function(){
    return isIndex ? null : equitySession(equityQuote, equityDaily);
    // eslint-disable-next-line
  }, [isIndex, equityQuote, equityDaily]);
  var idx = isIndex ? indices[selected.key] : equityIdx;
  var hasSession = !!(idx && idx.ltp!=null);
  var session = sessionInfo(nowTick);
  var range = computeRange(idx);
  var cpr = computeCPR(idx);
  var instLabel = isIndex ? (INSTRUMENTS.filter(function(i){ return i.key==selected.key; })[0]||{}).label : selected.key;

  var stockSearch = useStockSearch(searchQuery, 12);
  var searchResults = toSearchItems(searchQuery, stockSearch.hits, 8);
  function pickSymbol(item){
    setSelected({ key:item.key, kind:item.kind });
    setSearchQuery("");
    setSearchOpen(false);
  }

  // Seconds until the current candle of a timeframe closes (09:15 IST
  // anchored, the same buckets the candle API uses).
  function countdownFor(tfObj){
    if(!session.isOpen) return null;
    var bi = Math.floor(session.elapsedMin / tfObj.minutes);
    var nextCloseMin = (bi+1) * tfObj.minutes;
    return Math.max(0, Math.round((nextCloseMin - session.elapsedMin) * 60));
  }

  function candlesFor(k){
    var set = candleSets[k];
    return set && set.state=="ok" ? set.candles : NO_CANDLES;
  }
  function statusFor(k){
    var set = candleSets[k];
    return set ? set.state : "loading";
  }

  // Pattern of the last CLOSED candle per timeframe: while the market is
  // open the newest candle is still forming, so it is left out.
  var patternByTf = useMemo(function(){
    var out = {};
    neededTfs.forEach(function(k){
      var arr = candlesFor(k);
      var closed = session.isOpen && arr.length>1 ? arr.slice(0,-1) : arr;
      out[k] = detectPattern(closed);
    });
    return out;
    // eslint-disable-next-line
  }, [candleSets, session.isOpen]);

  var singleTf = tfByKey(tfKey);
  var singleCandles = candlesFor(tfKey);
  var singleStatus = statusFor(tfKey);
  var singlePattern = patternByTf[tfKey];
  // Single source of truth for everything pattern-related in the single-
  // mode UI (Pattern Summary Panel, counts table, W/M status row) - built
  // directly on summarizePatterns(singleCandles) from candlePatterns.js,
  // nothing here recomputes a pattern independently.
  var patternSummary = useMemo(function(){ return summarizePatterns(singleCandles); }, [singleCandles]);

  function sourceName(k){
    var set = candleSets[k];
    if(!set || !set.source) return null;
    return set.source=="dhan" ? "Dhan" : (set.source=="yahoo" ? "Yahoo backup feed" : set.source);
  }
  var singleSource = sourceName(tfKey);
  var dataNote = singleCandles.length
    ? ("Counts over the " + singleCandles.length + " real " + singleTf.label + " candles loaded" + (singleSource ? " (" + singleSource + ")." : "."))
    : "";

  // Info-tooltip text - one shared description of where the numbers come
  // from, shown via a tiny (i) toggle in the ribbon.
  var quoteSource = isIndex ? "the live index feed" : "the shared quote feed";
  var infoText = layoutMode=="split"
    ? ("Real " + (isMobileWidth ? (mobileTopTf + " / " + mobileBottomTf) : "5m / 10m / 15m / 75m") + " candles for " + instLabel + " from Dhan (Yahoo as the server backup), refreshed every 20 s while NSE is open. CMP, day high/low and CPR come from " + quoteSource + ".")
    : singleTf.kind=="daily"
      ? ("Real daily OHLC candles for " + instLabel + (singleSource ? " from " + singleSource : "") + ". CMP, day high/low and CPR come from " + quoteSource + ".")
      : ("Real " + singleTf.label + " candles for " + instLabel + (singleSource ? " from " + singleSource : "") + ", refreshed every 20 s while NSE is open. CMP, day high/low and CPR come from " + quoteSource + ".");

  return (
    <div style={{background:BG,height: reserveBottomNav ? "calc(100vh - 56px)" : "100vh",maxHeight: reserveBottomNav ? "calc(100vh - 56px)" : "100vh",overflow: layoutMode=="single" ? "auto" : "hidden",fontFamily:"Inter,Arial,sans-serif",display:"flex",flexDirection:"column",boxSizing:"border-box",padding:0,paddingBottom: reserveBottomNav ? "env(safe-area-inset-bottom)" : 0}}>

      {/* ================= TOP RIBBON (~38px max, hard-capped): a single
          TradingView-style row (instrument/timeframe/mode/status/info), so
          the chart gets all the vertical space below it. The old second
          ribbon row (AI Signal banner) was folded into the docked Range
          Summary bar below the chart, matching the chart-first hierarchy:
          Instrument -> Timeframe -> Chart -> CMP -> High/Low ->
          Support/Resistance -> Pattern. ============ */}
      <div style={{flexShrink:0,maxHeight:38,overflow:"hidden",boxSizing:"border-box",display:"flex",flexDirection:"column"}}>

      {/* ---- RIBBON LINE 1: back, search, quick pills, mode/timeframe,
          chart-mode, market status, home - one TradingView-style row
          instead of the old 3 stacked bars. ---- */}
      <div style={{flexShrink:0,background:CARD,borderBottom:"1px solid "+BD,display:"flex",alignItems:"center",gap:6,padding:"4px 8px",overflowX:"auto",whiteSpace:"nowrap"}}>
        <button onClick={function(){ props.setTab && props.setTab("home"); }} style={{flexShrink:0,background:"rgba(120,120,120,0.12)",border:"none",borderRadius:6,width:26,height:26,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",fontSize:13,color:T1}}>&#8592;</button>

        <div ref={searchRef} style={{position:"relative",flexShrink:0,width:150}}>
          <input
            value={searchQuery}
            onChange={function(e){ setSearchQuery(e.target.value); setSearchOpen(true); }}
            onFocus={function(){ setSearchOpen(true); }}
            onBlur={function(){ setTimeout(function(){ setSearchOpen(false); }, 150); }}
            placeholder={instLabel}
            style={{width:"100%",boxSizing:"border-box",background:theme.c.card2,border:"1px solid "+BD,borderRadius:6,padding:"4px 8px",fontSize:11,color:T1,fontFamily:"inherit"}}
          />
          {searchOpen && searchQuery.trim() ? (
            <div style={{position:"absolute",top:26,left:0,width:240,background:CARD,border:"1px solid "+BD,borderRadius:8,boxShadow:"0 8px 24px rgba(0,0,0,0.3)",zIndex:60,maxHeight:220,overflowY:"auto"}}>
              {searchResults.length ? searchResults.map(function(item){
                return (
                  <div key={item.kind+item.key} onMouseDown={function(){ pickSymbol(item); }} style={{padding:"7px 9px",cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center",borderBottom:"1px solid "+BD,whiteSpace:"normal"}}>
                    <div>
                      <span style={{fontSize:11,fontWeight:700,color:T1}}>{item.label}</span>
                      <span style={{fontSize:9,color:T3,marginLeft:5}}>{item.sub}</span>
                    </div>
                    <span style={{fontSize:8,fontWeight:800,color: item.kind=="index" ? UP : theme.c.gold,background:(item.kind=="index"?UP:theme.c.gold)+"18",borderRadius:4,padding:"1px 5px"}}>{item.kind=="index" ? tx("ri.live") : "NSE"}</span>
                  </div>
                );
              }) : (
                <div style={{padding:"9px",fontSize:10,color:T3,textAlign:"center"}}>{!stockSearch.ready && !stockSearch.failed ? "Loading NSE stock list..." : (stockSearch.failed ? "Stock list unavailable right now." : "No symbol matches \"" + searchQuery + "\".")}</div>
              )}
            </div>
          ) : null}
        </div>

        <div style={{display:"flex",gap:3,flexShrink:0}}>
          {QUICK_PICKS.slice(0,4).map(function(p){
            var active = selected.key==p.key && selected.kind==p.kind;
            return (
              <button key={p.kind+p.key} onClick={function(){ setSelected({ key:p.key, kind:p.kind }); }} style={{flexShrink:0,background:active?BLUE:"transparent",border:"1px solid "+(active?BLUE:BD),color:active?"#fff":T2,fontSize:9,fontWeight:700,borderRadius:5,padding:"4px 7px",cursor:"pointer"}}>{p.label}</button>
            );
          })}
          <button onClick={function(){ setSearchOpen(true); try{ searchRef.current && searchRef.current.querySelector("input").focus(); }catch(e){} }} style={{flexShrink:0,background:"transparent",border:"1px dashed "+BD,color:T3,fontSize:9,fontWeight:700,borderRadius:5,padding:"4px 7px",cursor:"pointer"}}>{tx("ri.more_btn")}</button>
        </div>

        <div style={{width:1,alignSelf:"stretch",background:BD,flexShrink:0}}/>

        {hasSession ? (
          <div style={{display:"flex",gap:3,flexShrink:0}}>
            <button onClick={function(){ setLayoutMode("single"); }} style={{background:layoutMode=="single"?BLUE:theme.c.card2,color:layoutMode=="single"?"#fff":T2,border:"1px solid "+(layoutMode=="single"?BLUE:BD),borderRadius:5,padding:"4px 8px",fontSize:9,fontWeight:800,cursor:"pointer"}}>{tx("ri.single")}</button>
            <button onClick={function(){ setLayoutMode("split"); }} style={{background:layoutMode=="split"?BLUE:theme.c.card2,color:layoutMode=="split"?"#fff":T2,border:"1px solid "+(layoutMode=="split"?BLUE:BD),borderRadius:5,padding:"4px 8px",fontSize:9,fontWeight:800,cursor:"pointer"}}>Multi-TF</button>
          </div>
        ) : null}

        {hasSession && layoutMode=="single" ? (
          <div style={{display:"flex",gap:3,flexShrink:0}}>
            {SINGLE_TF_KEYS.map(function(k){
              var t = tfByKey(k);
              var active = k==tfKey;
              return (
                <button key={k} onClick={function(){ setTfKey(k); }} style={{background:active?BLUE:"transparent",border:"1px solid "+(active?BLUE:BD),color:active?"#fff":T2,fontSize:9,fontWeight:700,borderRadius:5,padding:"4px 7px",cursor:"pointer"}}>{t.label}</button>
              );
            })}
          </div>
        ) : null}
        {hasSession && layoutMode=="split" && !isMobileWidth ? (
          <div style={{fontSize:9,color:T3,flexShrink:0}}>5m&middot;10m&middot;15m&middot;75m</div>
        ) : null}

        {hasSession && layoutMode=="single" ? (
          <div style={{display:"flex",gap:3,flexShrink:0}}>
            {CHART_MODES.map(function(m){
              var active = m==chartMode;
              return (
                <button key={m} onClick={function(){ setChartMode(m); }} style={{background:active?theme.c.card2:"transparent",border:"1px solid "+(active?BLUE:BD),color:active?BLUE:T3,fontSize:9,fontWeight:700,borderRadius:5,padding:"4px 6px",cursor:"pointer"}}>{m.slice(0,4)}</button>
              );
            })}
          </div>
        ) : null}

        <div style={{flex:1}}/>

        <span style={{flexShrink:0,fontSize:9,fontWeight:800,color: isIndex ? (session.isOpen?UP:T3) : T3,display:"flex",alignItems:"center",gap:4}}>
          <span style={{width:6,height:6,borderRadius:"50%",background: isIndex ? (session.isOpen?UP:T3) : T3}}/>
          {isIndex ? (session.isOpen?tx("ri.live"):tx("ri.closed")) : badgeText(equityQuote)}
        </span>

        <div style={{position:"relative",flexShrink:0}}>
          <button onClick={function(){ setInfoOpen(!infoOpen); }} style={{flexShrink:0,background:"transparent",border:"1px solid "+BD,color:T3,fontSize:9,fontWeight:800,borderRadius:5,padding:"2px 7px",cursor:"pointer"}}>&#9432; {tx("ri.info_btn")}</button>
          {infoOpen ? (
            <div style={{position:"absolute",top:28,right:0,width:260,background:CARD,border:"1px solid "+BD,borderRadius:8,boxShadow:"0 8px 24px rgba(0,0,0,0.3)",zIndex:60,padding:"8px 10px",fontSize:10,color:T1,lineHeight:1.5}}>
              {infoText}
            </div>
          ) : null}
        </div>

        <button onClick={function(){ props.setTab && props.setTab("home"); }} style={{flexShrink:0,background:"rgba(120,120,120,0.12)",border:"none",borderRadius:6,width:26,height:26,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",fontSize:12,color:T1}} title={tx("nav.home")}>&#8962;</button>
      </div>
      </div>

      {/* ================= CONTENT: fills all remaining viewport height
          (the elastic flex area between the capped top ribbon and the
          fixed-height docked bottom bar). ==== */}
      <div style={{flex:"1 1 0",minHeight:0,display:"flex",flexDirection:"column",padding: hasSession ? (layoutMode=="split" ? "4px 8px" : "6px 10px") : "10px 12px",boxSizing:"border-box",overflow: layoutMode=="single" ? "visible" : (hasSession ? "hidden" : "auto")}}>
        {!hasSession ? (
          <div style={{background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"20px 12px",textAlign:"center",color:T2,fontSize:12}}>
            {!isIndex && (statusFor("1D")=="loading" || !equityQuote) ? ("Loading " + instLabel + "...") : tx("ri.no_verified",{inst:instLabel})}
          </div>
        ) : layoutMode=="single" ? (
          <SingleModeView theme={theme} idx={idx} range={range} cpr={cpr} singleCandles={singleCandles} candleStatus={singleStatus} dataNote={dataNote} chartMode={chartMode} patternSummary={patternSummary} singlePattern={singlePattern} singleTfLabel={singleTf.label} isMobileWidth={isMobileWidth} helpOpen={helpOpen} setHelpOpen={setHelpOpen}/>
        ) : (
          <div style={{flex:"1 1 0",minHeight:0,overflow:"hidden",display:"flex",flexDirection:"column"}}>

            {/* Chart region - takes ALL remaining height. */}
            <div style={{flex:"1 1 0",minHeight:0,overflow:"hidden",marginBottom:4}}>
              {layoutMode=="split" ? (
                isMobileWidth ? (
                  /* B. Mobile: Angel One stacked 2-split view - each pane
                      gets an equal share of all remaining height. */
                  <div style={{height:"100%",minHeight:0,overflow:"hidden",display:"flex",flexDirection:"column",gap:4}}>
                    <div style={{flex:"1 1 0",minHeight:0,display:"flex",flexDirection:"column"}}>
                      <ChartPane theme={theme} tf={tfByKey(mobileTopTf)} candles={candlesFor(mobileTopTf)} status={statusFor(mobileTopTf)} pattern={patternByTf[mobileTopTf]} idx={idx} cpr={cpr} countdownSec={countdownFor(tfByKey(mobileTopTf))} marketOpen={session.isOpen} compact={true} onPickTf={setMobileTopTf} onPatternClick={setPatternModal}/>
                    </div>
                    <div style={{flex:"1 1 0",minHeight:0,display:"flex",flexDirection:"column"}}>
                      <ChartPane theme={theme} tf={tfByKey(mobileBottomTf)} candles={candlesFor(mobileBottomTf)} status={statusFor(mobileBottomTf)} pattern={patternByTf[mobileBottomTf]} idx={idx} cpr={cpr} countdownSec={countdownFor(tfByKey(mobileBottomTf))} marketOpen={session.isOpen} compact={true} onPickTf={setMobileBottomTf} onPatternClick={setPatternModal}/>
                    </div>
                  </div>
                ) : (
                  /* A. Desktop/laptop: fixed 2x2 matrix filling all
                      remaining viewport height - no fixed pixel guess, the
                      grid itself is the full-height flex child, so all 4
                      panes are always fully visible with zero page scroll. */
                  <div style={{height:"100%",display:"grid",gridTemplateColumns:"1fr 1fr",gridTemplateRows:"1fr 1fr",gap:4,minHeight:0,overflow:"hidden"}}>
                    {SPLIT_TF_KEYS.map(function(k){
                      var tfObj = tfByKey(k);
                      return (
                        <ChartPane key={k} theme={theme} tf={tfObj} candles={candlesFor(k)} status={statusFor(k)} pattern={patternByTf[k]} idx={idx} cpr={cpr} countdownSec={countdownFor(tfObj)} marketOpen={session.isOpen} compact={true} onPatternClick={setPatternModal}/>
                      );
                    })}
                  </div>
                )
              ) : null}
            </div>

            {/* Docked compact Range-Bound analytics bar under the Multi-TF
                panes - fixed height, real session data. */}
            {range && cpr ? (
              <div style={{flexShrink:0,height:28,maxHeight:28,boxSizing:"border-box",background:CARD,border:"1px solid "+BD,borderRadius:8,padding:"4px 10px",display:"flex",alignItems:"center",gap:14,flexWrap:"nowrap",overflowX:"auto",overflowY:"hidden"}}>
                <div style={{flexShrink:0}}>
                  <div style={{fontSize:8,color:T3,lineHeight:1}}>CMP</div>
                  <div style={{fontSize:11,fontWeight:800,color:T1,lineHeight:1.1}}>{fmtNum(range.ltp)}</div>
                </div>
                <div style={{flex:1,minWidth:90}}>
                  <div style={{position:"relative",height:8}}>
                    <div style={{position:"absolute",top:3,left:0,right:0,height:2,background:BD}}></div>
                    <div style={{position:"absolute",top:0,left:"calc("+range.posPct+"% - 4px)",width:8,height:8,borderRadius:"50%",background:BLUE,border:"1px solid "+CARD}}></div>
                  </div>
                  <div style={{display:"flex",justifyContent:"space-between",fontSize:8,color:T3,lineHeight:1}}>
                    <span>L {fmtNum(range.low)}</span>
                    <span>H {fmtNum(range.high)}</span>
                  </div>
                </div>
                <span style={{flexShrink:0,fontSize:9,fontWeight:800,color:cpr.status=="Narrow CPR"?SENT_YELLOW:T2,background:(cpr.status=="Narrow CPR"?SENT_YELLOW:T2)+"18",borderRadius:6,padding:"2px 7px",whiteSpace:"nowrap"}}>{tx("ri.cpr."+cpr.status, cpr.status)}</span>
                <div style={{flexShrink:0,textAlign:"right"}}>
                  <div style={{fontSize:8,color:T3,lineHeight:1}}>{tx("ri.dist_r1")}</div>
                  <div style={{fontSize:11,fontWeight:800,color:DOWN,lineHeight:1.1}}>{fmtNum(Math.round((cpr.r1-idx.ltp)*100)/100)}</div>
                </div>
                <div style={{flexShrink:0,textAlign:"right"}}>
                  <div style={{fontSize:8,color:T3,lineHeight:1}}>{tx("ri.dist_s1")}</div>
                  <div style={{fontSize:11,fontWeight:800,color:UP,lineHeight:1.1}}>{fmtNum(Math.round((idx.ltp-cpr.s1)*100)/100)}</div>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>

      <PatternInfoModal name={patternModal} onClose={function(){ setPatternModal(null); }}/>
    </div>
  );
}
