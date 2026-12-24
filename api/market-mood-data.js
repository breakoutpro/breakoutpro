// BreakoutPro - api/market-mood-data.js
// Server-side market data aggregator for the AI Market Mood engine.
// Adds freshness classification, 3-day context, global markets, sector
// performance and VIX history. NEVER falls back to hardcoded market values.
// Rules: no backtick, no ===, ASCII.

import { classifyQuote } from "../src/market/marketData.js";
import { indexFromCandles } from "./_lib/indexFallback.js";
import * as angel from "./_lib/providers/angelone.js";
import { CORE_INDEX_KEYS, indexFromAngel, indexFromYahoo, pickIndex, withDeadline } from "./_lib/moodIndices.js";

// In-memory cache (per warm serverless instance only - best effort, not
// guaranteed across invocations). Different TTLs per data type: core
// Indian indices refresh fast (matches the 10s client poll), global/sector
// quotes are moderate (they do not need per-10s freshness), history/VIX
// history are long (daily-candle data, rarely changes intra-session).
var CACHE = { angel:null, angelAt:0, quotes:null, quotesAt:0, global:null, globalAt:0, sectors:null, sectorsAt:0, hist:{}, histAt:{}, crumb:null, cookie:null, crumbAt:0 };
var QUOTE_TTL = 10 * 1000;
var MODERATE_TTL = 60 * 1000;
var HIST_TTL = 10 * 60 * 1000;
var UPSTREAM_TIMEOUT = 5000;
// Dec 22: Angel One gets at most this long before the answer goes out without it.
var ANGEL_WAIT_MS = 4000;
var CRUMB_TTL = 60 * 60 * 1000; // crumb/cookie stay valid well beyond an hour; refetched hourly to be safe

// Yahoo's v7 quote endpoint rejects bare unauthenticated requests with a
// 401 in current conditions - a session cookie plus a matching "crumb"
// token is required. This fetches both once and caches them; every quote
// request below reuses the cached pair instead of re-authenticating.
function getCrumb(){
  var now = Date.now();
  if(CACHE.crumb && CACHE.cookie && (now - CACHE.crumbAt) < CRUMB_TTL){
    return Promise.resolve({ crumb:CACHE.crumb, cookie:CACHE.cookie });
  }
  // Dec 22: both crumb calls have a deadline. Before, a hung fc.yahoo.com
  // call had none and held the whole answer past the app's 10 s limit.
  return timedFetch("https://fc.yahoo.com", { headers:{ "User-Agent":"Mozilla/5.0" } })
    .then(function(r){
      var setCookie = r.headers.get("set-cookie") || "";
      var cookie = setCookie.split(";")[0] || "";
      return timedFetch("https://query1.finance.yahoo.com/v1/test/getcrumb", {
        headers:{ "User-Agent":"Mozilla/5.0", "Cookie":cookie }
      }).then(function(cr){ return cr.text(); }).then(function(crumbText){
        if(crumbText && crumbText.indexOf("<")==-1){
          CACHE.crumb = crumbText.trim(); CACHE.cookie = cookie; CACHE.crumbAt = now;
          return { crumb:CACHE.crumb, cookie:CACHE.cookie };
        }
        return { crumb:null, cookie:null };
      });
    })
    .catch(function(){ return { crumb:null, cookie:null }; });
}

// Plain fetch with a hard deadline (rejects on timeout).
function timedFetch(url, opts){
  var ctrl = null, timer = null;
  try{ ctrl = new AbortController(); }catch(e){ ctrl = null; }
  var o = Object.assign({}, opts || {});
  if(ctrl){ o.signal = ctrl.signal; timer = setTimeout(function(){ try{ ctrl.abort(); }catch(e){} }, UPSTREAM_TIMEOUT); }
  return fetch(url, o).then(function(r){ if(timer) clearTimeout(timer); return r; }, function(err){ if(timer) clearTimeout(timer); throw err; });
}

