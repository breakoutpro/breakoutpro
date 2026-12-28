import { useEffect, useState } from "react";
import dataService from "../services/dataService";

// BreakoutPro - hooks/useIndexExpiries.js
// Dec 28 (his ask): the expiry lists behind the Home strip's expiry badges, for NIFTY, SENSEX and
// BANK NIFTY. Same backend the option chain screens already use (/api/market?action=expirylist,
// Dhan) - read only, nothing new on the server. One shared load for the whole app, again every
// 30 minutes. Returns { NIFTY:[iso...], SENSEX:[...], BANKNIFTY:[...] }; a symbol whose list did
// not load is left out (its badge is then not drawn).
// Rules: no backtick, no triple-equals, ASCII only.

export var EXPIRY_SYMS = ["NIFTY", "SENSEX", "BANKNIFTY"];
var REFRESH_MS = 30 * 60000;
var store = { value:{}, at:0, subs:[], inflight:false };

function load(){
  if(store.inflight) return;
  store.inflight = true;
  Promise.all(EXPIRY_SYMS.map(function(s){ return dataService.getExpiryList(s).catch(function(){ return null; }); })).then(function(res){
    var out = {};
    res.forEach(function(r, i){ if(r && Array.isArray(r.expiries) && r.expiries.length) out[EXPIRY_SYMS[i]] = r.expiries; });
    store.inflight = false; store.at = Date.now();
    // Keep the last good list for a symbol when a later load fails.
    store.value = Object.assign({}, store.value, out);
    store.subs.forEach(function(f){ f(store.value); });
  });
}

export function useIndexExpiries(){
  var [v, setV] = useState(store.value);
  useEffect(function(){
    store.subs.push(setV);
    if(!store.at || Date.now() - store.at > REFRESH_MS) load();
    var id = setInterval(function(){ if(Date.now() - store.at > REFRESH_MS) load(); }, 60000);
    return function(){ clearInterval(id); store.subs = store.subs.filter(function(f){ return f != setV; }); };
  }, []);
  return v;
}
