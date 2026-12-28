// BreakoutPro - api/_lib/marketaux.js
// Dec 28 (his ask: "MARKET AUX API ADD CHEY ... India stock news matrame ... photo + stock tag kosam
// use chey. Rojuki 100 calls matrame, anduke mana server cache cheyali"):
//   - The key is read from the Vercel secret MARKETAUX_API_KEY. It is never written in code, and
//     without it everything here does nothing (the news feed works as before).
//   - Marketaux is asked only by GET /api/news?marketaux=1, which our CDN keeps for an hour, so
//     it is asked about once an hour (well under 100 a day), never once per user.
//   - Its India stock stories are used only to fill a missing photo and a missing stock tag on an
//     RSS story with the same headline. No story is added from it.
// Rules: no backtick, no triple-equals, ASCII only.

import { photoAllowed } from "../../src/utils/newsPhoto.js";
import { NEWS_KEYS } from "./momentumUniverse.js";

export var MX_CACHE_S = 1800; // market-hours slot; see mxCacheSeconds

// Dec 28 (his ask): one Marketaux call every 30 minutes in market hours (Mon-Fri 9:00-15:30 IST),
// every 4 hours outside them, so a day stays near 19 calls (limit he set: 25). Returns how many
// seconds our server may keep the last answer, ending at the next half-hour slot.
export function mxCacheSeconds(nowMs){
  var ist = new Date((nowMs || Date.now()) + 19800000);
  var day = ist.getUTCDay(), mins = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  var secIn = ist.getUTCSeconds();
  var market = day >= 1 && day <= 5 && mins >= 540 && mins < 930;
  if(market) return Math.max(60, (30 - mins % 30) * 60 - secIn);
  var left = 240 * 60;
  if(day >= 1 && day <= 5 && mins < 540) left = Math.min(left, (540 - mins) * 60 - secIn);
  return Math.max(60, left);
}
var MEMO = { at:0, items:null };

export function marketauxKey(env){ env = env || process.env; return String(env.MARKETAUX_API_KEY || "").trim(); }

var CO_WORDS = /\b(limited|ltd|inc|corporation|corp|company|co|plc|india|the)\b/g;

function spaced(t){ return " " + String(t || "").toUpperCase().replace(/[^A-Z0-9&]+/g, " ").replace(/\s+/g, " ").trim() + " "; }

// Every way a story may write this company: the NSE symbol (without an exchange suffix such as
// -BL / -EQ), our own company words (HDFCBANK: "hdfc bank"), Marketaux's company name, that name
// without Limited / Ltd, and its first word when it is an all-capitals short form (HDFC, ICICI).
export function companyAliases(sym, name){
  var base = String(sym || "").toUpperCase().replace(/-[A-Z0-9]{1,2}$/, "");
  var out = [];
  function add(a){ a = spaced(a).trim(); if(a.length >= 3 && out.indexOf(a) < 0) out.push(a); }
  add(base);
  (NEWS_KEYS[base] || []).forEach(add);
  var nm = String(name || "");
  if(nm){
    add(nm);
    var short = nm.toLowerCase().replace(CO_WORDS, " ").replace(/[.,]/g, " ").trim();
    add(short);
    var first = nm.trim().split(/\s+/)[0] || "";
    if(/^[A-Z&]{3,}$/.test(first)) add(first);
  }
  return out;
}

// Dec 28 (his rules): a Marketaux stock tag counts only when the headline or summary names that
// company by one of its aliases. It once tagged a Samsung story AXISBANK-BL.
export function storyNames(text, sym, name){
  var t = spaced(text);
  if(companyAliases(sym, name).some(function(a){ return t.indexOf(" " + a + " ") >= 0; })) return true;
  // the symbol written as 2 or 3 words ("Cyient DLM" for CYIENTDLM)
  var base = String(sym || "").toUpperCase().replace(/-[A-Z0-9]{1,2}$/, "").replace(/[^A-Z0-9]/g, "");
  var w = t.trim().split(" ");
  for(var i = 0; i < w.length; i++){
    if(w.slice(i, i + 2).join("") == base || w.slice(i, i + 3).join("") == base) return true;
  }
  return false;
}

// Kept for the earlier test: headline names the symbol (no company name known).
export function headlineNames(title, sym){ return storyNames(title, sym, ""); }

function cleanSym(s){ return String(s || "").toUpperCase().replace(/\.(NS|BO|NSE|BSE)$/, ""); }

