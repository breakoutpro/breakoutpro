// BreakoutPro - src/voice/copilotIntent.js
// Reads a spoken or typed question (English, Telugu, Hindi, or a mix such as
// "NIFTY ippudu ela undi?") and says which live-data answer it asks for:
//   { k:"fii" }                 FII / DII cash flows
//   { k:"vix" }                 India VIX
//   { k:"sector" }              sector moves
//   { k:"stock", sym }          one NIFTY 50 stock
//   { k:"options", sym }        option chain (NIFTY or BANKNIFTY)
//   { k:"index", sym }          NIFTY or BANKNIFTY price and levels
//   { k:"help" }                nothing matched
// Pure (no React), so tests import it. Matching is by keywords in the three
// scripts; speech apps often write English words in Telugu or Devanagari, so
// those spellings are listed too.
// Rules: no backtick, no triple-equals, ASCII only (Telugu / Hindi as
// unicode escapes).

function has(s, list){
  for(var i = 0; i < list.length; i++){ if(s.indexOf(list[i]) >= 0) return true; }
  return false;
}

// Latin words must match whole words ("oi" must not match "point").
function hasWord(words, list){
  for(var i = 0; i < list.length; i++){
    var w = list[i];
    if(w.indexOf(" ") >= 0){ if((" " + words.join(" ") + " ").indexOf(" " + w + " ") >= 0) return true; }
    else if(words.indexOf(w) >= 0) return true;
  }
  return false;
}

