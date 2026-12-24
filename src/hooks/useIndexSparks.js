import { useState, useEffect } from "react";

// BreakoutPro - hooks/useIndexSparks.js
// Dec 24 (his ask): the mini sparkline in each Top Securities card. Real 15-minute candles from
// /api/market?action=candles (the same unified Yahoo feed the alert bot uses), only the latest
// session's closes. One shared store for the whole app (refreshed every 5 minutes while a card is
// on screen), so Home and Markets never fetch the same index twice. No candles -> no line (the
// card still shows its price); nothing is drawn from made-up points.
// Rules: no backtick, no triple-equals, ASCII only.

var REFRESH_MS = 5 * 60 * 1000;
var store = { data:{}, at:0, subs:[], timer:null, keys:[] };

function istDay(sec){
  try{ return new Date(sec * 1000).toLocaleDateString("en-CA", { timeZone:"Asia/Kolkata" }); }catch(e){ return ""; }
}

// Pure. Closes of the newest IST trading day in a candle list ({time (s), close}).
export function lastSessionCloses(candles){
  var list = (candles || []).filter(function(c){ return c && typeof c.close == "number" && isFinite(c.close) && typeof c.time == "number"; });
  if(!list.length) return [];
  var day = istDay(list[list.length - 1].time);
  return list.filter(function(c){ return istDay(c.time) == day; }).map(function(c){ return c.close; });
}

function loadOne(sym){
  return fetch("/api/market?action=candles&symbol=" + encodeURIComponent(sym) + "&frame=15m")
    .then(function(r){ return r.json(); })
    .then(function(j){ return j && j.ok && j.data ? lastSessionCloses(j.data.candles) : []; })
    .catch(function(){ return null; });
}

function loadAll(){
  store.at = Date.now();
  var keys = store.keys.slice();
  return Promise.all(keys.map(loadOne)).then(function(all){
    var next = Object.assign({}, store.data);
    keys.forEach(function(k, i){ if(all[i] && all[i].length > 1) next[k] = all[i]; });
    store.data = next;
    store.subs.forEach(function(f){ try{ f(next); }catch(e){} });
  });
}

export function useIndexSparks(keys){
  var [v, setV] = useState(store.data);
  var sig = (keys || []).join(",");
  useEffect(function(){
    (keys || []).forEach(function(k){ if(store.keys.indexOf(k) < 0) store.keys.push(k); });
    store.subs.push(setV);
    if(!store.timer){ loadAll(); store.timer = setInterval(loadAll, REFRESH_MS); }
    else if(Date.now() - store.at > REFRESH_MS) loadAll();
    return function(){
      store.subs = store.subs.filter(function(f){ return f != setV; });
      if(!store.subs.length && store.timer){ clearInterval(store.timer); store.timer = null; }
    };
  }, [sig]);
  return v;
}

// Pure. SVG polyline points for a sparkline w x h, or "" for fewer than 2 points.
export function sparkPoints(values, w, h){
  var v = (values || []).filter(function(x){ return typeof x == "number" && isFinite(x); });
  if(v.length < 2) return "";
  var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v);
  var span = hi - lo || 1;
  return v.map(function(x, i){
    var px = (i / (v.length - 1)) * w;
    var py = h - 1 - ((x - lo) / span) * (h - 2);
    return px.toFixed(1) + "," + py.toFixed(1);
  }).join(" ");
}
