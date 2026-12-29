// BreakoutPro - api/market.js
// Vercel serverless function. Single entry for all market data.
// Routes each action to the best free provider. Dhan ready for future upgrade.
//
// PROVIDER STRATEGY:
//   Yahoo (free, no key)  -> live index + stock prices
//   IndianAPI (free key)  -> fundamentals, 52W, gainers/losers, IPO, news
//   Dhan (real, DHAN_ACCESS_TOKEN/DHAN_CLIENT_ID set) -> option chain, Greeks
//   Angel One (ANGELONE_* set, ANGELONE_ENABLED=true) -> real-time quotes first, chart candles after Dhan
//
// To make Dhan primary for indices too later: point those actions at it.
// App code (dataService.js, and everything above it) never changes.

import * as indian from "./_lib/providers/indianapi.js";
import * as dhan from "./_lib/providers/dhan.js";
import * as feed from "./_lib/marketFeed.js";
import { sessionAt } from "../src/alerts/alertEngine.js";
import { toYahooSymbol, fromYahooSymbol } from "../src/market/marketData.js";
import { analyzeSymbol } from "../src/market/intradayRadar.js";
import { buildProfile } from "./_lib/stockProfile.js";
import { dhanTokenStatus } from "./_lib/dhanToken.js";
import { angelStatus } from "./_lib/providers/angelone.js";
import { getInstruments, securityIdFor } from "./_lib/instruments.js";
import { getProCandles, parseOptionKey, getSecurityCandles, nearestExpiry } from "./_lib/proCandles.js";
import { getGiftNifty } from "./_lib/giftNifty.js";
import { getFiiDii } from "./_lib/fiiDii.js";
import { getMarketCalendar } from "./_lib/marketCalendar.js";
import { getFundamentals } from "./_lib/fundamentals.js";
import { getWhyMoving, getWhyFor } from "./_lib/whyMoving.js";
import { getBigDeals, saveUpload } from "./_lib/bigDeals.js";
import { verifySession } from "./_lib/alertAuth.js";
import { nseJson, NSE_HOME } from "./_lib/nseFetch.js";