var FII_W = ["fii", "fiis", "dii", "diis", "fpi", "foreign", "institutional", "fii/dii"];
var FII_S = ["\u0c0e\u0c2b\u0c4d\u0c10\u0c10", "\u0c0e\u0c2b\u0c4d \u0c10 \u0c10", "\u0c21\u0c40\u0c10\u0c10", "\u0c21\u0c3f\u0c10\u0c10", "\u0c35\u0c3f\u0c26\u0c47\u0c36\u0c40", "\u090f\u092b\u0906\u0908\u0906\u0908", "\u090f\u092b \u0906\u0908 \u0906\u0908", "\u0921\u0940\u0906\u0908\u0906\u0908", "\u0935\u093f\u0926\u0947\u0936\u0940", "\u0938\u0902\u0938\u094d\u0925\u093e\u0917\u0924"];
var VIX_W = ["vix", "volatility", "volatile"];
var VIX_S = ["\u0c35\u0c3f\u0c15\u0c4d\u0c38\u0c4d", "\u0c35\u0c4b\u0c32\u0c1f\u0c3f\u0c32\u0c3f\u0c1f\u0c40", "\u0935\u093f\u0915\u094d\u0938", "\u0935\u0940\u0906\u0908\u090f\u0915\u094d\u0938", "\u0935\u094b\u0932\u0948\u091f\u093f\u0932\u093f\u091f\u0940", "\u0905\u0938\u094d\u0925\u093f\u0930\u0924\u093e"];
var SEC_W = ["sector", "sectors", "sectoral"];
var SEC_S = ["\u0c38\u0c46\u0c15\u0c4d\u0c1f\u0c3e\u0c30\u0c4d", "\u0c38\u0c46\u0c15\u0c4d\u0c1f\u0c30\u0c4d", "\u0c30\u0c02\u0c17\u0c02", "\u0938\u0947\u0915\u094d\u091f\u0930", "\u0915\u094d\u0937\u0947\u0924\u094d\u0930"];
var OPT_W = ["option", "options", "oi", "pcr", "max pain", "maxpain", "open interest", "call wall", "put wall", "chain", "expiry"];
var OPT_S = ["\u0c06\u0c2a\u0c4d\u0c37\u0c28\u0c4d", "\u0c13\u0c10", "\u0c13 \u0c10", "\u0c2a\u0c40\u0c38\u0c40\u0c06\u0c30\u0c4d", "\u0c2e\u0c3e\u0c15\u0c4d\u0c38\u0c4d \u0c2a\u0c46\u0c2f\u0c3f\u0c28\u0c4d", "\u0c0e\u0c15\u0c4d\u0c38\u0c4d\u200c\u0c2a\u0c48\u0c30\u0c40", "\u0911\u092a\u094d\u0936\u0928", "\u0906\u092a\u094d\u0936\u0928", "\u0913\u0906\u0908", "\u0913 \u0906\u0908", "\u092a\u0940\u0938\u0940\u0906\u0930", "\u092e\u0948\u0915\u094d\u0938 \u092a\u0947\u0928", "\u090f\u0915\u094d\u0938\u092a\u093e\u092f\u0930\u0940"];
var BANK_W = ["banknifty", "bank nifty", "banknifty's", "nifty bank"];
var BANK_S = ["\u0c2c\u0c4d\u0c2f\u0c3e\u0c02\u0c15\u0c4d \u0c28\u0c3f\u0c2b\u0c4d\u0c1f", "\u0c2c\u0c4d\u0c2f\u0c3e\u0c02\u0c15\u0c41 \u0c28\u0c3f\u0c2b\u0c4d\u0c1f", "\u0c2c\u0c4d\u0c2f\u0c3e\u0c02\u0c15\u0c4d\u200c\u0c28\u0c3f\u0c2b\u0c4d\u0c1f", "\u092c\u0948\u0902\u0915 \u0928\u093f\u092b\u094d\u091f", "\u092c\u0948\u0902\u0915\u0928\u093f\u092b\u094d\u091f"];
var IDX_W = ["nifty", "niftys", "market", "markets", "index", "cpr", "pivot", "support", "resistance", "levels"];
var IDX_S = ["\u0c28\u0c3f\u0c2b\u0c4d\u0c1f", "\u0c2e\u0c3e\u0c30\u0c4d\u0c15\u0c46\u0c1f\u0c4d", "\u0c38\u0c40\u0c2a\u0c40\u0c06\u0c30\u0c4d", "\u0c2a\u0c3f\u0c35\u0c4b\u0c1f\u0c4d", "\u0c38\u0c2a\u0c4b\u0c30\u0c4d\u0c1f\u0c4d", "\u0c30\u0c46\u0c38\u0c3f\u0c38\u0c4d\u0c1f\u0c46\u0c28\u0c4d\u0c38\u0c4d", "\u0928\u093f\u092b\u094d\u091f", "\u092e\u093e\u0930\u094d\u0915\u0947\u091f", "\u092c\u093e\u091c\u093e\u0930", "\u092c\u093e\u091c\u093c\u093e\u0930", "\u0938\u0940\u092a\u0940\u0906\u0930", "\u092a\u093f\u0935\u091f", "\u0938\u092a\u094b\u0930\u094d\u091f", "\u0930\u0947\u091c\u093f\u0938\u094d\u091f\u0947\u0902\u0938"];