// Core index quotes from Angel One (real-time broker feed), cached per warm
// instance like the Yahoo quotes. Resolves {} when Angel One is not set up,
// fails or takes longer than ANGEL_WAIT_MS - Yahoo then fills in.
function angelIndexQuotes(now){
  if(!angel.isConfigured()) return Promise.resolve({});
  if(CACHE.angel && (now - CACHE.angelAt) < QUOTE_TTL) return Promise.resolve(CACHE.angel);
  var items = CORE_INDEX_KEYS.map(function(k){ var t = angel.INDEX_TOKENS[k]; return { sym:k, exch:t.exch, token:t.token }; });
  var job = angel.getQuotesRaw(items).then(function(r){
    var raw = r && r.ok && r.raw ? r.raw : {};
    if(Object.keys(raw).length){ CACHE.angel = raw; CACHE.angelAt = now; }
    return raw;
  });
  return withDeadline(job, ANGEL_WAIT_MS, {});
}

// fetch wrapped with a hard timeout so one slow provider never blocks the
// whole response. Resolves to null on timeout/abort/error instead of hanging.
function fetchWithTimeout(url, cookie){
  var ctrl = null, timer = null;
  try{ ctrl = new AbortController(); }catch(e){ ctrl = null; }
  var headers = { "User-Agent":"Mozilla/5.0" };
  if(cookie) headers["Cookie"] = cookie;
  var opts = { headers:headers };
  if(ctrl) opts.signal = ctrl.signal;
  if(ctrl){ timer = setTimeout(function(){ try{ ctrl.abort(); }catch(e){} }, UPSTREAM_TIMEOUT); }
  return fetch(url, opts)
    .then(function(r){ return r.json(); })   // the deadline also covers reading the body
    .then(function(j){ if(timer) clearTimeout(timer); return j; })
    .catch(function(){ if(timer) clearTimeout(timer); return null; });
}

// India market hours (IST = UTC+5:30). Returns session status.
function marketSession(){
  var now = new Date();
  var utcMin = now.getUTCHours()*60 + now.getUTCMinutes();
  var istMin = (utcMin + 330) % 1440;
  var dayShift = (utcMin + 330) >= 1440 ? 1 : 0;
  var dow = (now.getUTCDay() + dayShift) % 7; // 0 Sun .. 6 Sat, IST-adjusted
  if(dow==0 || dow==6) return "WEEKEND";
  if(istMin >= 9*60+15 && istMin < 15*60+30) return "OPEN";
  if(istMin >= 9*60 && istMin < 9*60+15) return "PRE_OPEN";
  if(istMin >= 15*60+30 && istMin < 16*60) return "POST_CLOSE";
  return "CLOSED";
}

// Classify freshness for CORE Indian indices - session-aware (a previous
// close during Indian market-closed hours is honestly DELAYED, not STALE).
function classify(sourceTs, session){
  var now = Date.now();
  var freshnessSeconds = sourceTs ? Math.round((now - sourceTs)/1000) : null;
  var status;
  if(session=="WEEKEND" || session=="CLOSED" || session=="POST_CLOSE"){
    status = "DELAYED";
  } else if(freshnessSeconds==null){
    status = "UNAVAILABLE";
  } else if(freshnessSeconds <= 90){
    status = "LIVE";
  } else if(freshnessSeconds <= 900){
    status = "DELAYED";
  } else {
    status = "STALE";
  }
  return { sourceTimestamp:sourceTs||null, fetchedAt:now, freshnessSeconds:freshnessSeconds, status:status };
}

// Core indices: the shared rule from src/market/marketData.js. LIVE needs the provider to report
// exchangeDataDelayedBy == 0; a reported delay is DELAYED; an unreported delay can never be LIVE.
function classifyIndexQuote(q, sourceTs, session){
  var legacy = classify(sourceTs, session);
  var fr = classifyQuote({ asOf:sourceTs, now:legacy.fetchedAt, delayedBySec:(q && typeof q.exchangeDataDelayedBy == "number") ? q.exchangeDataDelayedBy : null, session:session });
  legacy.status = fr.status;
  legacy.delayedBySec = fr.delayedBySec;
  legacy.delayKnown = fr.delayKnown;
  legacy.statusReason = fr.reason;
  return legacy;
}

