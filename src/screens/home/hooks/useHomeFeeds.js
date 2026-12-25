import { useEffect, useState } from "react";
import { getMarketStatus } from "../../../utils/marketStatus";

// BreakoutPro - home/hooks/useHomeFeeds.js
// Small shared fetch hooks for the Dec 25 Home (his ask):
//   useWhyMoving()   - /api/market?action=why         (refresh every 3 min while the market is open)
//   useWhyFor(sym)   - /api/market?action=why&symbol= (one stock, for search)
//   useBigDeals()    - /api/market?action=deals       (refresh every 10 min)
//   useCalendar()    - /api/market?action=calendar    (results today + NIFTY expiry, every 15 min)
// One copy of each answer is shared by every screen that asks (module memory), so Home, search and
// the stock page never fetch the same thing twice at once. A failed fetch keeps the last good answer;
// with none, the hook returns null and the section is not drawn (his rule: no data -> hide).
// Rules: no backtick, no triple-equals, ASCII only.

var store = {};

function load(url, maxAge){
  var s = store[url] || (store[url] = { at:0, data:null, p:null, subs:[] });
  if(s.p || (s.data && Date.now() - s.at < maxAge)) return;
  s.p = fetch(url, { headers:{ "Accept":"application/json" } }).then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; }).then(function(j){
    s.p = null;
    if(j && j.ok != false){ s.data = j; s.at = Date.now(); }
    else if(!s.data){ s.data = j || { ok:false }; s.at = Date.now() - maxAge + 60000; }
    s.subs.slice().forEach(function(f){ f(s.data); });
  });
}

function marketOpen(){
  try{ var m = getMarketStatus(); return m.status == "open" || m.status == "preopen"; }catch(e){ return false; }
}

export function useFeed(url, openMs, closedMs){
  var [data, setData] = useState(function(){ var s = url ? store[url] : null; return s ? s.data : null; });
  useEffect(function(){
    if(!url) { setData(null); return; }
    var s = store[url] || (store[url] = { at:0, data:null, p:null, subs:[] });
    var sub = function(d){ setData(d); };
    s.subs.push(sub);
    if(s.data) setData(s.data);
    var age = function(){ return marketOpen() ? openMs : closedMs; };
    load(url, age());
    var id = setInterval(function(){ load(url, age()); }, 30000);
    return function(){ clearInterval(id); s.subs = s.subs.filter(function(f){ return f != sub; }); };
  }, [url]);
  return data && data.ok != false ? data : null;
}

export function useWhyMoving(){ return useFeed("/api/market?action=why", 3 * 60000, 30 * 60000); }
export function useWhyFor(sym){
  var ok = typeof sym == "string" && /^[A-Z0-9][A-Z0-9&-]{0,19}$/.test(sym);
  return useFeed(ok ? "/api/market?action=why&symbol=" + encodeURIComponent(sym) : null, 3 * 60000, 20 * 60000);
}
export function useBigDeals(){ return useFeed("/api/market?action=deals", 10 * 60000, 30 * 60000); }
export function useCalendar(){ return useFeed("/api/market?action=calendar", 15 * 60000, 30 * 60000); }

// A clock that ticks every 30 s (for the expiry countdown and the deals 7 PM rule).
export function useNow(ms){
  var [now, setNow] = useState(Date.now());
  useEffect(function(){
    var id = setInterval(function(){ setNow(Date.now()); }, ms || 30000);
    return function(){ clearInterval(id); };
  }, [ms]);
  return now;
}
