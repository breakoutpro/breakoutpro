// BreakoutPro - api/_lib/providers/angelone.js
// Angel One SmartAPI as a second market-data source beside Dhan. Server only, read only.
// It never places, changes or cancels an order: only login, quote and candle calls exist here.
//
// What it is used for:
//   - live quotes (marketFeed.getQuotes asks Angel One first, Yahoo fills anything left)
//   - Pro chart candles when Dhan does not answer (proCandles: Dhan -> Angel One -> Yahoo)
// The option chain stays on Dhan.
//
// Env (Vercel, server only). Nothing runs unless ALL of these are set:
//   ANGELONE_ENABLED     - "true" (the on switch; lets you turn Angel One off without deleting keys)
//   ANGELONE_API_KEY     - API key of your SmartAPI app (smartapi.angelone.in > My Apps)
//   ANGELONE_CLIENT_CODE - your Angel One client ID
//   ANGELONE_MPIN        - your 4 digit Angel One MPIN
//   ANGELONE_TOTP_SECRET - the text key shown when you enable TOTP for SmartAPI
// Optional: Upstash (UPSTASH_REDIS_REST_URL/TOKEN or KV_REST_API_URL/TOKEN) lets every server
// instance share one login and one failure lock.
//
// Account safety: a wrong MPIN or TOTP is never retried in a loop. After a failed login no new
// login is tried for LOGIN_FAIL_LOCK_MS (30 min), shared across instances when Upstash is set.
// At most one login per LOGIN_MIN_GAP_MS per instance.
//
// VERIFY ON FIRST DEPLOY: paths, headers and response shapes follow Angel One's SmartAPI SDK and
// forum posts; they could not be called from the build sandbox. Check /api/market?action=angelone&check=1.
// Rules: no backtick, no triple-equals, ASCII only.

import { totpCode, base32Decode } from "../dhanToken.js";
import { openStore } from "../alertStore.js";

var BASE = "https://apiconnect.angelone.in";
var PATH_LOGIN = "/rest/auth/angelbroking/user/v1/loginByPassword";
var PATH_QUOTE = "/rest/secure/angelbroking/market/v1/quote/";
var PATH_CANDLES = "/rest/secure/angelbroking/historical/v1/getCandleData";

export var LIMITS = {
  TIMEOUT_MS: 6000,
  QUOTE_MAX: 50,                 // symbols per quote request
  QUOTE_GAP_MS: 1100,            // quote API: 1 request per second
  CANDLE_GAP_MS: 350,            // historical API: about 3 per second
  SESSION_MAX_MS: 6 * 3600 * 1000,
  LOGIN_MIN_GAP_MS: 60 * 1000,
  LOGIN_FAIL_LOCK_MS: 30 * 60 * 1000
};

// Angel One index tokens. Indices only: MIDCAP is not mapped (no confirmed token).
export var INDEX_TOKENS = {
  NIFTY:     { exch:"NSE", token:"99926000", name:"NIFTY" },
  BANKNIFTY: { exch:"NSE", token:"99926009", name:"BANK" },
  FINNIFTY:  { exch:"NSE", token:"99926037", name:"FIN" },
  VIX:       { exch:"NSE", token:"99926017", name:"VIX" },
  SENSEX:    { exch:"BSE", token:"99919000", name:"SENSEX" }
};

// Max look-back days per interval (SmartAPI documented limits).
export var INTERVALS = {
  "1":  { name:"ONE_MINUTE",     maxDays:30 },
  "3":  { name:"THREE_MINUTE",   maxDays:60 },
  "5":  { name:"FIVE_MINUTE",    maxDays:100 },
  "10": { name:"TEN_MINUTE",     maxDays:100 },
  "15": { name:"FIFTEEN_MINUTE", maxDays:200 },
  "30": { name:"THIRTY_MINUTE",  maxDays:200 },
  "60": { name:"ONE_HOUR",       maxDays:400 },
  "D":  { name:"ONE_DAY",        maxDays:2000 }
};

var KEY_SESSION = "bp:angel:session";
var KEY_LOCK = "bp:angel:loginlock";
var MON = { JAN:0, FEB:1, MAR:2, APR:3, MAY:4, JUN:5, JUL:6, AUG:7, SEP:8, OCT:9, NOV:10, DEC:11 };
var IST_MS = 19800000;

var mem = { session:null, lockUntil:0, lastLoginAt:0, lastError:null, pending:null, nextQuoteAt:0, nextCandleAt:0 };
export function _resetForTests(){ mem = { session:null, lockUntil:0, lastLoginAt:0, lastError:null, pending:null, nextQuoteAt:0, nextCandleAt:0 }; }