// Classify freshness for GLOBAL/SECTOR quotes - time-based only. No
// per-market session engine is built here (out of scope for this step), so
// thresholds are widened to avoid mislabeling a legitimate last-close price
// (e.g. Dow Jones overnight while NSE is open) as STALE. Anything older
// than 6 hours is genuinely old and honestly marked STALE.
function classifyGeneric(sourceTs){
  if(sourceTs==null) return "UNAVAILABLE";
  var ageSec = Math.round((Date.now() - sourceTs)/1000);
  if(ageSec <= 900) return "LIVE";
  if(ageSec <= 21600) return "DELAYED";
  return "STALE";
}

// Single batched Yahoo quote request for any list of raw ticker symbols.
// Returns a map keyed by the RAW (unencoded) symbol string. Never throws -
// resolves to {} on any failure so partial success stays possible.
function fetchQuoteBatch(symbols){
  if(!symbols || !symbols.length) return Promise.resolve({});
  var joined = symbols.map(function(s){ return encodeURIComponent(s); }).join(",");
  return getCrumb().then(function(auth){
    var url = "https://query1.finance.yahoo.com/v7/finance/quote?symbols=" + joined;
    if(auth.crumb) url += "&crumb=" + encodeURIComponent(auth.crumb);
    return fetchWithTimeout(url, auth.cookie).then(function(j){
      var rows = (j && j.quoteResponse && j.quoteResponse.result) || [];
      var map = {};
      for(var i=0;i<rows.length;i++){
        if(rows[i] && rows[i].symbol) map[rows[i].symbol] = rows[i];
      }
      return map;
    });
  });
}

// Fetch daily history (closes/highs/lows) for one symbol via Yahoo chart.
function dailyHistory(symbolEnc){
  return getCrumb().then(function(auth){
    var url = "https://query1.finance.yahoo.com/v8/finance/chart/" + symbolEnc + "?range=3mo&interval=1d"; // ~60 sessions: 9/21 EMA needs more than the old 10d window
    if(auth.crumb) url += "&crumb=" + encodeURIComponent(auth.crumb);
    return fetchWithTimeout(url, auth.cookie).then(function(j){
    var res = j && j.chart && j.chart.result && j.chart.result[0];
    if(!res) return null;
    var q = res.indicators && res.indicators.quote && res.indicators.quote[0];
    var closes = (q && q.close) || [];
    var highs = (q && q.high) || [];
    var lows = (q && q.low) || [];
    var stamps = res.timestamp || [];
    var out = [];
    for(var i=0;i<closes.length;i++){
      if(closes[i]!=null) out.push({ c:closes[i], h:highs[i], l:lows[i], t:(stamps[i]!=null ? stamps[i]*1000 : null) });
    }
    return out.length ? out : null;
    });
  });
}

var IDX = { NIFTY:"^NSEI", SENSEX:"^BSESN", BANKNIFTY:"^NSEBANK", FINNIFTY:"NIFTY_FIN_SERVICE.NS", VIX:"^INDIAVIX" };
var IDX_ENC = { NIFTY:"%5ENSEI", SENSEX:"%5EBSESN", BANKNIFTY:"%5ENSEBANK", FINNIFTY:"NIFTY_FIN_SERVICE.NS", VIX:"%5EINDIAVIX" }; // for chart endpoint

// Dec 19 (his ask): when the live quote for an index does not come back
// (weekend, holiday, after hours or a Yahoo quote hiccup) the index is
// filled from the LAST COMPLETED NSE SESSION instead of showing "--":
// close, previous close and % change from the real daily candles (same
// Yahoo chart data the sparklines use). Never a made-up number: no candles
// -> the index stays unavailable. LAST_GOOD keeps the last real quote of
// each index on a warm server instance as a second fallback.
var LAST_GOOD = {};

