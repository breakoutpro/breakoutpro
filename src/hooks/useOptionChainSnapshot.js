import { useState, useEffect } from "react";
import dataService from "../services/dataService";
import { summarizeChain } from "../state/optionsModel";

// BreakoutPro - useOptionChainSnapshot.js
// Nearest-expiry option chain for one index (NIFTY or BANKNIFTY) from the
// same backend the OI Chain screen uses: expiry list first, then the chain
// (ATM window of 8 strikes each side). Result:
//   { state:"loading"|"ok"|"unavailable", summary, message, fetchedAt }
// "unavailable" carries the backend message (for example an expired Dhan
// access token) so the widget can say why - never a made-up number.
// Rules: no backtick, no triple-equals, ASCII only.

var REFRESH_MS = 120000;

function load(sym){
  return dataService.getExpiryList(sym).then(function(ex){
    if(!ex || !ex.expiries || ex.expiries.length == 0){
      return { state:"unavailable", summary:null, message:ex && ex.message ? ex.message : null };
    }
    return dataService.getOptionChain(sym, ex.expiries[0], 8).then(function(oc){
      var s = summarizeChain(oc);
      if(!s) return { state:"unavailable", summary:null, message:oc && oc.message ? oc.message : null };
      return { state:"ok", summary:s, message:null };
    });
  }).catch(function(){ return { state:"unavailable", summary:null, message:null }; });
}

export function useOptionChainSnapshot(sym){
  var st = useState({ state:"loading", summary:null, message:null, fetchedAt:null });
  var val = st[0], setVal = st[1];
  useEffect(function(){
    var alive = true;
    setVal({ state:"loading", summary:null, message:null, fetchedAt:null });
    function run(){
      load(sym).then(function(r){
        if(!alive) return;
        r.fetchedAt = Date.now();
        setVal(r);
      });
    }
    run();
    var id = setInterval(run, REFRESH_MS);
    return function(){ alive = false; clearInterval(id); };
  }, [sym]);
  return val;
}
