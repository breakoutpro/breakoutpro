// BreakoutPro - api/_lib/social/newsShare.js
// Dec 28 (his ask): a news story shared on WhatsApp shows a proper preview - the story photo big on
// top, the headline under it, the paper's name, "Breakout Pro" with its logo and breakoutpro.in -
// and the shared link opens THAT story (a small Breakout Pro story page), not Home.
//
//   GET /api/social/news-poster?kind=sharelink&link=<story link>  -> { ok, url, image }
//   GET /story/<d>/<sig>      (rewrite to ?story=1&d=&sig=)  the story page with its OG tags
//   GET /story-img/<d>/<sig>  (rewrite to ?storyimg=1&d=&sig=) the 1200 x 630 share picture (PNG)
//
// TRUST: the headline, paper and photo come from OUR server, never from the phone that asks: the
// story is looked up in the same market RSS feeds the News page reads; a story not in them is read
// from the publisher's own page (Economic Times, Mint, Moneycontrol only). The result is signed
// (the poster signing key), so nobody can make a breakoutpro.in page with a made-up headline.
// Photos only from the publishers' image hosts (src/utils/newsPhoto.js). News only, no advice.
// Rules: no backtick, no triple-equals, ASCII only.

import { MARKET_FEEDS, fetchFeed, mergeItems } from "../rss.js";
import { photoAllowed } from "../../../src/utils/newsPhoto.js";
import { brandMarkDataUri } from "../../../src/brand/brandMark.js";
import { signPayload, verifyPayload, publicBase } from "./publish.js";
import { renderPng } from "./poster.js";

export var SHARE_W = 1200, SHARE_H = 630;
var STORY_HOSTS = ["economictimes.indiatimes.com", "www.livemint.com", "www.moneycontrol.com", "m.economictimes.com"];

function clip(s, n){ s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).trim() + "\u2026" : s; }

// Story links we accept: https on one of the publishers' own sites.
export function storyLinkAllowed(link){
  var m = /^https:\/\/([a-z0-9.-]+)\/[^\s"'<>]*$/i.exec(String(link || ""));
  return !!m && STORY_HOSTS.indexOf(m[1].toLowerCase()) >= 0 && String(link).length <= 600;
}

// "Economic Times Markets" -> "The Economic Times", "Livemint Markets" -> "Mint".
export function paperName(src, link){
  var s = String(src || "").toLowerCase() + " " + String(link || "").toLowerCase();
  if(s.indexOf("economic") >= 0 || s.indexOf("economictimes") >= 0) return "The Economic Times";
  if(s.indexOf("mint") >= 0) return "Mint";
  if(s.indexOf("moneycontrol") >= 0) return "Moneycontrol";
  return clip(src, 40);
}

// The signed payload of one story.
export function storyPayload(item){
  if(!item || !item.title || !storyLinkAllowed(item.link)) return null;
  return { k:"story", t:clip(item.title, 220), s:paperName(item.source, item.link), i:photoAllowed(item.image) ? String(item.image) : "", l:String(item.link), p:item.pubDate ? String(item.pubDate) : "" };
}
export function validStory(p){
  return !!(p && p.k == "story" && typeof p.t == "string" && p.t && typeof p.l == "string" && storyLinkAllowed(p.l) && (!p.i || photoAllowed(p.i)));
}

var FEED_CACHE = { at:0, items:[] };
async function feedItems(){
  if(FEED_CACHE.items.length && Date.now() - FEED_CACHE.at < 300000) return FEED_CACHE.items;
  var got = await Promise.all(MARKET_FEEDS.map(function(f){ return fetchFeed(f.url, f.source, { timeoutMs:6000, limit:40 }); }));
  var items = mergeItems(got.filter(function(g){ return g.ok; }).map(function(g){ return g.items; }), 120);
  if(items.length){ FEED_CACHE.items = items; FEED_CACHE.at = Date.now(); }
  return items;
}

function metaTag(html, prop){
  var re = new RegExp("<meta[^>]+(?:property|name)=[\"']" + prop.replace(/[:.]/g, "\\$&") + "[\"'][^>]*>", "i");
  var m = re.exec(html);
  if(!m) return "";
  var c = /content=["']([^"']*)["']/i.exec(m[0]);
  return c ? c[1].replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">") : "";
}