// Global indices relevant as overnight/global-cue reference. No GIFT Nifty
// symbol here - there is no verified, reliable public Yahoo ticker for it.
var GLOBAL_SYMS = {
  "Dow Jones":"^DJI", "Nasdaq":"^IXIC", "Nikkei 225":"^N225",
  "Hang Seng":"^HSI", "Crude Oil (WTI)":"CL=F", "Dollar Index":"DX-Y.NYB"
};
// Secondary macro context for the Early Direction panel. Fetched inside the
// SAME batched quote request as GLOBAL_SYMS (no extra upstream call) and kept
// out of the Global Markets grid so that card is unchanged.
// Dec 24 (his ask): USD/INR for the 6th Top Securities card on laptop / desktop (Yahoo INR=X).
var MACRO_SYMS = { natGas:"NG=F", usdinr:"INR=X" };

// NSE sector indices. Distinct from core indices (no Bank Nifty duplicate -
// that already lives in the core group as an owned index, not a sector).
var SECTOR_SYMS = {
  "IT":"^CNXIT", "Auto":"^CNXAUTO", "Pharma":"^CNXPHARMA",
  "FMCG":"^CNXFMCG", "Metal":"^CNXMETAL", "Realty":"^CNXREALTY"
};

// Build a generic {status, items[]} group from a symbol map + quote map.
// Honest partial success: PARTIAL if some symbols resolved and some did
// not, UNAVAILABLE if none did, otherwise the worst freshness among items.
var SEVERITY = { LIVE:0, DELAYED:1, STALE:2 };
function buildGroup(symMap, quoteMap){
  var items = [], have = 0, total = 0, worst = "LIVE";
  for(var name in symMap){
    if(!symMap.hasOwnProperty(name)) continue;
    total++;
    var raw = quoteMap[symMap[name]];
    if(raw && raw.regularMarketPrice!=null){
      have++;
      var ts = raw.regularMarketTime ? raw.regularMarketTime*1000 : null;
      var fresh = classifyGeneric(ts);
      if(SEVERITY[fresh] > SEVERITY[worst]) worst = fresh;
      var chg = raw.regularMarketChangePercent!=null ? Math.round(raw.regularMarketChangePercent*100)/100 : null;
      var chgAbs = raw.regularMarketChange!=null ? Math.round(raw.regularMarketChange*100)/100 : null;
      items.push({ name:name, ltp:Math.round(raw.regularMarketPrice*100)/100, chg:chgAbs, chgPct:chg, up: chg!=null ? chg>=0 : null, freshness:fresh, ts:ts });
    }
  }
  var status;
  if(have==0) status = "UNAVAILABLE";
  else if(have<total) status = "PARTIAL";
  else status = worst;
  return { status:status, items:items };
}

