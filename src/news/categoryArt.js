// BreakoutPro - news/categoryArt.js
// Dec 28 (his ask: "Em lekapothe matrame category photo pettu (IPO, Results, Market ani). Mana app
// logo photo ga eppudu pettaku"): the LAST stand-in for a news story with no photo of its own and
// no company logo. A plain drawn picture of the story's kind (IPO bell, results bars, market
// candles). Never the Breakout Pro logo. Used by the app (news cards, Home) and by the server
// (the WhatsApp share picture), so both show the same picture.
// Rules: no backtick, no triple-equals, ASCII only.

export var CATEGORY_LABEL = { ipo:"IPO", results:"Results", market:"Market" };

// "ipo" | "results" | "market", from the headline and link.
export function storyCategory(title, link){
  var s = " " + String(title || "").toLowerCase() + " " + String(link || "").toLowerCase() + " ";
  if(/[^a-z]ipos?[^a-z]|listing gain|grey market premium|\/ipos?\//.test(s)) return "ipo";
  if(/results|quarterly|net profit|q[1-4] (profit|earnings|results)|q[1-4]fy|earnings|\/earnings\//.test(s)) return "results";
  return "market";
}

var ICON = {
  // a bell
  ipo:"<path d='M200 70c-34 0-58 26-58 62v40l-18 30h152l-18-30v-40c0-36-24-62-58-62z' fill='none' stroke='#93C5FD' stroke-width='12' stroke-linejoin='round'/>" +
      "<path d='M178 214c4 14 12 22 22 22s18-8 22-22' fill='none' stroke='#93C5FD' stroke-width='12' stroke-linecap='round'/>" +
      "<circle cx='200' cy='58' r='9' fill='#93C5FD'/>",
  // rising bars
  results:"<rect x='110' y='160' width='34' height='60' rx='5' fill='#60A5FA'/><rect x='162' y='126' width='34' height='94' rx='5' fill='#818CF8'/>" +
      "<rect x='214' y='96' width='34' height='124' rx='5' fill='#60A5FA'/><rect x='266' y='62' width='34' height='158' rx='5' fill='#A5B4FC'/>" +
      "<path d='M96 230h220' stroke='#64748B' stroke-width='6' stroke-linecap='round'/>",
  // candles and a trend line
  market:"<path d='M128 82v128M184 60v120M240 96v118M296 50v110' stroke='#94A3B8' stroke-width='5'/>" +
      "<rect x='114' y='112' width='28' height='70' rx='4' fill='#60A5FA'/><rect x='170' y='82' width='28' height='70' rx='4' fill='#FBBF24'/>" +
      "<rect x='226' y='120' width='28' height='66' rx='4' fill='#60A5FA'/><rect x='282' y='70' width='28' height='62' rx='4' fill='#A5B4FC'/>" +
      "<path d='M100 200L160 160L220 176L310 104' fill='none' stroke='#E2E8F0' stroke-width='6' stroke-linecap='round' stroke-linejoin='round' opacity='0.7'/>"
};

// The picture as SVG text (400 x 260, no text in it; the label is drawn by whoever shows it).
// bare: no background (the share picture draws its own, edge to edge).
export function categorySvg(cat, bare){
  var k = ICON[cat] ? cat : "market";
  return "<svg xmlns='http://www.w3.org/2000/svg' width='400' height='260' viewBox='0 0 400 260'>" +
    "<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#0F1A2E'/><stop offset='1' stop-color='#1E3A8A'/></linearGradient></defs>" +
    (bare ? "" : "<rect width='400' height='260' fill='url(#g)'/>") + ICON[k] + "</svg>";
}

export function categoryDataUri(cat){
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(categorySvg(cat));
}