// A story that is no longer in the feeds: read the publisher's own page (title + photo).
async function fromPublisher(link){
  var ctl = typeof AbortController != "undefined" ? new AbortController() : null;
  var timer = ctl ? setTimeout(function(){ ctl.abort(); }, 6000) : null;
  try{
    var r = await fetch(link, { redirect:"follow", headers:{ "User-Agent":"Mozilla/5.0 (compatible; BreakoutProBot/1.0)", "Accept":"text/html" }, signal:ctl ? ctl.signal : undefined });
    if(!r || !r.ok) return null;
    var html = (await r.text()).slice(0, 400000);
    var title = metaTag(html, "og:title");
    if(!title) return null;
    return { title:title, link:link, image:metaTag(html, "og:image"), source:link, pubDate:metaTag(html, "article:published_time") };
  }catch(e){ return null; }
  finally{ if(timer) clearTimeout(timer); }
}

export async function findStory(link){
  if(!storyLinkAllowed(link)) return null;
  var items = await feedItems().catch(function(){ return []; });
  var hit = items.filter(function(x){ return x.link == link; })[0];
  if(!hit) hit = await fromPublisher(link);
  return storyPayload(hit);
}

export function storyUrls(p, env){
  var s = signPayload(p, env);
  if(!s) return null;
  var base = publicBase(env);
  return { url:base + "/story/" + s.d + "/" + s.sig, image:base + "/story-img/" + s.d + "/" + s.sig, d:s.d, sig:s.sig };
}
export function openStory(d, sig, env){
  var p = verifyPayload(String(d || ""), String(sig || ""), env);
  return validStory(p) ? p : null;
}

function esc(s){ return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }

// The page the shared link opens: OG tags for WhatsApp / Telegram / X, and the story itself.
export function storyHtml(p, urls){
  var photo = p.i ? "/api/news?img=" + encodeURIComponent(p.i) : "";
  var desc = p.s + " \u2022 Breakout Pro - market analysis and education \u2022 breakoutpro.in";
  return "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">" +
    "<title>" + esc(p.t) + " | Breakout Pro</title>" +
    "<meta name=\"description\" content=\"" + esc(desc) + "\">" +
    "<meta property=\"og:type\" content=\"article\"><meta property=\"og:site_name\" content=\"Breakout Pro\">" +
    "<meta property=\"og:title\" content=\"" + esc(p.t) + "\"><meta property=\"og:description\" content=\"" + esc(desc) + "\">" +
    "<meta property=\"og:url\" content=\"" + esc(urls.url) + "\">" +
    "<meta property=\"og:image\" content=\"" + esc(urls.image) + "\"><meta property=\"og:image:type\" content=\"image/png\">" +
    "<meta property=\"og:image:width\" content=\"" + SHARE_W + "\"><meta property=\"og:image:height\" content=\"" + SHARE_H + "\">" +
    "<meta name=\"twitter:card\" content=\"summary_large_image\"><meta name=\"twitter:image\" content=\"" + esc(urls.image) + "\">" +
    "<link rel=\"icon\" href=\"/icons/favicon.svg\">" +
    "<style>body{margin:0;background:#0B0F17;color:#F1F5F9;font-family:Inter,Arial,sans-serif}" +
    ".w{max-width:640px;margin:0 auto;padding:16px}.top{display:flex;align-items:center;gap:10px;font-weight:900;font-size:18px;text-transform:uppercase;letter-spacing:.3px}" +
    ".top b{color:#3B82F6}img.ph{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;margin-top:14px;background:#1B2230}" +
    "h1{font-size:22px;line-height:1.3;margin:14px 0 6px}.src{color:#A0A7B4;font-size:14px}" +
    "a.btn{display:block;text-align:center;text-decoration:none;font-weight:800;border-radius:10px;padding:13px;margin-top:12px}" +
    ".a{background:#3B82F6;color:#fff}.b{border:1px solid #2A3447;color:#F1F5F9}.d{color:#6B7280;font-size:12px;margin-top:18px}</style></head><body><div class=\"w\">" +
    "<div class=\"top\"><img src=\"" + brandMarkDataUri(28) + "\" width=\"33\" height=\"28\" alt=\"\">Breakout <b>Pro</b></div>" +
    (photo ? "<img class=\"ph\" src=\"" + esc(photo) + "\" alt=\"\">" : "") +
    "<h1>" + esc(p.t) + "</h1><div class=\"src\">" + esc(p.s) + "</div>" +
    "<a class=\"btn a\" href=\"" + esc(p.l) + "\" rel=\"noopener\">Read the full story on " + esc(p.s) + "</a>" +
    "<a class=\"btn b\" href=\"/\">Open Breakout Pro</a>" +
    "<div class=\"d\">News for information only. Not investment advice. Breakout Pro is not a SEBI registered adviser.</div>" +
    "</div></body></html>";
}

