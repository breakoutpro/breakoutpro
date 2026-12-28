// BreakoutPro - api/_lib/newsPhotoFill.js
// Dec 28 (his ask: "Mundu RSS feed lo photo unda chudu ... ledu ante original news link open chesi
// aa page og:image teesuko"): step 2 of the story photo. A market feed story that comes with no
// photo gets the photo its own page declares (og:image), read once by the server and remembered,
// so phones never fetch the publisher's page. Only the publishers' own pages (Economic Times, Mint,
// Moneycontrol) are read, and only a photo on their own image hosts is kept (src/utils/newsPhoto.js).
// A page that has none leaves the story without a photo (the app then shows the company logo or
// the story-kind picture). Nothing is invented.
// Rules: no backtick, no triple-equals, ASCII only.

import { photoAllowed } from "../../src/utils/newsPhoto.js";

var PAGE_HOSTS = ["economictimes.indiatimes.com", "m.economictimes.com", "www.livemint.com", "www.moneycontrol.com"];
var MAX_PER_CALL = 6, TIMEOUT_MS = 3500, MEMO_MAX = 400;
var MEMO = {}; // link -> photo url ("" = page has none)
var memoKeys = [];

export function pageAllowed(link){
  var m = /^https:\/\/([a-z0-9.-]+)\/[^\s"'<>]*$/i.exec(String(link || ""));
  return !!m && PAGE_HOSTS.indexOf(m[1].toLowerCase()) >= 0 && String(link).length <= 600;
}

// Pure: the og:image (or twitter:image) a page declares, "" when none.
export function ogImage(html){
  var tags = String(html || "").match(/<meta\b[^>]*>/gi) || [];
  var found = { og:"", tw:"" };
  tags.forEach(function(t){
    var p = /(?:property|name)=["'](og:image(?::url|:secure_url)?|twitter:image(?::src)?)["']/i.exec(t);
    var c = /content=["']([^"']+)["']/i.exec(t);
    if(!p || !c) return;
    var v = c[1].replace(/&amp;/g, "&").trim();
    if(/^og:/i.test(p[1])){ if(!found.og) found.og = v; } else if(!found.tw) found.tw = v;
  });
  return found.og || found.tw;
}

function remember(link, url){
  if(!(link in MEMO)){ memoKeys.push(link); if(memoKeys.length > MEMO_MAX) delete MEMO[memoKeys.shift()]; }
  MEMO[link] = url;
}

export async function pagePhoto(link){
  if(!pageAllowed(link)) return "";
  if(link in MEMO) return MEMO[link];
  var ctl = typeof AbortController != "undefined" ? new AbortController() : null;
  var timer = ctl ? setTimeout(function(){ ctl.abort(); }, TIMEOUT_MS) : null;
  try{
    var r = await fetch(link, { redirect:"follow", headers:{ "User-Agent":"Mozilla/5.0 (compatible; BreakoutProBot/1.0)", "Accept":"text/html" }, signal:ctl ? ctl.signal : undefined });
    if(!r || !r.ok) return "";
    var img = ogImage((await r.text()).slice(0, 300000));
    img = photoAllowed(img) ? img : "";
    remember(link, img);
    return img;
  }catch(e){ return ""; }
  finally{ if(timer) clearTimeout(timer); }
}

// Items with no photo get their page's photo (newest first, a few per call). Returns new items.
export async function fillPhotos(items){
  var list = Array.isArray(items) ? items.slice() : [];
  var todo = [];
  list.forEach(function(it, i){
    if(it && !it.image && pageAllowed(it.link)){
      if(it.link in MEMO){ if(MEMO[it.link]) list[i] = Object.assign({}, it, { image:MEMO[it.link] }); }
      else if(todo.length < MAX_PER_CALL) todo.push(i);
    }
  });
  if(!todo.length) return list;
  var got = await Promise.all(todo.map(function(i){ return pagePhoto(list[i].link).catch(function(){ return ""; }); }));
  todo.forEach(function(i, k){ if(got[k]) list[i] = Object.assign({}, list[i], { image:got[k] }); });
  return list;
}
