// BreakoutPro - api/_lib/newsScope.js
// Keeps only Indian share-market headlines for every news list the app shows
// (GET /api/news, with or without scope=india). Pure functions, no network.
// A headline stays only when:
//   1. its link is not in a non-equity section of the publisher (US stocks,
//      commodities, forex, bonds, crypto, personal finance, world), and
//   2. its title names nothing from the global / commodity / crypto list, and
//   3. its title names an Indian equity-market topic (NIFTY, Sensex, NSE, BSE,
//      shares, stocks, results, FII / DII, IPO, dividend, SEBI and so on), or
//      its link is in the publisher's Indian stock-news section.
// The filter only drops items; it never edits or invents a headline.
// Rules: no backtick, no triple-equals, ASCII only.

var BLOCK_PATH = [
  "/us-stocks/", "/wall-street", "/commodities/", "/commodity/", "/forex/", "/currency/",
  "/bonds/", "/cryptocurrency/", "/crypto/", "/personal-finance/", "/mutual-funds/",
  "/world/", "/international/", "/global-markets/", "/money/"
];

var BLOCK_WORDS = [
  "wall street", "nasdaq", "s&p 500", "dow jones", "stoxx", "ftse", "nikkei", "hang seng",
  "bitcoin", "crypto", "cryptocurrency", "gold", "silver", "crude", "brent", "wheat", "corn", "soy",
  "treasury", "us fed", "federal reserve", "sec to", "nvidia", "tesla", "apple inc",
  "rupee", "dollar", "forex", "us stocks", "european", "europe's", "china's", "japan",
  // Dec 25 (his ask: Indian market news only): foreign markets and foreign companies.
  "china", "chinese", "us market", "us markets", "u.s.", "usa", "american", "hong kong", "korea", "korean",
  "taiwan", "london", "xerox", "anthropic", "openai", "microsoft", "alphabet", "amazon", "meta platforms",
  // Dec 28 (his ask: share market news only; "doubt unte teesey"): other markets and other news.
  "bond", "bonds", "yield", "yields", "euro", "yen", "natural gas", "mcx", "commodity", "commodities",
  "cricket", "ipl", "t20", "football", "olympic", "olympics", "sports", "bollywood", "box office", "movie",
  "film", "actor", "actress", "celebrity", "election", "elections", "polls", "lok sabha", "rajya sabha",
  "assembly", "bjp", "murder", "rape", "arrest", "arrested", "police", "crime", "killed", "terror", "accident"
];

var KEEP_WORDS = [
  "nifty", "sensex", "nse", "bse", "share", "shares", "stock", "stocks", "equity", "equities",
  "ipo", "ofs", "fpo", "listing", "dividend", "bonus", "split", "buyback", "record date",
  "q1", "q2", "q3", "q4", "results", "earnings", "profit", "profits", "revenue", "net loss",
  "fii", "fiis", "dii", "diis", "fpi", "fpis", "foreign investors", "mutual fund",
  "sebi", "block deal", "bulk deal", "stake", "stakes", "market cap", "m-cap", "smallcap", "midcap",
  "largecap", "small-cap", "mid-cap", "large-cap", "dalal street", "f&o", "expiry", "psu",
  "upper circuit", "lower circuit", "52-week", "rally", "rallies", "surges", "slumps", "target price", "brokerage"
];

var KEEP_PATH = ["/stock-market-news/", "/markets/stocks/", "/markets/ipos/", "/markets/ipo/", "/market/ipo/", "/markets/earnings/"];

function escRe(w){ return w.replace(/[.*+?^${}()|[\]\\\/&-]/g, "\\$&"); }

// Whole-word match: "nse" must not match "license", "gold" must not match "goldman".
function has(text, word){
  var re = new RegExp("(^|[^a-z0-9])" + escRe(word.toLowerCase()) + "([^a-z0-9]|$)");
  return re.test(text);
}

function pathOf(link){
  if(typeof link != "string") return "";
  var m = link.match(/^https?:\/\/[^\/]+(\/[^?#]*)/i);
  return m ? m[1].toLowerCase() : "";
}

export function isIndianMarketNews(item){
  if(!item || typeof item.title != "string" || !item.title.trim()) return false;
  var title = item.title.toLowerCase();
  var path = pathOf(item.link);
  var i;
  for(i = 0; i < BLOCK_PATH.length; i++){ if(path.indexOf(BLOCK_PATH[i]) >= 0) return false; }
  for(i = 0; i < BLOCK_WORDS.length; i++){ if(has(title, BLOCK_WORDS[i])) return false; }
  for(i = 0; i < KEEP_PATH.length; i++){ if(path.indexOf(KEEP_PATH[i]) >= 0) return true; }
  for(i = 0; i < KEEP_WORDS.length; i++){ if(has(title, KEEP_WORDS[i])) return true; }
  return false;
}

export function filterIndianMarketNews(items){
  return (items || []).filter(isIndianMarketNews);
}

// Headlines that read as a stock tip, call or forecast (Dec 18). Breakout Pro is
// not SEBI registered, so these third-party headlines are left out of every feed
// the app shows. The text of other headlines is shown as the publisher wrote it.
var ADVICE_RE = /\b(predictions?|predict|forecast|stocks? to (buy|sell|watch)|top picks?|picks? for|should you (buy|sell)|buy or sell|buy,? sell|target price|price target|multibagger|jackpot|rocket|trading ideas?|technical picks?|tips?|recommends?|recommendations?|guaranteed|sure.?shot|stop.?loss)\b/i;

export function isAdviceHeadline(item){
  return !!(item && typeof item.title == "string" && ADVICE_RE.test(item.title));
}

export function dropAdviceHeadlines(items){
  return (items || []).filter(function(it){ return !isAdviceHeadline(it); });
}