// Pure: Marketaux's answer -> { items:[{ title, image, syms, names }], kept, rejected:[...] }
// A tag the story's own headline or summary does not name is dropped here and counted.
export function mxCheck(json){
  var data = json && Array.isArray(json.data) ? json.data : [];
  var kept = 0, rejected = [];
  var items = data.map(function(a){
    var title = String(a.title || ""), text = title + " " + String(a.description || a.snippet || "");
    var syms = [], names = {}, seen = {};
    (Array.isArray(a.entities) ? a.entities : []).forEach(function(e){
      if(!e || String(e.country || "").toLowerCase() != "in" || typeof e.symbol != "string") return;
      // India stocks only: mutual fund units and ETFs (type mutualfund / etf) are no stock tag.
      if(e.type && String(e.type).toLowerCase() != "equity") return;
      // Live answer on Dec 28 sent Axis Mutual Fund units (AXISCBGPG, AXISHETF) without a fund type,
      // so a name that says fund or ETF is no stock tag either.
      if(/\b(mutual fund|fund|funds|etf|etfs|index fund|fof)\b/i.test(String(e.name || ""))) return;
      var sym = cleanSym(e.symbol);
      if(!/^[A-Z0-9][A-Z0-9&-]{0,19}$/.test(sym) || seen[sym]) return;
      seen[sym] = 1;
      if(!storyNames(text, sym, e.name)){ rejected.push(sym + " on: " + title.slice(0, 60)); return; }
      syms.push(sym); names[sym] = String(e.name || ""); kept++;
    });
    return { title:title, image:photoAllowed(a.image_url) ? String(a.image_url) : "", syms:syms, names:names };
  }).filter(function(x){ return x.title; });
  return { items:items, kept:kept, rejected:rejected };
}

export function mxItems(json){ return mxCheck(json).items; }

// The one call to Marketaux (used by the CDN-cached route only).
var INFLIGHT = null;

// Two requests on one server at the same moment share one Marketaux call.
export function fetchMarketaux(env){
  if(INFLIGHT) return INFLIGHT;
  INFLIGHT = callMarketaux(env).finally(function(){ INFLIGHT = null; });
  return INFLIGHT;
}

async function callMarketaux(env){
  var key = marketauxKey(env);
  if(!key) return { ok:false, reason:"no_key", items:[] };
  var url = "https://api.marketaux.com/v1/news/all?countries=in&filter_entities=true&must_have_entities=true&language=en&limit=3&entity_types=equity&api_token=" + encodeURIComponent(key);
  var ctl = typeof AbortController != "undefined" ? new AbortController() : null;
  var timer = ctl ? setTimeout(function(){ ctl.abort(); }, 6000) : null;
  try{
    var r = await fetch(url, { headers:{ "Accept":"application/json" }, signal:ctl ? ctl.signal : undefined });
    if(!r || !r.ok) return { ok:false, reason:"http_" + (r ? r.status : "none"), items:[] };
    var chk = mxCheck(await r.json());
    // One line per call, so the day's calls and rejected tags can be counted in the logs.
    console.log("[marketaux] call stories=" + chk.items.length + " tags_kept=" + chk.kept + " tags_rejected=" + chk.rejected.length + (chk.rejected.length ? " rejected=" + JSON.stringify(chk.rejected) : ""));
    return { ok:true, items:chk.items };
  }catch(e){ return { ok:false, reason:"error", items:[] }; }
  finally{ if(timer) clearTimeout(timer); }
}

function words(t){ return String(t || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(function(w){ return w.length > 2; }); }

// Pure: true when two headlines are the same story (same words, at least 80 percent overlap).
export function sameHeadline(a, b){
  var A = words(a), B = words(b);
  if(A.length < 4 || B.length < 4) return false;
  var set = {}; B.forEach(function(w){ set[w] = 1; });
  var hit = A.filter(function(w){ return set[w]; }).length;
  return hit / Math.max(A.length, B.length) >= 0.8;
}

// Pure: fills a missing photo / stock tag on the RSS items from matching Marketaux stories.
// The tag must also be named in that RSS story's own headline or summary; otherwise the story
// keeps no tag (the news stays). stats, when given, counts tags taken and turned down.
export function mergeMarketaux(items, mx, stats){
  if(!Array.isArray(mx) || !mx.length) return items;
  return (items || []).map(function(it){
    if(!it || (it.image && it.sym)) return it;
    var m = mx.filter(function(x){ return sameHeadline(it.title, x.title); })[0];
    if(!m) return it;
    var out = Object.assign({}, it);
    if(!out.image && m.image) out.image = m.image;
    if(!out.sym){
      var text = it.title + " " + (it.summary || "");
      var named = (m.syms || []).filter(function(sym){ return storyNames(text, sym, m.names ? m.names[sym] : ""); });
      if(stats){ stats.taken = (stats.taken || 0) + (named.length == 1 ? 1 : 0); stats.rejected = (stats.rejected || 0) + ((m.syms || []).length - named.length); }
      if(named.length == 1) out.sym = named[0];
    }
    return out;
  });
}

// Reads Marketaux's stories through our own cached route (base = the site address).
export async function marketauxStories(base, env){
  if(!marketauxKey(env)) return [];
  if(MEMO.items && Date.now() - MEMO.at < mxCacheSeconds() * 1000) return MEMO.items;
  var ctl = typeof AbortController != "undefined" ? new AbortController() : null;
  var timer = ctl ? setTimeout(function(){ ctl.abort(); }, 4000) : null;
  try{
    var r = await fetch(base + "/api/news?marketaux=1", { signal:ctl ? ctl.signal : undefined });
    var j = r && r.ok ? await r.json() : null;
    var items = j && j.ok && Array.isArray(j.items) ? j.items : [];
    MEMO = { at:Date.now(), items:items };
    return items;
  }catch(e){ return []; }
  finally{ if(timer) clearTimeout(timer); }
}