function isNum(v){ return typeof v == "number" && isFinite(v); }
function num(v){ var n = typeof v == "string" ? parseFloat(v) : v; return isNum(n) ? n : null; }

// ---------------------------------------------------------------- config (never returns a secret to callers outside this file)
export function angelConfig(env){
  env = env || process.env;
  var enabled = /^(true|1|yes|on)$/i.test(String(env.ANGELONE_ENABLED || "").trim());
  var apiKey = String(env.ANGELONE_API_KEY || "").trim();
  var client = String(env.ANGELONE_CLIENT_CODE || "").trim();
  var mpin = String(env.ANGELONE_MPIN || "").trim();
  var totp = String(env.ANGELONE_TOTP_SECRET || "").trim();
  var keys = { ANGELONE_ENABLED:enabled, ANGELONE_API_KEY:!!apiKey, ANGELONE_CLIENT_CODE:!!client, ANGELONE_MPIN:!!mpin, ANGELONE_TOTP_SECRET:!!totp };
  var mpinLooksRight = /^[0-9]{4,6}$/.test(mpin);
  var totpValid = !!base32Decode(totp);
  var ready = enabled && !!apiKey && !!client && mpinLooksRight && totpValid;
  return { ready:ready, enabled:enabled, keys:keys, mpinLooksRight:mpinLooksRight, totpSecretValid:totpValid,
           apiKey:apiKey, client:client, mpin:mpin, totp:totp };
}

export function isConfigured(env){ return angelConfig(env).ready; }

function headers(cfg, jwt){
  var h = {
    "Content-Type":"application/json", "Accept":"application/json",
    "X-UserType":"USER", "X-SourceID":"WEB",
    "X-ClientLocalIP":"127.0.0.1", "X-ClientPublicIP":"127.0.0.1", "X-MACAddress":"00:00:00:00:00:00",
    "X-PrivateKey":cfg.apiKey
  };
  if(jwt) h.Authorization = "Bearer " + jwt;
  return h;
}

function post(f, path, body, hdrs){
  var ctrl = null, timer = null;
  try{ ctrl = new AbortController(); }catch(e){ ctrl = null; }
  if(ctrl) timer = setTimeout(function(){ try{ ctrl.abort(); }catch(e){} }, LIMITS.TIMEOUT_MS);
  return Promise.resolve().then(function(){
    return f(BASE + path, { method:"POST", headers:hdrs, body:JSON.stringify(body), signal:ctrl ? ctrl.signal : undefined });
  }).then(function(r){
    if(timer) clearTimeout(timer);
    return Promise.resolve(r.json()).catch(function(){ return null; }).then(function(j){ return { httpStatus:r.status, ok:r.ok, json:j, networkError:null }; });
  }, function(err){
    if(timer) clearTimeout(timer);
    return { httpStatus:0, ok:false, json:null, networkError:(err && err.name == "AbortError") ? "timeout" : "network" };
  });
}

// SmartAPI says a session is no longer valid with these codes or words.
export function isSessionError(res){
  if(!res) return false;
  if(res.httpStatus == 401 || res.httpStatus == 403) return true;
  var j = res.json || {};
  var code = String(j.errorcode || j.errorCode || "");
  var msg = String(j.message || "");
  return /^AG80(0[1-3])$/.test(code) || /invalid token|token expired|session expired/i.test(msg);
}

function stripBearer(t){ return String(t || "").replace(/^Bearer\s+/i, ""); }

// ---------------------------------------------------------------- session
function store(d){ return d && Object.prototype.hasOwnProperty.call(d, "store") ? d.store : openStore(); }

async function readShared(st, now){
  if(!st) return { session:null, lockUntil:0 };
  try{
    var raw = await st.get(KEY_SESSION);
    var lock = await st.get(KEY_LOCK);
    var s = raw ? JSON.parse(raw) : null;
    if(s && (!s.jwt || now - s.at > LIMITS.SESSION_MAX_MS)) s = null;
    return { session:s, lockUntil:Number(lock) || 0 };
  }catch(e){ return { session:null, lockUntil:0 }; }
}

