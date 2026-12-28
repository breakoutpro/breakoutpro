// BreakoutPro - api/news.js
// GET /api/news[?scope=india]       Indian share-market headlines only (NSE / BSE stocks, results,
//                                   FII / DII, IPOs, SEBI) from ET Markets and Mint Markets RSS.
//                                   Dec 28: every list is filtered, not only scope=india (_lib/newsScope.js).
// GET /api/news?marketaux=1         Dec 28: Marketaux India stories (photo + stock tag only), CDN-cached
//                                   30 min in market hours, 4 h outside; needs the MARKETAUX_API_KEY secret (_lib/marketaux.js).
// GET /api/news?sym=TCS&name=Tata%20Consultancy%20Services
//                                   headlines about ONE stock only: Google News RSS search for the
//                                   company, plus the market feeds, kept only when the headline names
//                                   the stock (symbol or company name).
// GET /api/news?logo=TCS             the stock's logo (the large icon its company site declares, else Google's
//                                   or DuckDuckGo's public site-icon service), read on the server and
//                                   CDN-cached a week. &why=1 lists what each source answered.
//                                   404 when the stock has no known site or the icon is missing or too
//                                   small to look sharp: the app then shows the initials badge.
// GET /api/news?img=<photo url>    Dec 25: a story photo from the publisher's own image host
//                                   (src/utils/newsPhoto.js lists the hosts), passed through and
//                                   CDN-cached a day, so the app shows the photo from its own address.
//                                   404 for any other host, a non-image or a failed fetch.
// Dec 23 (Investing.com-style cards): every item also carries image (the publisher's own photo
// from its feed, "" when none) and sym (the NSE stock the headline names, null when none).
// Zero cost: no API key is needed for RSS. If every RSS feed fails, the market feed falls back to
// the IndianAPI provider when INDIANAPI_KEY is set. Fail-closed: when nothing usable comes back,
// the answer is an honest "unavailable" with an empty list. Nothing here is stored, sample or
// invented, and a publisher is named only when its feed or item named it.
//
// Response:
//   ok:true  { ok:true, provider, sources:[...], fetchedAt, items:[{title,link,pubDate,source,summary,image,sym}] }
//   ok:false { ok:false, reason:"no_items"|"provider_error"|"bad_symbol", items:[] }
// Rules: no backtick, no triple-equals, ASCII only.

import { fillPhotos } from "./_lib/newsPhotoFill.js";
import { shrinkPhoto, photoWidth } from "./_lib/imageShrink.js";
import { fetchMarketaux, marketauxStories, mergeMarketaux, mxCacheSeconds } from "./_lib/marketaux.js";
import { publicBase } from "./_lib/social/publish.js";
import * as indian from "./_lib/providers/indianapi.js";
import { filterIndianMarketNews, dropAdviceHeadlines } from "./_lib/newsScope.js";
import { MARKET_FEEDS, stockSearchUrl, fetchFeed, mergeItems, stockKeywords, mentionsStock } from "./_lib/rss.js";
import { tagStocks } from "./_lib/newsStock.js";
import { logoDomain, pngWidth } from "../src/utils/stockLogos.js";
import { photoAllowed } from "../src/utils/newsPhoto.js";

var TIMEOUT_MS = 7000;
var CACHE = { market:null, marketAt:0, stock:{} };
var MARKET_TTL = 60000, STOCK_TTL = 180000;

var LOGO_TTL_S = 604800;
var LOGO_MIN_PX = 16;

function noLogo(res, why){
  res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=86400");
  return res.status(404).json(why ? { ok:false, reason:"no_logo", tried:why } : { ok:false, reason:"no_logo" });
}

// Width of an ICO's first image (byte 6, 0 means 256), or null when the bytes are not an ICO.
function icoWidth(b){
  if(!b || b.length < 7 || b[0] != 0 || b[1] != 0 || b[2] != 1 || b[3] != 0) return null;
  return b[6] == 0 ? 256 : b[6];
}