// Common names of NIFTY 50 stocks -> scanner symbol. Latin phrases match whole
// words; Telugu / Hindi spellings match anywhere.
var STOCK_W = [
  ["reliance", "RELIANCE"], ["ril", "RELIANCE"], ["tcs", "TCS"], ["tata consultancy", "TCS"],
  ["infosys", "INFY"], ["infy", "INFY"], ["hdfc bank", "HDFCBANK"], ["hdfc", "HDFCBANK"],
  ["icici bank", "ICICIBANK"], ["icici", "ICICIBANK"], ["sbi", "SBIN"], ["state bank", "SBIN"],
  ["airtel", "BHARTIARTL"], ["bharti", "BHARTIARTL"], ["itc", "ITC"], ["larsen", "LT"], ["l&t", "LT"],
  ["kotak", "KOTAKBANK"], ["axis bank", "AXISBANK"], ["axis", "AXISBANK"], ["bajaj finance", "BAJFINANCE"],
  ["bajaj finserv", "BAJAJFINSV"], ["bajaj auto", "BAJAJ-AUTO"], ["hul", "HINDUNILVR"], ["hindustan unilever", "HINDUNILVR"],
  ["maruti", "MARUTI"], ["mahindra", "M&M"], ["m&m", "M&M"], ["hcl", "HCLTECH"], ["sun pharma", "SUNPHARMA"],
  ["titan", "TITAN"], ["ntpc", "NTPC"], ["ongc", "ONGC"], ["wipro", "WIPRO"], ["tata steel", "TATASTEEL"],
  ["tata motors", "TMPV"], ["zomato", "ETERNAL"], ["eternal", "ETERNAL"], ["adani ports", "ADANIPORTS"],
  ["adani enterprises", "ADANIENT"], ["adani", "ADANIENT"], ["asian paints", "ASIANPAINT"], ["coal india", "COALINDIA"],
  ["power grid", "POWERGRID"], ["jsw steel", "JSWSTEEL"], ["tech mahindra", "TECHM"], ["cipla", "CIPLA"],
  ["dr reddy", "DRREDDY"], ["apollo", "APOLLOHOSP"], ["indigo", "INDIGO"], ["trent", "TRENT"], ["hindalco", "HINDALCO"],
  ["nestle", "NESTLEIND"], ["ultratech", "ULTRACEMCO"], ["eicher", "EICHERMOT"], ["jio financial", "JIOFIN"]
];
var STOCK_S = [
  ["\u0c30\u0c3f\u0c32\u0c2f\u0c28\u0c4d\u0c38\u0c4d", "RELIANCE"], ["\u0930\u093f\u0932\u093e\u092f\u0902\u0938", "RELIANCE"], ["\u0c30\u0c3f\u0c32\u0c48\u0c28\u0c4d\u0c38\u0c4d", "RELIANCE"],
  ["\u0c1f\u0c40\u0c38\u0c40\u0c0e\u0c38\u0c4d", "TCS"], ["\u0c1f\u0c3f\u0c38\u0c3f\u0c0e\u0c38\u0c4d", "TCS"], ["\u091f\u0940\u0938\u0940\u090f\u0938", "TCS"],
  ["\u0c07\u0c28\u0c4d\u0c2b\u0c4b\u0c38\u0c3f\u0c38\u0c4d", "INFY"], ["\u0907\u0902\u092b\u094b\u0938\u093f\u0938", "INFY"], ["\u0907\u0928\u094d\u092b\u094b\u0938\u093f\u0938", "INFY"],
  ["\u0c39\u0c46\u0c1a\u0c4d\u0c21\u0c40\u0c0e\u0c2b\u0c4d\u0c38\u0c40", "HDFCBANK"], ["\u0c39\u0c46\u0c1a\u0c4d\u0c21\u0c3f\u0c0e\u0c2b\u0c4d\u0c38\u0c3f", "HDFCBANK"], ["\u090f\u091a\u0921\u0940\u090f\u092b\u0938\u0940", "HDFCBANK"],
  ["\u0c10\u0c38\u0c40\u0c10\u0c38\u0c40\u0c10", "ICICIBANK"], ["\u0c10\u0c38\u0c3f\u0c10\u0c38\u0c3f\u0c10", "ICICIBANK"], ["\u0906\u0908\u0938\u0940\u0906\u0908\u0938\u0940\u0906\u0908", "ICICIBANK"],
  ["\u0c0e\u0c38\u0c4d\u0c2c\u0c40\u0c10", "SBIN"], ["\u0c0e\u0c38\u0c4d\u0c2c\u0c3f\u0c10", "SBIN"], ["\u090f\u0938\u092c\u0940\u0906\u0908", "SBIN"],
  ["\u0c0e\u0c2f\u0c3f\u0c30\u0c4d\u0c1f\u0c46\u0c32\u0c4d", "BHARTIARTL"], ["\u090f\u092f\u0930\u091f\u0947\u0932", "BHARTIARTL"],
  ["\u0c10\u0c1f\u0c40\u0c38\u0c40", "ITC"], ["\u0c10\u0c1f\u0c3f\u0c38\u0c3f", "ITC"], ["\u0906\u0908\u091f\u0940\u0938\u0940", "ITC"],
  ["\u0c1f\u0c3e\u0c1f\u0c3e \u0c2e\u0c4b\u0c1f\u0c3e\u0c30\u0c4d\u0c38\u0c4d", "TMPV"], ["\u091f\u093e\u091f\u093e \u092e\u094b\u091f\u0930\u094d\u0938", "TMPV"], ["\u0c1f\u0c3e\u0c1f\u0c3e \u0c38\u0c4d\u0c1f\u0c40\u0c32\u0c4d", "TATASTEEL"], ["\u091f\u093e\u091f\u093e \u0938\u094d\u091f\u0940\u0932", "TATASTEEL"],
  ["\u0c2e\u0c3e\u0c30\u0c41\u0c24\u0c3f", "MARUTI"], ["\u092e\u093e\u0930\u0941\u0924\u093f", "MARUTI"], ["\u0c35\u0c3f\u0c2a\u0c4d\u0c30\u0c4b", "WIPRO"], ["\u0935\u093f\u092a\u094d\u0930\u094b", "WIPRO"],
  ["\u0c15\u0c4b\u0c1f\u0c15\u0c4d", "KOTAKBANK"], ["\u0915\u094b\u091f\u0915", "KOTAKBANK"], ["\u0c2f\u0c3e\u0c15\u0c4d\u0c38\u0c3f\u0c38\u0c4d", "AXISBANK"], ["\u090f\u0915\u094d\u0938\u093f\u0938", "AXISBANK"]
];

