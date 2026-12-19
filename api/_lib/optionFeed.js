// BreakoutPro - api/_lib/optionFeed.js
// Server-side candles for index OPTION contracts in the alert bot ("NIFTY-25600-CE").
// Yahoo has no Indian option candles, so the scheduled alert check asks this app's own
// /api/market?action=procandles route, which finds the contract on Dhan (nearest weekly expiry)
// and returns Dhan candles. Needs a valid DHAN_ACCESS_TOKEN; without it the option shows as
// "no data" and nothing is invented.
// Output frame shape matches alertData.fetchFrame: { ok, candles:[{time,open,high,low,close,volume}], quote }.
// Rules: no backtick, no triple-equals, ASCII only.

import { getSnapshots } from "./marketFeed.js";

export var OPTION_SYMBOL_RE = /^(NIFTY|BANKNIFTY|FINNIFTY|SENSEX)-(\d{3,6})-(CE|PE)$/;
export function isOptionSymbol(sym){ return typeof sym == "string" && OPTION_SYMBOL_RE.test(sym); }

// alert timeframe -> procandles timeframe
var TF_MAP = { "5m":"5m", "15m":"15m", "1H":"1h", "1D":"1D" };

export function appBase(env){
  env = env || process.env;
  var u = String(env.ALERTS_APP_URL || "").trim().replace(/\/+$/, "");
  if(/^https:\/\/[a-z0-9.-]+$/i.test(u)) return u;
  if(env.VERCEL_PROJECT_PRODUCTION_URL) return "https://" + String(env.VERCEL_PROJECT_PRODUCTION_URL).replace(/\/+$/, "");
  return "https://www.breakoutpro.in";
}

function isNum(v){ return typeof v == "number" && isFinite(v); }

// Pure: procandles JSON -> frame
export function parseProCandles(j, nowMs){
  if(!j || j.ok != true || !Array.isArray(j.candles)) return { ok:false, code:(j && j.reason == "no_candles") ? "no_data" : "provider_error" };
  var out = [];
  j.candles.forEach(function(c){
    if(!Array.isArray(c) || c.length < 5) return;
    var t = c[0], o = c[1], h = c[2], l = c[3], cl = c[4], v = c[5];
    if(!isNum(t) || !isNum(o) || !isNum(h) || !isNum(l) || !isNum(cl)) return;
    out.push({ time:t, open:o, high:h, low:l, close:cl, volume:isNum(v) && v >= 0 ? v : 0 });
  });
  if(!out.length) return { ok:false, code:"no_data" };
  var last = out[out.length - 1];
  return { ok:true, candles:out, quote:{ price:last.close, asOf:Math.min(nowMs, last.time * 1000), fromCandle:true }, fetchedAt:nowMs };
}

export function fetchOptionFrame(sym, tf, opts){
  opts = opts || {};
  var ptf = TF_MAP[tf];
  if(!isOptionSymbol(sym) || !ptf) return Promise.resolve({ ok:false, code:"invalid_input" });
  var f = opts.fetchImpl || (typeof fetch != "undefined" ? fetch : null);
  if(!f) return Promise.resolve({ ok:false, code:"provider_error" });
  var now = opts.now != null ? opts.now : Date.now();
  var url = appBase(opts.env) + "/api/market?action=procandles&symbol=" + encodeURIComponent(sym) + "&tf=" + encodeURIComponent(ptf);
  var ctrl = null, timer = null;
  try{ ctrl = new AbortController(); }catch(e){ ctrl = null; }
  if(ctrl) timer = setTimeout(function(){ try{ ctrl.abort(); }catch(e){} }, opts.timeoutMs || 12000);
  return Promise.resolve().then(function(){
    return f(url, { headers:{ "Accept":"application/json" }, signal:ctrl ? ctrl.signal : undefined });
  }).then(function(r){
    if(timer) clearTimeout(timer);
    if(!r || !r.ok) return { ok:false, code:r && r.status == 429 ? "rate_limited" : "provider_error" };
    return Promise.resolve(r.json()).then(function(j){ return parseProCandles(j, now); }, function(){ return { ok:false, code:"provider_error" }; });
  }, function(err){
    if(timer) clearTimeout(timer);
    return { ok:false, code:(err && err.name == "AbortError") ? "timeout" : "provider_error" };
  });
}

// Same contract as marketFeed.getSnapshots, with option symbols served from Dhan candles.
export function getSnapshotsWithOptions(requests, opts){
  opts = opts || {};
  var plain = {}, opt = {};
  Object.keys(requests || {}).forEach(function(sym){ (isOptionSymbol(sym) ? opt : plain)[sym] = requests[sym]; });
  var base = Object.keys(plain).length ? getSnapshots(plain, opts) : Promise.resolve({});
  var jobs = [];
  Object.keys(opt).forEach(function(sym){ opt[sym].forEach(function(tf){ jobs.push({ sym:sym, tf:tf }); }); });
  var frames = {};
  var chain = Promise.resolve();
  jobs.forEach(function(job){          // one at a time: the option chain lookup is heavy on Dhan
    chain = chain.then(function(){
      return fetchOptionFrame(job.sym, job.tf, opts).then(function(fr){ (frames[job.sym] || (frames[job.sym] = {}))[job.tf] = fr; });
    });
  });
  return Promise.all([base, chain]).then(function(r){
    var out = Object.assign({}, r[0]);
    Object.keys(opt).forEach(function(sym){
      var fs = frames[sym] || {}, anyOk = null, firstCode = null, quote = null;
      Object.keys(fs).forEach(function(k){ if(fs[k].ok){ anyOk = true; if(!quote || k == "5m") quote = fs[k].quote; } else if(!firstCode) firstCode = fs[k].code; });
      out[sym] = anyOk ? { ok:true, quote:quote, frames:fs } : { ok:false, code:firstCode || "no_data", quote:null, frames:fs };
    });
    return out;
  });
}