export default async function handler(req, res){
  res.setHeader("Cache-Control", "s-maxage=15, stale-while-revalidate=60");

  var action = (req.query && req.query.action) || "";
  var q = req.query || {};

  // ---- Dhan access token auto-renew (api/_lib/dhanToken.js) ----
  // dhanToken        : public status, never shows a token. Add &check=1 to ask Dhan if it accepts it.
  // The refresh itself lives in api/cron/renew-dhan-token.js (also reachable as /api/dhan-token-refresh).
  if(action == "dhanToken"){
    res.setHeader("Cache-Control", "no-store");
    try{
      return res.status(200).json(await dhanTokenStatus({ check: q.check == "1" }));
    }catch(e){
      return res.status(200).json({ ok:false, reason:"error" });
    }
  }

  // ---- Angel One SmartAPI (api/_lib/providers/angelone.js) ----
  // angelone : public status, never shows a key or token. &check=1 logs in if needed and reads NIFTY.
  if(action == "angelone"){
    res.setHeader("Cache-Control", "no-store");
    try{
      return res.status(200).json(await angelStatus({ check: q.check == "1" }));
    }catch(e){
      return res.status(200).json({ ok:false, reason:"error" });
    }
  }

  // ---- Unified live-data layer (see api/_lib/marketFeed.js and docs/DATA_PROVIDER_COVERAGE.md) ----
  // snapshot : quotes for many symbols in one cached call, each with status LIVE/DELAYED/STALE/UNAVAILABLE.
  // candles  : OHLCV for one symbol and frame (1m, 5m, 15m, 1H, 1D) with status and volumeAvailable.
  // yahoo    : legacy /api/yahoo response shape (rewritten from the old route), plus bp* status fields.
  // history  : legacy /api/history response shape (rewritten from the old route), plus status fields.
  if(action == "snapshot" || action == "candles" || action == "yahoo" || action == "history" || action == "radar" || action == "tick"){
    try{
      return await unifiedAction(action, q, res);
    }catch(e){
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok:false, reason:"error" });
    }
  }

  // Full NSE equity list for search (api/_lib/instruments.js). One compact list, CDN cached 12 h.
  // items: [symbol, name, dhanSecurityId, fno 1/0, series ("" for EQ)]
  if(action == "instruments"){
    try{
      var ins = await getInstruments();
      res.setHeader("Cache-Control", ins.ok ? "public, s-maxage=43200, stale-while-revalidate=86400" : "no-store");
      return res.status(200).json(ins);
    }catch(e){
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok:false, reason:"error" });
    }
  }

  // Pro chart candles (api/_lib/proCandles.js): symbol + tf (1m 2m 3m 4m 5m 10m 15m 30m 1h 75m 125m 1D 1W).
  // candles: [time, open, high, low, close, volume]; source says dhan or yahoo.
  if(action == "procandles"){
    try{
      var opt = parseOptionKey(q.symbol);
      var pc = opt ? await getOptionCandles(opt, q.tf) : await getProCandles(q.symbol, q.tf);
      var openNow = sessionAt(Date.now()) == "OPEN";
      var daily = q.tf == "1D" || q.tf == "1W";
      res.setHeader("Cache-Control", pc.ok ? ("public, s-maxage=" + (openNow ? (daily ? 60 : 15) : 300) + ", stale-while-revalidate=60") : "no-store");
      return res.status(200).json(pc);
    }catch(e){
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok:false, reason:"error" });
    }
  }

  // GIFT NIFTY (api/_lib/giftNifty.js). Never uses NIFTY spot (^NSEI). ok:false means no live source.
  if(action == "giftnifty"){
    try{
      var gn = await getGiftNifty();
      res.setHeader("Cache-Control", gn.ok ? "public, s-maxage=20, stale-while-revalidate=40" : "s-maxage=60");
      return res.status(200).json(gn);
    }catch(e){
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok:false, reason:"error" });
    }
  }

  // FII / DII daily cash-market activity from NSE's own report (api/_lib/fiiDii.js).
  // ok:false means NSE did not answer; the app then shows an empty state, never a number.
  if(action == "fiidii"){
    try{
      var fd = await getFiiDii();
      res.setHeader("Cache-Control", fd.ok ? "public, s-maxage=900, stale-while-revalidate=1800" : "s-maxage=120");
      return res.status(200).json(fd);
    }catch(e){
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok:false, reason:"error" });
    }
  }

  // "Why is it moving?" (api/_lib/whyMoving.js, Dec 25 his ask): Home list of stocks that moved
  // more than 3% with volume 1.5x+ and their confirmed reason; &symbol=X answers one stock (search).
  if(action == "why"){
    try{
      var w = q.symbol ? await getWhyFor(String(q.symbol)) : await getWhyMoving();
      res.setHeader("Cache-Control", w.ok ? "public, s-maxage=120, stale-while-revalidate=300" : "no-store");
      return res.status(200).json(w);
    }catch(e){
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok:false, reason:"error" });
    }
  }

  // Big Deals (Bulk / Block) (api/_lib/bigDeals.js). GET = Home card. POST = admin CSV upload
  // ({ csv, kind:"bulk"|"block", exchange:"NSE"|"BSE" }, admin session token only).
  if(action == "deals"){
    res.setHeader("Cache-Control", "no-store");
    try{
      if(req.method == "POST"){
        if(!isAdmin(req)) return res.status(401).json({ ok:false, reason:"admin_only" });
        var body = req.body && typeof req.body == "object" ? req.body : (function(){ try{ return JSON.parse(String(req.body || "")); }catch(e){ return {}; } })();
        if(typeof body.csv != "string" || body.csv.length > 3000000) return res.status(200).json({ ok:false, reason:"bad_file" });
        return res.status(200).json(await saveUpload(body));
      }
      var dl = await getBigDeals();
      res.setHeader("Cache-Control", dl.ok ? "public, s-maxage=300, stale-while-revalidate=600" : "no-store");
      return res.status(200).json(dl);
    }catch(e){
      return res.status(200).json({ ok:false, reason:"error" });
    }
  }

  // Live market calendar (api/_lib/marketCalendar.js): results / board meetings, F&O ban
  // list, IPOs, NSE holidays, RBI and Fed decision dates, plus the next NIFTY expiry from
  // Dhan. Each section carries its own status; a failed one says unavailable.
  if(action == "calendar"){
    try{
      var cal = await getMarketCalendar();
      var ex = await getExpiryListData("NIFTY").catch(function(){ return null; });
      var exList = ex && Array.isArray(ex.expiries) ? ex.expiries : [];
      var exSource = "Dhan";
      // Dec 25: when Dhan does not answer (it gave HTTP 502 on the Christmas holiday), NSE's own
      // option contract list gives the NIFTY expiry dates.
      if(!exList.length){ exList = await Promise.race([nseExpiries("NIFTY"), new Promise(function(r){ setTimeout(function(){ r([]); }, 5000); })]); exSource = "NSE"; }
      var todayIso = cal.today || new Date(Date.now() + 19800000).toISOString().slice(0, 10);
      exList = exList.filter(function(d){ return String(d).slice(0, 10) >= todayIso; });
      var out = Object.assign({}, cal, { expiry: exList.length ? { status:"live", source:exSource, items:exList.slice(0, 2) } : { status:"unavailable" } });
      res.setHeader("Cache-Control", "public, s-maxage=900, stale-while-revalidate=1800");
      return res.status(200).json(out);
    }catch(e){
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok:false, reason:"error" });
    }
  }

  // Range Intelligence stock profile: market cap, cap badge, first trade date, ATH/ATL, 52W, support /
  // rejection zones for ONE NSE stock (api/_lib/stockProfile.js). Missing fields come back null.
  // 30-Second Fundamental Health (Dec 21): ROE, debt / equity, promoter and FII holding change.
  if(action == "fundamentals"){
    try{
      var fun = await getFundamentals(String(q.symbol || ""), { debug:q.debug == "1" });
      var full = fun.ok && fun.roe != null && fun.holding;
      res.setHeader("Cache-Control", full ? "public, s-maxage=21600, stale-while-revalidate=86400" : "no-store");
      return res.status(200).json(fun);
    }catch(e){
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok:false, reason:"error" });
    }
  }

  if(action == "profile"){
    try{
      var prof = await buildProfile(String(q.symbol || ""));
      res.setHeader("Cache-Control", prof.ok ? "public, s-maxage=120, stale-while-revalidate=600" : "no-store");
      return res.status(200).json(prof);
    }catch(e){
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ ok:false, reason:"error" });
    }
  }

  // Dhan historical OHLC (daily + intraday). Handled before the generic
  // path because it reports its own states (OK, EMPTY, INVALID_INPUT,
  // CREDENTIALS_MISSING, CREDENTIALS_INVALID, DATA_API_NOT_SUBSCRIBED,
  // RATE_LIMITED, PROVIDER_ERROR, TIMEOUT) with matching HTTP codes, and
  // must never cache a failure. Params: symbol, timeframe (1D|1|5|10|15|25|60),
  // from, to, optional oi. Read-only; credentials stay inside providers/dhan.js.
  if(action == "historical"){
    // This repo's providers/dhan.js does not define getHistoricalCandles, so the call below used to throw
    // a TypeError (HTTP 500). Report an honest, typed failure instead; the client shows "Unavailable".
    if(typeof dhan.getHistoricalCandles != "function"){
      res.setHeader("Cache-Control", "no-store");
      return res.status(501).json({ ok:false, reason:"PROVIDER_ERROR", code:"historical_not_implemented", message:"Dhan historical candles are not implemented in this deployment." });
    }
    var hist = await dhan.getHistoricalCandles({ symbol:q.symbol, timeframe:q.timeframe, from:q.from, to:q.to, oi:q.oi });
    var histOk = (hist.state == "OK" || hist.state == "EMPTY");
    res.setHeader("Cache-Control", histOk ? "s-maxage=15, stale-while-revalidate=30" : "no-store");
    if(histOk) return res.status(200).json({ ok:true, data:hist });
    return res.status(hist.httpStatus || 502).json({ ok:false, reason:hist.state, code:hist.code, message:hist.message, providerCode:hist.providerCode || null });
  }

  try{
    var data = null;

    if(action == "indices"){
      data = await indicesViaFeed();
    } else if(action == "quote" || action == "index"){
      data = await quoteViaFeed(q.symbol);
    } else if(action == "quotes"){
      data = await quotesViaFeed(q.symbols);
    } else if(action == "trending" || action == "gainers" || action == "losers"){
      data = await indian.getTrending();
    } else if(action == "week52"){
      data = await indian.get52Week();
    } else if(action == "stock"){
      data = await indian.getStock(q.name || q.symbol);
    } else if(action == "ipo"){
      data = await indian.getIPO();
    } else if(action == "news"){
      data = await indian.getNews();
    } else if(action == "commodities"){
      data = await indian.getCommodities();
    } else if(action == "expirylist"){
      data = await getExpiryListData(q.symbol);
    } else if(action == "optionchain"){
      data = await getOptionChainData(q.symbol, q.expiry, q.window);
    } else {
      return res.status(200).json({ ok:false, reason:"unsupported_action", action:action });
    }

    if(data == null){
      return res.status(200).json({ ok:false, reason:"no_data" });
    }
    return res.status(200).json({ ok:true, data:data });

  }catch(err){
    return res.status(200).json({ ok:false, reason:"error", message:String(err && err.message || err) });
  }
}

