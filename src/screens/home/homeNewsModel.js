// BreakoutPro - home/homeNewsModel.js
// Dec 24 (his ask): Home shows only news that matters to an Indian trader, in this order:
//   1 "Watchlist News"     headlines about the stocks in his watchlist
//   2 "NIFTY / BANKNIFTY"   index headlines (NIFTY, BANK NIFTY, SENSEX, FIN NIFTY, GIFT NIFTY)
//   3 "Results Today"       results / earnings headlines published in the last 24 hours
// Global and crypto stories (Bitcoin and the like) never reach Home. A group with no headline is
// left out, and when every group is empty Home shows no news section at all (no empty box).
// Pure: no React, no fetch, no clock read (now is passed in). Items are parsed feed items
// (hooks/newsParse.js parseItems shape: title, link, pubDateRaw, sym, ...). Nothing is invented.
// Rules: no backtick, no triple-equals, ASCII only.

var HOUR = 3600000;
var CRYPTO_RX = /\b(bitcoin|btc|crypto|cryptocurrenc(y|ies)|ethereum|ether|dogecoin|solana|stablecoin)\b/i;
var INDEX_RX = /\b(nifty|sensex|bank\s?nifty|fin\s?nifty|gift\s?nifty)\b/i;
var RESULTS_RX = /\b(q[1-4](\s?fy\s?\d{2,4})?|results?|earnings|quarterly|net profit|profit after tax)\b/i;
var INDEX_SYMS = { NIFTY:1, BANKNIFTY:1, FINNIFTY:1, SENSEX:1, MIDCAP:1, VIX:1 };

export var GROUP_TITLES = { watch:"Watchlist News", index:"NIFTY / BANKNIFTY", results:"Results Today" };
export var GROUP_MAX = { watch:4, index:3, results:3 };
export var GROUP_AGE_H = { watch:72, index:24, results:24 };

function ageOk(n, now, hours){
  var ms = n && n.pubDateRaw ? Date.parse(n.pubDateRaw) : NaN;
  if(!isFinite(ms)) return false;
  return now - ms <= hours * HOUR && ms - now < HOUR;
}

function esc(s){ return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

// Stock symbols of a watchlist (indices dropped: their news is the NIFTY group).
export function watchStocks(list){
  var out = [];
  (list || []).forEach(function(s){
    var k = String(s || "").trim().toUpperCase();
    if(k && !INDEX_SYMS[k] && k.indexOf("NIFTY") < 0 && out.indexOf(k) < 0) out.push(k);
  });
  return out;
}

// Does a headline belong to one of the watchlist stocks? Returns the symbol or null.
// names: { SYM: "Company name" } (optional, from the instruments list).
export function watchSymOf(n, syms, names){
  if(!n || !n.title) return null;
  if(n.sym && syms.indexOf(n.sym) >= 0) return n.sym;
  for(var i = 0; i < syms.length; i++){
    var s = syms[i];
    if(s.length >= 3 && new RegExp("\\b" + esc(s) + "\\b").test(n.title)) return s;
    var nm = names && names[s] ? String(names[s]).replace(/\b(limited|ltd\.?|industries|corporation|company)\b/gi, "").replace(/\s+/g, " ").trim() : "";
    if(nm.length >= 4 && new RegExp("\\b" + esc(nm) + "\\b", "i").test(n.title)) return s;
  }
  return null;
}

// feed: parsed Indian market feed items; watchFeed: parsed items from the per-stock news searches
// (each already about one stock, sym set); list: the watchlist; names: optional company names.
// Returns [{ key, title, items }] in display order, only groups with at least one headline.
export function homeNewsGroups(feed, watchFeed, list, names, now){
  var t = typeof now == "number" ? now : Date.now();
  var syms = watchStocks(list);
  var seen = {};
  function fresh(n){
    if(!n || !n.title || CRYPTO_RX.test(n.title + " " + (n.summary || ""))) return false;
    var k = (n.link || n.title).toLowerCase();
    if(seen[k]) return false;
    return true;
  }
  function take(arr, key){
    var out = [];
    arr.forEach(function(n){
      if(out.length >= GROUP_MAX[key] || !fresh(n) || !ageOk(n, t, GROUP_AGE_H[key])) return;
      seen[(n.link || n.title).toLowerCase()] = true;
      out.push(n);
    });
    return out;
  }
  function byTime(a, b){ return (Date.parse(b.pubDateRaw) || 0) - (Date.parse(a.pubDateRaw) || 0); }

  var watchPool = [];
  (feed || []).forEach(function(n){ var s = syms.length ? watchSymOf(n, syms, names) : null; if(s) watchPool.push(Object.assign({}, n, { sym:n.sym || s })); });
  (watchFeed || []).forEach(function(n){ if(n && n.sym && syms.indexOf(n.sym) >= 0) watchPool.push(n); });
  watchPool.sort(byTime);
  var watch = take(watchPool, "watch");
  var index = take((feed || []).filter(function(n){ return n && INDEX_RX.test(n.title); }), "index");
  var results = take((feed || []).filter(function(n){ return n && RESULTS_RX.test(n.title); }), "results");
  return [["watch", watch], ["index", index], ["results", results]]
    .filter(function(g){ return g[1].length; })
    .map(function(g){ return { key:g[0], title:GROUP_TITLES[g[0]], items:g[1] }; });
}

// Dec 25 (his ask): "Latest News" on Home = the 5 newest headlines (no crypto, no repeats).
export var HOME_NEWS_MAX = 5;
export function latestNews(items, max){
  var seen = {}, out = [];
  (items || []).slice().sort(function(a, b){ return (Date.parse(b.pubDateRaw) || 0) - (Date.parse(a.pubDateRaw) || 0); }).forEach(function(n){
    if(out.length >= (max || HOME_NEWS_MAX) || !n || !n.title || CRYPTO_RX.test(n.title)) return;
    var k = n.title.toLowerCase().replace(/\W+/g, " ").trim();
    if(seen[k]) return;
    seen[k] = true;
    out.push(n);
  });
  return out;
}
