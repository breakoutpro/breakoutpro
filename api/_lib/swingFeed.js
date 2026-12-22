// BreakoutPro - api/_lib/swingFeed.js
// The swing list for background alerts, read from this app's own /api/scanner-data (NIFTY 50)
// and /api/scanner-data?universe=midcap, then ranked by the same swingTop() the Swing screen uses,
// so a phone alert always matches what the screen shows. ok:false when neither list answers.
// Rules: no backtick, no triple-equals, ASCII only.

import { swingTop } from "../../src/screens/home/swingModel.js";
import { appBase } from "./optionFeed.js";

function getJson(f, url, ms){
  var ctrl = null, timer = null;
  try{ ctrl = new AbortController(); }catch(e){ ctrl = null; }
  if(ctrl) timer = setTimeout(function(){ try{ ctrl.abort(); }catch(e){} }, ms);
  return Promise.resolve().then(function(){ return f(url, { headers:{ "Accept":"application/json" }, signal:ctrl ? ctrl.signal : undefined }); })
    .then(function(r){ if(timer) clearTimeout(timer); return r && r.ok ? r.json() : null; }, function(){ if(timer) clearTimeout(timer); return null; })
    .then(function(j){ return j && j.ok && Array.isArray(j.movers) ? j.movers : null; }, function(){ return null; });
}

export function fetchSwingTop(opts){
  opts = opts || {};
  var f = opts.fetchImpl || (typeof fetch != "undefined" ? fetch : null);
  if(!f) return Promise.resolve({ ok:false, top:[] });
  var base = appBase(opts.env);
  return Promise.all([getJson(f, base + "/api/scanner-data", 20000), getJson(f, base + "/api/scanner-data?universe=midcap", 20000)]).then(function(r){
    if(!r[0] && !r[1]) return { ok:false, top:[] };
    return { ok:true, top:swingTop(r[0] || [], (r[1] || []).map(function(x){ return Object.assign({ cap:"mid" }, x); })) };
  });
}