// =====================================================================
// DHAN OPTION CHAIN - Option Intelligence data layer
// =====================================================================
//
// Two actions:
//   action=expirylist&symbol=NIFTY
//   action=optionchain&symbol=NIFTY&expiry=2026-10-09&window=5
//
// Both are READ-ONLY market data (no order placement - see "13. NO ORDER
// EXECUTION" in the task this was built against). Credentials
// (DHAN_ACCESS_TOKEN / DHAN_CLIENT_ID) are read server-side only inside
// providers/dhan.js and are never put into a response body here.
//
// RATE LIMIT: Dhan's Option Chain REST API allows one unique request every
// 3 seconds. OI_RATE_LIMIT_MS below enforces a hard floor between actual
// upstream calls per (symbol, expiry) key - a request arriving sooner is
// served the cached value instead of ever reaching Dhan, no matter how
// many browser tabs/polling loops hit this endpoint concurrently.
//
// CACHE LIMITATION (same caveat as providers/angelone.js's session cache):
// this is a module-level, in-memory, per-warm-instance cache. It is a
// best-effort throttle, not a guarantee, because Vercel can run multiple
// concurrent serverless instances that do not share this Map. If you see
// the 3-second floor being crossed in logs under real concurrent load,
// move this cache into Vercel KV / Upstash Redis so all instances share
// one clock. For a single trader's own dashboard polling at a sane
// interval (the UI here polls every 5s), this in-memory floor is sufficient.
var OI_RATE_LIMIT_MS = 3000;     // hard floor between real Dhan calls per key
var OI_FRESH_MS = 8000;          // data newer than this reports status LIVE
var OI_STALE_MAX_MS = 120000;    // beyond this with no successful refresh, report UNAVAILABLE instead of STALE
var EXPIRY_CACHE_MS = 5 * 60 * 1000; // expiry lists change rarely - cache 5 min

var _oiCache = new Map();      // key: symbol+"|"+expiry -> { normalized, fetchedAt, lastAttemptAt }
var _expiryCache = new Map();  // key: symbol -> { expiries, fetchedAt }

function nowIso(){ return new Date().toISOString(); }

// ---- Stock option chains (Dec 21, his ask: options pulse on the stock view) ----
// Indices use the fixed Dhan ids in providers/dhan.js. Any other symbol is looked up in the
// instrument list (NSE_EQ security id). Dhan's docs only show IDX_I for indices, so for a stock the
// underlying segment is tried as NSE_EQ, then NSE_FNO; the one Dhan answers is kept per symbol.
// A stock with no F&O contracts gets an honest "no options" message, never a number.
var STOCK_SEGS = ["NSE_EQ", "NSE_FNO"];
var _stockUnder = new Map(); // symbol -> { id, seg } that answered
var NO_RETRY = { invalid_access_token:1, expired_token:1, invalid_client_id:1, missing_data_subscription:1, rate_limit:1 };

function isIndexUnderlying(symbol){ return dhan.OPTION_CHAIN_SUPPORTED_UNDERLYINGS.indexOf(symbol) >= 0; }

