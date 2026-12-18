// BreakoutPro - src/brand/brandMark.js
// The ONE Breakout Pro mark, as a plain SVG string, shared by the app header
// (components/BrandLogo.jsx) and the server-drawn posters and daily banner
// (api/_lib/social/poster.js), so every place shows the same logo.
// Look: a flat version of the phone app icon - a dark rounded tile, candles
// climbing from red to green, and a green arrow breaking out to the top right.
// Fixed colours (not theme colours) so the mark is identical in Light and Dark.
// Rules: no backtick, no triple-equals, ASCII only.

export var BRAND = {
  name:"Breakout Pro",
  tagline:"See the Move. Spot the Opportunity.",
  site:"breakoutpro.in",
  tile:"#0B1220",
  green:"#22C55E",
  red:"#EF4444",
  blue:"#3B82F6"
};

// size: rendered width / height in px (the drawing is a 32 x 32 grid).
export function brandMarkSvg(size){
  var s = size || 32;
  var G = BRAND.green, R = BRAND.red;
  function candle(x, top, h, wickTop, wickBot, col){
    return "<line x1='" + (x + 1.4) + "' y1='" + wickTop + "' x2='" + (x + 1.4) + "' y2='" + wickBot + "' stroke='" + col + "' stroke-width='1'/>" +
      "<rect x='" + x + "' y='" + top + "' width='2.8' height='" + h + "' rx='0.6' fill='" + col + "'/>";
  }
  return "<svg xmlns='http://www.w3.org/2000/svg' width='" + s + "' height='" + s + "' viewBox='0 0 32 32'>" +
    "<rect x='0.5' y='0.5' width='31' height='31' rx='7.5' fill='" + BRAND.tile + "' stroke='" + G + "' stroke-opacity='0.55'/>" +
    candle(5.6, 18.5, 5, 16.8, 25.6, R) +
    candle(10.2, 16.2, 6, 14.4, 24.2, G) +
    candle(14.8, 13.4, 7, 11.6, 22.4, G) +
    candle(19.4, 10.4, 8, 8.6, 20.2, G) +
    "<path d='M4.5 24.5 C12 23.5 19 18 25.6 7.2' stroke='" + G + "' stroke-width='2.1' fill='none' stroke-linecap='round'/>" +
    "<path d='M21.4 7.4 L25.9 6.6 L26.4 11.1' stroke='" + G + "' stroke-width='2.1' fill='none' stroke-linecap='round' stroke-linejoin='round'/>" +
    "</svg>";
}

// data: URI of the mark, for an <img> (server posters, downloads).
export function brandMarkDataUri(size){
  var svg = brandMarkSvg(size);
  if(typeof Buffer != "undefined") return "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
