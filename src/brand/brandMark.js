// BreakoutPro - src/brand/brandMark.js
// The ONE Breakout Pro mark, as plain SVG strings, shared by the app header
// (components/BrandLogo.jsx), the splash, login, the daily banner, the
// server-drawn posters (api/_lib/social/poster.js) and the app icons
// (public/icons, made by scripts/make-brand-icons.mjs).
// Dec 24 (his ask, his own logo image): the slanted "B" with two speed
// dashes, redrawn as clean vector paths from his 1080 x 1080 blue logo.
//  - brandMarkSvg: the B cut out on a transparent background, in his logo
//    blue (#2563EB), for every place inside the app. No blue square there.
//  - brandTileSvg: his blue square (top #2563EB to bottom #1D4ED8) with the
//    white B, for the favicon, app / PWA icons and the shared posters.
// The B is drawn as a path (no font needed), so it looks the same in the
// browser and in the server posters. Fixed colours, the same in Light and Dark.
// Rules: no backtick, no triple-equals, ASCII only.

export var BRAND = {
  name:"Breakout Pro",
  tagline:"Trade smarter. Learn faster. Grow bigger.",
  site:"breakoutpro.in",
  // His logo blue, sampled from his logo image (top of the square). Used for
  // the B, the PRO word and every feature icon.
  logoBlue:"#2563EB",
  tile:"#2563EB",
  tileTop:"#2563EB",
  tileBottom:"#1D4ED8",
  green:"#22C55E",
  red:"#EF4444",
  blue:"#2563EB",
  // Dec 18 follow-up: stylish display font for headings and the wordmark;
  // body text stays Inter (both loaded in index.html).
  headFont:"'Plus Jakarta Sans',Inter,Arial,sans-serif"
};

// The mark on a MARK_W x MARK_H grid: the B (outer shape plus two counters,
// even-odd fill) and the two speed dashes (upper 85 percent, lower 60 percent
// strength, as in his logo).
export var MARK_W = 118;
export var MARK_H = 101.5;
var B_PATH = "M39 0.62L90.62 0.62C107.19 0.62 117.32 9.25 117.32 21.5C117.32 33.56 111.75 43.25 99.75 47.5C112.44 52.94 114.38 59.25 114.38 70C114.38 88.12 96 100.93 78 100.93L22.95 100.93ZM59.25 20.38L81.62 20.38C89.94 20.38 93.05 23.31 93.05 29.31C93.05 35.94 87.38 40.62 81 40.62L56.01 40.62ZM53.2 58.75L78.5 58.75C87.38 58.75 90.57 62.62 90.57 68.12C90.57 75.38 84.12 80.62 78 80.62L49.7 80.62Z";
var DASH_TOP = "M15.61 32.62L25.39 32.62C27.12 32.62 28.29 34.02 28.02 35.75L27.73 37.5C27.46 39.23 25.84 40.62 24.11 40.62L14.33 40.62C12.61 40.62 11.43 39.23 11.71 37.5L11.99 35.75C12.27 34.02 13.89 32.62 15.61 32.62Z";
var DASH_LOW = "M5 58.38L21.45 58.38C23.1 58.38 24.23 59.72 23.97 61.38L23.69 63.12C23.42 64.78 21.86 66.12 20.2 66.12L3.75 66.12C2.1 66.12 0.97 64.78 1.23 63.12L1.52 61.38C1.78 59.72 3.34 58.38 5 58.38Z";

function markShapes(col){
  return "<path d='" + B_PATH + "' fill='" + col + "' fill-rule='evenodd'/>" +
    "<path d='" + DASH_TOP + "' fill='" + col + "' fill-opacity='0.85'/>" +
    "<path d='" + DASH_LOW + "' fill='" + col + "' fill-opacity='0.6'/>";
}

// Width of the transparent mark for a given height (px).
export function brandMarkWidth(size){
  return Math.round((size || 32) * MARK_W / MARK_H * 10) / 10;
}

// The B on a transparent background. size = height in px; color defaults to
// his logo blue.
export function brandMarkSvg(size, color){
  var h = size || 32;
  var w = brandMarkWidth(h);
  return "<svg xmlns='http://www.w3.org/2000/svg' width='" + w + "' height='" + h + "' viewBox='0 0 " + MARK_W + " " + MARK_H + "'>" +
    markShapes(color || BRAND.logoBlue) + "</svg>";
}

// His blue square with the white B. size = px; opts.radius = corner radius on
// a 100 grid (0 = full square, used for maskable and Apple icons); opts.mark =
// how much of the square's width the B fills, in percent (default 60; the
// tiny favicon uses more so the B stays readable at 16 px).
export function brandTileSvg(size, opts){
  var s = size || 32;
  var r = opts && opts.radius != null ? opts.radius : 22;
  var mw = opts && opts.mark ? opts.mark : 60, sc = mw / MARK_W, mh = MARK_H * sc;
  var tx = (100 - mw) / 2, ty = (100 - mh) / 2;
  return "<svg xmlns='http://www.w3.org/2000/svg' width='" + s + "' height='" + s + "' viewBox='0 0 100 100'>" +
    "<defs><linearGradient id='bpTile' x1='0' y1='0' x2='0' y2='1'>" +
    "<stop offset='0' stop-color='" + BRAND.tileTop + "'/><stop offset='1' stop-color='" + BRAND.tileBottom + "'/>" +
    "</linearGradient></defs>" +
    "<rect x='0' y='0' width='100' height='100' rx='" + r + "' fill='url(#bpTile)'/>" +
    "<g transform='translate(" + tx.toFixed(2) + " " + ty.toFixed(2) + ") scale(" + sc.toFixed(5) + ")'>" + markShapes("#FFFFFF") + "</g>" +
    "</svg>";
}

function dataUri(svg){
  if(typeof Buffer != "undefined") return "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

// data: URI of his blue square logo, for an <img> (server posters, downloads).
export function brandMarkDataUri(size){
  return dataUri(brandTileSvg(size));
}