async function stockExpiryResult(symbol){
  var known = _stockUnder.get(symbol);
  if(known) return { result:await dhan.getExpiryListResult(symbol, known), under:known };
  var sid = await securityIdFor(symbol).catch(function(){ return null; });
  if(!sid) return { result:null, under:null, notListed:true };
  var last = null;
  for(var i = 0; i < STOCK_SEGS.length; i++){
    var u = { id:String(sid), seg:STOCK_SEGS[i] };
    var r = await dhan.getExpiryListResult(symbol, u);
    var e = dhan.classifyDhanError(r);
    var list = r && r.json && Array.isArray(r.json.data) ? r.json.data : null;
    if(!e && list && list.length){ _stockUnder.set(symbol, u); return { result:r, under:u }; }
    last = { result:r, under:u };
    if(e && NO_RETRY[e.code]) break;
  }
  return last;
}

async function getExpiryListData(symbol){
  symbol = String(symbol || "").toUpperCase().trim();
  if(!symbol){
    return { status:"UNAVAILABLE", message:"Missing required param: symbol", expiries:[] };
  }
  if(!/^[A-Z0-9&-]{1,20}$/.test(symbol)){
    return { status:"UNAVAILABLE", message:"Unknown symbol " + symbol + ".", expiries:[] };
  }

  var cached = _expiryCache.get(symbol);
  if(cached && (Date.now() - cached.fetchedAt) < EXPIRY_CACHE_MS){
    return { status:"LIVE", message:null, expiries:cached.expiries, updated:new Date(cached.fetchedAt).toISOString() };
  }

  var result;
  if(isIndexUnderlying(symbol)) result = await dhan.getExpiryListResult(symbol);
  else {
    var st = await stockExpiryResult(symbol);
    if(!st || st.notListed){
      return { status:"UNAVAILABLE", message:symbol + " is not in the NSE instrument list.", errorCode:"not_listed", expiries:[] };
    }
    result = st.result;
    var stList = result && result.json && Array.isArray(result.json.data) ? result.json.data : null;
    if(!dhan.classifyDhanError(result) && (!stList || !stList.length)){
      return { status:"UNAVAILABLE", message:"No option contracts for " + symbol + " (not in F&O).", errorCode:"no_fno", expiries:[] };
    }
  }
  var err = dhan.classifyDhanError(result);
  if(err){
    // Serve a stale cached list rather than an empty selector, if we have one.
    if(cached){
      return { status:"STALE", message:err.message, expiries:cached.expiries, updated:new Date(cached.fetchedAt).toISOString() };
    }
    return { status:"UNAVAILABLE", message:err.message, errorCode:err.code, expiries:[] };
  }

  // Dhan's documented v2 shape is { status:"success", data:[ "2026-10-09", ... ] }.
  // Defensive about the exact key (data vs expiryList) since this cannot be
  // live-verified from this sandbox - see the VERIFY BEFORE PRODUCTION USE
  // note in providers/dhan.js.
  var j = result.json;
  var list = (j && Array.isArray(j.data)) ? j.data : (j && Array.isArray(j.expiryList) ? j.expiryList : null);
  if(!list){
    return { status:"UNAVAILABLE", message:"Dhan returned no expiry list for " + symbol + ".", expiries:[] };
  }
  list = list.slice().sort(); // chronological - nearest first
  _expiryCache.set(symbol, { expiries:list, fetchedAt:Date.now() });
  return { status:"LIVE", message:null, expiries:list, updated:nowIso() };
}

async function getOptionChainData(symbol, expiry, windowParam){
  symbol = String(symbol || "").toUpperCase().trim();
  var window = Math.max(1, Math.min(15, parseInt(windowParam, 10) || 5));

  if(!symbol){
    return { status:"UNAVAILABLE", message:"Missing required param: symbol" };
  }
  var under = null;
  if(!isIndexUnderlying(symbol)){
    under = _stockUnder.get(symbol);
    if(!under){ await getExpiryListData(symbol); under = _stockUnder.get(symbol); }
    if(!under) return { status:"UNAVAILABLE", message:"No option chain for " + symbol + " (not in F&O, or the expiry list did not load)." };
  }
  if(!expiry){
    return { status:"UNAVAILABLE", message:"Missing required param: expiry (call action=expirylist first and pass one of its returned dates)." };
  }

  var key = symbol + "|" + expiry;
  var cacheEntry = _oiCache.get(key);
  var now = Date.now();

  // Hard rate-limit floor: never call Dhan again for this key inside
  // OI_RATE_LIMIT_MS, no matter who/what is asking.
  if(cacheEntry && (now - cacheEntry.lastAttemptAt) < OI_RATE_LIMIT_MS){
    return buildStatusPayload(cacheEntry, null);
  }

  var result = await dhan.getOptionChainResult(symbol, expiry, under);
  var attemptAt = Date.now();
  var err = dhan.classifyDhanError(result);

  if(err){
    if(cacheEntry){
      cacheEntry.lastAttemptAt = attemptAt;
      _oiCache.set(key, cacheEntry);
      return buildStatusPayload(cacheEntry, err);
    }
    return { status:"UNAVAILABLE", message:err.message, errorCode:err.code, underlying:symbol, expiry:expiry };
  }

  var normalized = normalizeOptionChain(result.json, symbol, expiry);
  if(!normalized || !normalized.strikesFull || normalized.strikesFull.length === 0){
    var emptyErr = { code:"empty_option_chain", message:"Dhan returned an empty option chain for " + symbol + " " + expiry + "." };
    if(cacheEntry){
      cacheEntry.lastAttemptAt = attemptAt;
      _oiCache.set(key, cacheEntry);
      return buildStatusPayload(cacheEntry, emptyErr);
    }
    return { status:"UNAVAILABLE", message:emptyErr.message, errorCode:emptyErr.code, underlying:symbol, expiry:expiry };
  }

  cacheEntry = { normalized:normalized, fetchedAt:attemptAt, lastAttemptAt:attemptAt };
  _oiCache.set(key, cacheEntry);
  return buildStatusPayload(cacheEntry, null, window);
}

