// BreakoutPro - src/market/instruments.js
// Full NSE stock search for every screen (Search, desktop header, Range Intelligence picker, Smart Watchlist).
// The list comes from /api/market?action=instruments (Dhan's NSE equity master, 2,000+ stocks)
// and is kept on the phone for 24 hours, so search is instant after the first load.
// Result shape: { sym, name, fno, id, series, index }
// Rules: no backtick, no triple-equals, ASCII only.

import { useEffect, useState } from "react";

var KEY = "bp_instr_v1";
var TTL = 24 * 60 * 60 * 1000;

// Indices the app has data for (same keys the server uses). These are real index keys, not demo data.
export var INDEX_ITEMS = [
  { sym:"NIFTY", name:"NIFTY 50 Index", index:true },
  { sym:"BANKNIFTY", name:"NIFTY Bank Index", index:true },
  { sym:"FINNIFTY", name:"NIFTY Financial Services Index", index:true },
  { sym:"SENSEX", name:"BSE SENSEX Index", index:true },
  { sym:"MIDCAP", name:"NIFTY Midcap Select Index", index:true },
  { sym:"VIX", name:"India VIX", index:true }
];

var mem = null;
var pending = null;
var listeners = [];

function toItems(raw){
  return (raw || []).map(function(r){ return { sym:r[0], name:r[1] || r[0], id:r[2], fno:!!r[3], series:r[4] || "" }; });
}

function readStore(){
  try{
    var j = JSON.parse(localStorage.getItem(KEY) || "null");
    if(j && j.items && j.items.length > 500 && Date.now() - j.at < TTL) return j;
  }catch(e){}
  return null;
}

function writeStore(items){
  try{ localStorage.setItem(KEY, JSON.stringify({ at:Date.now(), items:items })); }catch(e){}
}

// Loads once per app session. Resolves to { ok, items } (items are raw rows).
export function loadInstruments(){
  if(mem) return Promise.resolve(mem);
  var stored = readStore();
  if(stored){ mem = { ok:true, items:toItems(stored.items), at:stored.at }; return Promise.resolve(mem); }
  if(pending) return pending;
  pending = fetch("/api/market?action=instruments")
    .then(function(r){ return r.json(); })
    .then(function(d){
      pending = null;
      if(d && d.ok && d.items && d.items.length){
        writeStore(d.items);
        mem = { ok:true, items:toItems(d.items), at:Date.now() };
      } else mem = null;
      var out = mem || { ok:false, items:[] };
      listeners.forEach(function(f){ f(out); });
      return out;
    })
    .catch(function(){ pending = null; return { ok:false, items:[] }; });
  return pending;
}

function norm(s){ return String(s || "").toUpperCase().replace(/[^A-Z0-9&]/g, ""); }

// Ranks: exact symbol, symbol prefix, company word prefix, symbol contains, company contains.
// Old NSE symbols people still type, mapped to the symbol the exchange uses now.
var FORMER = { ZOMATO:"ETERNAL", MOTHERSUMI:"MOTHERSON", LTI:"LTIM", MINDTREE:"LTIM", ADANITRANS:"ADANIENSOL", MCDOWELL:"UNITDSPR", "MCDOWELL-N":"UNITDSPR" };

export function searchInstruments(items, query, limit){
  var q = String(query || "").trim().toUpperCase();
  if(!q) return [];
  var renamed = FORMER[q] || null;
  var nq = norm(q);
  var max = limit || 20;
  var buckets = [[], [], [], [], []];
  var all = INDEX_ITEMS.concat(items || []);
  for(var i = 0; i < all.length; i++){
    var it = all[i];
    var s = it.sym, n = String(it.name || "").toUpperCase();
    var rank = -1;
    if(s == q || norm(s) == nq || (renamed && s == renamed)) rank = 0;
    else if(s.indexOf(q) == 0 || (nq && norm(s).indexOf(nq) == 0)) rank = 1;
    else if(n.indexOf(q) == 0 || n.indexOf(" " + q) >= 0) rank = 2;
    else if(nq.length >= 2 && norm(s).indexOf(nq) >= 0) rank = 3;
    else if(q.length >= 3 && n.indexOf(q) >= 0) rank = 4;
    if(rank >= 0) buckets[rank].push(it);
  }
  var out = [];
  for(var b = 0; b < buckets.length && out.length < max; b++){
    var list = buckets[b];
    if(b > 0) list.sort(function(x, y){ return (y.fno ? 1 : 0) - (x.fno ? 1 : 0) || x.sym.length - y.sym.length; });
    out = out.concat(list.slice(0, max - out.length));
  }
  return out;
}

export function findInstrument(sym){
  var s = String(sym || "").toUpperCase();
  var pool = INDEX_ITEMS.concat(mem ? mem.items : []);
  for(var i = 0; i < pool.length; i++) if(pool[i].sym == s) return pool[i];
  return null;
}

// React hook: { hits, ready, failed, count }
export function useStockSearch(query, limit){
  var [state, setState] = useState(function(){ return mem ? { ready:true, failed:false } : { ready:false, failed:false }; });
  useEffect(function(){
    if(mem) return;
    var live = true;
    loadInstruments().then(function(r){ if(live) setState({ ready:!!r.ok, failed:!r.ok }); });
    return function(){ live = false; };
  }, []);
  var hits = searchInstruments(mem ? mem.items : [], query, limit);
  return { hits:hits, ready:state.ready, failed:state.failed, count:mem ? mem.items.length : 0 };
}
