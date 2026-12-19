import { useState, useEffect } from "react";
import { sessionAt } from "../alerts/alertEngine.js";
import { toBars, aggregate, detectSignals, signalText, eventKey, isFresh, BOT_TIMEFRAMES } from "../alerts/candleBot.js";
import { loadSmartWatch, activeSmart } from "./useSmartWatch.js";
import { callAlerts, getDevice } from "../alerts/alertsClient.js";
import { speak as engineSpeak, scriptLang } from "../alerts/voiceEngine.js";

// BreakoutPro - useMarketBackgroundRun.js
// AI Candlestick and Voice Alert Bot (client side).
// Every 60 seconds during NSE market hours it reads REAL completed candles for the Smart
// Watchlist stocks (plus NIFTY and BANK NIFTY if switched on) from /api/market?action=candles,
// builds 1m / 3m / 5m / 10m / 15m bars, and when a new candle pattern or breakout forms it
//   - shows a notification through the service worker (sw.js), and
//   - speaks it with the browser's Web Speech voice.
// Honest limits (also shown in the app): it runs while Breakout Pro is open or was recently
// switched away from. Android may pause a browser app in the background, and voice usually
// works only while the app is on screen. Candles are Yahoo data, delayed a few minutes.
// Rules: no backtick, no triple-equals, ASCII only.

var SETTINGS_KEY = "bp_bot_settings";
var LOG_KEY = "bp_bot_log";
var SEEN_KEY = "bp_bot_seen";
var EVT = "bp_bot_event";
var POLL_MS = 60000;
var SRV_SEEN_KEY = "bp_bot_srv_seen";

// Server mode: once background alerts are switched on (bp_bot_server = 1 and this browser has a
// device credential), the SERVER finds the patterns on a schedule and sends phone notifications
// even when the app is closed. While the app is open this hook only reads the server's new alerts,
// adds them to the log and speaks them, so the same candle is never detected twice.
function serverOn(){ try{ return localStorage.getItem("bp_bot_server") == "1" && !!getDevice(); }catch(e){ return false; } }
function serverTick(settings){
  return callAlerts("get", {}).then(function(res){
    if(!res.ok) return null;
    var last = 0; try{ last = Number(localStorage.getItem(SRV_SEEN_KEY) || 0); }catch(e){}
    var hist = (res.json.history || []).filter(function(h){ return h && h.bot && h.at > last; });
    var first = !last;
    var maxAt = last;
    hist.slice().reverse().forEach(function(h){
      if(h.at > maxAt) maxAt = h.at;
      if(first) return;                 // first read after switching on: do not replay old alerts
      var text = h.title || h.voice || (h.symbol + " alert");
      pushLog({ sym:h.symbol, tf:h.timeframe || "", id:h.event, direction:h.direction, text:text, zone:h.zone || null, at:h.at, server:true });
      if(settings.push && !res.json.subscriptions) notify("Breakout Pro Alert", text, h.symbol);
      if(settings.voice) speak(h.voice || text);
    });
    if(first && !maxAt) maxAt = Date.now();
    try{ localStorage.setItem(SRV_SEEN_KEY, String(maxAt)); }catch(e){}
    return res.json;
  }, function(){ return null; });
}

var DEFAULTS = { enabled:true, voice:true, push:true, indices:true, tfs:BOT_TIMEFRAMES.slice() };

export function loadBotSettings(){
  try{
    var s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
    if(!s || typeof s != "object") return Object.assign({}, DEFAULTS);
    var out = Object.assign({}, DEFAULTS, s);
    if(!Array.isArray(out.tfs)) out.tfs = DEFAULTS.tfs.slice();
    return out;
  }catch(e){ return Object.assign({}, DEFAULTS); }
}
export function saveBotSettings(s){
  try{ localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); }catch(e){}
  try{ window.dispatchEvent(new CustomEvent(EVT, { detail:{ type:"settings" } })); }catch(e){}
}
export function loadBotLog(){
  try{ var a = JSON.parse(localStorage.getItem(LOG_KEY) || "[]"); return Array.isArray(a) ? a : []; }catch(e){ return []; }
}
function pushLog(item){
  var a = loadBotLog();
  a.unshift(item);
  try{ localStorage.setItem(LOG_KEY, JSON.stringify(a.slice(0, 40))); }catch(e){}
  try{ window.dispatchEvent(new CustomEvent(EVT, { detail:{ type:"alert", item:item } })); }catch(e){}
}
function loadSeen(){
  try{ var o = JSON.parse(localStorage.getItem(SEEN_KEY) || "{}"); return o && typeof o == "object" ? o : {}; }catch(e){ return {}; }
}
function saveSeen(o){
  var now = Date.now(), keep = {};
  Object.keys(o).forEach(function(k){ if(now - o[k] < 86400000) keep[k] = o[k]; });
  try{ localStorage.setItem(SEEN_KEY, JSON.stringify(keep)); }catch(e){}
}

