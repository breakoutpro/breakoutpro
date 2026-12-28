// BreakoutPro - api/_lib/social/newsShare.js
// Dec 28 (his ask): a news story shared on WhatsApp shows the story's own photo big, with one thin
// black line under it (the paper's name on the left; the Breakout Pro mark, "Breakout Pro" and
// breakoutpro.in on the right). The headline is NOT on the picture: WhatsApp shows it under the
// picture from the page's title. The shared link opens THAT story (a small Breakout Pro page).
//
//   GET /api/social/news-poster?kind=sharelink&link=<story link>  -> { ok, url, image }
//   GET /story/<id>      (rewrite to ?story=1&id=)     the story page with its OG tags
//   GET /story-img/<id>  (rewrite to ?storyimg=1&id=)  the 1200 x 630 share picture (PNG)
// <id> is the publisher's story link (base64url).
//
// TRUST: only links on the publishers' own sites (Economic Times, Mint, Moneycontrol). The
// headline and photo come from OUR server: the story is looked up in the market RSS feeds the News
// page reads, else read from the publisher's own page. Nothing the phone sends is printed.
// Picture order (his rule): the feed photo, else the story page's photo (og:image), else the
// company logo when the story names a stock, else the story-kind picture (IPO / Results / Market).
// Never the Breakout Pro logo as the picture. News only, no advice.
// Rules: no backtick, no triple-equals, ASCII only.

import { MARKET_FEEDS, fetchFeed, mergeItems } from "../rss.js";
import { tagStocks } from "../newsStock.js";
import { pagePhoto } from "../newsPhotoFill.js";
import { photoAllowed } from "../../../src/utils/newsPhoto.js";
import { logoDomain } from "../../../src/utils/stockLogos.js";
import { brandMarkDataUri } from "../../../src/brand/brandMark.js";
import { storyCategory, categorySvg, CATEGORY_LABEL } from "../../../src/news/categoryArt.js";
import { publicBase } from "./publish.js";
import { renderPng } from "./poster.js";
import { jpegPhoto } from "../imageShrink.js";

export var SHARE_W = 1200, SHARE_H = 630;
// Dec 28: WhatsApp keeps the first picture it saw for a link, so each new look of the share
// picture gets a new version in its address (and in the shared link).
export var SHARE_V = "3";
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

// One story: t headline, s paper, i photo, l link, p time, y stock symbol.
export function storyPayload(item){
  if(!item || !item.title || !storyLinkAllowed(item.link)) return null;
  var sym = typeof item.sym == "string" && /^[A-Z0-9][A-Z0-9&-]{0,19}$/.test(item.sym) ? item.sym : "";
  return { t:clip(item.title, 220), s:paperName(item.source, item.link), i:photoAllowed(item.image) ? String(item.image) : "", l:String(item.link), p:item.pubDate ? String(item.pubDate) : "", y:sym };
}

export function storyId(link){ return Buffer.from(String(link || "")).toString("base64url"); }
export function linkFromId(id){
  if(!/^[A-Za-z0-9_-]{8,820}$/.test(String(id || ""))) return "";
  var link = Buffer.from(String(id), "base64url").toString("utf8");
  return storyLinkAllowed(link) ? link : "";
}

var FEED_CACHE = { at:0, items:[] };
async function feedItems(){
  if(FEED_CACHE.items.length && Date.now() - FEED_CACHE.at < 300000) return FEED_CACHE.items;
  var got = await Promise.all(MARKET_FEEDS.map(function(f){ return fetchFeed(f.url, f.source, { timeoutMs:6000, limit:40 }); }));
  var items = tagStocks(mergeItems(got.filter(function(g){ return g.ok; }).map(function(g){ return g.items; }), 120));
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
  if(hit && !hit.image) hit = Object.assign({}, hit, { image:await pagePhoto(link).catch(function(){ return ""; }) });
  return storyPayload(hit);
}