export default async function handler(req, res){
  var session = marketSession();
  var now = Date.now();
  var closedSession = session == "WEEKEND" || session == "CLOSED" || session == "POST_CLOSE";

  // Daily candles for every core index, fetched together with the quotes
  // (in parallel, not one after another) so a cold start answers faster and
  // the last-session fallback below always has its candles ready.
  var HIST_KEYS = ["NIFTY", "BANKNIFTY", "SENSEX", "VIX", "FINNIFTY"];
  var histJobs = HIST_KEYS.map(function(hk){
    if(CACHE.hist[hk] && (now - (CACHE.histAt[hk]||0)) <= HIST_TTL) return Promise.resolve();
    return dailyHistory(IDX_ENC[hk]).then(function(h){
      if(h){ CACHE.hist[hk] = h; CACHE.histAt[hk] = now; }
    }).catch(function(){});
  });

  // Dec 22: global markets, sectors and crude history start now, together with
  // the index quotes, instead of one after another at the end. Each one has
  // its own deadline, so the answer reaches the app well inside its limit.
  var globalJob = Promise.resolve();
  if(!CACHE.global || (now - CACHE.globalAt) >= MODERATE_TTL){
    var gsyms = []; for(var gk in GLOBAL_SYMS){ if(GLOBAL_SYMS.hasOwnProperty(gk)) gsyms.push(GLOBAL_SYMS[gk]); }
    for(var mk in MACRO_SYMS){ if(MACRO_SYMS.hasOwnProperty(mk)) gsyms.push(MACRO_SYMS[mk]); }
    globalJob = fetchQuoteBatch(gsyms).then(function(m){ CACHE.global = m; CACHE.globalAt = now; }).catch(function(){});
  }
  var sectorsJob = Promise.resolve();
  if(!CACHE.sectors || (now - CACHE.sectorsAt) >= MODERATE_TTL){
    var ssyms = []; for(var sk in SECTOR_SYMS){ if(SECTOR_SYMS.hasOwnProperty(sk)) ssyms.push(SECTOR_SYMS[sk]); }
    sectorsJob = fetchQuoteBatch(ssyms).then(function(m){ CACHE.sectors = m; CACHE.sectorsAt = now; }).catch(function(){});
  }
  var crudeJob = Promise.resolve();
  if(!CACHE.hist.CRUDE || (now - (CACHE.histAt.CRUDE||0)) > HIST_TTL){
    crudeJob = dailyHistory("CL%3DF").then(function(h){ CACHE.hist.CRUDE = h; CACHE.histAt.CRUDE = now; }).catch(function(){});
  }

  // --- CORE Indian indices: batched single request, cached raw for QUOTE_TTL,
  // freshness always recomputed fresh at request time (never frozen stale). ---
  var indices = {};
  try{
    // Dec 22: Angel One (real time) and Yahoo are asked together; the newest
    // price per index wins. Daily candles are fetched in the same round.
    var yahooJob = (!CACHE.quotes || (now - CACHE.quotesAt) >= QUOTE_TTL)
      ? fetchQuoteBatch([IDX.NIFTY, IDX.SENSEX, IDX.BANKNIFTY, IDX.FINNIFTY, IDX.VIX]).then(function(m){ CACHE.quotes = m; CACHE.quotesAt = now; return m; })
      : Promise.resolve(CACHE.quotes);
    var got = await Promise.all([angelIndexQuotes(now), yahooJob].concat(histJobs));
    var amap = got[0] || {};
    var qmap = got[1] || CACHE.quotes || {};
    var classifyAt = function(q, ts){ return classifyIndexQuote(q, ts, session); };
    var keys = Object.keys(IDX);
    for(var i=0;i<keys.length;i++){
      var k = keys[i];
      var picked = pickIndex(indexFromAngel(amap[k], classifyAt), indexFromYahoo(qmap[IDX[k]], classifyAt));
      if(picked){
        indices[k] = picked;
        LAST_GOOD[k] = picked;
      } else {
        // No live quote: last completed session from the daily candles, else
        // the last real quote this server saw, else honestly unavailable.
        var fb = indexFromCandles(CACHE.hist[k], now);
        if(!fb && LAST_GOOD[k] && LAST_GOOD[k].ltp != null){
          fb = Object.assign({}, LAST_GOOD[k], { lastSession:true,
            freshness:Object.assign({}, LAST_GOOD[k].freshness, { fetchedAt:now, status:"DELAYED", statusReason:"last_session" }) });
        }
        indices[k] = fb || { ltp:null, freshness:{ status:"UNAVAILABLE", sourceTimestamp:null, fetchedAt:now, freshnessSeconds:null } };
      }
    }
  }catch(e){
    return res.status(200).json({ ok:false, reason:"provider_error", session:session });
  }

  // --- 3-day NIFTY context (unchanged behavior, long cache). ---
  var context3d = null;
  try{
    var candles = CACHE.hist.NIFTY; // fetched above, together with the quotes
    if(candles && candles.length>=4){
      var last4 = candles.slice(-4);
      var first = last4[0].c, latest = last4[last4.length-1].c;
      var ret3 = ((latest-first)/first)*100;
      var hh=true, ll=true;
      for(var j=1;j<last4.length;j++){
        if(last4[j].h <= last4[j-1].h) hh=false;
        if(last4[j].l >= last4[j-1].l) ll=false;
      }
      var rangeVals = last4.map(function(x){ return x.h - x.l; });
      var compressing = rangeVals[rangeVals.length-1] < rangeVals[0];
      context3d = {
        return3dPct:Math.round(ret3*100)/100,
        higherHighs:hh, lowerLows:ll,
        rangeCompressing:compressing,
        sessions:last4.length,
        status:"DELAYED",
        note:"Based on last completed trading sessions"
      };
    }
  }catch(e){ context3d = null; }

  // --- Per-index daily history for all 4 core indices (extends the same
  // pattern already used for VIX below - reuses dailyHistory(), same cache
  // shape, same TTL). Provides real historical points for Market Snapshot
  // sparklines instead of only VIX having one. ---
  var indexHistory = {};
  var histSymbols = { NIFTY:IDX_ENC.NIFTY, BANKNIFTY:IDX_ENC.BANKNIFTY, SENSEX:IDX_ENC.SENSEX };
  for(var hk in histSymbols){
    if(!histSymbols.hasOwnProperty(hk)) continue;
    try{
      // Candles were fetched above, together with the quotes.
      var hc = CACHE.hist[hk];
      if(hc && hc.length>=2){
        var recent = hc.slice(-10);
        var hcloses = recent.map(function(x){ return Math.round(x.c*100)/100; });
        var hcandles = recent.map(function(x){
          return {
            h: x.h!=null ? Math.round(x.h*100)/100 : null,
            l: x.l!=null ? Math.round(x.l*100)/100 : null,
            c: Math.round(x.c*100)/100
          };
        });
        indexHistory[hk] = { status:"DELAYED", points:hcloses, candles:hcandles, sessions:hc.length };
      } else {
        indexHistory[hk] = null;
      }
    }catch(e){ indexHistory[hk] = null; }
  }

  // --- VIX history (new, long cache, reuses the same daily-candle fetch). ---
  var vixHistory = null;
  try{
    var vc = CACHE.hist.VIX; // fetched above, together with the quotes
    if(vc && vc.length>=5){
      var vrecent = vc.slice(-10);
      var closes = vrecent.map(function(x){ return Math.round(x.c*100)/100; });
      var vcandles = vrecent.map(function(x){
        return {
          h: x.h!=null ? Math.round(x.h*100)/100 : null,
          l: x.l!=null ? Math.round(x.l*100)/100 : null,
          c: Math.round(x.c*100)/100
        };
      });
      vixHistory = { status:"DELAYED", points:closes, candles:vcandles, sessions:vc.length, note:"Daily closes, last completed sessions" };
    }
  }catch(e){ vixHistory = null; }

  // --- Global markets (new, moderate cache, single batched request). ---
  var global = { status:"UNAVAILABLE", items:[] };
  try{
    await globalJob;
    global = buildGroup(GLOBAL_SYMS, CACHE.global || {});
  }catch(e){ global = { status:"UNAVAILABLE", items:[] }; }

  // --- Sector performance (new, moderate cache, single batched request). ---
  var sectors = { status:"UNAVAILABLE", items:[] };
  try{
    await sectorsJob;
    sectors = buildGroup(SECTOR_SYMS, CACHE.sectors || {});
  }catch(e){ sectors = { status:"UNAVAILABLE", items:[] }; }

  // --- Early Direction inputs (additive; existing fields above are unchanged).
  // directionHistory: daily OHLC bars (from the SAME cached dailyHistory
  // results above) for 9/21 EMA and recent support/resistance. Daily bars are
  // never LIVE: status is DELAYED and the last bar is flagged by the client
  // as provisional while the session is open. ---
  var directionHistory = {};
  var dirKeys = ["NIFTY","BANKNIFTY"];
  for(var di=0; di<dirKeys.length; di++){
    var dk = dirKeys[di]; var dc = CACHE.hist[dk];
    if(dc && dc.length>=30){
      directionHistory[dk] = { status:"DELAYED", interval:"1d", fetchedAt:(CACHE.histAt[dk] || null), candles: dc.slice(-60).map(function(x){
        return { t:x.t, h:(x.h!=null?Math.round(x.h*100)/100:null), l:(x.l!=null?Math.round(x.l*100)/100:null), c:Math.round(x.c*100)/100 };
      }) };
    } else { directionHistory[dk] = null; }
  }
  // Natural Gas (secondary context) from the shared global quote batch.
  var macro = { natGas:null, crude:null };
  try{
    var ngq = (CACHE.global || {})[MACRO_SYMS.natGas];
    if(ngq && ngq.regularMarketPrice!=null){
      var ngTs = ngq.regularMarketTime ? ngq.regularMarketTime*1000 : null;
      macro.natGas = { ltp: Math.round(ngq.regularMarketPrice*100)/100, chgPct: ngq.regularMarketChangePercent!=null ? Math.round(ngq.regularMarketChangePercent*100)/100 : null, ts:ngTs, freshness:classifyGeneric(ngTs) };
    }
  }catch(e){ macro.natGas = null; }
  // USD/INR spot (same shared batch). Missing -> null, and the app hides its card.
  macro.usdinr = null;
  try{
    var fxq = (CACHE.global || {})[MACRO_SYMS.usdinr];
    if(fxq && fxq.regularMarketPrice!=null){
      var fxTs = fxq.regularMarketTime ? fxq.regularMarketTime*1000 : null;
      macro.usdinr = { ltp: Math.round(fxq.regularMarketPrice*10000)/10000,
        chg: fxq.regularMarketChange!=null ? Math.round(fxq.regularMarketChange*10000)/10000 : null,
        chgPct: fxq.regularMarketChangePercent!=null ? Math.round(fxq.regularMarketChangePercent*100)/100 : null,
        ts:fxTs, freshness:classifyGeneric(fxTs) };
    }
  }catch(e){ macro.usdinr = null; }
  // Crude Oil realized volatility: stdev of the last 10 daily % returns, from
  // WTI daily closes (one cached history request, same endpoint as the rest).
  try{
    await crudeJob;
    var cc = CACHE.hist.CRUDE;
    if(cc && cc.length>=12){
      var cl = cc.slice(-11).map(function(x){ return x.c; });
      var rets = [];
      for(var ci=1; ci<cl.length; ci++){ rets.push(((cl[ci]-cl[ci-1])/cl[ci-1])*100); }
      var mean = 0; for(var ri=0; ri<rets.length; ri++) mean += rets[ri]; mean = mean/rets.length;
      var vsum = 0; for(var rj=0; rj<rets.length; rj++) vsum += (rets[rj]-mean)*(rets[rj]-mean);
      var sd = Math.sqrt(vsum/(rets.length-1));
      macro.crude = { vol10Pct: Math.round(sd*100)/100, sessions: rets.length, status:"DELAYED", lastBarTs: cc[cc.length-1].t || null };
    }
  }catch(e){ macro.crude = null; }

  if(vixHistory && vixHistory.points) indexHistory.VIX = { status:vixHistory.status, points:vixHistory.points, candles:vixHistory.candles, sessions:vixHistory.sessions };

  // Market closed and every core index has a value: the numbers will not
  // change until the next session, so the CDN may keep this answer for 5
  // minutes (and serve it while refreshing). Anything missing or market
  // open: the old short cache, so a gap is retried within seconds.
  var complete = true;
  for(var ck in IDX){ if(IDX.hasOwnProperty(ck) && (!indices[ck] || indices[ck].ltp == null)) complete = false; }
  res.setHeader("Cache-Control", closedSession && complete ? "s-maxage=300, stale-while-revalidate=3600" : "s-maxage=10, stale-while-revalidate=30");

  return res.status(200).json({
    ok:true,
    session:session,
    generatedAt:now,
    indices:indices,
    context3d:context3d,
    vixHistory:vixHistory,
    indexHistory:indexHistory,
    global:global,
    sectors:sectors,
    directionHistory:directionHistory,
    macro:macro,
    unavailable:{
      breadth:"UNAVAILABLE",  // no verified advance/decline provider connected
      fiiDii:"UNAVAILABLE",   // T+1 delayed, not connected, never labeled live
      news:"UNAVAILABLE"      // no verified economic-calendar / event source connected
    }
  });
}