function speak(text){
  try{
    // Language from the text's own script (Telugu, Hindi, Tamil, Kannada), else Indian English.
    // Queued, not cancelled, so two alerts in a row are both heard.
    engineSpeak(text, scriptLang(text) || "en", { cancel:false });
  }catch(e){}
}

function notify(title, body, sym){
  try{
    if(typeof Notification == "undefined" || Notification.permission != "granted") return;
    var opts = { body:body, tag:"bp-bot-" + sym, icon:"/icons/icon-192.png", badge:"/icons/icon-192.png", data:{ url:"/", symbol:sym } };
    if(navigator.serviceWorker && navigator.serviceWorker.ready){
      navigator.serviceWorker.ready.then(function(reg){
        if(reg.active) reg.active.postMessage({ type:"bp-bot-alert", title:title, body:body, tag:opts.tag, symbol:sym, url:"/" });
        else reg.showNotification(title, opts);
      }).catch(function(){ try{ new Notification(title, opts); }catch(er){} });
    } else {
      new Notification(title, opts);
    }
  }catch(e){}
}

export function requestBotNotifications(){
  try{
    if(typeof Notification == "undefined") return Promise.resolve("unsupported");
    if(Notification.permission != "default") return Promise.resolve(Notification.permission);
    return Notification.requestPermission();
  }catch(e){ return Promise.resolve("unsupported"); }
}

function getCandles(sym, frame){
  return fetch("/api/market?action=candles&symbol=" + encodeURIComponent(sym) + "&frame=" + frame)
    .then(function(r){ return r.json(); })
    .then(function(j){ return j && j.ok && j.data ? toBars(j.data.candles) : []; })
    .catch(function(){ return []; });
}

// Index option contracts ("NIFTY-25600-CE", nearest expiry) have no Yahoo candles: they are read
// from the Pro chart feed (Dhan), one request per timeframe, and only COMPLETED candles are kept.
var OPTION_KEY = /^(NIFTY|BANKNIFTY|FINNIFTY|SENSEX)-\d{3,6}-(CE|PE)$/;
function getProBars(sym, min, now){
  return fetch("/api/market?action=procandles&symbol=" + encodeURIComponent(sym) + "&tf=" + min + "m")
    .then(function(r){ return r.json(); })
    .then(function(j){
      if(!j || !j.ok || !j.candles) return [];
      return toBars(j.candles.map(function(r){ return { time:r[0], open:r[1], high:r[2], low:r[3], close:r[4], volume:r[5] }; }))
        .filter(function(b){ return b.t + min * 60000 <= now; });
    })
    .catch(function(){ return []; });
}
function scanOption(sym, settings, seen, now){
  var tfs = (settings.tfs || []).filter(function(m){ return BOT_TIMEFRAMES.indexOf(m) >= 0; });
  return Promise.all(tfs.map(function(m){ return getProBars(sym, m, now); })).then(function(all){
    var fired = [];
    tfs.forEach(function(min, i){
      var res = detectSignals(all[i]);
      if(!res.ok || !isFresh(res.barTime, min, now, 60000)) return;
      res.signals.forEach(function(sig){
        var key = eventKey(sym, min, sig);
        if(seen[key]) return;
        seen[key] = now;
        fired.push({ sym:sym, tf:min, id:sig.id, direction:sig.direction, text:signalText(sym, min, sig), barTime:sig.t, at:now });
      });
    });
    return fired;
  });
}

