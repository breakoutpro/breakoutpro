import { useState, useEffect, useMemo } from "react";
import { saveLast, loadLast } from "./lastSession.js";

// BreakoutPro - src/state/liveFeeds.js
// ONE shared copy of each live feed for the whole app, so Home (mobile and
// laptop), the Scanner matrix, the breadth split view and AI Market Guardian
// all show the exact same prices, % changes and timestamp.
//   useLiveScanner() - /api/scanner-data (all NIFTY 50 stocks, daily Yahoo
//                      candles; CDN-cached 60s on the server)
//   useMarketNews()  - /api/news?scope=india (Indian share-market headlines)
// How it works: a module-level store per feed. The first screen that needs a
// feed starts one fetch; every other screen subscribes to the same result.
// It refreshes every 60s while the NSE session is open (IST) and every 10
// minutes otherwise, and only while at least one screen is subscribed.
// On failure the last real snapshot is kept and marked failed; with no
// snapshot at all the state is "error". Nothing is ever invented.
// Rules: no backtick, no triple-equals, ASCII only.

export function nseSessionOpen(now){
  var d = new Date((now != null ? Number(now) : Date.now()) + 19800000);
  var day = d.getUTCDay();
  if(day == 0 || day == 6) return false;
  var mins = d.getUTCHours() * 60 + d.getUTCMinutes();
  return mins >= 540 && mins <= 940; // 09:00 to 15:40 IST
}

// Dec 19 (his ask): saveKey - the last good answer is kept on this device
// (state/lastSession.js), so the next visit starts from the last closed
// session's real data (lastSession:true) instead of blanks, and a failed
// fetch on a weekend keeps showing it.
function createStore(url, parse, openMs, closedMs, saveKey){
  var saved = saveKey ? loadLast(saveKey) : null;
  var st = saved ? { state:"ok", data:saved.data, fetchedAt:saved.at, failed:false, lastSession:true }
                 : { state:"loading", data:null, fetchedAt:null, failed:false };
  var subs = [];
  var timer = null, inflight = false;

  function emit(){ subs.slice().forEach(function(fn){ fn(st); }); }
  function schedule(){
    if(timer) clearTimeout(timer);
    if(!subs.length){ timer = null; return; }
    timer = setTimeout(load, nseSessionOpen() ? openMs : closedMs);
  }
  function load(){
    if(inflight) return;
    inflight = true;
    fetch(url).then(function(r){ return r.json(); }).then(function(j){
      var d = parse(j);
      if(d){
        var at = Date.now();
        if(saveKey) saveLast(saveKey, d, at);
        // Dec 22 (speed): same answer as the copy on screen -> keep the same
        // data object and do not wake the screens, so nothing re-renders.
        if(st.state == "ok" && !st.failed && !st.lastSession && st.data && sameData(st.data, d)){
          st = Object.assign({}, st, { fetchedAt:at });
          inflight = false; schedule();
          return "same";
        }
        st = { state:"ok", data:d, fetchedAt:at, failed:false };
      }
      else st = st.data ? Object.assign({}, st, { failed:true }) : { state:"error", data:null, fetchedAt:null, failed:true };
    }).catch(function(){
      st = st.data ? Object.assign({}, st, { failed:true }) : { state:"error", data:null, fetchedAt:null, failed:true };
    }).then(function(r){ if(r == "same") return; inflight = false; emit(); schedule(); });
  }
  function subscribe(fn){
    subs.push(fn);
    if(subs.length == 1){
      var stale = !st.fetchedAt || Date.now() - st.fetchedAt > (nseSessionOpen() ? openMs : closedMs);
      if(stale) load(); else schedule();
    }
    return function(){
      subs = subs.filter(function(f){ return f != fn; });
      if(!subs.length && timer){ clearTimeout(timer); timer = null; }
    };
  }
  return { get:function(){ return st; }, subscribe:subscribe, refresh:load };
}

// Two parsed answers carry the same data (cheap JSON compare; answers are
// at most a few hundred rows and arrive once a minute).
function sameData(a, b){
  try{ return JSON.stringify(a) == JSON.stringify(b); }catch(e){ return false; }
}

function useStore(store){
  var pair = useState(store.get());
  var setV = pair[1];
  useEffect(function(){
    setV(store.get());
    return store.subscribe(function(v){ setV(v); });
  }, []);
  return pair[0];
}