// d (tests): { env, fetchImpl, now, store }
export async function getSession(opts, d){
  opts = opts || {}; d = d || {};
  var cfg = angelConfig(d.env);
  if(!cfg.ready) return { ok:false, code:"not_configured" };
  var now = d.now != null ? d.now : Date.now();
  var st = store(d);

  if(!opts.fresh && mem.session && now - mem.session.at < LIMITS.SESSION_MAX_MS) return { ok:true, jwt:mem.session.jwt, at:mem.session.at };
  var shared = await readShared(st, now);
  if(shared.lockUntil > mem.lockUntil) mem.lockUntil = shared.lockUntil;
  if(!opts.fresh && shared.session && (!opts.failedJwt || shared.session.jwt != opts.failedJwt)){
    mem.session = shared.session;
    return { ok:true, jwt:shared.session.jwt, at:shared.session.at };
  }
  if(mem.lockUntil > now) return { ok:false, code:"login_locked", until:mem.lockUntil };
  if(now - mem.lastLoginAt < LIMITS.LOGIN_MIN_GAP_MS) return { ok:false, code:"login_throttled" };
  if(mem.pending) return mem.pending;

  mem.lastLoginAt = now;
  mem.pending = login(cfg, d.fetchImpl || fetch, now).then(async function(r){
    mem.pending = null;
    if(r.ok){
      mem.session = { jwt:r.jwt, at:now };
      mem.lastError = null;
      if(st){ try{ await st.set(KEY_SESSION, JSON.stringify(mem.session)); }catch(e){} }
      return { ok:true, jwt:r.jwt, at:now };
    }
    mem.lastError = { code:r.code, message:r.message || null, at:now };
    if(r.code == "login_rejected"){
      mem.lockUntil = now + LIMITS.LOGIN_FAIL_LOCK_MS;
      if(st){ try{ await st.set(KEY_LOCK, String(mem.lockUntil)); }catch(e){} }
    }
    return { ok:false, code:r.code, message:r.message || null };
  }, function(){
    mem.pending = null;
    mem.lastError = { code:"login_error", at:now };
    return { ok:false, code:"login_error" };
  });
  return mem.pending;
}

async function login(cfg, f, now){
  var code = totpCode(cfg.totp, now);
  if(!code) return { ok:false, code:"totp_secret_invalid" };
  var res = await post(f, PATH_LOGIN, { clientcode:cfg.client, password:cfg.mpin, totp:code }, headers(cfg, null));
  if(res.networkError) return { ok:false, code:"network_" + res.networkError };
  var j = res.json;
  var jwt = j && j.data ? stripBearer(j.data.jwtToken) : "";
  if(res.ok && j && j.status && jwt) return { ok:true, jwt:jwt };
  if(res.httpStatus >= 500 || res.httpStatus == 429) return { ok:false, code:"provider_error", message:"HTTP " + res.httpStatus };
  // Wrong MPIN, TOTP, client code or API key. Do not try again for a while.
  return { ok:false, code:"login_rejected", message:(j && (j.errorcode || j.message)) ? String(j.errorcode || "") + " " + String(j.message || "") : "HTTP " + res.httpStatus };
}

async function forgetSession(jwt, d){
  if(mem.session && mem.session.jwt == jwt) mem.session = null;
  var st = store(d);
  if(st){ try{ var raw = await st.get(KEY_SESSION); var s = raw ? JSON.parse(raw) : null; if(s && s.jwt == jwt) await st.del(KEY_SESSION); }catch(e){} }
}

function wait(ms){ return ms > 0 ? new Promise(function(r){ setTimeout(r, ms); }) : Promise.resolve(); }

// One authorised call. If Angel One says the session is gone, log in again once and repeat.
async function authedPost(path, body, gapKey, gapMs, d){
  d = d || {};
  var cfg = angelConfig(d.env);
  var f = d.fetchImpl || fetch;
  var s = await getSession({}, d);
  if(!s.ok) return { ok:false, code:s.code };
  if(!d.noWait){
    var now = Date.now(), at = mem[gapKey];
    mem[gapKey] = Math.max(now, at) + gapMs;
    await wait(at - now);
  }
  var res = await post(f, path, body, headers(cfg, s.jwt));
  if(isSessionError(res)){
    await forgetSession(s.jwt, d);
    var s2 = await getSession({ fresh:true, failedJwt:s.jwt }, d);
    if(!s2.ok) return { ok:false, code:s2.code };
    res = await post(f, path, body, headers(cfg, s2.jwt));
  }
  if(res.networkError) return { ok:false, code:res.networkError };
  if(res.httpStatus == 429) return { ok:false, code:"rate_limited" };
  if(!res.ok || !res.json || res.json.status == false) return { ok:false, code:"provider_error", message:res.json && res.json.message ? String(res.json.message) : null };
  return { ok:true, json:res.json };
}

