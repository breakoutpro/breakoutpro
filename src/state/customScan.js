// BreakoutPro - state/customScan.js
// "My Custom Scan" on the Live Scanner (Pro, Dec 23). The user's own list of
// NSE stocks (any cap size) is kept on this device, and the hook scans them
// with /api/scanner-data?symbols= (daily candles: candle pattern, volume vs
// average, RSI 14, % change). Refreshes every 60s while the NSE session is
// open and every 10 minutes otherwise. On a failed refresh the last real
// answer stays on screen; nothing is ever invented.
// Rules: no backtick, no triple-equals, ASCII only.

import { useEffect, useState } from "react";
import { parseSymbols, addToList, removeFromList, CUSTOM_MAX } from "../utils/scanSymbols.js";
import { nseSessionOpen } from "./liveFeeds.js";

var KEY = "bp_scan_custom_v1";
export { CUSTOM_MAX, addToList, removeFromList };

export function loadCustomList(){
  try{ return parseSymbols(JSON.parse(localStorage.getItem(KEY) || "[]")); }catch(e){ return []; }
}
function saveCustomList(list){ try{ localStorage.setItem(KEY, JSON.stringify(list)); }catch(e){} }

export function customUrl(list){ return "/api/scanner-data?symbols=" + encodeURIComponent(list.join(",")); }

// { list, add(sym), remove(sym), full, state, movers, results, missing, fetchedAt, failed }
export function useCustomScan(enabled){
  var [list, setList] = useState(loadCustomList);
  var [res, setRes] = useState({ state:"idle", movers:[], results:[], missing:[], fetchedAt:null, failed:false });
  var key = list.join(",");
  useEffect(function(){
    if(!enabled || !list.length){ setRes({ state:"idle", movers:[], results:[], missing:[], fetchedAt:null, failed:false }); return; }
    var live = true, timer = null;
    setRes(function(r){ return Object.assign({}, r, { state:r.movers.length ? "ok" : "loading" }); });
    function load(){
      fetch(customUrl(list)).then(function(r){ return r.json(); }).then(function(j){
        if(!live) return;
        if(j && j.ok && Array.isArray(j.movers)) setRes({ state:"ok", movers:j.movers, results:j.results || [], missing:j.missing || [], fetchedAt:Date.now(), failed:false });
        else setRes(function(r){ return r.movers.length ? Object.assign({}, r, { failed:true }) : { state:"error", movers:[], results:[], missing:[], fetchedAt:null, failed:true }; });
      }).catch(function(){
        if(live) setRes(function(r){ return r.movers.length ? Object.assign({}, r, { failed:true }) : { state:"error", movers:[], results:[], missing:[], fetchedAt:null, failed:true }; });
      }).then(function(){ if(live) timer = setTimeout(load, nseSessionOpen() ? 60000 : 600000); });
    }
    load();
    return function(){ live = false; if(timer) clearTimeout(timer); };
  }, [enabled, key]);
  function add(sym){ var n = addToList(list, sym); if(n != list){ saveCustomList(n); setList(n); } }
  function remove(sym){ var n = removeFromList(list, sym); saveCustomList(n); setList(n); }
  return Object.assign({ list:list, add:add, remove:remove, full:list.length >= CUSTOM_MAX }, res);
}
