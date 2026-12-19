// BreakoutPro - src/brand/brandMark.js
// The ONE Breakout Pro mark, as a plain SVG string, shared by the app header
// (components/BrandLogo.jsx), the splash, login, the daily banner and the
// server-drawn posters (api/_lib/social/poster.js), so every place shows the
// same logo.
// Look (Dec 18 concept): a blue rounded-square tile with a bold, slightly
// slanted white "B". The B is drawn as a path (no font needed), so it looks
// the same in the browser and in the server posters.
// Fixed colours (not theme colours) so the mark is identical in Light and Dark.
// Rules: no backtick, no triple-equals, ASCII only.

export var BRAND = {
  name:"Breakout Pro",
  tagline:"Trade smarter. Learn faster. Grow bigger.",
  site:"breakoutpro.in",
  tile:"#2563EB",
  // Dec 19 (his ask): royal blue #2563EB -> #1D4ED8, the same blue as the
  // installed app icon (public/icons), so header and home-screen icon match.
  tileTop:"#2563EB",
  tileBottom:"#1D4ED8",
  green:"#22C55E",
  red:"#EF4444",
  blue:"#2F7BFF",
  // Dec 18 follow-up: stylish display font for headings and the wordmark;
  // body text stays Inter (both loaded in index.html).
  headFont:"'Plus Jakarta Sans',Inter,Arial,sans-serif"
};

// The "B": outer shape plus two counters (even-odd fill), on a 32 x 32 grid.
var B_PATH = "M9.2 6.6H18.6C22.5 6.6 24.6 8.5 24.6 11.5C24.6 13.4 23.6 14.8 21.9 15.4C24.1 16 25.4 17.7 25.4 20C25.4 23.4 23 25.4 18.9 25.4H9.2Z" +
  "M13.6 10.3V14.1H18C19.4 14.1 20.2 13.4 20.2 12.2C20.2 11 19.4 10.3 18 10.3Z" +
  "M13.6 17.5V21.6H18.5C20 21.6 20.9 20.8 20.9 19.55C20.9 18.3 20 17.5 18.5 17.5Z";

// size: rendered width / height in px.
export function brandMarkSvg(size){
  var s = size || 32;
  return "<svg xmlns='http://www.w3.org/2000/svg' width='" + s + "' height='" + s + "' viewBox='0 0 32 32'>" +
    "<defs><linearGradient id='bpTile' x1='0' y1='0' x2='0' y2='1'>" +
    "<stop offset='0' stop-color='" + BRAND.tileTop + "'/><stop offset='1' stop-color='" + BRAND.tileBottom + "'/>" +
    "</linearGradient></defs>" +
    "<rect x='0' y='0' width='32' height='32' rx='7.5' fill='url(#bpTile)'/>" +
    "<rect x='0.6' y='0.6' width='30.8' height='30.8' rx='7' fill='none' stroke='#FFFFFF' stroke-opacity='0.18' stroke-width='1.2'/>" +
    "<g transform='translate(2.4 0) skewX(-9)'>" +
    "<path d='" + B_PATH + "' fill='#FFFFFF' fill-rule='evenodd'/>" +
    "<rect x='5.2' y='12.6' width='3' height='1.5' rx='0.6' fill='#FFFFFF' fill-opacity='0.85'/>" +
    "<rect x='4' y='17.4' width='4.2' height='1.5' rx='0.6' fill='#FFFFFF' fill-opacity='0.6'/>" +
    "</g>" +
    "</svg>";
}

// data: URI of the mark, for an <img> (server posters, downloads).
export function brandMarkDataUri(size){
  var svg = brandMarkSvg(size);
  if(typeof Buffer != "undefined") return "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
