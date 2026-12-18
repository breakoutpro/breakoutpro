// BreakoutPro - api/_lib/social/data.js
// Live inputs for the auto news poster: publisher RSS headlines, NIFTY 50 + index quotes, and the
// LTP of the story's symbol (Dhan first, the shared Yahoo quote layer as fallback).
// Nothing is invented: a value no source gave stays null and the poster says "Data unavailable".
// Rules: no backtick, no triple-equals, ASCII only.

import { MARKET_FEEDS, fetchFeed, mergeItems } from "../rss.js";
import { filterIndianMarketNews } from "../newsScope.js";
import { getQuotes } from "../marketFeed.js";
import { dhanPost, indexSecurity } from "../providers/dhan.js";
import { securityIdFor } from "../instruments.js";
import { NIFTY50_SYMBOLS } from "./newsPicker.js";

var INDICES = ["NIFTY", "SENSEX", "BANKNIFTY"];

function withTimeout(p, ms, fallback){
  var timer = null;
  return Promise.race([
    p,
    new Promise(function(resolve){ timer = setTimeout(function(){ resolve(fallback); }, ms); })
  ]).finally(function(){ if(timer) clearTimeout(timer); });
}

// Latest Indian share-market headlines from the free publisher feeds (same feeds as /api/news).
export async function latestNews(){
  var got = await Promise.all(MARKET_FEEDS.map(function(f){ return fetchFeed(f.url, f.source, { timeoutMs:7000, limit:40 }); }));
  var ok = got.filter(function(g){ return g.ok; });
  var items = mergeItems(ok.map(function(g){ return g.items; }), 80);
  var scoped = filterIndianMarketNews(items);
  return { items:Array.isArray(scoped) ? scoped : items, sources:ok.map(function(g){ return g.source; }) };
}

// NIFTY 50 stocks + the three indices, one batch from the shared quote layer.
// Returns { SYM: { price, changePct, volume } } (only symbols that returned a real price).
// extra: more app symbols to add to the same batch (for example ["VIX"] for the daily banner).
export async function marketQuotes(extra){
  var r = await withTimeout(getQuotes(NIFTY50_SYMBOLS.concat(INDICES, extra || [])), 9000, null).catch(function(){ return null; });
  var out = {};
  if(!r || !r.quotes) return out;
  Object.keys(r.quotes).forEach(function(k){
    var q = r.quotes[k];
    if(q && typeof q.price == "number" && q.price > 0) out[k] = { price:q.price, changePct:q.changePct, volume:q.volume, asOf:q.asOf };
  });
  return out;
}

function num(v){ var n = Number(v); return isFinite(n) ? n : null; }

// LTP + % change for one symbol from Dhan's quote API. Null when Dhan cannot answer.
export async function dhanLtp(sym){
  var seg = null, id = null;
  var ix = indexSecurity(sym);
  if(ix){ seg = ix.seg; id = ix.id; }
  else {
    id = await withTimeout(securityIdFor(sym), 6000, null).catch(function(){ return null; });
    seg = "NSE_EQ";
  }
  if(!id) return null;
  var body = {}; body[seg] = [Number(id)];
  var r = await withTimeout(dhanPost("/marketfeed/quote", body), 6000, null).catch(function(){ return null; });
  if(!r || !r.ok || !r.json || !r.json.data || !r.json.data[seg]) return null;
  var rows = r.json.data[seg];
  var row = rows[id] || rows[String(id)];
  if(!row) return null;
  var ltp = num(row.last_price);
  if(!ltp || ltp <= 0) return null;
  var prev = row.ohlc ? num(row.ohlc.close) : null;
  var chg = num(row.net_change);
  if(chg == null && prev) chg = ltp - prev;
  var base = prev || (chg != null ? ltp - chg : null);
  var pct = chg != null && base ? (chg / base) * 100 : null;
  return { ltp:ltp, changePct:pct, source:"Dhan" };
}

// Story symbol -> { ltp, changePct, source } or null.
export async function storyQuote(sym, quotes){
  var d = await dhanLtp(sym).catch(function(){ return null; });
  if(d) return d;
  var q = quotes ? quotes[sym] : null;
  if(q && q.price > 0) return { ltp:q.price, changePct:typeof q.changePct == "number" ? q.changePct : null, source:"Market data" };
  return null;
}

// Market wrap inputs from the same quotes.
export function buildWrap(quotes, now){
  var indices = INDICES.map(function(s){
    var q = quotes[s];
    return { sym:s, ltp:q ? q.price : null, changePct:q && typeof q.changePct == "number" ? q.changePct : null };
  });
  var movers = NIFTY50_SYMBOLS.filter(function(s){ return quotes[s] && typeof quotes[s].changePct == "number"; })
    .map(function(s){ return { sym:s, changePct:quotes[s].changePct }; });
  var adv = 0, dec = 0;
  movers.forEach(function(m){ if(m.changePct > 0) adv++; else if(m.changePct < 0) dec++; });
  var sorted = movers.slice().sort(function(a, b){ return b.changePct - a.changePct; });
  var d = new Date(now + 330 * 60000);
  var mon = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getUTCMonth()];
  return {
    indices:indices,
    breadth: movers.length >= 10 ? { adv:adv, dec:dec, scanned:movers.length } : null,
    gainers: sorted.filter(function(m){ return m.changePct > 0; }).slice(0, 3),
    losers: sorted.slice().reverse().filter(function(m){ return m.changePct < 0; }).slice(0, 3),
    dateLabel: d.getUTCDate() + " " + mon + " " + d.getUTCFullYear()
  };
}