// ---- the share picture (1200 x 630) ------------------------------------------------------------
function h(type, style, children, extra){
  var props = Object.assign({ style:style || {} }, extra || {});
  if(children != null) props.children = children;
  return { type:type, props:props };
}
function row(style, children){ return h("div", Object.assign({ display:"flex", flexDirection:"row" }, style), children); }
function col(style, children){ return h("div", Object.assign({ display:"flex", flexDirection:"column" }, style), children); }
function text(style, s){ return h("div", Object.assign({ display:"flex" }, style), String(s)); }

// The story photo as a data URI (PNG / JPEG only, what the renderer can draw), or "".
async function photoUri(url){
  if(!photoAllowed(url)) return "";
  var ctl = typeof AbortController != "undefined" ? new AbortController() : null;
  var timer = ctl ? setTimeout(function(){ ctl.abort(); }, 6000) : null;
  try{
    var r = await fetch(url, { redirect:"follow", headers:{ "User-Agent":"Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36", "Accept":"image/jpeg,image/png;q=0.9" }, signal:ctl ? ctl.signal : undefined });
    if(!r || !r.ok) return "";
    var type = String(r.headers.get("content-type") || "").toLowerCase().split(";")[0].trim();
    if(type != "image/jpeg" && type != "image/png" && type != "image/jpg") return "";
    var buf = Buffer.from(await r.arrayBuffer());
    if(!buf.length || buf.length > 3000000) return "";
    return "data:" + (type == "image/png" ? "image/png" : "image/jpeg") + ";base64," + buf.toString("base64");
  }catch(e){ return ""; }
  finally{ if(timer) clearTimeout(timer); }
}

function headSize(t){ var n = t.length; return n <= 70 ? 44 : (n <= 110 ? 38 : (n <= 160 ? 33 : 29)); }

export function storyTree(p, photo){
  var BLUE = "#3B82F6";
  var top = photo
    ? h("img", { width:SHARE_W, height:360, objectFit:"cover" }, null, { src:photo, width:SHARE_W, height:360 })
    : row({ width:SHARE_W, height:360, alignItems:"center", justifyContent:"center", background:"linear-gradient(135deg, #0F1A2E 0%, #0B0F17 100%)" }, [
        h("img", { width:180, height:155 }, null, { src:brandMarkDataUri(155), width:180, height:155 })
      ]);
  return col({ width:SHARE_W, height:SHARE_H, background:"#0B0F17", fontFamily:"Geist" }, [
    top,
    col({ flex:1, padding:"22px 40px 20px", justifyContent:"space-between" }, [
      text({ fontSize:headSize(p.t), fontWeight:900, color:"#FFFFFF", lineHeight:1.18, letterSpacing:-0.5 }, p.t),
      row({ alignItems:"center", justifyContent:"space-between", width:"100%" }, [
        text({ fontSize:24, fontWeight:700, color:"#A0A7B4" }, p.s),
        row({ alignItems:"center", gap:12 }, [
          h("img", { width:44, height:38 }, null, { src:brandMarkDataUri(38), width:44, height:38 }),
          row({ fontSize:28, fontWeight:900 }, [ text({ color:"#FFFFFF" }, "Breakout\u00a0"), text({ color:BLUE }, "Pro") ]),
          text({ fontSize:24, fontWeight:700, color:"#A0A7B4", marginLeft:6 }, "breakoutpro.in")
        ])
      ])
    ])
  ]);
}

export async function storyPng(p){
  var photo = p.i ? await photoUri(p.i) : "";
  return renderPng(storyTree(p, photo), SHARE_W, SHARE_H);
}
