// Tests for api/_lib/dhanToken.js (Dhan access token auto-renew). No network: fetch and store are fakes.
import test from "node:test";
import assert from "node:assert/strict";
import {
  base32Decode, totpCode, tokenShape, dhanConfig, getDhanToken, refreshDhanToken,
  dhanTokenStatus, _resetMemory
} from "../api/_lib/dhanToken.js";

var HOUR = 3600 * 1000;

function fakeJwt(payload){
  var enc = function(o){ return Buffer.from(JSON.stringify(o)).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_"); };
  return enc({ typ:"JWT", alg:"HS512" }) + "." + enc(payload) + ".c2lnbmF0dXJl";
}

function fakeStore(){
  var m = {};
  return {
    _m: m,
    get: async function(k){ return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
    setEx: async function(k, v){ m[k] = String(v); return true; },
    setNxEx: async function(k, v){ if(Object.prototype.hasOwnProperty.call(m, k)) return false; m[k] = String(v); return true; },
    del: async function(k){ delete m[k]; return true; }
  };
}

function jsonResponse(status, body){
  return { ok: status >= 200 && status < 300, status: status, json: async function(){ return body; } };
}

var BASE_ENV = { DHAN_CLIENT_ID:"1100001111", UPSTASH_REDIS_REST_URL:"https://example.upstash.io", UPSTASH_REDIS_REST_TOKEN:"x" };
var TOTP_ENV = Object.assign({}, BASE_ENV, { DHAN_PIN:"123456", DHAN_TOTP_SECRET:"GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ" });
var NOW = Date.UTC(2026, 11, 14, 2, 0, 5);

test("TOTP matches RFC 6238 SHA1 vectors (last 6 digits)", function(){
  var secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // ASCII 12345678901234567890
  assert.equal(totpCode(secret, 59 * 1000), "287082");
  assert.equal(totpCode(secret, 1111111109 * 1000), "081804");
  assert.equal(totpCode(secret, 1234567890 * 1000), "005924");
  assert.equal(totpCode("gezd gnbv gy3t qojq gezd gnbv gy3t qojq", 59 * 1000), "287082");
  assert.equal(base32Decode("not base32 !"), null);
  assert.equal(totpCode("", 0), null);
});

test("tokenShape tells an access token from an API key without showing it", function(){
  var exp = Math.floor(NOW / 1000) + 20 * 3600;
  var good = tokenShape(fakeJwt({ dhanClientId:"1100001111", exp: exp }), "1100001111", NOW);
  assert.equal(good.looksLikeAccessToken, true);
  assert.equal(good.clientIdMatches, true);
  assert.equal(good.expired, false);
  var other = tokenShape(fakeJwt({ dhanClientId:"999", exp: exp }), "1100001111", NOW);
  assert.equal(other.clientIdMatches, false);
  var key = tokenShape("a1b2c3d4e5f6", "1100001111", NOW);
  assert.equal(key.present, true);
  assert.equal(key.looksLikeAccessToken, false);
  assert.equal(JSON.stringify(key).indexOf("a1b2c3"), -1);
  assert.equal(tokenShape("", "1", NOW).present, false);
});

test("mode: manual without storage, totp with PIN + secret + storage, renew otherwise", function(){
  assert.equal(dhanConfig({ DHAN_CLIENT_ID:"1", DHAN_PIN:"123456", DHAN_TOTP_SECRET:"GEZDGNBV" }).mode, "manual");
  assert.equal(dhanConfig(TOTP_ENV).mode, "totp");
  assert.equal(dhanConfig(BASE_ENV).mode, "renew");
  assert.equal(dhanConfig(Object.assign({}, TOTP_ENV, { DHAN_PIN:"12ab" })).mode, "renew");
});

test("totp mode mints, stores and shares one token; next run skips", async function(){
  _resetMemory();
  var store = fakeStore();
  var minted = fakeJwt({ dhanClientId:"1100001111", exp: Math.floor(NOW / 1000) + 24 * 3600 });
  var calls = [];
  var fetchImpl = async function(url, opts){
    calls.push({ url:url, method:opts.method });
    return jsonResponse(200, { dhanClientId:"1100001111", accessToken: minted, expiryTime:"2026-12-15T07:30:05" });
  };
  var D = { env: TOTP_ENV, store: store, fetch: fetchImpl, now: function(){ return NOW; }, sleep: async function(){} };
  var r = await refreshDhanToken({}, D);
  assert.equal(r.ok, true);
  assert.equal(r.action, "minted");
  assert.equal(JSON.stringify(r).indexOf(minted), -1);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.indexOf("https://auth.dhan.co/app/generateAccessToken?dhanClientId=1100001111&pin=123456&totp=") == 0);
  assert.equal(calls[0].method, "POST");
  var t = await getDhanToken({ fresh:true }, D);
  assert.equal(t.token, minted);
  assert.equal(t.source, "stored");
  var again = await refreshDhanToken({}, D);
  assert.equal(again.action, "skipped");
  assert.equal(calls.length, 1);
  assert.equal(store._m["bp:dhan:lock"], undefined);
});

test("forced refresh after an invalid token is throttled, and reuses a token another instance made", async function(){
  _resetMemory();
  var store = fakeStore();
  var n = 0;
  var fetchImpl = async function(){ n++; return jsonResponse(200, { accessToken: fakeJwt({ exp: Math.floor(NOW / 1000) + 24 * 3600, n:n }) }); };
  var D = { env: TOTP_ENV, store: store, fetch: fetchImpl, now: function(){ return NOW; }, sleep: async function(){} };
  var r1 = await refreshDhanToken({ force:true, failedToken:"old" }, D);
  assert.equal(r1.action, "minted");
  var current = (await getDhanToken({ fresh:true }, D)).token;
  var r2 = await refreshDhanToken({ force:true, failedToken:"old" }, D);
  assert.equal(r2.action, "reloaded");
  var r3 = await refreshDhanToken({ force:true, failedToken: current }, D);
  assert.equal(r3.action, "throttled");
  assert.equal(n, 1);
});

test("mint failure returns only a short Dhan code, never the PIN or token", async function(){
  _resetMemory();
  var D = { env: TOTP_ENV, store: fakeStore(), now: function(){ return NOW; }, sleep: async function(){},
    fetch: async function(){ return jsonResponse(400, { errorType:"Invalid_Authentication", errorCode:"DH-901", errorMessage:"pin 123456 wrong" }); } };
  var r = await refreshDhanToken({}, D);
  assert.equal(r.ok, false);
  assert.equal(r.code, "mint_failed");
  assert.equal(r.dhanCode, "DH-901");
  assert.equal(JSON.stringify(r).indexOf("123456"), -1);
});

test("renew mode renews the pasted token while it is alive and stores the new one", async function(){
  _resetMemory();
  var pasted = fakeJwt({ dhanClientId:"1100001111", exp: Math.floor(NOW / 1000) + 5 * 3600 });
  var fresh = fakeJwt({ dhanClientId:"1100001111", exp: Math.floor(NOW / 1000) + 24 * 3600 });
  var seen = null;
  var D = { env: Object.assign({}, BASE_ENV, { DHAN_ACCESS_TOKEN: pasted }), store: fakeStore(), now: function(){ return NOW; }, sleep: async function(){},
    fetch: async function(url, opts){ seen = { url:url, h: opts.headers }; return jsonResponse(200, { token: fresh }); } };
  var r = await refreshDhanToken({}, D);
  assert.equal(r.action, "renewed");
  assert.equal(seen.url, "https://api.dhan.co/v2/RenewToken");
  assert.equal(seen.h["access-token"], pasted);
  assert.equal(seen.h.dhanClientId, "1100001111");
  assert.equal((await getDhanToken({ fresh:true }, D)).token, fresh);
});

test("renew mode with an already expired token says so instead of calling Dhan", async function(){
  _resetMemory();
  var dead = fakeJwt({ exp: Math.floor(NOW / 1000) - 60 });
  var called = 0;
  var D = { env: Object.assign({}, BASE_ENV, { DHAN_ACCESS_TOKEN: dead }), store: fakeStore(), now: function(){ return NOW; }, sleep: async function(){},
    fetch: async function(){ called++; return jsonResponse(200, {}); } };
  var r = await refreshDhanToken({}, D);
  assert.equal(r.ok, false);
  assert.equal(r.code, "no_active_token_to_renew");
  assert.equal(called, 0);
});

test("manual mode (no storage) never mints and falls back to DHAN_ACCESS_TOKEN", async function(){
  _resetMemory();
  var called = 0;
  var env = { DHAN_CLIENT_ID:"1", DHAN_PIN:"123456", DHAN_TOTP_SECRET:"GEZDGNBVGY3TQOJQ", DHAN_ACCESS_TOKEN:"tok" };
  var D = { env: env, store: null, fetch: async function(){ called++; return jsonResponse(200, {}); }, now: function(){ return NOW; } };
  var r = await refreshDhanToken({ force:true }, D);
  assert.equal(r.ok, false);
  assert.equal(r.code, "storage_missing");
  assert.equal(called, 0);
  var t = await getDhanToken({}, D);
  assert.equal(t.token, "tok");
  assert.equal(t.source, "env");
});

test("status shows shapes and missing settings, never a secret", async function(){
  _resetMemory();
  var env = Object.assign({}, TOTP_ENV, { DHAN_ACCESS_TOKEN:"apikey-abcdef", CRON_SECRET:"0123456789abcdef0123" });
  var s = await dhanTokenStatus({}, { env: env, store: fakeStore(), now: function(){ return NOW; }, fetch: async function(){ return jsonResponse(200, {}); } });
  assert.equal(s.mode, "totp");
  assert.equal(s.pastedToken.looksLikeAccessToken, false);
  assert.equal(s.pinLooksRight, true);
  assert.equal(s.totpSecretLooksRight, true);
  var text = JSON.stringify(s);
  ["apikey-abcdef", "123456", "GEZDGNBV", "0123456789abcdef"].forEach(function(secret){ assert.equal(text.indexOf(secret), -1); });
});

test("provider retries once with a fresh token after Dhan says invalid token", async function(){
  _resetMemory();
  var saved = {};
  ["DHAN_CLIENT_ID","DHAN_PIN","DHAN_TOTP_SECRET","DHAN_ACCESS_TOKEN","UPSTASH_REDIS_REST_URL","UPSTASH_REDIS_REST_TOKEN","KV_REST_API_URL","KV_REST_API_TOKEN"].forEach(function(k){ saved[k] = process.env[k]; delete process.env[k]; });
  Object.assign(process.env, TOTP_ENV, { DHAN_ACCESS_TOKEN:"stale" });
  var redis = {};
  var fresh = fakeJwt({ exp: Math.floor(Date.now() / 1000) + 24 * 3600 });
  var used = [];
  var realFetch = globalThis.fetch;
  globalThis.fetch = async function(url, opts){
    if(url == "https://example.upstash.io"){
      var a = JSON.parse(opts.body);
      if(a[0] == "GET") return jsonResponse(200, { result: Object.prototype.hasOwnProperty.call(redis, a[1]) ? redis[a[1]] : null });
      if(a[0] == "SET"){
        if(a.indexOf("NX") > 0 && Object.prototype.hasOwnProperty.call(redis, a[1])) return jsonResponse(200, { result:null });
        redis[a[1]] = a[2]; return jsonResponse(200, { result:"OK" });
      }
      if(a[0] == "DEL"){ delete redis[a[1]]; return jsonResponse(200, { result:1 }); }
    }
    if(String(url).indexOf("https://auth.dhan.co/app/generateAccessToken") == 0) return jsonResponse(200, { accessToken: fresh });
    if(String(url).indexOf("https://api.dhan.co/v2/optionchain/expirylist") == 0){
      used.push(opts.headers["access-token"]);
      if(opts.headers["access-token"] == fresh) return jsonResponse(200, { status:"success", data:["2026-12-16"] });
      return jsonResponse(401, { errorType:"Invalid_Authentication", errorCode:"DH-901", errorMessage:"Client ID or user generated access token is invalid or expired." });
    }
    throw new Error("unexpected " + url);
  };
  try{
    var dhan = await import("../api/_lib/providers/dhan.js");
    var r = await dhan.getExpiryListResult("NIFTY");
    assert.equal(r.ok, true);
    assert.deepEqual(used, ["stale", fresh]);
  }finally{
    globalThis.fetch = realFetch;
    Object.keys(saved).forEach(function(k){ if(saved[k] == undefined) delete process.env[k]; else process.env[k] = saved[k]; });
    _resetMemory();
  }
});

// ---------------------------------------------------------------- Vercel env backend (no Upstash)

import { canAutoRefresh } from "../api/_lib/dhanToken.js";

var VERCEL_ENV_BASE = { DHAN_CLIENT_ID:"1100001111", VERCEL_API_TOKEN:"vtok", VERCEL_PROJECT_ID:"prj_x", VERCEL_TEAM_ID:"team_y",
  VERCEL_DEPLOYMENT_ID:"dpl_now", VERCEL_PROJECT_NAME:"breakoutpro", VERCEL_ENV:"production" };

function fakeVercel(opts){
  opts = opts || {};
  var log = [];
  return {
    log: log,
    findEnvId: async function(){ log.push("find"); return opts.findFails ? { ok:false, code:"vercel_env_list_failed", httpStatus:403 } : { ok:true, id:"env_1" }; },
    patchEnv: async function(id, value){ log.push("patch:" + id); this.value = value; return opts.patchFails ? { ok:false, code:"vercel_env_update_failed", httpStatus:500 } : { ok:true }; },
    redeploy: async function(){ log.push("redeploy"); return { ok:true, deploymentId:"dpl_new" }; }
  };
}

test("vercel backend: TOTP mint writes DHAN_ACCESS_TOKEN and redeploys, response has no token", async function(){
  _resetMemory();
  var env = Object.assign({}, VERCEL_ENV_BASE, { DHAN_PIN:"123456", DHAN_TOTP_SECRET:"GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", DHAN_ACCESS_TOKEN: fakeJwt({ exp: Math.floor(NOW / 1000) - 3600 }) });
  assert.equal(dhanConfig(env).backend, "vercel");
  assert.equal(dhanConfig(env).mode, "totp");
  assert.equal(canAutoRefresh(env), false);
  var minted = fakeJwt({ exp: Math.floor(NOW / 1000) + 24 * 3600 });
  var v = fakeVercel();
  var D = { env: env, store: null, vercel: v, now: function(){ return NOW; }, sleep: async function(){},
    fetch: async function(url){ assert.ok(String(url).indexOf("https://auth.dhan.co/app/generateAccessToken?") == 0); return jsonResponse(200, { accessToken: minted }); } };
  var r = await refreshDhanToken({}, D);
  assert.equal(r.ok, true);
  assert.equal(r.action, "minted");
  assert.equal(r.envUpdated, true);
  assert.equal(r.redeployed, true);
  assert.deepEqual(v.log, ["find", "patch:env_1", "redeploy"]);
  assert.equal(v.value, minted);
  assert.equal(JSON.stringify(r).indexOf(minted), -1);
  var t = await getDhanToken({}, D);
  assert.equal(t.token, minted);
  assert.equal(t.source, "renewed_here");
});

test("vercel backend: renew mode renews a live token; skips when over 13 hours are left", async function(){
  _resetMemory();
  var live = fakeJwt({ exp: Math.floor(NOW / 1000) + 10 * 3600 });
  var fresh = fakeJwt({ exp: Math.floor(NOW / 1000) + 24 * 3600 });
  var env = Object.assign({}, VERCEL_ENV_BASE, { DHAN_ACCESS_TOKEN: live });
  var v = fakeVercel();
  var seen = [];
  var D = { env: env, store: null, vercel: v, now: function(){ return NOW; }, sleep: async function(){},
    fetch: async function(url, o){ seen.push(url + " " + o.headers["access-token"]); return jsonResponse(200, { token: fresh }); } };
  var r = await refreshDhanToken({}, D);
  assert.equal(r.action, "renewed");
  assert.deepEqual(seen, ["https://api.dhan.co/v2/RenewToken " + live]);
  assert.equal(v.value, fresh);

  _resetMemory();
  var env2 = Object.assign({}, VERCEL_ENV_BASE, { DHAN_ACCESS_TOKEN: fresh });
  var v2 = fakeVercel();
  var r2 = await refreshDhanToken({}, { env: env2, store: null, vercel: v2, now: function(){ return NOW; }, fetch: async function(){ throw new Error("no call"); } });
  assert.equal(r2.action, "skipped");
  assert.deepEqual(v2.log, []);
});

test("vercel backend: expired token without PIN/TOTP cannot be renewed, Dhan not called", async function(){
  _resetMemory();
  var env = Object.assign({}, VERCEL_ENV_BASE, { DHAN_ACCESS_TOKEN: fakeJwt({ exp: Math.floor(NOW / 1000) - 60 }) });
  var called = 0;
  var r = await refreshDhanToken({ force:true }, { env: env, store: null, vercel: fakeVercel(), now: function(){ return NOW; }, sleep: async function(){},
    fetch: async function(){ called++; return jsonResponse(200, {}); } });
  assert.equal(r.ok, false);
  assert.equal(r.code, "no_active_token_to_renew");
  assert.equal(called, 0);
});

test("vercel backend: no Dhan call when Vercel access fails first; not on preview; not per request", async function(){
  _resetMemory();
  var live = fakeJwt({ exp: Math.floor(NOW / 1000) + 2 * 3600 });
  var called = 0;
  var f = async function(){ called++; return jsonResponse(200, { token:"x" }); };
  var env = Object.assign({}, VERCEL_ENV_BASE, { DHAN_ACCESS_TOKEN: live });
  var r = await refreshDhanToken({}, { env: env, store: null, vercel: fakeVercel({ findFails:true }), now: function(){ return NOW; }, fetch: f });
  assert.equal(r.code, "vercel_env_list_failed");
  _resetMemory();
  var r2 = await refreshDhanToken({}, { env: Object.assign({}, env, { VERCEL_ENV:"preview" }), store: null, vercel: fakeVercel(), now: function(){ return NOW; }, fetch: f });
  assert.equal(r2.code, "not_production");
  var r3 = await refreshDhanToken({ force:true, perRequest:true }, { env: env, store: null, vercel: fakeVercel(), now: function(){ return NOW; }, fetch: f });
  assert.equal(r3.code, "per_request_refresh_needs_upstash");
  assert.equal(called, 0);
});

test("vercel backend: manual tries are limited to one per 2 minutes", async function(){
  _resetMemory();
  var env = Object.assign({}, VERCEL_ENV_BASE, { DHAN_PIN:"123456", DHAN_TOTP_SECRET:"GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ" });
  var n = 0;
  var D = { env: env, store: null, vercel: fakeVercel(), now: function(){ return NOW; }, sleep: async function(){},
    fetch: async function(){ n++; return jsonResponse(200, { accessToken: fakeJwt({ exp: Math.floor(NOW / 1000) + 86400, n:n }) }); } };
  assert.equal((await refreshDhanToken({ force:true }, D)).action, "minted");
  assert.equal((await refreshDhanToken({ force:true }, D)).action, "throttled");
  assert.equal(n, 1);
});

test("cron route: Bearer or ?secret= only, never echoes a token", async function(){
  var route = await import("../api/cron/renew-dhan-token.js");
  var saved = {};
  ["CRON_SECRET","DHAN_CLIENT_ID","VERCEL_API_TOKEN","VERCEL_PROJECT_ID","UPSTASH_REDIS_REST_URL","KV_REST_API_URL"].forEach(function(k){ saved[k] = process.env[k]; delete process.env[k]; });
  process.env.CRON_SECRET = "0123456789abcdef0123";
  function mk(){ return { code:0, body:null, h:{}, setHeader:function(k, v){ this.h[k] = v; }, status:function(c){ this.code = c; return this; }, json:function(b){ this.body = b; return this; } }; }
  try{
    var r1 = mk(); await route.default({ query:{}, headers:{} }, r1);
    assert.equal(r1.code, 401);
    var r2 = mk(); await route.default({ query:{ secret:"wrong-secret-wrong-1" }, headers:{} }, r2);
    assert.equal(r2.code, 401);
    var r3 = mk(); await route.default({ query:{ secret:"0123456789abcdef0123" }, headers:{} }, r3);
    assert.equal(r3.code, 200);
    assert.equal(r3.body.trigger, "manual");
    assert.equal(r3.body.code, "storage_missing");
    var r4 = mk(); await route.default({ query:{}, headers:{ authorization:"Bearer 0123456789abcdef0123" } }, r4);
    assert.equal(r4.body.trigger, "schedule");
    assert.equal(r4.h["Cache-Control"], "no-store");
  }finally{
    Object.keys(saved).forEach(function(k){ if(saved[k] == undefined) delete process.env[k]; else process.env[k] = saved[k]; });
  }
});