// One scan of one symbol. Returns the new signals that were alerted.
function scanSymbol(sym, settings, seen, now, cache){
  if(OPTION_KEY.test(sym)) return scanOption(sym, settings, seen, now);
  var tfs = settings.tfs || [];
  var needOne = tfs.indexOf(1) >= 0 || tfs.indexOf(3) >= 0 || tfs.indexOf(10) >= 0;
  var minute = Math.floor(now / 60000);
  var jobs = [];
  jobs.push(needOne ? getCandles(sym, "1m") : Promise.resolve([]));
  var c5 = cache[sym + "|5"], c15 = cache[sym + "|15"];
  jobs.push(tfs.indexOf(5) >= 0 && (!c5 || minute % 5 == 1) ? getCandles(sym, "5m") : Promise.resolve(c5 || []));
  jobs.push(tfs.indexOf(15) >= 0 && (!c15 || minute % 15 == 1) ? getCandles(sym, "15m") : Promise.resolve(c15 || []));
  return Promise.all(jobs).then(function(r){
    var b1 = r[0];
    cache[sym + "|5"] = r[1]; cache[sym + "|15"] = r[2];
    var series = {};
    if(tfs.indexOf(1) >= 0) series[1] = b1;
    if(tfs.indexOf(3) >= 0) series[3] = aggregate(b1, 3, now);
    if(tfs.indexOf(10) >= 0) series[10] = aggregate(b1, 10, now);
    if(tfs.indexOf(5) >= 0) series[5] = r[1];
    if(tfs.indexOf(15) >= 0) series[15] = r[2];
    var fired = [];
    Object.keys(series).forEach(function(k){
      var min = Number(k), bars = series[k];
      var res = detectSignals(bars);
      if(!res.ok || !isFresh(res.barTime, min, now)) return;
      res.signals.forEach(function(sig){
        var key = eventKey(sym, min, sig);
        if(seen[key]) return;
        seen[key] = now;
        fired.push({ sym:sym, tf:min, id:sig.id, direction:sig.direction, text:signalText(sym, min, sig), barTime:sig.t, at:now });
      });
    });
    return fired;
  });
}

export function botSymbols(settings, isPro){
  var list = activeSmart(loadSmartWatch(), isPro);
  if(settings.indices) list = ["NIFTY", "BANKNIFTY"].concat(list.filter(function(s){ return s != "NIFTY" && s != "BANKNIFTY"; }));
  return list;
}

// Mount once in App. Returns live status for the Smart Watchlist screen.
export function useMarketBackgroundRun(isPro, active){
  var [status, setStatus] = useState({ running:false, session:"CLOSED", lastScan:null, symbols:[] });
  useEffect(function(){
    var stopped = false, timer = null, busy = false, cache = {};
    function tick(){
      if(stopped) return;
      var settings = loadBotSettings();
      var now = Date.now();
      var session = sessionAt(now);
      var syms = settings.enabled ? botSymbols(settings, isPro) : [];
      if(active == false || !settings.enabled || session != "OPEN" || !syms.length || busy){
        setStatus({ running:false, session:session, lastScan:null, symbols:syms, enabled:settings.enabled });
        return;
      }
      busy = true;
      if(serverOn()){
        serverTick(settings).then(function(j){
          setStatus({ running:!!j, server:true, session:session, lastScan:Date.now(), symbols:syms, enabled:true });
        }).catch(function(){}).then(function(){ busy = false; });
        return;
      }
      var seen = loadSeen();
      var chain = Promise.resolve([]);
      syms.forEach(function(sym){
        chain = chain.then(function(acc){ return scanSymbol(sym, settings, seen, now, cache).then(function(f){ return acc.concat(f); }); });
      });
      chain.then(function(fired){
        saveSeen(seen);
        fired.forEach(function(ev){
          pushLog(ev);
          if(settings.push) notify("Breakout Pro Alert", ev.text, ev.sym);
          if(settings.voice) speak(ev.text);
        });
        setStatus({ running:true, session:session, lastScan:Date.now(), symbols:syms, enabled:true });
      }).catch(function(){}).then(function(){ busy = false; });
    }
    tick();
    timer = setInterval(tick, POLL_MS);
    function onVis(){ if(!document.hidden) tick(); }
    try{ document.addEventListener("visibilitychange", onVis); }catch(e){}
    return function(){
      stopped = true;
      if(timer) clearInterval(timer);
      try{ document.removeEventListener("visibilitychange", onVis); }catch(e){}
    };
  }, [isPro, active]);
  return status;
}

export function useBotLog(){
  var [log, setLog] = useState(loadBotLog);
  useEffect(function(){
    function on(){ setLog(loadBotLog()); }
    try{ window.addEventListener(EVT, on); }catch(e){}
    return function(){ try{ window.removeEventListener(EVT, on); }catch(e){} };
  }, []);
  return log;
}
