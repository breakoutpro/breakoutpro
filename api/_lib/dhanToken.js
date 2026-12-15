// BreakoutPro - api/_lib/dhanToken.js
// Keeps a fresh Dhan access token on the server so the option chain does not break every 24 hours.
// Server only. Never returns, logs or stores a token anywhere except the project's own Upstash store.
// Rules: no backtick, no triple-equals, ASCII only.
//
// Dhan's supported ways for a server to get a token without a person (official DhanHQ-py SDK, auth.py):
//   1. PIN + TOTP:  POST https://auth.dhan.co/app/generateAccessToken?dhanClientId=..&pin=..&totp=..
//      Needs TOTP turned on in Dhan (web.dhan.co > My Profile > Access DhanHQ APIs > Setup TOTP).
//   2. Renew:       GET  https://api.dhan.co/v2/RenewToken  (headers access-token, dhanClientId)
//      Works only while the current token is still active; Dhan expires the old token and returns
//      a new one valid for 24 hours.
//   (The API key + secret flow needs a browser login every time, so it cannot run unattended.)
//
// Modes (picked from env, no extra switch):
//   totp   - DHAN_PIN + DHAN_TOTP_SECRET set: mint a brand new token when needed. Self-healing.
//   renew  - no PIN/TOTP, but storage set: keep renewing the token pasted in DHAN_ACCESS_TOKEN.
//   manual - nothing set: use DHAN_ACCESS_TOKEN as before (same as the old behaviour).
// totp and renew both need a place to keep the new token. Two backends, Upstash first:
//   upstash - shared token in Upstash Redis. Also lets any instance refresh at once after Dhan
//             says "invalid token" (one shared lock, so Dhan's 5-active-token cap is never hit).
//   vercel  - writes the new token into the DHAN_ACCESS_TOKEN env var through the Vercel REST API
//             and starts a production redeploy so it takes effect. Only the scheduled cron or a
//             manual call refreshes here (never per request), so instances cannot each mint.
// With neither, the code fails closed to manual mode and never mints.
//
// Env (server only):
//   DHAN_CLIENT_ID, DHAN_ACCESS_TOKEN (optional seed / fallback),
//   DHAN_PIN, DHAN_TOTP_SECRET (totp mode),
//   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN (or KV_REST_API_URL + KV_REST_API_TOKEN),
//   or VERCEL_API_TOKEN + VERCEL_PROJECT_ID (+ VERCEL_TEAM_ID for a team project),
//   CRON_SECRET (for the scheduled refresh call).

import crypto from "node:crypto";
import { upstashConfig } from "./alertStore.js";

var AUTH_BASE = "https://auth.dhan.co";
var VERCEL_API = "https://api.vercel.com";
var ENV_KEY = "DHAN_ACCESS_TOKEN";
var API_BASE = "https://api.dhan.co/v2";
var KEY_TOKEN = "bp:dhan:tok";
var KEY_LOCK = "bp:dhan:lock";
var KEY_LAST_FORCED = "bp:dhan:forced";
var DAY_MS = 24 * 3600 * 1000;
export var REFRESH_WHEN_LEFT_MS = 13 * 3600 * 1000; // scheduled refresh only when under 13h left
var FORCED_GAP_SEC = 600;                          // at most one forced mint per 10 minutes
var MEMORY_TTL_MS = 60 * 1000;
var HTTP_TIMEOUT_MS = 8000;

// ---------------------------------------------------------------- TOTP (RFC 6238, SHA1, 6 digits, 30s)