// Where a company's icon is looked for, best first: the large icon the company's own home page
// declares (apple-touch-icon or a sized icon), the site's /apple-touch-icon.png, then Google's and
// DuckDuckGo's public site-icon services (often only 16 px, so they come last).
function logoSources(domain, declared){
  return (declared ? [declared] : []).concat([
    "https://www." + domain + "/apple-touch-icon.png",
    "https://www.google.com/s2/favicons?sz=128&domain=" + encodeURIComponent(domain),
    "https://icons.duckduckgo.com/ip3/" + domain + ".ico"
  ]);
}

// Pure: the best icon a home page's HTML declares, as an absolute https URL, or "".
export function declaredIcon(html, base){
  if(typeof html != "string") return "";
  var links = html.match(/<link\b[^>]*>/gi) || [];
  var best = "", bestScore = 0;
  links.forEach(function(t){
    var rel = (/\srel\s*=\s*["']([^"']+)["']/i.exec(t) || [])[1] || "";
    var href = (/\shref\s*=\s*["']([^"']+)["']/i.exec(t) || [])[1] || "";
    if(!href || !/icon/i.test(rel) || /mask-icon/i.test(rel)) return;
    if(/\.svg(\?|$)/i.test(href)) return;
    var sizes = (/\ssizes\s*=\s*["']([^"']+)["']/i.exec(t) || [])[1] || "";
    var px = parseInt(sizes, 10) || (/apple-touch-icon/i.test(rel) ? 180 : 16);
    if(px < 48) return;
    var abs = "";
    try{ abs = new URL(href.replace(/&amp;/g, "&"), base).href; }catch(e){ return; }
    if(!/^https:\/\//i.test(abs)) return;
    if(px > bestScore){ best = abs; bestScore = px; }
  });
  return best;
}

async function homeIcon(domain){
  var ctl = typeof AbortController != "undefined" ? new AbortController() : null;
  var timer = ctl ? setTimeout(function(){ ctl.abort(); }, 4000) : null;
  try{
    var base = "https://www." + domain + "/";
    var r = await fetch(base, { redirect:"follow", headers:{ "User-Agent":"Mozilla/5.0 (compatible; BreakoutProLogo/1.0)", "Accept":"text/html" }, signal:ctl ? ctl.signal : undefined });
    if(!r || !r.ok) return "";
    var html = (await r.text()).slice(0, 400000);
    return declaredIcon(html, r.url || base);
  }catch(e){
    return "";
  }finally{
    if(timer) clearTimeout(timer);
  }
}

async function tryLogo(url){
  var ctl = typeof AbortController != "undefined" ? new AbortController() : null;
  var timer = ctl ? setTimeout(function(){ ctl.abort(); }, 5000) : null;
  try{
    var r = await fetch(url, { redirect:"follow", headers:{ "User-Agent":"Mozilla/5.0 (compatible; BreakoutProLogo/1.0)", "Accept":"image/*" }, signal:ctl ? ctl.signal : undefined });
    if(!r || !r.ok) return { ok:false, why:"http " + (r ? r.status : "none") };
    var type = String(r.headers.get("content-type") || "").toLowerCase().split(";")[0].trim();
    if(type.indexOf("image/") != 0) return { ok:false, why:"type " + type };
    var buf = new Uint8Array(await r.arrayBuffer());
    if(!buf.length || buf.length > 300000) return { ok:false, why:"size " + buf.length };
    var w = pngWidth(buf);
    if(w == null) w = icoWidth(buf);
    if(w != null && w < LOGO_MIN_PX) return { ok:false, why:"small " + w };
    return { ok:true, type:type, buf:buf, w:w };
  }catch(e){
    return { ok:false, why:"error" };
  }finally{
    if(timer) clearTimeout(timer);
  }
}

// The stock's logo bytes, or a 404 so the app shows initials. Never a stand-in picture.
// ?why=1 lists what each source answered (for checking a symbol's logo).
async function sendLogo(res, sym, why){
  var domain = logoDomain(sym);
  if(!domain) return noLogo(res, why ? ["no site for " + sym] : null);
  var declared = await homeIcon(domain);
  var srcs = logoSources(domain, declared), tried = declared ? [] : ["home page: no large icon declared"];
  for(var i = 0; i < srcs.length; i++){
    var got = await tryLogo(srcs[i]);
    if(got.ok){
      if(why){ res.setHeader("Cache-Control", "no-store"); return res.status(200).json({ ok:true, from:srcs[i], type:got.type, width:got.w, tried:tried }); }
      res.setHeader("Content-Type", got.type);
      res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=" + LOGO_TTL_S + ", stale-while-revalidate=" + LOGO_TTL_S);
      return res.status(200).send(Buffer.from(got.buf));
    }
    tried.push(srcs[i].split("?")[0] + ": " + got.why);
  }
  return noLogo(res, why ? tried : null);
}

function fail(res, reason){
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({ ok:false, reason:reason, items:[] });
}

async function marketRss(){
  var now = Date.now();
  if(CACHE.market && now - CACHE.marketAt < MARKET_TTL) return CACHE.market;
  var got = await Promise.all(MARKET_FEEDS.map(function(f){ return fetchFeed(f.url, f.source, { timeoutMs:TIMEOUT_MS, limit:30 }); }));
  var ok = got.filter(function(g){ return g.ok; });
  var out = { items:mergeItems(ok.map(function(g){ return g.items; }), 40), sources:ok.map(function(g){ return g.source; }) };
  // Dec 28: a story with no feed photo gets its own page's photo (newsPhotoFill.js).
  out.items = await fillPhotos(out.items).catch(function(){ return out.items; });
  // Dec 28: Marketaux fills what is still missing (photo, stock tag), when its key is set.
  var mx = await marketauxStories(publicBase()).catch(function(){ return []; });
  if(mx.length){
    var st = {};
    out.items = mergeMarketaux(out.items, mx, st);
    if(st.taken || st.rejected) console.log("[marketaux] merge tags_taken=" + (st.taken || 0) + " tags_rejected=" + (st.rejected || 0));
  }
  if(out.items.length){ CACHE.market = out; CACHE.marketAt = now; }
  return out;
}

async function indianFallback(){
  if(!process.env.INDIANAPI_KEY) return [];
  var timer = null;
  try{
    var raw = await Promise.race([
      indian.getNews(),
      new Promise(function(resolve){ timer = setTimeout(function(){ resolve(null); }, TIMEOUT_MS); })
    ]);
    if(raw == null) return [];
    return indian.normalizeNews(raw, 30);
  }catch(e){ return []; }
  finally{ if(timer) clearTimeout(timer); }
}

var PHOTO_MAX = 3000000;

// The publisher's story photo, passed through (only the allowed image hosts). Never a stand-in.
async function sendPhoto(res, url, width){
  var miss = function(){ res.setHeader("Cache-Control", "s-maxage=600"); return res.status(404).json({ ok:false, reason:"no_photo" }); };
  if(!photoAllowed(url)) return miss();
  var ctl = typeof AbortController != "undefined" ? new AbortController() : null;
  var timer = ctl ? setTimeout(function(){ ctl.abort(); }, 6000) : null;
  try{
    var r = await fetch(url, { redirect:"follow", headers:{ "User-Agent":"Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36", "Accept":"image/webp,image/jpeg,image/png;q=0.9" }, signal:ctl ? ctl.signal : undefined });
    if(!r || !r.ok) return miss();
    var type = String(r.headers.get("content-type") || "").toLowerCase().split(";")[0].trim();
    if(type.indexOf("image/") != 0 || type.indexOf("svg") >= 0) return miss();
    var buf = Buffer.from(await r.arrayBuffer());
    if(!buf.length || buf.length > PHOTO_MAX) return miss();
    // Dec 28 (his ask: "chinna size"): a card asks for the width it shows; the photo is shrunk to
    // a small WebP once and kept. If shrinking cannot run, the original photo is sent.
    var small = width ? await shrinkPhoto(buf, width) : null;
    if(small && small.length < buf.length){ buf = small; type = "image/webp"; }
    res.setHeader("Content-Type", type);
    // Dec 28 (his ask: "photo mana server lo cache chesi ivvu"): our server (Vercel CDN) keeps each
    // photo 7 days, so the publisher is asked once, not on every view. WebP/JPEG/PNG only, so the
    // kept copy suits every phone.
    res.setHeader("Cache-Control", "public, s-maxage=604800, max-age=86400, stale-while-revalidate=604800");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).send(buf);
  }catch(e){
    return miss();
  }finally{
    if(timer) clearTimeout(timer);
  }
}

