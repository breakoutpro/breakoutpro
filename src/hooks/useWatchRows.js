import { useState, useEffect, useMemo } from "react";
import { useWatchlist, WATCHLIST_SEED } from "./useWatchlist";
import { useQuotes } from "../market/useQuotes.js";
import { canonicalSymbol, isIndexKey } from "../market/marketData.js";
import { liveScan } from "../market/liveScan.js";
import { parseSymbols } from "../utils/scanSymbols.js";
import { nseSessionOpen } from "../state/liveFeeds.js";

// BreakoutPro - hooks/useWatchRows.js
// Dec 31: My Watchlist as rows for Home's My Watchlist line and the header bell:
//   { sym, label, isIndex, price, chgPct, chgAbs, prevHigh, prevLow, asOf, status }
// Prices: the ONE live quote store (same numbers as the Watchlist screen). Yesterday's high / low
// for stocks: /api/scanner-data?symbols= (daily candles), re-worked with the live quote so "yesterday"
// is the session before today; fetched at most every 10 minutes and shared by every user of this hook.
// Indexes in the watchlist get price and % only (no level). Nothing is invented.
// Rules: no backtick, no triple-equals, ASCII only.

var LABELS = { NIFTY:"NIFTY", BANKNIFTY:"BANK NIFTY", SENSEX:"SENSEX", FINNIFTY:"FIN NIFTY", MIDCAP:"MIDCAP", VIX:"INDIA VIX" };
var LEVEL_MS = 600000;
var lv = { key:"", data:null, at:0, inflight:false, subs:[] };

function loadLevels(key){
  if(!key || lv.inflight) return;
  if(lv.key == key && lv.data && Date.now() - lv.at < LEVEL_MS) return;
  lv.inflight = true;
  fetch("/api/scanner-data?symbols=" + encodeURIComponent(key)).then(function(r){ return r.json(); }).then(function(j){
    if(j && j.ok && Array.isArray(j.movers)){ lv.key = key; lv.data = { movers:j.movers, rows:j.results || [] }; lv.at = Date.now(); }
  }).catch(function(){}).then(function(){
    lv.inflight = false;
    lv.subs.slice().forEach(function(fn){ fn(lv.at); });
  });
}

function useLevels(stocks){
  var key = parseSymbols(stocks).join(",");
  var [, setAt] = useState(lv.at);
  useEffect(function(){
    lv.subs.push(setAt);
    loadLevels(key);
    var id = setInterval(function(){ loadLevels(key); }, nseSessionOpen() ? LEVEL_MS : LEVEL_MS * 3);
    return function(){ clearInterval(id); lv.subs = lv.subs.filter(function(f){ return f != setAt; }); };
  }, [key]);
  return lv.key == key ? lv.data : null;
}

function num(v){ return typeof v == "number" && isFinite(v); }

export function useWatchRows(){
  var wl = useWatchlist(WATCHLIST_SEED);
  var syms = [];
  (wl.list || []).forEach(function(s){ var k = canonicalSymbol(s); if(k && syms.indexOf(k) < 0) syms.push(k); });
  var stocks = syms.filter(function(s){ return !isIndexKey(s); });
  var live = useQuotes(syms);
  var levels = useLevels(stocks);
  var rows = useMemo(function(){
    var byLv = {};
    if(levels){
      var out = liveScan(levels, live.quotes, Date.now());
      (out.movers || []).forEach(function(m){ if(m && m.sym) byLv[m.sym] = m; });
    }
    return syms.map(function(s){
      var q = live.quotes && live.quotes[s];
      var ok = q && num(q.price) && q.price > 0 && q.status != "UNAVAILABLE";
      var m = byLv[s];
      var pct = ok && num(q.changePct) ? q.changePct : null;
      var abs = ok && num(q.change) ? q.change : (ok && num(q.prevClose) && q.prevClose > 0 ? q.price - q.prevClose : null);
      return { sym:s, label:LABELS[s] || s, isIndex:isIndexKey(s), price:ok ? q.price : null, chgPct:pct, chgAbs:abs,
        prevHigh:m && num(m.prevHigh) ? m.prevHigh : null, prevLow:m && num(m.prevLow) ? m.prevLow : null,
        asOf:ok && num(q.asOf) ? q.asOf : null, status:q ? q.status : "UNAVAILABLE" };
    });
  }, [syms.join("|"), live.tick, levels]);
  return { list:wl.list, rows:rows, hasStored:wl.hasStoredWatchlist };
}