// ---------------------------------------------------------------- parsing
// "21-Dec-2023 13:07:27" (IST) or ISO -> epoch ms. Null when unreadable.
export function parseAngelTime(s){
  if(isNum(s)) return s > 1e12 ? s : s * 1000;
  var str = String(s || "").trim();
  if(!str) return null;
  var m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})[ T](\d{1,2}):(\d{2}):(\d{2})$/.exec(str);
  if(m){
    var mon = MON[m[2].toUpperCase()];
    if(mon == null) return null;
    return Date.UTC(Number(m[3]), mon, Number(m[1]), Number(m[4]), Number(m[5]), Number(m[6])) - IST_MS;
  }
  var t = Date.parse(str);
  return isNum(t) ? t : null;
}

// Does the row Angel One sent back belong to the symbol we asked for? Guards against a wrong token.
export function rowMatches(sym, row){
  var ts = String(row && (row.tradingSymbol || row.tradingsymbol) || "").toUpperCase().replace(/\s+/g, " ");
  if(!ts) return false;
  var idx = INDEX_TOKENS[sym];
  if(idx) return ts.indexOf(idx.name) >= 0;
  return ts == sym || ts.indexOf(sym + "-") == 0;
}

// One quote row -> marketFeed raw quote. delayedBySec 0: broker feed, real time.
export function rawFromAngel(row){
  if(!row) return null;
  var price = num(row.ltp);
  if(!(price > 0)) return null;
  var asOf = parseAngelTime(row.exchFeedTime) || parseAngelTime(row.exchTradeTime);
  if(!asOf) return null;
  return {
    price:price, prevClose:num(row.close), change:num(row.netChange), changePct:num(row.percentChange),
    open:num(row.open), high:num(row.high), low:num(row.low), volume:num(row.tradeVolume),
    asOf:asOf, delayedBySec:0, marketState:null
  };
}

// [["2023-11-20T09:15:00+05:30", o, h, l, c, v], ...] -> [{t,o,h,l,c,v}] (t in epoch seconds)
export function parseAngelCandles(j){
  var d = j && Array.isArray(j.data) ? j.data : (Array.isArray(j) ? j : null);
  if(!d) return [];
  var out = [];
  for(var i = 0; i < d.length; i++){
    var r = d[i];
    if(!Array.isArray(r) || r.length < 5) continue;
    var ms = parseAngelTime(r[0]);
    var o = num(r[1]), h = num(r[2]), l = num(r[3]), c = num(r[4]), v = num(r[5]);
    if(!ms || o == null || h == null || l == null || c == null) continue;
    out.push({ t:Math.round(ms / 1000), o:o, h:h, l:l, c:c, v:v || 0 });
  }
  out.sort(function(a, b){ return a.t - b.t; });
  return out;
}

// ---------------------------------------------------------------- public calls
// tokenOf(sym) -> { exch, token } or null. Indices from INDEX_TOKENS; stocks need an NSE token
// (the NSE exchange token, same number Dhan uses as its NSE_EQ security id).
export function securityFor(sym, nseToken){
  if(INDEX_TOKENS[sym]) return { exch:INDEX_TOKENS[sym].exch, token:INDEX_TOKENS[sym].token };
  if(nseToken) return { exch:"NSE", token:String(nseToken) };
  return null;
}

// items: [{ sym, exch, token }] (at most QUOTE_MAX are sent). Resolves { ok, raw:{sym:raw}, codes }.
export async function getQuotesRaw(items, d){
  var list = (items || []).slice(0, LIMITS.QUOTE_MAX);
  if(!list.length) return { ok:true, raw:{}, codes:[] };
  var ex = {}, byKey = {};
  list.forEach(function(it){
    (ex[it.exch] = ex[it.exch] || []).push(it.token);
    byKey[it.exch + ":" + it.token] = it.sym;
  });
  var r = await authedPost(PATH_QUOTE, { mode:"FULL", exchangeTokens:ex }, "nextQuoteAt", LIMITS.QUOTE_GAP_MS, d);
  if(!r.ok) return { ok:false, raw:{}, codes:[r.code] };
  var fetched = r.json && r.json.data && Array.isArray(r.json.data.fetched) ? r.json.data.fetched : [];
  var raw = {}, codes = [];
  fetched.forEach(function(row){
    var sym = byKey[String(row.exchange || "") + ":" + String(row.symbolToken || row.symboltoken || "")];
    if(!sym) return;
    if(!rowMatches(sym, row)){ codes.push("token_mismatch"); return; }
    var q = rawFromAngel(row);
    if(q) raw[sym] = q;
  });
  return { ok:true, raw:raw, codes:codes };
}

function pad(n){ return (n < 10 ? "0" : "") + n; }
function istStamp(ms){
  var d = new Date(ms + IST_MS);
  return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()) + " " + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes());
}