export default async function handler(req, res){
  if(req.method != "GET"){
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ok:false, reason:"method", items:[] });
  }
  var q = req.query || {};
  var sym = typeof q.sym == "string" ? q.sym.trim().toUpperCase() : "";
  var name = typeof q.name == "string" ? q.name.trim().slice(0, 80) : "";
  if(q.marketaux == "1"){
    var mxr = await fetchMarketaux();
    var mxs = mxCacheSeconds();
    // stale-while-revalidate: when a slot ends, one background refresh, others get the last answer.
    res.setHeader("Cache-Control", mxr.ok ? "public, s-maxage=" + mxs + ", stale-while-revalidate=600" : "s-maxage=600");
    return res.status(200).json({ ok:mxr.ok, reason:mxr.reason, items:mxr.items });
  }
  if(typeof q.img == "string") return sendPhoto(res, q.img.slice(0, 600), photoWidth(q.w));
  if(typeof q.logo == "string"){
    var ls = q.logo.trim().toUpperCase();
    if(!/^[A-Z0-9][A-Z0-9&-]{0,19}$/.test(ls)) return noLogo(res);
    return sendLogo(res, ls, q.why == "1");
  }

  try{
    if(sym){
      if(!/^[A-Z0-9][A-Z0-9&-]{0,19}$/.test(sym)) return fail(res, "bad_symbol");
      var ck = sym + "|" + name.toLowerCase();
      var hit = CACHE.stock[ck];
      if(hit && Date.now() - hit.at < STOCK_TTL){
        res.setHeader("Cache-Control", "s-maxage=120, stale-while-revalidate=300");
        return res.status(200).json(hit.body);
      }
      var keys = stockKeywords(sym, name);
      var query = (name ? "\"" + name.replace(/"/g, "") + "\"" : sym) + " share";
      var results = await Promise.all([
        fetchFeed(stockSearchUrl(query), "", { timeoutMs:TIMEOUT_MS, limit:40 }),
        marketRss()
      ]);
      var fromSearch = results[0].items.filter(function(it){ return mentionsStock(it.title, keys); });
      var fromMarket = results[1].items.filter(function(it){ return mentionsStock(it.title, keys); });
      var items = tagStocks(dropAdviceHeadlines(mergeItems([fromSearch, fromMarket], 20)), sym);
      if(!items.length) return fail(res, "no_items");
      var body = { ok:true, provider:"RSS", sym:sym, sources:["Google News search"].concat(results[1].sources), fetchedAt:new Date().toISOString(), items:items };
      CACHE.stock[ck] = { at:Date.now(), body:body };
      res.setHeader("Cache-Control", "s-maxage=120, stale-while-revalidate=300");
      return res.status(200).json(body);
    }

    var india = q.scope == "india";
    var m = await marketRss();
    // Dec 28 (his ask: "ONLY SHARE MARKET NEWS"): every list, not only scope=india, keeps Indian
    // share-market headlines only.
    var mItems = tagStocks(dropAdviceHeadlines(filterIndianMarketNews(m.items)));
    if(mItems.length){
      res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
      return res.status(200).json({ ok:true, provider:"RSS", scope:india ? "india" : "all", sources:m.sources, fetchedAt:new Date().toISOString(), items:mItems });
    }
    var fb = await indianFallback();
    fb = filterIndianMarketNews(fb);
    fb = tagStocks(dropAdviceHeadlines(fb));
    if(fb.length){
      res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
      return res.status(200).json({ ok:true, provider:"IndianAPI", sources:["IndianAPI"], fetchedAt:new Date().toISOString(), items:fb });
    }
    return fail(res, "no_items");
  }catch(e){
    return fail(res, "provider_error");
  }
}