export function base32Decode(input){
  var alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  var s = String(input || "").toUpperCase().replace(/[\s=-]/g, "");
  if(!s) return null;
  var bits = 0, value = 0, out = [];
  for(var i = 0; i < s.length; i++){
    var idx = alphabet.indexOf(s.charAt(i));
    if(idx < 0) return null;
    value = (value << 5) | idx; bits += 5;
    if(bits >= 8){ out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return out.length ? Buffer.from(out) : null;
}

export function totpCode(secret, timeMs, stepSec){
  var key = base32Decode(secret);
  if(!key) return null;
  var counter = Math.floor((timeMs == null ? Date.now() : timeMs) / 1000 / (stepSec || 30));
  var buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 4294967296), 0);
  buf.writeUInt32BE(counter % 4294967296, 4);
  var h = crypto.createHmac("sha1", key).update(buf).digest();
  var off = h[h.length - 1] & 15;
  var bin = ((h[off] & 127) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  var code = String(bin % 1000000);
  while(code.length < 6) code = "0" + code;
  return code;
}

// ---------------------------------------------------------------- token shape (no secret leaves here)

export function decodeJwtPayload(tok){
  var parts = String(tok || "").split(".");
  if(parts.length != 3) return null;
  try{
    var b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    var json = Buffer.from(b64, "base64").toString("utf8");
    var obj = JSON.parse(json);
    return obj && typeof obj == "object" ? obj : null;
  }catch(e){ return null; }
}

// Describes a token WITHOUT revealing it: is it a JWT (Dhan access tokens are), when it expires,
// and whether it belongs to DHAN_CLIENT_ID. An API key or secret pasted by mistake is not a JWT.
export function tokenShape(tok, clientId, nowMs){
  var now = nowMs == null ? Date.now() : nowMs;
  if(!tok) return { present:false, looksLikeAccessToken:false, expiresAt:null, expired:null, clientIdMatches:null };
  var p = decodeJwtPayload(tok);
  if(!p) return { present:true, looksLikeAccessToken:false, expiresAt:null, expired:null, clientIdMatches:null };
  var expMs = typeof p.exp == "number" ? p.exp * 1000 : null;
  var cid = p.dhanClientId != null ? String(p.dhanClientId) : null;
  return {
    present:true,
    looksLikeAccessToken:true,
    expiresAt: expMs ? new Date(expMs).toISOString() : null,
    expired: expMs ? expMs <= now : null,
    clientIdMatches: (cid && clientId) ? cid == String(clientId) : null
  };
}

function expiryOf(tok, fallbackMs){
  var p = decodeJwtPayload(tok);
  if(p && typeof p.exp == "number") return p.exp * 1000;
  return fallbackMs;
}

// ---------------------------------------------------------------- config

export function dhanConfig(env){
  env = env || process.env;
  var clientId = String(env.DHAN_CLIENT_ID || "").trim();
  var pin = String(env.DHAN_PIN || "").trim();
  var totpSecret = String(env.DHAN_TOTP_SECRET || "").trim();
  var backend = upstashConfig(env) ? "upstash" : (vercelEnvConfig(env) ? "vercel" : null);
  var storage = !!backend;
  var totpReady = !!(clientId && /^[0-9]{4,6}$/.test(pin) && base32Decode(totpSecret));
  var mode = "manual";
  if(storage && totpReady) mode = "totp";
  else if(storage && clientId) mode = "renew";
  return {
    clientId: clientId,
    envToken: String(env.DHAN_ACCESS_TOKEN || "").trim(),
    pin: pin,
    totpSecret: totpSecret,
    storage: storage,
    backend: backend,
    pinSet: !!pin,
    totpSecretSet: !!totpSecret,
    totpSecretValid: !!base32Decode(totpSecret),
    pinValid: /^[0-9]{4,6}$/.test(pin),
    mode: mode
  };
}

// ---------------------------------------------------------------- tiny store (Upstash REST)

function timedFetch(f, url, opts){
  var controller = (typeof AbortController != "undefined") ? new AbortController() : null;
  var timer = controller ? setTimeout(function(){ controller.abort(); }, HTTP_TIMEOUT_MS) : null;
  var o = Object.assign({}, opts || {});
  if(controller) o.signal = controller.signal;
  return f(url, o).then(function(r){ if(timer) clearTimeout(timer); return r; },
    function(e){ if(timer) clearTimeout(timer); throw e; });
}

export function openTokenStore(env, fetchImpl){
  var cfg = upstashConfig(env || process.env);
  if(!cfg) return null;
  var f = fetchImpl || fetch;
  async function cmd(args){
    var r = await timedFetch(f, cfg.url, {
      method:"POST",
      headers:{ Authorization:"Bearer " + cfg.token, "Content-Type":"application/json" },
      body: JSON.stringify(args)
    });
    if(!r.ok) throw new Error("store_http_" + r.status);
    var j = await r.json();
    if(j && j.error) throw new Error("store_error");
    return j ? j.result : null;
  }
  return {
    get: async function(k){ var v = await cmd(["GET", k]); return v == undefined ? null : v; },
    setEx: async function(k, v, sec){ await cmd(["SET", k, String(v), "EX", String(Math.max(1, Math.floor(sec)))]); return true; },
    setNxEx: async function(k, v, sec){ var r = await cmd(["SET", k, String(v), "NX", "EX", String(Math.max(1, Math.floor(sec)))]); return r == "OK"; },
    del: async function(k){ await cmd(["DEL", k]); return true; }
  };
}

// ---------------------------------------------------------------- Vercel env backend

export function vercelEnvConfig(env){
  env = env || process.env;
  var token = String(env.VERCEL_API_TOKEN || "").trim();
  var projectId = String(env.VERCEL_PROJECT_ID || "").trim();
  if(!token || !projectId) return null;
  return {
    token: token,
    projectId: projectId,
    teamId: String(env.VERCEL_TEAM_ID || "").trim(),
    deploymentId: String(env.VERCEL_DEPLOYMENT_ID || "").trim(),
    projectName: String(env.VERCEL_PROJECT_NAME || "").trim() || "breakoutpro",
    isProduction: String(env.VERCEL_ENV || "") == "production"
  };
}

export function openVercelEnv(cfg, fetchImpl){
  var f = fetchImpl || fetch;
  function url(path, extra){
    var q = [];
    if(cfg.teamId) q.push("teamId=" + encodeURIComponent(cfg.teamId));
    if(extra) q.push(extra);
    return VERCEL_API + path + (q.length ? "?" + q.join("&") : "");
  }
  async function call(method, path, body, extra){
    var r = await timedFetch(f, url(path, extra), {
      method: method,
      headers: { Authorization: "Bearer " + cfg.token, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined
    });
    var j = await r.json().catch(function(){ return null; });
    return { ok: r.ok, status: r.status, json: j };
  }
  return {
    // id of the production DHAN_ACCESS_TOKEN variable (values are not requested)
    findEnvId: async function(){
      var r = await call("GET", "/v10/projects/" + encodeURIComponent(cfg.projectId) + "/env");
      if(!r.ok) return { ok:false, code:"vercel_env_list_failed", httpStatus:r.status };
      var list = (r.json && r.json.envs) || [];
      for(var i = 0; i < list.length; i++){
        var e = list[i];
        var t = Array.isArray(e.target) ? e.target : [e.target];
        if(e.key == ENV_KEY && t.indexOf("production") >= 0) return { ok:true, id:e.id };
      }
      return { ok:false, code:"vercel_env_missing" };
    },
    patchEnv: async function(id, value){
      var r = await call("PATCH", "/v9/projects/" + encodeURIComponent(cfg.projectId) + "/env/" + encodeURIComponent(id), { value: value });
      return r.ok ? { ok:true } : { ok:false, code:"vercel_env_update_failed", httpStatus:r.status };
    },
    // Redeploys the running production deployment so the new env value is used.
    redeploy: async function(){
      if(!cfg.deploymentId) return { ok:false, code:"deployment_id_unknown" };
      var r = await call("POST", "/v13/deployments", { name: cfg.projectName, deploymentId: cfg.deploymentId, target: "production" });
      if(!r.ok) return { ok:false, code:"vercel_redeploy_failed", httpStatus:r.status };
      return { ok:true, deploymentId: (r.json && r.json.id) || null };
    }
  };
}

// ---------------------------------------------------------------- state

var memo = { rec:null, readAt:0 };
var lastManual = 0;
export function _resetMemory(){ memo = { rec:null, readAt:0 }; lastManual = 0; }

function deps(d){
  d = d || {};
  var env = d.env || process.env;
  return {
    env: env,
    fetch: d.fetch || fetch,
    now: d.now || function(){ return Date.now(); },
    store: ("store" in d) ? d.store : openTokenStore(env, d.fetch),
    vercel: ("vercel" in d) ? d.vercel : (vercelEnvConfig(env) ? openVercelEnv(vercelEnvConfig(env), d.fetch) : null),
    sleep: d.sleep || function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  };
}

async function readStored(D){
  if(!D.store) return null;
  try{
    var raw = await D.store.get(KEY_TOKEN);
    if(!raw) return null;
    var rec = JSON.parse(raw);
    if(!rec || !rec.t) return null;
    return rec;
  }catch(e){ return null; }
}

async function writeStored(D, tok, src){
  var exp = expiryOf(tok, D.now() + DAY_MS - 3600 * 1000);
  var rec = { t: tok, exp: exp, src: src, at: D.now() };
  var ttl = Math.max(60, Math.floor((exp - D.now()) / 1000) + 3600);
  await D.store.setEx(KEY_TOKEN, JSON.stringify(rec), ttl);
  memo = { rec: rec, readAt: D.now() };
  return rec;
}

// The token every Dhan call should use right now: shared stored token first (if not expired),
// then DHAN_ACCESS_TOKEN. Returns { token, source }.
export async function getDhanToken(opts, d){
  opts = opts || {};
  var D = deps(d);
  var cfg = dhanConfig(D.env);
  var now = D.now();
  if(D.store){
    var rec = null;
    if(!opts.fresh && memo.rec && (now - memo.readAt) < MEMORY_TTL_MS) rec = memo.rec;
    else { rec = await readStored(D); memo = { rec: rec, readAt: now }; }
    if(rec && rec.t && (!rec.exp || rec.exp > now)) return { token: rec.t, source: "stored" };
  } else if(cfg.backend == "vercel" && memo.rec && memo.rec.t && memo.rec.t != cfg.envToken && (!memo.rec.exp || memo.rec.exp > now)){
    // this instance just made a new token; the redeploy brings it to every other instance
    return { token: memo.rec.t, source: "renewed_here" };
  }
  return { token: cfg.envToken, source: cfg.envToken ? "env" : "none" };
}

async function mintByTotp(D, cfg){
  // Use a code that is not about to roll over, so Dhan does not see a stale one.
  var now = D.now();
  if((now / 1000) % 30 > 27) { await D.sleep(3500); now = D.now(); }
  var code = totpCode(cfg.totpSecret, now);
  if(!code) return { ok:false, code:"totp_secret_invalid" };
  var url = AUTH_BASE + "/app/generateAccessToken?dhanClientId=" + encodeURIComponent(cfg.clientId) +
    "&pin=" + encodeURIComponent(cfg.pin) + "&totp=" + encodeURIComponent(code);
  var r, j = null;
  try{
    r = await timedFetch(D.fetch, url, { method:"POST", headers:{ Accept:"application/json" } });
    j = await r.json().catch(function(){ return null; });
  }catch(e){ return { ok:false, code:"network_error" }; }
  var tok = j && (j.accessToken || j.access_token || (j.data && (j.data.accessToken || j.data.access_token)));
  if(!r.ok || !tok) return { ok:false, code:"mint_failed", httpStatus:r.status, dhanCode: safeDhanCode(j) };
  return { ok:true, token:String(tok) };
}

async function renewToken(D, cfg, current){
  var r, j = null;
  try{
    r = await timedFetch(D.fetch, API_BASE + "/RenewToken", {
      method:"GET",
      headers:{ "access-token": current, dhanClientId: cfg.clientId, Accept:"application/json", "Content-Type":"application/json" }
    });
    j = await r.json().catch(function(){ return null; });
  }catch(e){ return { ok:false, code:"network_error" }; }
  var tok = j && (j.accessToken || j.access_token || j.token || (j.data && (j.data.accessToken || j.data.access_token || j.data.token)));
  if(!r.ok || !tok) return { ok:false, code:"renew_failed", httpStatus:r.status, dhanCode: safeDhanCode(j) };
  return { ok:true, token:String(tok) };
}

// Only short error codes from Dhan go back to callers, never free text that could echo input.
function safeDhanCode(j){
  if(!j || typeof j != "object") return null;
  var c = j.errorCode || j.error_code || (j.remarks && (j.remarks.error_code || j.remarks.errorCode)) || j.errorType || null;
  if(c == null) return null;
  c = String(c);
  return /^[A-Za-z0-9_.-]{1,40}$/.test(c) ? c : null;
}

// Gets a fresh token into the shared store when needed.
//   opts.force       : called after Dhan said "invalid token" (throttled to once per 10 minutes)
//   opts.failedToken : the token that just failed (if another instance already replaced it, reuse that)
// Returns { ok, action, code?, expiresAt?, mode }.
export async function refreshDhanToken(opts, d){
  opts = opts || {};
  var D = deps(d);
  var cfg = dhanConfig(D.env);
  var base = { mode: cfg.mode };
  if(cfg.mode == "manual") return Object.assign(base, { ok:false, action:"none", code: cfg.storage ? "client_id_missing" : "storage_missing" });
  if(cfg.backend == "vercel") return refreshViaVercelEnv(opts, D, cfg, base);

  var now = D.now();
  var stored = await readStored(D);

  if(opts.force && opts.failedToken && stored && stored.t && stored.t != opts.failedToken && (!stored.exp || stored.exp > now)){
    memo = { rec: stored, readAt: now };
    return Object.assign(base, { ok:true, action:"reloaded", expiresAt: new Date(stored.exp).toISOString() });
  }
  if(!opts.force && stored && stored.exp && (stored.exp - now) > REFRESH_WHEN_LEFT_MS){
    return Object.assign(base, { ok:true, action:"skipped", expiresAt: new Date(stored.exp).toISOString() });
  }

  try{
    if(opts.force){
      var first = await D.store.setNxEx(KEY_LAST_FORCED, String(now), FORCED_GAP_SEC);
      if(!first) return Object.assign(base, { ok:false, action:"throttled", code:"recently_tried" });
    }
    var locked = await D.store.setNxEx(KEY_LOCK, String(now), 30);
    if(!locked){
      await D.sleep(1500);
      var again = await readStored(D);
      if(again && again.t && (!stored || again.t != stored.t)){
        memo = { rec: again, readAt: D.now() };
        return Object.assign(base, { ok:true, action:"reloaded", expiresAt: new Date(again.exp).toISOString() });
      }
      return Object.assign(base, { ok:false, action:"busy", code:"refresh_in_progress" });
    }
  }catch(e){
    return Object.assign(base, { ok:false, action:"error", code:"storage_error" });
  }

  try{
    var res;
    if(cfg.mode == "totp"){
      res = await mintByTotp(D, cfg);
    } else {
      // renew mode: renew the first token that is still alive (stored, then the pasted env token)
      var candidates = [];
      if(stored && stored.t && (!stored.exp || stored.exp > now)) candidates.push(stored.t);
      if(cfg.envToken && candidates.indexOf(cfg.envToken) < 0) candidates.push(cfg.envToken);
      res = { ok:false, code:"no_active_token_to_renew" };
      for(var i = 0; i < candidates.length; i++){
        var sh = tokenShape(candidates[i], cfg.clientId, now);
        if(sh.expired) continue;
        res = await renewToken(D, cfg, candidates[i]);
        if(res.ok) break;
      }
    }
    if(!res.ok) return Object.assign(base, { ok:false, action: cfg.mode == "totp" ? "mint" : "renew" }, stripToken(res));
    var rec = await writeStored(D, res.token, cfg.mode);
    return Object.assign(base, { ok:true, action: cfg.mode == "totp" ? "minted" : "renewed", expiresAt: new Date(rec.exp).toISOString() });
  }catch(e){
    return Object.assign(base, { ok:false, action:"error", code:"storage_error" });
  }finally{
    try{ await D.store.del(KEY_LOCK); }catch(e){}
  }
}

// Vercel env backend: check Vercel access first (so a new token is never made and then lost),
// make or renew the token, write it to DHAN_ACCESS_TOKEN, then redeploy production.
async function refreshViaVercelEnv(opts, D, cfg, base){
  var now = D.now();
  if(opts.perRequest) return Object.assign(base, { ok:false, action:"none", code:"per_request_refresh_needs_upstash" });
  // A preview build must never redeploy production with its own code.
  var vc = vercelEnvConfig(D.env);
  if(!vc || !vc.isProduction) return Object.assign(base, { ok:false, action:"none", code:"not_production" });
  var cur = (memo.rec && memo.rec.t && memo.rec.t != cfg.envToken && (!memo.rec.exp || memo.rec.exp > now)) ? memo.rec.t : cfg.envToken;
  var curExp = cur ? expiryOf(cur, null) : null;
  if(!opts.force && curExp && (curExp - now) > REFRESH_WHEN_LEFT_MS){
    return Object.assign(base, { ok:true, action:"skipped", expiresAt: new Date(curExp).toISOString() });
  }
  if(opts.force && lastManual && (now - lastManual) < 120000){
    return Object.assign(base, { ok:false, action:"throttled", code:"recently_tried" });
  }
  lastManual = now;

  var found;
  try{ found = await D.vercel.findEnvId(); }catch(e){ found = { ok:false, code:"vercel_network_error" }; }
  if(!found.ok) return Object.assign(base, { ok:false, action:"none" }, found);

  var res;
  try{
    if(cfg.mode == "totp"){
      res = await mintByTotp(D, cfg);
    } else {
      res = { ok:false, code:"no_active_token_to_renew" };
      if(cur && !tokenShape(cur, cfg.clientId, now).expired) res = await renewToken(D, cfg, cur);
    }
  }catch(e){ res = { ok:false, code:"network_error" }; }
  if(!res.ok) return Object.assign(base, { ok:false, action: cfg.mode == "totp" ? "mint" : "renew" }, stripToken(res));

  var exp = expiryOf(res.token, now + DAY_MS - 3600 * 1000);
  memo = { rec: { t: res.token, exp: exp, src: cfg.mode, at: now }, readAt: now };

  // A renew has already expired the old token, so try the env write a few times before giving up.
  var saved = { ok:false, code:"vercel_env_update_failed" };
  for(var i = 0; i < 3 && !saved.ok; i++){
    try{ saved = await D.vercel.patchEnv(found.id, res.token); }catch(e){ saved = { ok:false, code:"vercel_network_error" }; }
    if(!saved.ok && i < 2) await D.sleep(800);
  }
  var action = cfg.mode == "totp" ? "minted" : "renewed";
  if(!saved.ok) return Object.assign(base, { ok:false, action: action, expiresAt: new Date(exp).toISOString() }, saved);

  var dep;
  try{ dep = await D.vercel.redeploy(); }catch(e){ dep = { ok:false, code:"vercel_network_error" }; }
  var out = Object.assign(base, { ok:true, action: action, expiresAt: new Date(exp).toISOString(), envUpdated: true, redeployed: !!dep.ok });
  if(!dep.ok){ out.redeployCode = dep.code; if(dep.httpStatus) out.redeployHttpStatus = dep.httpStatus; }
  return out;
}

function stripToken(r){
  var o = {};
  for(var k in r){ if(Object.prototype.hasOwnProperty.call(r, k) && k != "token") o[k] = r[k]; }
  return o;
}

// ---------------------------------------------------------------- public status (no secrets)

var checkMemo = { at:0, value:null, tokenTail:"" };

export async function dhanTokenStatus(opts, d){
  opts = opts || {};
  var D = deps(d);
  var cfg = dhanConfig(D.env);
  var now = D.now();
  var stored = await readStored(D);
  var current = await getDhanToken({ fresh:true }, d);
  var out = {
    ok: true,
    mode: cfg.mode,
    using: current.source,
    storage: cfg.storage,
    backend: cfg.backend,
    clientIdSet: !!cfg.clientId,
    pinSet: cfg.pinSet,
    pinLooksRight: cfg.pinSet ? cfg.pinValid : null,
    totpSecretSet: cfg.totpSecretSet,
    totpSecretLooksRight: cfg.totpSecretSet ? cfg.totpSecretValid : null,
    pastedToken: tokenShape(cfg.envToken, cfg.clientId, now),
    storedToken: stored ? { source: stored.src || null, expiresAt: stored.exp ? new Date(stored.exp).toISOString() : null, savedAt: stored.at ? new Date(stored.at).toISOString() : null } : null,
    missing: []
  };
  if(!cfg.clientId) out.missing.push("DHAN_CLIENT_ID");
  if(!cfg.storage) out.missing.push("UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN, or VERCEL_API_TOKEN + VERCEL_PROJECT_ID");
  if(!cfg.pinSet || !cfg.totpSecretSet) out.missing.push("DHAN_PIN + DHAN_TOTP_SECRET (for self-healing mode)");
  if(!(D.env.CRON_SECRET && String(D.env.CRON_SECRET).length >= 16)) out.missing.push("CRON_SECRET");

  // Optional live check against Dhan's /v2/profile, cached 60 seconds. Only a yes/no comes back.
  if(opts.check && current.token && cfg.clientId){
    var tail = current.token.slice(-6);
    if(checkMemo.value && checkMemo.tokenTail == tail && (now - checkMemo.at) < 60000){
      out.dhanAcceptsToken = checkMemo.value;
    } else {
      var v = null;
      try{
        var r = await timedFetch(D.fetch, API_BASE + "/profile", { method:"GET", headers:{ "access-token": current.token, dhanClientId: cfg.clientId, Accept:"application/json" } });
        v = r.ok ? "yes" : ((r.status == 401 || r.status == 403) ? "no" : "unknown");
      }catch(e){ v = "unknown"; }
      checkMemo = { at: now, value: v, tokenTail: tail };
      out.dhanAcceptsToken = v;
    }
  }
  return out;
}

// Per-request refresh (after an invalid-token reply) only with the shared Upstash lock.
export function canAutoRefresh(env){
  var c = dhanConfig(env);
  return c.mode != "manual" && c.backend == "upstash";
}
