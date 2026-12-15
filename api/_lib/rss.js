// BreakoutPro - api/_lib/rss.js
// Free market-news RSS feeds (no API key, no cost) and a small, strict RSS parser.
// Every headline comes from the publisher's own feed. A field the feed did not give is left
// empty, never invented. A feed that does not answer is skipped, never replaced.
// Rules: no backtick, no triple-equals, ASCII only.

import { parseNewsTime } from "./providers/indianapi.js";

// Official free market RSS feeds of Indian business publishers.
export var MARKET_FEEDS = [
  { source:"Economic Times Markets", url:"https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms" },
  { source:"Moneycontrol Markets",   url:"https://www.moneycontrol.com/rss/marketreports.xml" },
  { source:"Livemint Markets",       url:"https://www.livemint.com/rss/markets" }
];

// Google News RSS search, used only to find headlines about ONE stock. Each item names its
// real publisher in its own <source> tag; that publisher is what the app shows.
export function stockSearchUrl(query){
  return "https://news.google.com/rss/search?q=" + encodeURIComponent(query) + "&hl=en-IN&gl=IN&ceid=IN:en";
}

var ENT = { amp:"&", lt:"<", gt:">", quot:"\"", apos:"'", nbsp:" " };
export function decodeEntities(s){
  if(typeof s != "string") return "";
  return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, function(all, code){
    if(code.charAt(0) == "#"){
      var n = code.charAt(1) == "x" || code.charAt(1) == "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      if(!isFinite(n) || n <= 0) return "";
      // keep ASCII; map common typographic marks to ASCII, drop the rest
      if(n < 128) return String.fromCharCode(n);
      if(n == 8216 || n == 8217) return "'";
      if(n == 8220 || n == 8221) return "\"";
      if(n == 8211 || n == 8212) return "-";
      if(n == 8377) return "Rs ";
      return String.fromCharCode(n);
    }
    var k = code.toLowerCase();
    return Object.prototype.hasOwnProperty.call(ENT, k) ? ENT[k] : all;
  });
}

function stripCdata(s){
  var m = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(s);
  return m ? m[1] : s;
}
function tag(block, name){
  var rx = new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + name + ">", "i");
  var m = rx.exec(block);
  if(!m) return "";
  var v = stripCdata(m[1]);
  v = v.replace(/<[^>]+>/g, " ");
  return decodeEntities(decodeEntities(v)).replace(/\s+/g, " ").trim();
}

// Pure: RSS XML text -> [{ title, link, pubDate (ISO or ""), source, summary }]
// summary is the feed's own <description> text (tags removed, max 400 chars), "" when absent
// or when it only repeats the title.
// fallbackSource is used only when the item has no <source> of its own.
export function parseRss(xml, fallbackSource, limit){
  if(typeof xml != "string" || xml.indexOf("<item") < 0) return [];
  var out = [];
  var max = limit || 30;
  var rx = /<item[\s>][\s\S]*?<\/item>/gi, m;
  while((m = rx.exec(xml)) && out.length < max){
    var b = m[0];
    var title = tag(b, "title");
    if(!title) continue;
    var link = tag(b, "link");
    if(!/^https?:\/\//i.test(link)) link = "";
    var src = tag(b, "source") || fallbackSource || "";
    // Google News titles end with " - Publisher"; drop that tail when it repeats the source.
    if(src && title.length > src.length + 3 && title.slice(-(src.length + 3)) == " - " + src) title = title.slice(0, -(src.length + 3)).trim();
    var summary = tag(b, "description");
    if(summary && summary.toLowerCase().indexOf(title.toLowerCase().slice(0, 40)) == 0 && summary.length < title.length + 20) summary = "";
    if(summary.length > 400) summary = summary.slice(0, 397).replace(/\s+\S*$/, "") + "...";
    out.push({ title:title, link:link, pubDate:parseNewsTime(tag(b, "pubDate")), source:src, summary:summary });
  }
  return out;
}

// Newest first; items with no time go last. Same title from two feeds is kept once.
export function mergeItems(lists, limit){
  var all = [], seen = {};
  lists.forEach(function(l){ (l || []).forEach(function(it){
    var k = it.title.toLowerCase().replace(/[^a-z0-9]/g, "");
    if(!k || seen[k]) return;
    seen[k] = 1; all.push(it);
  }); });
  all.sort(function(a, b){
    var ta = a.pubDate ? Date.parse(a.pubDate) : 0, tb = b.pubDate ? Date.parse(b.pubDate) : 0;
    return tb - ta;
  });
  return all.slice(0, limit || 30);
}

// Words that identify one stock in a headline: the NSE symbol and the distinctive words of
// its company name (generic words like "Ltd", "India", "Bank" alone do not count).
var GENERIC = { ltd:1, limited:1, india:1, indian:1, industries:1, company:1, corporation:1, corp:1, the:1, and:1, of:1, bank:1, services:1, enterprises:1, inc:1, co:1 };
// Group names shared by many listed companies: on their own they do not identify one stock.
var GROUPS = { tata:1, adani:1, bajaj:1, hdfc:1, birla:1, mahindra:1, reliance:0, jindal:1, godrej:1, hinduja:1, murugappa:1, icici:1, sbi:1, kotak:1, axis:0, larsen:0 };
export function stockKeywords(sym, name){
  var keys = [];
  if(typeof sym == "string" && sym.trim()) keys.push(sym.trim().toLowerCase());
  if(typeof name == "string" && name.trim()){
    var clean = name.replace(/[^A-Za-z0-9& ]/g, " ").replace(/\s+/g, " ").trim();
    var noSuffix = clean.replace(/\s+(ltd|limited|inc|corp|corporation)$/i, "").trim();
    if(noSuffix) keys.push(noSuffix.toLowerCase());
    var words = clean.split(" ").filter(function(w){ return w && !GENERIC[w.toLowerCase()]; });
    if(words.length >= 2) keys.push(words.slice(0, 2).join(" ").toLowerCase());
    if(words.length && !GROUPS[words[0].toLowerCase()]) keys.push(words[0].toLowerCase());
  }
  return keys.filter(function(k, i){ return k.length >= 3 && keys.indexOf(k) == i; });
}
export function mentionsStock(title, keys){
  if(typeof title != "string") return false;
  var t = " " + title.toLowerCase().replace(/[^a-z0-9& ]/g, " ") + " ";
  for(var i = 0; i < keys.length; i++){ if(t.indexOf(" " + keys[i] + " ") >= 0) return true; }
  return false;
}

export async function fetchFeed(url, source, opts){
  opts = opts || {};
  var f = opts.fetchImpl || fetch;
  var ms = opts.timeoutMs || 6000;
  var ctl = typeof AbortController != "undefined" ? new AbortController() : null;
  var timer = ctl ? setTimeout(function(){ ctl.abort(); }, ms) : null;
  try{
    var r = await f(url, { headers:{ "User-Agent":"Mozilla/5.0 (compatible; BreakoutProNews/1.0)", "Accept":"application/rss+xml, application/xml, text/xml" }, signal: ctl ? ctl.signal : undefined });
    if(!r || !r.ok) return { ok:false, source:source, items:[] };
    var text = await r.text();
    var items = parseRss(text, source, opts.limit || 30);
    return { ok:items.length > 0, source:source, items:items };
  }catch(e){
    return { ok:false, source:source, items:[] };
  }finally{
    if(timer) clearTimeout(timer);
  }
}