// Rows per request are reported to be capped (about 500), so a long window is asked in pieces,
// newest first, each piece small enough to stay under the cap. At most MAX_PIECES requests.
export var PIECE_DAYS = { "1":1, "3":3, "5":6, "10":12, "15":18, "30":36, "60":70, "D":600 };
var MAX_PIECES = 8;

// The from/to windows for a request, newest first. Exported for tests.
export function candleWindows(base, days, now){
  var iv = INTERVALS[base];
  if(!iv) return [];
  var span = Math.min(days, iv.maxDays);
  var piece = PIECE_DAYS[base] || span;
  var out = [], to = now, start = now - span * 86400000;
  while(to > start && out.length < MAX_PIECES){
    var from = Math.max(start, to - piece * 86400000);
    var fromStr = istStamp(from), toStr = istStamp(to);
    if(base != "D" && from == start) fromStr = fromStr.slice(0, 10) + " 09:15";
    out.push({ from:fromStr, to:toStr });
    to = from;
  }
  return out;
}

// sec: { exch, token }, base: "1" | "5" | "15" | "D" ..., days: look-back. Resolves { ok, rows } or { ok:false, reason }.
export async function getCandles(sec, base, days, d){
  d = d || {};
  var iv = INTERVALS[base];
  if(!sec || !iv) return { ok:false, reason:"angel_unsupported_interval" };
  var now = d.now != null ? d.now : Date.now();
  var wins = candleWindows(base, days, now);
  var seen = {}, rows = [], firstErr = null;
  for(var i = 0; i < wins.length; i++){
    var r = await authedPost(PATH_CANDLES, { exchange:sec.exch, symboltoken:String(sec.token), interval:iv.name, fromdate:wins[i].from, todate:wins[i].to },
      "nextCandleAt", LIMITS.CANDLE_GAP_MS, d);
    if(!r.ok){
      if(!firstErr) firstErr = r.code;
      if(r.code == "not_configured" || r.code == "login_locked" || r.code == "login_throttled" || r.code == "login_rejected" || r.code == "rate_limited") break;
      continue;
    }
    parseAngelCandles(r.json).forEach(function(c){ if(!seen[c.t]){ seen[c.t] = 1; rows.push(c); } });
  }
  if(!rows.length) return { ok:false, reason:firstErr ? "angel_" + firstErr : "angel_empty" };
  rows.sort(function(a, b){ return a.t - b.t; });
  return { ok:true, rows:rows };
}

// Public status. Never shows a key, MPIN, TOTP or token. check:true logs in (if needed) and reads NIFTY.
export async function angelStatus(opts, d){
  opts = opts || {}; d = d || {};
  var cfg = angelConfig(d.env);
  var now = d.now != null ? d.now : Date.now();
  var out = {
    ok:true, provider:"angelone", configured:cfg.ready, keysSet:cfg.keys,
    mpinLooksRight:cfg.mpinLooksRight, totpSecretValid:cfg.totpSecretValid,
    sessionActive:!!(mem.session && now - mem.session.at < LIMITS.SESSION_MAX_MS),
    loginLockedUntil:mem.lockUntil > now ? new Date(mem.lockUntil).toISOString() : null,
    lastError:mem.lastError ? { code:mem.lastError.code, message:mem.lastError.message || null, at:new Date(mem.lastError.at).toISOString() } : null,
    usedFor:["live quotes", "pro chart candles when Dhan does not answer"]
  };
  if(!cfg.ready){
    var missing = Object.keys(cfg.keys).filter(function(k){ return !cfg.keys[k]; });
    if(cfg.keys.ANGELONE_MPIN && !cfg.mpinLooksRight) missing.push("ANGELONE_MPIN (should be 4 to 6 digits)");
    if(cfg.keys.ANGELONE_TOTP_SECRET && !cfg.totpSecretValid) missing.push("ANGELONE_TOTP_SECRET (not a valid TOTP key)");
    out.needs = missing;
    return out;
  }
  if(opts.check){
    var q = await getQuotesRaw([{ sym:"NIFTY", exch:"NSE", token:INDEX_TOKENS.NIFTY.token }], d);
    var row = q.raw && q.raw.NIFTY;
    out.check = row ? { ok:true, symbol:"NIFTY", price:row.price, asOf:new Date(row.asOf).toISOString() }
                    : { ok:false, codes:q.codes };
    out.sessionActive = !!mem.session;
    out.loginLockedUntil = mem.lockUntil > Date.now() ? new Date(mem.lockUntil).toISOString() : null;
    out.lastError = mem.lastError ? { code:mem.lastError.code, message:mem.lastError.message || null, at:new Date(mem.lastError.at).toISOString() } : null;
  }
  return out;
}
