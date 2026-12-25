// BreakoutPro - components/news/newsSource.js
// Dec 25 (his ask): every news item shows the publisher's full name ("The Economic Times", never a
// cut or a feed label like "Economic Times Markets") and the publisher's own logo, and the News page
// groups items into Market, Results, Stocks and Economy.
// Pure helpers (no React), shared by Home's Latest News and the News page.
// Rules: no backtick, no triple-equals, ASCII only.

// Feed labels and short names -> the publisher's full name, and its web site (for the logo).
var PUBLISHERS = [
  { rx:/^(the )?economic ?times( markets)?$|^et ?markets$/i, name:"The Economic Times", site:"economictimes.indiatimes.com" },
  { rx:/^moneycontrol( markets)?$/i, name:"Moneycontrol", site:"moneycontrol.com" },
  { rx:/^(live ?mint( markets)?|mint)$/i, name:"Mint", site:"livemint.com" },
  { rx:/^business ?standard$/i, name:"Business Standard", site:"business-standard.com" },
  { rx:/^(the )?financial ?express$/i, name:"The Financial Express", site:"financialexpress.com" },
  { rx:/^(the )?hindu ?business ?line$|^businessline$/i, name:"The Hindu BusinessLine", site:"thehindubusinessline.com" },
  { rx:/^cnbc ?tv18$/i, name:"CNBC TV18", site:"cnbctv18.com" },
  { rx:/^ndtv ?profit$/i, name:"NDTV Profit", site:"ndtvprofit.com" },
  { rx:/^business ?today$/i, name:"Business Today", site:"businesstoday.in" },
  { rx:/^zee ?business$/i, name:"Zee Business", site:"zeebiz.com" },
  { rx:/^reuters$/i, name:"Reuters", site:"reuters.com" },
  { rx:/^(the )?times of india$/i, name:"The Times of India", site:"timesofindia.indiatimes.com" },
  { rx:/^(the )?hindu$/i, name:"The Hindu", site:"thehindu.com" },
  { rx:/^india ?today$/i, name:"India Today", site:"indiatoday.in" },
  { rx:/^news18$/i, name:"News18", site:"news18.com" }
];

function known(source){
  var s = String(source || "").trim();
  for(var i = 0; i < PUBLISHERS.length; i++){ if(PUBLISHERS[i].rx.test(s)) return PUBLISHERS[i]; }
  return null;
}

// The publisher's full name, as the feed or our list names it. "" when unknown.
export function fullSource(source){
  var k = known(source);
  return k ? k.name : String(source || "").trim();
}

// The publisher's site: the feed's own (item.site), else the one we know for that name.
export function sourceSite(item){
  var site = item && typeof item.site == "string" ? item.site.trim().toLowerCase() : "";
  if(/^[a-z0-9.-]+\.[a-z]{2,}$/.test(site)) return site;
  var k = known(item ? item.source : "");
  return k ? k.site : "";
}

// The publisher's logo (its site icon). "" when the site is unknown (the card then shows initials).
export function sourceLogoUrl(item){
  var site = sourceSite(item);
  return site ? "https://www.google.com/s2/favicons?sz=64&domain=" + encodeURIComponent(site) : "";
}

export function sourceInitials(name){
  var w = String(name || "").replace(/^the\s+/i, "").split(/\s+/).filter(Boolean);
  if(!w.length) return "N";
  return (w.length == 1 ? w[0].slice(0, 2) : w[0].charAt(0) + w[1].charAt(0)).toUpperCase();
}

// ---- categories (News page) ---------------------------------------------------------------------

export var NEWS_CATS = [
  { id:"all", label:"All" },
  { id:"market", label:"Market" },
  { id:"results", label:"Results" },
  { id:"stocks", label:"Stocks" },
  { id:"economy", label:"Economy" }
];

var RESULTS_RX = /\b(q[1-4]|results?|earnings|quarterly|net profit|profit after tax|revenue|ebitda)\b/i;
var ECONOMY_RX = /\b(rbi|repo rate|gdp|inflation|cpi|wpi|iip|fiscal|budget|economy|economic|rupee|forex|trade deficit|current account|gst|monetary|federal reserve|fed|crude|oil prices|tariffs?|exports?|imports?|jobs data|interest rates?)\b/i;
var MARKET_RX = /\b(nifty|sensex|bank ?nifty|markets?|stock market|dalal street|indices|index|fii|dii|vix|closing bell|opening bell|midcap|smallcap)\b/i;

// One category per item: Results, then Economy, then Stocks (a named stock), then Market.
export function newsCategory(n){
  var t = n ? String(n.title || "") : "";
  if(RESULTS_RX.test(t)) return "results";
  if(ECONOMY_RX.test(t) && !(n && n.sym)) return "economy";
  if(n && n.sym) return "stocks";
  if(MARKET_RX.test(t)) return "market";
  return ECONOMY_RX.test(t) ? "economy" : "market";
}