// ---- Scanner feed ---------------------------------------------------------
function parseScanner(j){
  if(!j || j.ok == false || !Array.isArray(j.results)) return null;
  return {
    rows:j.results, levels:j.levels || [], movers:j.movers || [], breadth:j.breadth || null,
    sectors:j.sectors || [], benchmark:j.benchmark || null, scanned:j.scanned != null ? j.scanned : (j.movers || []).length,
    universe:j.universe || null, generatedAt:j.generatedAt || null
  };
}
var scannerStore = createStore("/api/scanner-data", parseScanner, 60000, 600000, "scanner");

var EMPTY = [];

// Same shape the Home hook always returned, plus scanned / generatedAt / refresh.
export function useLiveScanner(){
  var s = useStore(scannerStore);
  // Dec 22: one object per store answer (memoized), so memoized cards that
  // take it as a prop skip re-rendering until the data really changes.
  return useMemo(function(){
    var d = s.data;
    return {
      state:s.state, failed:s.failed, fetchedAt:s.fetchedAt,
      rows:d ? d.rows : EMPTY, levels:d ? d.levels : EMPTY, movers:d ? d.movers : EMPTY,
      breadth:d ? d.breadth : null, sectors:d ? d.sectors : EMPTY, benchmark:d ? d.benchmark : null,
      scanned:d ? d.scanned : null, universe:d ? d.universe : null,
      generatedAt:d ? d.generatedAt : null, refresh:scannerStore.refresh
    };
  }, [s]);
}

// ---- Mid-cap swing feed (Dec 18) ------------------------------------------
// /api/scanner-data?universe=midcap: the same mover rows (EMA 20 / 50, RSI 14,
// ATR 14) for the mid-cap list, used by Home's Swing Trading card and the
// full Swing Trading screen. Refreshes every 2 minutes in session.
function parseMidcap(j){
  if(!j || j.ok == false || !Array.isArray(j.movers)) return null;
  return { movers:j.movers, scanned:j.scanned != null ? j.scanned : j.movers.length, universe:j.universe || null, generatedAt:j.generatedAt || null };
}
var midcapStore = createStore("/api/scanner-data?universe=midcap", parseMidcap, 120000, 600000, "midcap");

export function useMidcapMovers(){
  var s = useStore(midcapStore);
  return useMemo(function(){
    var d = s.data;
    return { state:s.state, movers:d ? d.movers : EMPTY, scanned:d ? d.scanned : null, universe:d ? d.universe : null, generatedAt:d ? d.generatedAt : null };
  }, [s]);
}

// ---- Today's Momentum Stocks (Dec 21) ---------------------------------------
// /api/scanner-data?universe=momentum: large / mid / small cap groups, each
// ranked best first by the 0-100 momentum score (api/_lib/momentumScore.js).
// Refreshes every 2 minutes in session; the last good answer is kept on this
// device so a weekend visit shows the last session.
function parseMomentum(j){
  if(!j || j.ok == false || !j.groups) return null;
  var g = j.groups;
  return {
    groups:{ large:g.large || [], mid:g.mid || [], small:g.small || [] },
    scanned:j.scanned || null, universe:j.universe || null, session:j.session || null,
    minListed:j.minListed != null ? j.minListed : 30, newsCount:j.newsCount || 0,
    newsSources:j.newsSources || [], generatedAt:j.generatedAt || null
  };
}
var momentumStore = createStore("/api/scanner-data?universe=momentum", parseMomentum, 120000, 600000, "momentum");

export function useMomentum(){
  var s = useStore(momentumStore);
  var d = s.data;
  return {
    state:s.state, failed:s.failed, lastSession:!!s.lastSession, fetchedAt:s.fetchedAt,
    groups:d ? d.groups : { large:[], mid:[], small:[] },
    scanned:d ? d.scanned : null, universe:d ? d.universe : null, session:d ? d.session : null,
    minListed:d ? d.minListed : 30, newsCount:d ? d.newsCount : 0, newsSources:d ? d.newsSources : [],
    generatedAt:d ? d.generatedAt : null, refresh:momentumStore.refresh
  };
}

// ---- Market-only news -------------------------------------------------------
function parseNews(j){
  if(!j || !j.ok || !Array.isArray(j.items) || !j.items.length) return null;
  return { items:j.items, sources:j.sources || [], fetchedAt:j.fetchedAt || null };
}
var newsStore = createStore("/api/news?scope=india", parseNews, 180000, 600000, "news");

export function useMarketNews(){
  var s = useStore(newsStore);
  return { state:s.state, items:s.data ? s.data.items : [], sources:s.data ? s.data.sources : [], fetchedAt:s.fetchedAt };
}