// Shapes the final response from whatever is in the cache (fresh or
// stale), applying the ATM window, PCR/Max Pain calculations and the
// LIVE/STALE/UNAVAILABLE status - all derived ONLY from real fetched
// fields, never invented.
function buildStatusPayload(cacheEntry, err, window){
  var ageMs = Date.now() - cacheEntry.fetchedAt;
  var status = "LIVE";
  if(err || ageMs > OI_FRESH_MS) status = "STALE";
  if(ageMs > OI_STALE_MAX_MS) status = "UNAVAILABLE";

  var n = cacheEntry.normalized;
  var windowed = windowStrikes(n.strikesFull, n.atmStrike, window || 5);

  var payload = {
    status: status,
    message: err ? err.message : null,
    underlying: n.underlying,
    underlyingLtp: n.underlyingLtp,
    expiry: n.expiry,
    updated: new Date(cacheEntry.fetchedAt).toISOString(),
    dataAgeSec: Math.round(ageMs / 1000),
    atmStrike: n.atmStrike,
    pcrOi: n.pcrOi,
    pcrVolume: n.pcrVolume,
    maxPain: n.maxPain,
    highestCallOi: n.highestCallOi,
    highestPutOi: n.highestPutOi,
    supportPutOi: n.supportPutOi || null,
    resistanceCallOi: n.resistanceCallOi || null,
    totalStrikesAvailable: n.strikesFull.length,
    strikes: status === "UNAVAILABLE" ? [] : windowed
  };
  return payload;
}

// ---- Option contract candles (procandles with symbol "NIFTY-25600-CE") ----
// Nearest expiry from the expiry list, the contract's Dhan security id from the option chain
// (kept in memory per expiry, it never changes), then Dhan intraday candles for that contract.
var _optIdCache = new Map();
async function getOptionCandles(opt, tf){
  var ex = await getExpiryListData(opt.under);
  var expiry = nearestExpiry(ex && ex.expiries);
  if(!expiry) return { ok:false, symbol:opt.key, tf:tf, reason:"no_expiry", detail:[ex && ex.message || "expiry list unavailable"] };
  var idKey = opt.under + "|" + expiry + "|" + opt.strike + "|" + opt.type;
  var id = _optIdCache.get(idKey);
  if(!id){
    await getOptionChainData(opt.under, expiry, 15);
    var entry = _oiCache.get(opt.under + "|" + expiry);
    var rows = entry && entry.normalized ? entry.normalized.strikesFull : [];
    rows.forEach(function(r){
      ["ce", "pe"].forEach(function(side){
        if(r[side] && r[side].securityId != null) _optIdCache.set(opt.under + "|" + expiry + "|" + r.strike + "|" + side.toUpperCase(), String(r[side].securityId));
      });
    });
    id = _optIdCache.get(idKey);
  }
  if(!id) return { ok:false, symbol:opt.key, tf:tf, expiry:expiry, reason:"strike_not_found" };
  return getSecurityCandles({ id:id, seg:opt.seg, inst:"OPTIDX" }, tf, { symbol:opt.key, expiry:expiry, underlying:opt.under, strike:opt.strike, optionType:opt.type });
}

// windowStrikes - ATM-centered slice so the UI never has to render every
// strike Dhan returns (requirement 8: "ATM-centered strike window").
function windowStrikes(strikesFull, atmStrike, window){
  var atmIdx = 0;
  var bestDiff = Infinity;
  for(var i=0;i<strikesFull.length;i++){
    var diff = Math.abs(strikesFull[i].strike - atmStrike);
    if(diff < bestDiff){ bestDiff = diff; atmIdx = i; }
  }
  var start = Math.max(0, atmIdx - window);
  var end = Math.min(strikesFull.length, atmIdx + window + 1);
  return strikesFull.slice(start, end);
}

