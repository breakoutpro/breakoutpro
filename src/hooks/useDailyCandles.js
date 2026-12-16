import { useState, useEffect } from "react";

// BreakoutPro - hooks/useDailyCandles.js
// Real daily candles for one symbol from /api/market?action=procandles&tf=1D
// (Dhan historical, Yahoo backup on the server). About two years of sessions.
// Result: { state:"loading"|"ok"|"unavailable", candles:[{t,o,h,l,c,v}], source }
// One cached answer per symbol for 10 minutes so screens do not refetch.
// Nothing is ever invented: no answer means state "unavailable" and no candles.
// Rules: no backtick, no triple-equals, ASCII only.

var TTL_MS = 600000;
var cache = {};

function isNum(v){ return typeof v == "number" && isFinite(v); }

export function parseProCandles(j){
  if(!j || !j.ok || !Array.isArray(j.candles)) return [];
  var out = [];
  j.candles.forEach(function(r){
    if(!Array.isArray(r) || r.length < 5) return;
    if(!isNum(r[0]) || !isNum(r[1]) || !isNum(r[2]) || !isNum(r[3]) || !isNum(r[4])) return;
    out.push({ t:r[0], o:r[1], h:r[2], l:r[3], c:r[4], v:isNum(r[5]) ? r[5] : 0 });
  });
  return out;
}

export function fetchDailyCandles(sym){
  var hit = cache[sym];
  if(hit && Date.now() - hit.at < TTL_MS) return Promise.resolve(hit.val);
  return fetch("/api/market?action=procandles&symbol=" + encodeURIComponent(sym) + "&tf=1D")
    .then(function(r){ return r.json(); })
    .then(function(j){
      var c = parseProCandles(j);
      var val = c.length ? { state:"ok", candles:c, source:j.source || null } : { state:"unavailable", candles:[], source:null };
      if(c.length) cache[sym] = { at:Date.now(), val:val };
      return val;
    })
    .catch(function(){ return { state:"unavailable", candles:[], source:null }; });
}

export function useDailyCandles(sym){
  var pair = useState({ state:sym ? "loading" : "unavailable", candles:[], source:null });
  var val = pair[0], setVal = pair[1];
  useEffect(function(){
    if(!sym){ setVal({ state:"unavailable", candles:[], source:null }); return; }
    var alive = true;
    setVal({ state:"loading", candles:[], source:null });
    fetchDailyCandles(sym).then(function(v){ if(alive) setVal(v); });
    return function(){ alive = false; };
  }, [sym]);
  return val;
}
