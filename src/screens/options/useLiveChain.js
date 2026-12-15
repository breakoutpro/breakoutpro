// BreakoutPro - src/screens/options/useLiveChain.js
// Nearest-expiry option chain (wide ATM window) for NIFTY or BANKNIFTY, shared by the live
// OI analytics and the payoff analyzer so they fetch once. Same backend as the OI Chain
// screen (/api/market action=expirylist then optionchain, DhanHQ).
// Result: { state:"loading"|"ok"|"unavailable", chain, message, fetchedAt }.
// Rules: no backtick, no triple-equals, ASCII only.

import { useEffect, useState } from "react";
import dataService from "../../services/dataService";
import { chainUsable } from "../../state/optionsModel";

var REFRESH_MS = 120000;
var cache = {};

function load(sym){
  return dataService.getExpiryList(sym).then(function(ex){
    if(!ex || !ex.expiries || ex.expiries.length == 0){
      return { state:"unavailable", chain:null, message:ex && ex.message ? ex.message : null };
    }
    return dataService.getOptionChain(sym, ex.expiries[0], 12).then(function(oc){
      if(!chainUsable(oc)) return { state:"unavailable", chain:null, message:oc && oc.message ? oc.message : null };
      return { state:"ok", chain:oc, message:null };
    });
  }).catch(function(){ return { state:"unavailable", chain:null, message:null }; });
}

export function useLiveChain(sym){
  var init = cache[sym] || { state:"loading", chain:null, message:null, fetchedAt:null };
  var [val, setVal] = useState(init);
  useEffect(function(){
    var alive = true;
    setVal(cache[sym] || { state:"loading", chain:null, message:null, fetchedAt:null });
    function run(){
      load(sym).then(function(r){
        r.fetchedAt = Date.now();
        cache[sym] = r;
        if(alive) setVal(r);
      });
    }
    var fresh = cache[sym] && cache[sym].fetchedAt && Date.now() - cache[sym].fetchedAt < REFRESH_MS;
    if(!fresh) run();
    var id = setInterval(run, REFRESH_MS);
    return function(){ alive = false; clearInterval(id); };
  }, [sym]);
  return val;
}

export function clockIst(ms){
  if(!ms) return "";
  try{ return new Date(ms).toLocaleTimeString("en-IN", { timeZone:"Asia/Kolkata", hour:"2-digit", minute:"2-digit", hour12:false }); }catch(e){ return ""; }
}