// normalizeOptionChain - maps Dhan's v2 /optionchain response into the
// app's single normalized shape. Field names below follow Dhan's publicly
// documented v2 Option Chain response (last_price, oc:{<strike>:{ce,pe}},
// each leg carrying oi/previous_oi/volume/previous_volume/
// implied_volatility/last_price/top_bid_price/top_bid_quantity/
// top_ask_price/top_ask_quantity/greeks{delta,gamma,theta,vega}) - I
// cannot make a live call from this sandbox to confirm this is still
// exactly current, so this is defensive about a couple of plausible key
// variants and returns nulls (never fabricated numbers) for anything it
// cannot find, rather than guessing.
function normalizeOptionChain(j, symbol, expiry){
  var d = j && j.data ? j.data : null;
  if(!d) return null;
  var underlyingLtp = numOrNull(d.last_price != null ? d.last_price : d.lastPrice);
  var oc = d.oc || d.optionChain || null;
  if(!oc) return null;

  function leg(raw){
    if(!raw) return null;
    var greeks = raw.greeks || {};
    return {
      securityId: raw.security_id != null ? raw.security_id : (raw.securityId != null ? raw.securityId : null),
      ltp: numOrNull(raw.last_price != null ? raw.last_price : raw.lastPrice),
      oi: numOrNull(raw.oi),
      previousOi: numOrNull(raw.previous_oi != null ? raw.previous_oi : raw.previousOi),
      previousClose: numOrNull(raw.previous_close_price != null ? raw.previous_close_price : raw.previousClosePrice),
      volume: numOrNull(raw.volume),
      previousVolume: numOrNull(raw.previous_volume != null ? raw.previous_volume : raw.previousVolume),
      iv: numOrNull(raw.implied_volatility != null ? raw.implied_volatility : raw.impliedVolatility),
      delta: numOrNull(greeks.delta),
      gamma: numOrNull(greeks.gamma),
      theta: numOrNull(greeks.theta),
      vega: numOrNull(greeks.vega),
      bid: numOrNull(raw.top_bid_price != null ? raw.top_bid_price : raw.topBidPrice),
      bidQty: numOrNull(raw.top_bid_quantity != null ? raw.top_bid_quantity : raw.topBidQuantity),
      ask: numOrNull(raw.top_ask_price != null ? raw.top_ask_price : raw.topAskPrice),
      askQty: numOrNull(raw.top_ask_quantity != null ? raw.top_ask_quantity : raw.topAskQuantity)
    };
  }

  var strikesFull = [];
  for(var strikeKey in oc){
    if(!oc.hasOwnProperty(strikeKey)) continue;
    var strikeNum = parseFloat(strikeKey);
    if(!isFinite(strikeNum)) continue;
    var row = oc[strikeKey];
    strikesFull.push({
      strike: strikeNum,
      ce: leg(row.ce),
      pe: leg(row.pe)
    });
  }
  strikesFull.sort(function(a,b){ return a.strike - b.strike; });
  if(strikesFull.length === 0) return null;

  // ATM: nearest strike to the real underlying LTP (never hardcoded).
  // Ties (equidistant strikes) resolve to the LOWER strike - an arbitrary
  // but deterministic and documented tie-break.
  var atmStrike = strikesFull[0].strike;
  if(underlyingLtp != null){
    var bestDiff = Infinity;
    strikesFull.forEach(function(s){
      var diff = Math.abs(s.strike - underlyingLtp);
      if(diff < bestDiff - 1e-9){ bestDiff = diff; atmStrike = s.strike; }
    });
  }

  // PCR - Put OI / Call OI, and separately Put Volume / Call Volume, summed
  // across the FULL chain (not just the ATM window) - the standard
  // definition. Reported as two distinct, clearly labeled fields per
  // requirement 6 ("Clearly label whether this is OI PCR or Volume PCR.
  // Do not mix them.").
  var totalCallOi = 0, totalPutOi = 0, totalCallVol = 0, totalPutVol = 0;
  var highestCallOi = null, highestPutOi = null;
  strikesFull.forEach(function(s){
    var cOi = s.ce && s.ce.oi != null ? s.ce.oi : 0;
    var pOi = s.pe && s.pe.oi != null ? s.pe.oi : 0;
    var cVol = s.ce && s.ce.volume != null ? s.ce.volume : 0;
    var pVol = s.pe && s.pe.volume != null ? s.pe.volume : 0;
    totalCallOi += cOi; totalPutOi += pOi;
    totalCallVol += cVol; totalPutVol += pVol;
    if(!highestCallOi || cOi > highestCallOi.oi) highestCallOi = { strike:s.strike, oi:cOi };
    if(!highestPutOi || pOi > highestPutOi.oi) highestPutOi = { strike:s.strike, oi:pOi };
  });
  var pcrOi = totalCallOi > 0 ? roundTo(totalPutOi / totalCallOi, 2) : null;
  var pcrVolume = totalCallVol > 0 ? roundTo(totalPutVol / totalCallVol, 2) : null;

  // Max Pain - the strike at which option WRITERS (sellers) as a group owe
  // the least total intrinsic-value payout at expiry, i.e. where option
  // BUYERS as a group would collectively lose the most ("max pain" to
  // buyers). For each candidate settlement price P across the available
  // strikes, total payout = sum over every strike K of:
  //   callOI(K) * max(0, P - K)   (intrinsic value owed on calls struck at K)
  // + putOI(K)  * max(0, K - P)   (intrinsic value owed on puts struck at K)
  // Max Pain is the P that MINIMIZES that sum. Computed only from the real
  // OI already in strikesFull - never hardcoded.
  var maxPain = null, minPain = Infinity;
  strikesFull.forEach(function(candidate){
    var p = candidate.strike;
    var totalPayout = 0;
    strikesFull.forEach(function(s){
      var cOi = s.ce && s.ce.oi != null ? s.ce.oi : 0;
      var pOi = s.pe && s.pe.oi != null ? s.pe.oi : 0;
      totalPayout += cOi * Math.max(0, p - s.strike);
      totalPayout += pOi * Math.max(0, s.strike - p);
    });
    if(totalPayout < minPain){ minPain = totalPayout; maxPain = p; }
  });

  return {
    underlying: symbol,
    underlyingLtp: underlyingLtp,
    expiry: expiry,
    atmStrike: atmStrike,
    pcrOi: pcrOi,
    pcrVolume: pcrVolume,
    maxPain: maxPain,
    highestCallOi: highestCallOi,
    highestPutOi: highestPutOi,
    supportPutOi: sideWall(strikesFull, "pe", underlyingLtp),
    resistanceCallOi: sideWall(strikesFull, "ce", underlyingLtp),
    strikesFull: strikesFull
  };
}

// Dec 22: Options Pulse support / resistance on the right side of the price. Support = the
// strike with the highest Put OI at or below the underlying price, resistance = the strike with
// the highest Call OI at or above it (highestPutOi / highestCallOi stay the whole-chain walls).
// Null when the price is unknown or no strike on that side has OI.
function sideWall(strikesFull, side, ltp){
  if(ltp == null || !isFinite(ltp)) return null;
  var best = null;
  strikesFull.forEach(function(s){
    var leg = s[side];
    var oi = leg && leg.oi != null ? leg.oi : 0;
    if(!(oi > 0)) return;
    if(side == "pe" ? s.strike > ltp : s.strike < ltp) return;
    if(!best || oi > best.oi) best = { strike:s.strike, oi:oi };
  });
  return best;
}