export function storyUrls(p, env){
  if(!p) return null;
  var base = publicBase(env), id = storyId(p.l);
  return { url:base + "/story/" + id + "?v=" + SHARE_V, image:base + "/story-img/" + id + "?v=" + SHARE_V, id:id };
}

function esc(s){ return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }

// The page the shared link opens: OG tags for WhatsApp / Telegram / X, and the story itself.
export function storyHtml(p, urls){
  var photo = p.i ? "/api/news?img=" + encodeURIComponent(p.i) : "";
  var desc = p.s + " \u2022 Breakout Pro \u2022 breakoutpro.in";
  return "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">" +
    "<title>" + esc(p.t) + " | Breakout Pro</title>" +
    "<meta name=\"description\" content=\"" + esc(desc) + "\">" +
    "<meta property=\"og:type\" content=\"article\"><meta property=\"og:site_name\" content=\"Breakout Pro\">" +
    "<meta property=\"og:title\" content=\"" + esc(p.t) + "\"><meta property=\"og:description\" content=\"" + esc(desc) + "\">" +
    "<meta property=\"og:url\" content=\"" + esc(urls.url) + "\">" +
    "<meta property=\"og:image\" content=\"" + esc(urls.image) + "\"><meta property=\"og:image:type\" content=\"image/jpeg\">" +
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

// "image/png" / "image/jpeg" from the file's own first bytes, "" for anything else.
export function sniffImage(buf){
  if(!buf || buf.length < 4) return "";
  if(buf[0] == 0x89 && buf[1] == 0x50 && buf[2] == 0x4E && buf[3] == 0x47) return "image/png";
  if(buf[0] == 0xFF && buf[1] == 0xD8 && buf[2] == 0xFF) return "image/jpeg";
  return "";
}

// An image as a data URI (PNG / JPEG only, what the renderer can draw), or "".
async function imageUri(url, maxBytes, log){
  var ctl = typeof AbortController != "undefined" ? new AbortController() : null;
  var timer = ctl ? setTimeout(function(){ ctl.abort(); }, 6000) : null;
  try{
    var r = await fetch(url, { redirect:"follow", headers:{ "User-Agent":"Mozilla/5.0 (compatible; BreakoutProBot/1.0; +https://breakoutpro.in)", "Accept":"image/jpeg,image/png;q=0.9" }, signal:ctl ? ctl.signal : undefined });
    if(!r || !r.ok){ if(log) log.push(url.split("?")[0] + ": http " + (r ? r.status : "none")); return ""; }
    var type = String(r.headers.get("content-type") || "").toLowerCase().split(";")[0].trim();
    if(type.indexOf("image/") != 0 && type != "application/octet-stream"){ if(log) log.push(url.split("?")[0] + ": type " + type); return ""; }
    var buf = Buffer.from(await r.arrayBuffer());
    if(!buf.length || buf.length > maxBytes){ if(log) log.push(url.split("?")[0] + ": size " + buf.length); return ""; }
    // Dec 28 (his report: black WhatsApp picture): Mint sends some PNG photos labelled image/jpeg,
    // and the renderer drew those as black. So the label is not trusted: every photo is re-encoded
    // as a real JPEG on our server; without the encoder, only bytes that really are PNG / JPEG pass.
    var jp = await jpegPhoto(buf, SHARE_W, PIC_H);
    if(jp) return "data:image/jpeg;base64," + jp.toString("base64");
    var kind = sniffImage(buf);
    if(kind) return "data:" + kind + ";base64," + buf.toString("base64");
    if(log) log.push(url.split("?")[0] + ": not a photo the renderer can draw (" + type + ")");
    return "";
  }catch(e){ if(log) log.push(url.split("?")[0] + ": error"); return ""; }
  finally{ if(timer) clearTimeout(timer); }
}

// The renderer draws only JPEG / PNG. Economic Times serves its photos as WebP; its /thumb/ address
// is the second try when the photo itself cannot be read (both are re-encoded as JPEG).
export function jpegVariants(url){
  var m = /^https:\/\/img\.etimg\.com\/photo\/msid-(\d+)(?:,imgsize-(\d+))?\.cms$/i.exec(String(url || ""));
  if(!m) return [url];
  var thumb = "https://img.etimg.com/thumb/msid-" + m[1] + ",width-1200,height-675" + (m[2] ? ",imgsize-" + m[2] : "") + ",resizemode-75/photo.jpg";
  return photoAllowed(thumb) ? [url, thumb] : [url];
}

// The picture for one story, in his order: { kind:"photo"|"logo"|"category", uri }.
export async function storyPicture(p, env, log){
  var photo = "";
  var tries = photoAllowed(p.i) ? jpegVariants(p.i) : [];
  for(var k = 0; k < tries.length && !photo; k++) photo = await imageUri(tries[k], 3000000, log);
  if(photo) return { kind:"photo", uri:photo };
  if(p.y && logoDomain(p.y)){
    var logo = await imageUri(publicBase(env) + "/api/news?logo=" + encodeURIComponent(p.y), 300000, log);
    if(logo) return { kind:"logo", uri:logo };
  }
  var cat = storyCategory(p.t, p.l);
  return { kind:"category", cat:cat, uri:"data:image/svg+xml;base64," + Buffer.from(categorySvg(cat, true)).toString("base64") };
}

var PIC_H = 556, BAR_H = SHARE_H - PIC_H;

export function storyTree(p, pic){
  pic = pic || { kind:"category", cat:"market", uri:"data:image/svg+xml;base64," + Buffer.from(categorySvg("market", true)).toString("base64") };
  var top;
  if(pic.kind == "photo") top = h("img", { width:SHARE_W, height:PIC_H, objectFit:"cover" }, null, { src:pic.uri, width:SHARE_W, height:PIC_H });
  else if(pic.kind == "logo") top = row({ width:SHARE_W, height:PIC_H, alignItems:"center", justifyContent:"center", background:"#FFFFFF" }, [
    h("img", { width:300, height:300, objectFit:"contain" }, null, { src:pic.uri, width:300, height:300 })
  ]);
  else top = row({ position:"relative", width:SHARE_W, height:PIC_H, alignItems:"center", justifyContent:"center", background:"linear-gradient(135deg, #0F1A2E 0%, #1E3A8A 100%)" }, [
    h("img", { width:600, height:390 }, null, { src:pic.uri, width:600, height:390 }),
    text({ position:"absolute", left:40, bottom:30, fontSize:44, fontWeight:900, color:"#E2E8F0", letterSpacing:1 }, (CATEGORY_LABEL[pic.cat] || "Market").toUpperCase())
  ]);
  return col({ width:SHARE_W, height:SHARE_H, background:"#000000", fontFamily:"Geist" }, [
    top,
    row({ width:SHARE_W, boxSizing:"border-box", height:BAR_H, alignItems:"center", justifyContent:"space-between", paddingLeft:30, paddingRight:30, background:"#000000" }, [
      text({ fontSize:24, fontWeight:700, color:"#E5E7EB", flexShrink:1 }, p.s),
      row({ alignItems:"center", flexShrink:0 }, [
        h("img", { width:40, height:34, marginRight:10 }, null, { src:brandMarkDataUri(34), width:40, height:34 }),
        row({ fontSize:25, fontWeight:900 }, [ text({ color:"#FFFFFF" }, "Breakout\u00a0"), text({ color:"#3B82F6" }, "Pro") ]),
        text({ fontSize:21, fontWeight:700, color:"#9CA3AF", marginLeft:14 }, "breakoutpro.in")
      ])
    ])
  ]);
}

export async function storyPng(p, env){
  return renderPng(storyTree(p, await storyPicture(p, env)), SHARE_W, SHARE_H);
}

// The share picture as a JPEG (about 100-200 KB; WhatsApp skips large pictures). PNG when the
// encoder cannot run.
export async function storyImage(p, env){
  var png = await storyPng(p, env);
  var jp = await jpegPhoto(png, SHARE_W, SHARE_H);
  return jp ? { type:"image/jpeg", buf:jp } : { type:"image/png", buf:png };
}