// Lower case, joiners (zero-width) and punctuation dropped, spaces collapsed.
export function normalize(text){
  return String(text || "").toLowerCase()
    .replace(/[\u200b\u200c\u200d]/g, "")
    .replace(/[?!.,;:"()\[\]\u0964\u0965]/g, " ")
    .replace(/\s+/g, " ").trim();
}

function latinWords(s){
  return s.split(" ").filter(function(w){ return w.length > 0; });
}

// syms: symbols the live scan has (optional). A bare symbol such as "TITAN"
// or "HDFCBANK" (also "hdfc bank" said as two words) matches too.
export function findStock(text, syms){
  var s = normalize(text);
  var words = latinWords(s);
  var i;
  for(i = 0; i < STOCK_W.length; i++){ if(hasWord(words, [STOCK_W[i][0]])) return STOCK_W[i][1]; }
  for(i = 0; i < STOCK_S.length; i++){ if(s.indexOf(normalize(STOCK_S[i][0])) >= 0) return STOCK_S[i][1]; }
  var list = (syms || []).map(function(x){ return String(x || ""); }).filter(function(x){ return x.length >= 3; });
  for(i = 0; i < words.length; i++){
    var one = words[i], two = i + 1 < words.length ? words[i] + words[i + 1] : null;
    for(var j = 0; j < list.length; j++){
      var lo = list[j].toLowerCase();
      if(lo == one || (two && lo == two)) return list[j];
    }
  }
  return null;
}

export function detectIntent(text, syms){
  var s = normalize(text);
  if(!s) return { k:"help" };
  var words = latinWords(s);
  var bank = hasWord(words, BANK_W) || has(s, BANK_S) || (words.indexOf("bank") >= 0 && words.indexOf("nifty") >= 0);
  if(hasWord(words, FII_W) || has(s, FII_S)) return { k:"fii" };
  if(hasWord(words, VIX_W) || has(s, VIX_S)) return { k:"vix" };
  if(hasWord(words, SEC_W) || has(s, SEC_S)) return { k:"sector" };
  if(!bank){
    var st = findStock(text, syms);
    if(st) return { k:"stock", sym:st };
  }
  var sym = bank ? "BANKNIFTY" : "NIFTY";
  if(hasWord(words, OPT_W) || has(s, OPT_S)) return { k:"options", sym:sym };
  if(bank || hasWord(words, IDX_W) || has(s, IDX_S)) return { k:"index", sym:sym };
  return { k:"help" };
}