function numOrNull(v){
  if(v == null) return null;
  var n = Number(v);
  return isFinite(n) ? n : null;
}
function roundTo(v, decimals){
  var mul = Math.pow(10, decimals);
  return Math.round(v * mul) / mul;
}


// ---------------------------------------------------------------------
// UNIFIED DATA LAYER ACTIONS
// ---------------------------------------------------------------------
function cacheHeader(res, ok, secs){
  res.setHeader("Cache-Control", ok ? ("public, s-maxage=" + secs + ", stale-while-revalidate=" + (secs * 4)) : "no-store");
}

async function unifiedAction(action, q, res){
  var now = Date.now();
  if(action == "snapshot" || action == "yahoo"){
    var raw = String(q.symbols || "").split(",").map(function(x){ return x.trim(); }).filter(Boolean);
    if(!raw.length){ cacheHeader(res, false); return res.status(400).json({ ok:false, reason:"missing_symbols" }); }
    var appSyms = raw.map(function(x){ return fromYahooSymbol(toYahooSymbol(x) || "") || x; });
    var session = sessionAt(now);
    // Dec 28 (his ask: Home numbers move without a page refresh): fast=1, for at most 5 symbols,
    // is the Home strip's quick price check - 2 s server memory and 2 s CDN while the market is
    // open (like action=tick), so many phones asking at once still reach the price source about
    // once every 2 s.
    var fast = q.fast == "1" && appSyms.length <= 5 && session == "OPEN";
    var r = await feed.getQuotes(appSyms, fast ? { now:now, ttlMs:2000 } : { now:now });
    var anyData = Object.keys(r.quotes).some(function(k){ return r.quotes[k].price != null; });
    // Dec 29: the fast check may be served stale for 1 s at most (it was 8 s), so 3 s asks see a new price.
    if(fast) res.setHeader("Cache-Control", anyData ? "public, s-maxage=2, stale-while-revalidate=1" : "no-store");
    else cacheHeader(res, anyData, session == "OPEN" ? 15 : 120);
    if(action == "snapshot") return res.status(200).json({ ok:true, data:{ quotes:r.quotes, rejected:r.rejected, source:r.source, fetchedAt:r.fetchedAt, session:session, provider:r.provider } });
    // legacy shape
    var rows = [];
    Object.keys(r.quotes).forEach(function(k){
      var x = r.quotes[k];
      if(x.price == null) return;
      rows.push({ symbol:toYahooSymbol(k), regularMarketPrice:x.price, regularMarketChange:x.change == null ? 0 : x.change,
        regularMarketChangePercent:x.changePct == null ? 0 : x.changePct, regularMarketPreviousClose:x.prevClose == null ? 0 : x.prevClose,
        regularMarketDayHigh:x.high == null ? 0 : x.high, regularMarketDayLow:x.low == null ? 0 : x.low, regularMarketVolume:x.volume == null ? 0 : x.volume,
        marketState:session == "OPEN" ? "REGULAR" : "CLOSED", bpStatus:x.status, bpAsOf:x.asOf, bpDelayedBySec:x.delayedBySec, bpSource:x.source });
    });
    return res.status(200).json({ quoteResponse:{ result:rows, error:rows.length ? null : "No symbols resolved" } });
  }
  // Dec 22: one live price for the chart's last candle. Short cache (2 s on the
  // CDN, 2 s per server) so the chart can move every few seconds while the
  // market is open; Angel One first (real time), the backup feed after it.
  if(action == "tick"){
    var tsym = String(q.symbol || "").trim().toUpperCase();
    var tapp = fromYahooSymbol(toYahooSymbol(tsym) || "");
    if(!tapp){ cacheHeader(res, false); return res.status(200).json({ ok:false, reason:"bad_symbol" }); }
    var tsess = sessionAt(now);
    var tr = await feed.getQuotes([tapp], { now:now, ttlMs:tsess == "OPEN" ? 2000 : 0 });
    var tq = tr.quotes[tapp];
    if(!tq || tq.price == null){ cacheHeader(res, false); return res.status(200).json({ ok:false, reason:"no_quote" }); }
    res.setHeader("Cache-Control", "public, s-maxage=" + (tsess == "OPEN" ? 2 : 60) + ", stale-while-revalidate=" + (tsess == "OPEN" ? 4 : 120));
    return res.status(200).json({ ok:true, symbol:tapp, price:tq.price, asOf:tq.asOf, volume:tq.volume != null ? tq.volume : null, status:tq.status, source:tq.source, session:tsess });
  }
  if(action == "radar"){
    // Live Intraday Scalping Radar: real 5-minute candles per symbol from the shared feed (cached, circuit-breaker
    // protected), reduced by the pure rules in src/market/intradayRadar.js. Max 60 symbols, each validated.
    var rsyms = String(q.symbols || "").split(",").map(function(x){ return x.trim().toUpperCase(); }).filter(function(x){ return x && toYahooSymbol(x); });
    rsyms = rsyms.filter(function(x, i){ return rsyms.indexOf(x) == i; }).slice(0, 60);
    if(!rsyms.length){ cacheHeader(res, false); return res.status(400).json({ ok:false, reason:"missing_symbols" }); }
    var rsession = sessionAt(now), rresults = [], rfailed = [];
    for(var bi = 0; bi < rsyms.length; bi += 8){
      var batch = rsyms.slice(bi, bi + 8);
      var got = await Promise.all(batch.map(function(sy){ return feed.getCandles(sy, "5m", { now:now }).then(function(cc){ return { sy:sy, cc:cc }; }, function(){ return { sy:sy, cc:null }; }); }));
      got.forEach(function(g){
        if(!g.cc || !g.cc.candles || !g.cc.candles.length){ rfailed.push(g.sy); return; }
        var a = analyzeSymbol(g.sy, g.cc, { now:now, session:rsession });
        if(a.state == "ok") rresults.push(a); else rfailed.push(g.sy);
      });
    }
    cacheHeader(res, rresults.length > 0, rsession == "OPEN" ? 30 : 300);
    if(!rresults.length) return res.status(200).json({ ok:false, reason:"no_intraday_data", data:{ session:rsession, failed:rfailed } });
    return res.status(200).json({ ok:true, data:{ results:rresults, failed:rfailed, session:rsession, generatedAt:now, source:"yahoo", interval:"5m" } });
  }
  if(action == "candles"){
    var c = await feed.getCandles(String(q.symbol || "").toUpperCase(), q.frame || q.interval, { now:now });
    var ok = c.candles.length > 0;
    cacheHeader(res, ok, sessionAt(now) == "OPEN" ? 30 : 300);
    if(!ok) return res.status(200).json({ ok:false, reason:c.reason || "no_data", data:{ symbol:c.symbol, frame:c.frame, status:"UNAVAILABLE" } });
    return res.status(200).json({ ok:true, data:c });
  }
  // legacy history
  var sym = fromYahooSymbol(toYahooSymbol(String(q.symbol || "")) || "") || "";
  var h = await feed.getHistory(sym, q.range || "1y", q.interval || "1d", { now:now });
  var hok = h.candles.length > 0;
  cacheHeader(res, hok, 60);
  if(!hok) return res.status(200).json({ symbol:q.symbol || "", candles:[], error:h.reason || "No data from Yahoo", status:"UNAVAILABLE" });
  return res.status(200).json({ symbol:q.symbol, candles:h.candles, meta:h.meta, status:h.status, statusReason:h.reason, volumeAvailable:h.volumeAvailable,
    asOf:h.quote ? h.quote.asOf : null, delayedBySec:h.quote ? h.quote.delayedBySec : null, source:h.source });
}

