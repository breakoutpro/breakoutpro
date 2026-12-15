// BreakoutPro - src/state/fiiDiiFeed.js
// FII / DII daily cash-market activity, read from /api/market?action=fiidii (NSE's own
// daily report). One shared store so the Markets card and the FII / DII screen fetch once.
// No value is ever invented: when NSE does not answer, state is "unavailable".
// Rules: no backtick, no triple-equals, ASCII only.

import { useEffect, useState } from "react";
import { parseFiiDiiBody } from "./fiiDiiModel.js";
export { parseFiiDiiBody, fmtCr, flowSummary } from "./fiiDiiModel.js";

var REFRESH_MS = 15 * 60 * 1000;
var store = { state:"idle", data:null, at:0, reason:null };
var subs = [];
var inflight = null;

function emit(){ subs.forEach(function(f){ try{ f(store); }catch(e){} }); }

export function loadFiiDii(force){
  if(inflight) return inflight;
  if(!force && store.at && Date.now() - store.at < REFRESH_MS) return Promise.resolve(store);
  if(store.state == "idle") { store = Object.assign({}, store, { state:"loading" }); emit(); }
  inflight = fetch("/api/market?action=fiidii")
    .then(function(r){ return r.json(); })
    .catch(function(){ return { ok:false, reason:"network" }; })
    .then(function(j){
      var p = parseFiiDiiBody(j);
      store = { state:p.state, data:p.data, reason:p.reason, at:Date.now() };
      inflight = null;
      emit();
      return store;
    });
  return inflight;
}

export function useFiiDii(){
  var [s, setS] = useState(store);
  useEffect(function(){
    subs.push(setS);
    loadFiiDii(false);
    return function(){ subs = subs.filter(function(f){ return f != setS; }); };
  }, []);
  return s;
}
