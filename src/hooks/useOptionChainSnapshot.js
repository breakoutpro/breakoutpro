import { useState, useEffect } from "react";
import dataService from "../services/dataService";
import { summarizeChain } from "../state/optionsModel";
import { saveLast, loadLast } from "../state/lastSession";
import { nseSessionOpen } from "../state/liveFeeds";

// BreakoutPro - useOptionChainSnapshot.js
// Nearest-expiry option chain for one index (NIFTY or BANKNIFTY) from the
// same backend the OI Chain screen uses: expiry list first, then the chain
// (ATM window of 8 strikes each side). Result:
//   { state:"loading"|"ok"|"unavailable", summary, message, fetchedAt }
// "unavailable" carries the backend message (for example an expired Dhan
// access token) so the widget can say why - never a made-up number.
// Rules: no backtick, no triple-equals, ASCII only.

var REFRESH_MS = 120000;

// Dec 19 (his ask): the last real chain summary of each index is kept on
// this device. While the NSE session is closed (weekend, after hours), if
// the chain is still loading or does not answer, that last-session summary
// is shown instead of "Data unavailable", marked lastSession:true with
// savedAt (when it was read). During market hours a missing chain still
// says why, so an old PCR can never pass for a live one. Never invented.
function withLastSession(sym, r){
  if(r && r.state == "ok" && r.summary){ saveLast("chain_" + sym, r.summary); return r; }
  if(nseSessionOpen()) return r;
  var saved = loadLast("chain_" + sym);
  if(!saved) return r;
  return { state:"ok", summary:saved.data, message:r ? r.message : null, lastSession:true, savedAt:saved.at };
}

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
  var st = useState(function(){ return withLastSession(sym, { state:"loading", summary:null, message:null, fetchedAt:null }); });
  var val = st[0], setVal = st[1];
  useEffect(function(){
    var alive = true;
    setVal(withLastSession(sym, { state:"loading", summary:null, message:null, fetchedAt:null }));
    function run(){
      load(sym).then(function(r){
        if(!alive) return;
        r = withLastSession(sym, r);
        r.fetchedAt = r.lastSession ? (r.savedAt || null) : Date.now();
        setVal(r);
      });
    }
    run();
    var id = setInterval(run, REFRESH_MS);
    return function(){ alive = false; clearInterval(id); };
  }, [sym]);
  return val;
}
