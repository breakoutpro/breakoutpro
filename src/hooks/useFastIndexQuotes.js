import { useEffect, useState } from "react";
import { getMarketStatus } from "../utils/marketStatus";

// BreakoutPro - hooks/useFastIndexQuotes.js
// Dec 28 (his ask): Home's numbers move on their own, without a page refresh and without the
// screen blinking - the strip prices, Range Intelligence and Candle Psychology follow the live
// index price. Only the numbers change (React updates the text in place).
// How fast: one small request for NIFTY, SENSEX, BANK NIFTY and VIX every FAST_MS while the market
// is open and the page is on screen (/api/market?action=snapshot&fast=1: 2 s server + CDN cache,
// so many phones together still reach the price source about once every 2 s). Every second for
// every phone would go past the free hosting plan's request limit and the quote source's limit,
// so 5 s was the first step. Dec 29 (his ask, after checking the source): Angel One gives a fresh
// exchange-timed price on every 2 s server check, so the page now asks every 3 s. Market closed or
// page hidden: no requests at all.
// Market Mood keeps its own 10 s update (it needs the full market data).
// Returns { NIFTY:{ price, change, changePct, open, high, low, prevClose, at }, ... } or {}.
// Rules: no backtick, no triple-equals, ASCII only.

export var FAST_MS = 3000;
export var FAST_SYMS = ["NIFTY", "SENSEX", "BANKNIFTY", "VIX"];
var store = { value:{}, subs:[], timer:null, inflight:false };

function isNum(v){ return typeof v == "number" && isFinite(v); }
function marketOpen(){ try{ var s = getMarketStatus().status; return s == "open" || s == "muhurat"; }catch(e){ return false; } }

function load(){
  if(store.inflight) return;
  if(typeof document != "undefined" && document.hidden) return;
  if(!marketOpen()) return;
  store.inflight = true;
  fetch("/api/market?action=snapshot&fast=1&symbols=" + FAST_SYMS.join(","))
    .then(function(r){ return r.json(); })
    .then(function(j){
      store.inflight = false;
      var q = j && j.ok && j.data ? j.data.quotes : null;
      if(!q) return;
      var out = {}, now = Date.now();
      FAST_SYMS.forEach(function(k){
        var x = q[k];
        if(x && isNum(x.price) && x.price > 0) out[k] = { price:x.price, change:isNum(x.change) ? x.change : null, changePct:isNum(x.changePct) ? x.changePct : null,
          open:isNum(x.open) ? x.open : null, asOf:isNum(x.asOf) ? x.asOf : null, high:isNum(x.high) ? x.high : null, low:isNum(x.low) ? x.low : null, prevClose:isNum(x.prevClose) ? x.prevClose : null, at:now };
      });
      if(!Object.keys(out).length) return;
      store.value = Object.assign({}, store.value, out);
      store.subs.forEach(function(f){ f(store.value); });
    })
    .catch(function(){ store.inflight = false; });
}

export function useFastIndexQuotes(){
  var [v, setV] = useState(store.value);
  useEffect(function(){
    store.subs.push(setV);
    if(!store.timer){ load(); store.timer = setInterval(load, FAST_MS); }
    return function(){
      store.subs = store.subs.filter(function(f){ return f != setV; });
      if(!store.subs.length && store.timer){ clearInterval(store.timer); store.timer = null; }
    };
  }, []);
  return v;
}

// Pure: the market store payload with the fast prices laid over the index quotes (price, change,
// and the day's high / low stretched to the new price), so Range and Candle use the newest price.
// A fast price older than 30 s is ignored.
export function withFastPrices(data, fast, now){
  if(!data || !data.indices || !fast) return data;
  var t = now == null ? Date.now() : now;
  var idx = Object.assign({}, data.indices), changed = false;
  Object.keys(fast).forEach(function(k){
    var f = fast[k], q = idx[k];
    if(!f || !q || t - f.at > 30000 || !isNum(f.price)) return;
    var hi = isNum(q.high) ? Math.max(q.high, f.price) : f.price;
    var lo = isNum(q.low) ? Math.min(q.low, f.price) : f.price;
    var pct = isNum(f.changePct) ? f.changePct : (isNum(q.prevClose) && q.prevClose > 0 ? Math.round((f.price - q.prevClose) / q.prevClose * 10000) / 100 : q.chgPct);
    idx[k] = Object.assign({}, q, { ltp:f.price, high:hi, low:lo, chgPct:pct });
    changed = true;
  });
  return changed ? Object.assign({}, data, { indices:idx }) : data;
}
