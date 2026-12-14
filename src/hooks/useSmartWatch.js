import { useState, useEffect } from "react";

// BreakoutPro - useSmartWatch.js
// Smart Watchlist: the stocks the AI Candle and Voice Alert Bot actively monitors.
// Free plan: up to FREE_LIMIT stocks. Pro (or admin): no limit.
// One localStorage key (bp_smart_watch), synced across components with a custom event.
// Rules: no backtick, no triple-equals, ASCII only.

export var FREE_LIMIT = 2;
var KEY = "bp_smart_watch";
var EVT = "bp_smart_watch_change";

export function loadSmartWatch(){
  try{
    var s = localStorage.getItem(KEY);
    var a = s ? JSON.parse(s) : [];
    return Array.isArray(a) ? a.filter(function(x){ return typeof x == "string" && x.length; }) : [];
  }catch(e){ return []; }
}

function persist(arr){
  try{ localStorage.setItem(KEY, JSON.stringify(arr)); }catch(e){}
  try{ window.dispatchEvent(new CustomEvent(EVT, { detail:arr })); }catch(e){}
}

// Pure check used by the UI and tests: can one more stock be added?
export function canAdd(list, isPro){
  return !!isPro || (list || []).length < FREE_LIMIT;
}

// Returns { ok:true, list } or { ok:false, reason:"limit"|"exists"|"bad", list }.
export function addSmart(sym, isPro){
  var s = String(sym || "").toUpperCase().trim();
  var list = loadSmartWatch();
  if(!/^[A-Z0-9&-]{1,20}$/.test(s)) return { ok:false, reason:"bad", list:list };
  if(list.indexOf(s) >= 0) return { ok:false, reason:"exists", list:list };
  if(!canAdd(list, isPro)) return { ok:false, reason:"limit", list:list };
  list = list.concat([s]);
  persist(list);
  return { ok:true, list:list };
}

export function removeSmart(sym){
  var list = loadSmartWatch().filter(function(x){ return x != sym; });
  persist(list);
  return list;
}

// Symbols the bot watches right now. A free user who once had Pro keeps only the first
// FREE_LIMIT stocks active; the rest stay saved but paused.
export function activeSmart(list, isPro){
  var l = list || [];
  return isPro ? l.slice() : l.slice(0, FREE_LIMIT);
}

export function useSmartWatch(){
  var [list, setList] = useState(loadSmartWatch);
  useEffect(function(){
    function onChange(e){ setList(e && e.detail ? e.detail : loadSmartWatch()); }
    function onStorage(e){ if(!e || e.key == KEY) setList(loadSmartWatch()); }
    try{ window.addEventListener(EVT, onChange); window.addEventListener("storage", onStorage); }catch(er){}
    return function(){
      try{ window.removeEventListener(EVT, onChange); window.removeEventListener("storage", onStorage); }catch(er){}
    };
  }, []);
  return list;
}

// ---- One timeframe per stock (server bot) ------------------------------------------------
// Kept in its own key so the saved stock list format never changes. Values: 5m | 15m | 1H | 1D.
var TF_KEY = "bp_smart_tf";
var TF_OK = ["5m", "15m", "1H", "1D"];

export function loadTfMap(){
  try{
    var o = JSON.parse(localStorage.getItem(TF_KEY) || "{}");
    return o && typeof o == "object" && !Array.isArray(o) ? o : {};
  }catch(e){ return {}; }
}
export function tfOf(sym, map){
  var m = map || loadTfMap();
  return TF_OK.indexOf(m[sym]) >= 0 ? m[sym] : "5m";
}
export function setSmartTf(sym, tf){
  if(TF_OK.indexOf(tf) < 0) return;
  var m = loadTfMap();
  m[sym] = tf;
  try{ localStorage.setItem(TF_KEY, JSON.stringify(m)); }catch(e){}
  try{ window.dispatchEvent(new CustomEvent(EVT, { detail:loadSmartWatch() })); }catch(e){}
}
// [{ sym, tf }] for the server, in list order.
export function smartItems(list, map){
  var m = map || loadTfMap();
  return (list || []).map(function(s){ return { sym:s, tf:tfOf(s, m) }; });
}
