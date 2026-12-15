import { useEffect, useState } from "react";

// BreakoutPro - hooks/useGiftNifty.js
// GIFT NIFTY quote for the index strip, from /api/market?action=giftnifty (NSE IX, never NIFTY spot).
// One shared poll for the whole app (every 30 s while the page is visible). Returns
// { ltp, chg, chgPct, asOf, source } or null when no live source answered.
// Rules: no backtick, no triple-equals, ASCII only.

var POLL_MS = 30000;
var store = { value:null, at:0, subs:[], timer:null, inflight:false };

function emit(){ store.subs.forEach(function(f){ f(store.value); }); }

function load(){
  if(store.inflight) return;
  if(typeof document != "undefined" && document.hidden && store.at) return;
  store.inflight = true;
  fetch("/api/market?action=giftnifty").then(function(r){ return r.json(); }).then(function(d){
    store.inflight = false; store.at = Date.now();
    store.value = d && d.ok && d.value ? { ltp:d.value.ltp, chg:d.value.chg, chgPct:d.value.chgPct, asOf:d.value.asOf, source:d.source } : null;
    emit();
  }).catch(function(){ store.inflight = false; store.at = Date.now(); });
}

export function useGiftNifty(){
  var [v, setV] = useState(store.value);
  useEffect(function(){
    store.subs.push(setV);
    if(!store.timer){ load(); store.timer = setInterval(load, POLL_MS); }
    else if(Date.now() - store.at > POLL_MS) load();
    return function(){
      store.subs = store.subs.filter(function(f){ return f != setV; });
      if(!store.subs.length && store.timer){ clearInterval(store.timer); store.timer = null; }
    };
  }, []);
  return v;
}
