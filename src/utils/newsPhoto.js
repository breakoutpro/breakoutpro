// BreakoutPro - src/utils/newsPhoto.js
// Dec 25 (his ask: "News ki inka ET, MI letters matrame unnayi. Photo pettu"): the publishers' own
// story photos (Economic Times, Mint, Moneycontrol) are shown through our server
// (/api/news?img=...) instead of straight from their image hosts. A phone that loads them
// straight can be refused by the image host or by the app's service worker refetching a
// cross-origin picture; from our own address neither happens. Only these image hosts are passed
// through, so it is not an open proxy. A photo that still fails shows the logo or initials.
// Shared by api/news.js (server) and the news cards (app).
// Rules: no backtick, no triple-equals, ASCII only.

var HOSTS = {
  "img.etimg.com": "/",
  "www.livemint.com": "/lm-img/",
  "images.moneycontrol.com": "/",
  "static-www.moneycontrol.com": "/"
};

// true when url is an https photo on one of the publishers' image hosts.
export function photoAllowed(url){
  var m = /^https:\/\/([a-z0-9.-]+)(\/[^\s"'<>]*)$/i.exec(String(url || ""));
  if(!m) return false;
  var path = HOSTS[m[1].toLowerCase()];
  return !!path && m[2].indexOf(path) == 0 && m[2].indexOf("..") < 0;
}

// The address the app loads a story photo from ("" when there is no usable photo).
// Dec 28: w = the width the card shows (CSS px); the server sends a small copy (2x for sharp
// phones), so a list of thumbnails stays light.
export function photoSrc(url, w){
  if(!photoAllowed(url)) return "";
  var n = Math.round(Number(w) * 2);
  return "/api/news?img=" + encodeURIComponent(url) + (n > 0 ? "&w=" + n : "");
}
