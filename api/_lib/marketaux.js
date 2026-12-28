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

export var MX_CACHE_S = 3600;
var MEMO = { at:0, items:null };

export function marketauxKey(env){ env = env || process.env; return String(env.MARKETAUX_API_KEY || "").trim(); }

// Pure: Marketaux's answer -> [{ title, image, syms:[NSE symbols] }]
export function mxItems(json){
  var data = json && Array.isArray(json.data) ? json.data : [];
  return data.map(function(a){
    var syms = (Array.isArray(a.entities) ? a.entities : []).filter(function(e){
      return e && String(e.country || "").toLowerCase() == "in" && typeof e.symbol == "string";
    }).map(function(e){ return e.symbol.toUpperCase().replace(/\.(NS|BO|NSE|BSE)$/, ""); })
      .filter(function(s){ return /^[A-Z0-9][A-Z0-9&-]{0,19}$/.test(s); });
    return { title:String(a.title || ""), image:photoAllowed(a.image_url) ? String(a.image_url) : "", syms:syms };
  }).filter(function(x){ return x.title; });
}

// The one call to Marketaux (used by the CDN-cached route only).
export async function fetchMarketaux(env){
  var key = marketauxKey(env);
  if(!key) return { ok:false, reason:"no_key", items:[] };
  var url = "https://api.marketaux.com/v1/news/all?countries=in&filter_entities=true&must_have_entities=true&language=en&limit=3&api_token=" + encodeURIComponent(key);
  var ctl = typeof AbortController != "undefined" ? new AbortController() : null;
  var timer = ctl ? setTimeout(function(){ ctl.abort(); }, 6000) : null;
  try{
    var r = await fetch(url, { headers:{ "Accept":"application/json" }, signal:ctl ? ctl.signal : undefined });
    if(!r || !r.ok) return { ok:false, reason:"http_" + (r ? r.status : "none"), items:[] };
    return { ok:true, items:mxItems(await r.json()) };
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

function uniq(a){ return (a || []).filter(function(x, i, all){ return all.indexOf(x) == i; }); }

// Dec 28 (his ask: "Check pettu"): a Marketaux stock tag counts only when the headline itself
// names that company (it once tagged a Samsung story AXISBANK-BL). The symbol, without an exchange
// suffix such as -BL / -EQ, must appear in the headline's letters and digits.
export function headlineNames(title, sym){
  var base = String(sym || "").toUpperCase().replace(/-[A-Z0-9]{1,2}$/, "").replace(/[^A-Z0-9]/g, "");
  if(base.length < 3) return false;
  return String(title || "").toUpperCase().replace(/[^A-Z0-9]/g, "").indexOf(base) >= 0;
}

// Pure: fills a missing photo / stock tag on the RSS items from matching Marketaux stories.
export function mergeMarketaux(items, mx){
  if(!Array.isArray(mx) || !mx.length) return items;
  return (items || []).map(function(it){
    if(!it || (it.image && it.sym)) return it;
    var m = mx.filter(function(x){ return sameHeadline(it.title, x.title); })[0];
    if(!m) return it;
    var out = Object.assign({}, it);
    if(!out.image && m.image) out.image = m.image;
    var named = uniq(m.syms).filter(function(sym){ return headlineNames(it.title, sym); });
    if(!out.sym && named.length == 1) out.sym = named[0];
    return out;
  });
}

// Reads Marketaux's stories through our own cached route (base = the site address).
export async function marketauxStories(base, env){
  if(!marketauxKey(env)) return [];
  if(MEMO.items && Date.now() - MEMO.at < 1800000) return MEMO.items;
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