// Legacy dataService shapes, now served by the unified layer (the old providers/yahoo.js used the
// unauthenticated v7 endpoint, which Yahoo rejects). Each row also carries status/asOf/source.
async function indicesViaFeed(){
  var keys = ["NIFTY", "SENSEX", "BANKNIFTY", "FINNIFTY", "MIDCAP", "VIX"];
  var r = await feed.getQuotes(keys, { now:Date.now() });
  var out = [];
  keys.forEach(function(k){
    var x = r.quotes[k];
    if(!x || x.price == null) return;
    out.push({ key:k, ltp:x.price, prevClose:x.prevClose, change:x.change, up:(x.change || 0) >= 0, chgPct:Math.abs(x.changePct || 0),
      timestamp:x.asOf, marketStatus:x.closed ? "CLOSED" : "REGULAR", status:x.status, delayedBySec:x.delayedBySec, source:x.source });
  });
  return out.length ? out : null;
}
async function quoteViaFeed(symbol){
  var sym = String(symbol || "").toUpperCase();
  var r = await feed.getQuotes([sym], { now:Date.now() });
  var x = r.quotes[sym];
  if(!x || x.price == null) return null;
  return { sym:sym, ltp:x.price, up:(x.change || 0) >= 0, chgPct:Math.abs(x.changePct || 0), open:x.open || 0, high:x.high || 0, low:x.low || 0,
    prevClose:x.prevClose || 0, volume:x.volume || 0, high52:0, low52:0, status:x.status, asOf:x.asOf, delayedBySec:x.delayedBySec, source:x.source };
}
async function quotesViaFeed(symbols){
  var list = String(symbols || "").split(",").map(function(s){ return s.trim().toUpperCase(); }).filter(Boolean);
  var r = await feed.getQuotes(list, { now:Date.now() });
  return Object.keys(r.quotes).filter(function(k){ return r.quotes[k].price != null; }).map(function(k){
    var x = r.quotes[k];
    return { sym:k, ltp:x.price, up:(x.change || 0) >= 0, chgPct:Math.abs(x.changePct || 0), status:x.status, asOf:x.asOf, source:x.source };
  });
}

// Admin session (api/auth.js admin login), same check as the Poster Studio.
function isAdmin(req){
  var h = req && req.headers ? String(req.headers["authorization"] || "") : "";
  var tok = h.indexOf("Bearer ") == 0 ? h.slice(7).trim() : "";
  var p = verifySession(tok, process.env.SESSION_SECRET || "");
  return !!(p && p.role == "admin");
}

// NSE option contract info -> ["2026-12-29", ...] (ISO, sorted), or [].
var EX_MON = { JAN:"01", FEB:"02", MAR:"03", APR:"04", MAY:"05", JUN:"06", JUL:"07", AUG:"08", SEP:"09", OCT:"10", NOV:"11", DEC:"12" };
export function nseExpiryIso(s){
  var m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(String(s || "").trim());
  if(!m || !EX_MON[m[2].toUpperCase()]) return null;
  return m[3] + "-" + EX_MON[m[2].toUpperCase()] + "-" + (m[1].length < 2 ? "0" + m[1] : m[1]);
}
async function nseExpiries(sym){
  try{
    var j = await nseJson("https://www.nseindia.com/api/option-chain-contract-info?symbol=" + encodeURIComponent(sym), NSE_HOME + "option-chain");
    var list = j && Array.isArray(j.expiryDates) ? j.expiryDates : (j && j.records && Array.isArray(j.records.expiryDates) ? j.records.expiryDates : []);
    return list.map(nseExpiryIso).filter(Boolean).sort();
  }catch(e){ return []; }
}
