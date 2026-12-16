// BreakoutPro - api/_lib/social/newsPicker.js
// Picks the ONE highest-impact Good News / Bad News story for the auto news poster.
// Pure functions only (no network): the caller passes in headlines and quotes.
//
// A story is either
//   * a NEWS story: a real publisher headline that names a NIFTY 50 stock (or NIFTY / SENSEX /
//     BANK NIFTY) and reads clearly good or bad, or
//   * a MOVER story: a NIFTY 50 stock that moved 3% or more today, with a factual headline built
//     only from its own quote ("TATASTEEL up 4.1% today").
// Tone ("good" / "bad") comes from the headline words; for a mover it comes from the move.
// Nothing here gives advice: the words used are news words, never buy / sell / target calls.
// Rules: no backtick, no triple-equals, ASCII only.

import crypto from "crypto";

// NIFTY 50 (NSE list as of late 2025) with the words that identify each company in a headline.
// Keys are matched as whole words in lower case. Group names alone (Tata, Adani, Bajaj, HDFC)
// are never enough because they name many listed companies.
export var NIFTY50 = [
  { sym:"RELIANCE", name:"Reliance Industries", keys:["reliance industries", "ril", "reliance"] },
  { sym:"HDFCBANK", name:"HDFC Bank", keys:["hdfc bank"] },
  { sym:"BHARTIARTL", name:"Bharti Airtel", keys:["bharti airtel", "airtel"] },
  { sym:"TCS", name:"Tata Consultancy Services", keys:["tcs", "tata consultancy"] },
  { sym:"ICICIBANK", name:"ICICI Bank", keys:["icici bank"] },
  { sym:"SBIN", name:"State Bank of India", keys:["state bank of india", "sbi"] },
  { sym:"INFY", name:"Infosys", keys:["infosys", "infy"] },
  { sym:"BAJFINANCE", name:"Bajaj Finance", keys:["bajaj finance"] },
  { sym:"HINDUNILVR", name:"Hindustan Unilever", keys:["hindustan unilever", "hul"] },
  { sym:"LT", name:"Larsen and Toubro", keys:["larsen & toubro", "larsen and toubro", "l&t"] },
  { sym:"ITC", name:"ITC", keys:["itc"] },
  { sym:"MARUTI", name:"Maruti Suzuki", keys:["maruti suzuki", "maruti"] },
  { sym:"M&M", name:"Mahindra and Mahindra", keys:["mahindra & mahindra", "mahindra and mahindra", "m&m"] },
  { sym:"HCLTECH", name:"HCL Technologies", keys:["hcl tech", "hcltech", "hcl technologies"] },
  { sym:"SUNPHARMA", name:"Sun Pharma", keys:["sun pharma", "sun pharmaceutical"] },
  { sym:"KOTAKBANK", name:"Kotak Mahindra Bank", keys:["kotak mahindra bank", "kotak bank"] },
  { sym:"AXISBANK", name:"Axis Bank", keys:["axis bank"] },
  { sym:"ULTRACEMCO", name:"UltraTech Cement", keys:["ultratech cement", "ultratech"] },
  { sym:"TITAN", name:"Titan Company", keys:["titan"] },
  { sym:"NTPC", name:"NTPC", keys:["ntpc"] },
  { sym:"BAJAJFINSV", name:"Bajaj Finserv", keys:["bajaj finserv"] },
  { sym:"ADANIPORTS", name:"Adani Ports", keys:["adani ports"] },
  { sym:"ETERNAL", name:"Eternal (Zomato)", keys:["eternal", "zomato"] },
  { sym:"ONGC", name:"ONGC", keys:["ongc"] },
  { sym:"BEL", name:"Bharat Electronics", keys:["bharat electronics", "bel"] },
  { sym:"ADANIENT", name:"Adani Enterprises", keys:["adani enterprises"] },
  { sym:"POWERGRID", name:"Power Grid", keys:["power grid"] },
  { sym:"JSWSTEEL", name:"JSW Steel", keys:["jsw steel"] },
  { sym:"WIPRO", name:"Wipro", keys:["wipro"] },
  { sym:"TATASTEEL", name:"Tata Steel", keys:["tata steel"] },
  { sym:"BAJAJ-AUTO", name:"Bajaj Auto", keys:["bajaj auto"] },
  { sym:"COALINDIA", name:"Coal India", keys:["coal india"] },
  { sym:"NESTLEIND", name:"Nestle India", keys:["nestle india", "nestle"] },
  { sym:"ASIANPAINT", name:"Asian Paints", keys:["asian paints"] },
  { sym:"JIOFIN", name:"Jio Financial Services", keys:["jio financial", "jio finance"] },
  { sym:"TRENT", name:"Trent", keys:["trent"] },
  { sym:"SBILIFE", name:"SBI Life", keys:["sbi life"] },
  { sym:"HINDALCO", name:"Hindalco", keys:["hindalco"] },
  { sym:"GRASIM", name:"Grasim", keys:["grasim"] },
  { sym:"EICHERMOT", name:"Eicher Motors", keys:["eicher motors", "eicher", "royal enfield"] },
  { sym:"HDFCLIFE", name:"HDFC Life", keys:["hdfc life"] },
  { sym:"TECHM", name:"Tech Mahindra", keys:["tech mahindra"] },
  { sym:"SHRIRAMFIN", name:"Shriram Finance", keys:["shriram finance"] },
  { sym:"CIPLA", name:"Cipla", keys:["cipla"] },
  { sym:"TATACONSUM", name:"Tata Consumer Products", keys:["tata consumer"] },
  { sym:"APOLLOHOSP", name:"Apollo Hospitals", keys:["apollo hospitals"] },
  { sym:"DRREDDY", name:"Dr Reddy's Laboratories", keys:["dr reddy's", "dr reddys", "dr reddy"] },
  { sym:"INDIGO", name:"InterGlobe Aviation (IndiGo)", keys:["interglobe aviation", "indigo"] },
  { sym:"MAXHEALTH", name:"Max Healthcare", keys:["max healthcare"] },
  { sym:"TMPV", name:"Tata Motors Passenger Vehicles", keys:["tata motors passenger vehicles", "tata motors pv", "tmpv"] }
];

export var NIFTY50_SYMBOLS = NIFTY50.map(function(s){ return s.sym; });

// Index-level stories (the whole market). Checked after stocks so a stock name wins.
export var INDEX_KEYS = [
  { sym:"BANKNIFTY", name:"NIFTY Bank", keys:["bank nifty", "nifty bank"] },
  { sym:"SENSEX", name:"BSE Sensex", keys:["sensex"] },
  { sym:"NIFTY", name:"NIFTY 50", keys:["nifty 50", "nifty50", "nifty", "dalal street", "stock market", "indian equities", "benchmark indices", "benchmarks"] }
];

// Headline words. Weight 3 = strong, 2 = clear, 1 = mild. Phrases are matched as whole words.
var GOOD_WORDS = [
  ["record high", 3], ["all-time high", 3], ["lifetime high", 3], ["skyrockets", 3], ["soars", 3], ["zooms", 3],
  ["surges", 3], ["surge", 2], ["rockets", 3], ["jumps", 2], ["jump", 2], ["rallies", 2], ["rally", 2], ["climbs", 2],
  ["gains", 1], ["rises", 1], ["rise", 1], ["higher", 1], ["bags order", 3], ["wins order", 3], ["bags", 2], ["wins", 2],
  ["order win", 3], ["contract", 1], ["profit rises", 3], ["profit jumps", 3], ["profit up", 2], ["beats estimates", 3],
  ["beats", 2], ["upgrade", 2], ["upgrades", 2], ["buyback", 2], ["bonus", 2], ["special dividend", 2], ["dividend", 1],
  ["approval", 2], ["approves", 1], ["nod", 2], ["usfda nod", 3], ["expansion", 1], ["acquires", 1], ["stake buy", 1],
  ["upper circuit", 3], ["52-week high", 3], ["strong", 1], ["boost", 2], ["boosts", 2], ["recovers", 1], ["rebounds", 2],
  ["fii buying", 2], ["inflows", 1], ["green", 1], ["robust", 1]
];
var BAD_WORDS = [
  ["crashes", 3], ["crash", 3], ["plunges", 3], ["plunge", 3], ["tanks", 3], ["tumbles", 3], ["slumps", 3], ["sinks", 2],
  ["falls", 2], ["fall", 1], ["drops", 2], ["drop", 1], ["slips", 1], ["declines", 1], ["lower", 1], ["sheds", 2],
  ["loss widens", 3], ["net loss", 2], ["profit falls", 3], ["profit drops", 3], ["profit down", 2], ["misses estimates", 3],
  ["misses", 2], ["downgrade", 2], ["downgrades", 2], ["probe", 2], ["raid", 3], ["raids", 3], ["penalty", 2], ["fine", 1],
  ["fraud", 3], ["default", 3], ["resigns", 2], ["resignation", 2], ["ban", 2], ["bans", 2], ["lower circuit", 3],
  ["52-week low", 3], ["sell-off", 3], ["selloff", 3], ["bloodbath", 3], ["weak", 1], ["concerns", 1], ["fears", 1],
  ["outflows", 1], ["fii selling", 2], ["red", 1], ["cut", 1], ["cuts", 1], ["slashes", 2], ["warning", 1], ["show cause", 2],
  ["sebi order", 2], ["recall", 2], ["strike", 1], ["shutdown", 2]
];
// Headlines that read as advice, tips or targets are never used (news only, no calls).
var ADVICE_WORDS = ["buy", "sell", "target", "targets", "stocks to buy", "stocks to watch", "top picks", "should you", "recommend",
  "recommends", "multibagger", "tips", "trading ideas", "technical picks", "accumulate", "stop loss", "stoploss", "short call"];

function norm(s){ return " " + String(s || "").toLowerCase().replace(/[^a-z0-9&' -]/g, " ").replace(/\s+/g, " ").trim() + " "; }
function hasWord(t, w){ return t.indexOf(" " + w + " ") >= 0; }

export function readsAsAdvice(title){
  var t = norm(title);
  for(var i = 0; i < ADVICE_WORDS.length; i++){ if(hasWord(t, ADVICE_WORDS[i])) return true; }
  return false;
}

// Headline -> { good, bad, net, tone:"good"|"bad"|null }
export function scoreWords(title){
  var t = norm(title), good = 0, bad = 0;
  GOOD_WORDS.forEach(function(p){ if(hasWord(t, p[0])) good += p[1]; });
  BAD_WORDS.forEach(function(p){ if(hasWord(t, p[0])) bad += p[1]; });
  var net = good - bad;
  var tone = net >= 2 ? "good" : (net <= -2 ? "bad" : null);
  return { good:good, bad:bad, net:net, tone:tone };
}

// Headline -> { sym, name, kind:"stock"|"index" } or null. Only one stock: two different NIFTY 50
// names in one headline make it ambiguous, so it is skipped (null).
// Other listed companies whose names contain a NIFTY 50 key: blanked out before matching.
var NOT_THESE = ["reliance power", "reliance infra", "reliance infrastructure", "reliance capital", "reliance communications",
  "reliance home finance", "itc hotels", "indigo paints", "l&t finance", "l&t technology", "l&t tech", "ltts", "sun pharma advanced",
  "airtel africa", "bajaj housing", "hdfc amc", "icici prudential", "icici lombard", "icici securities", "sbi cards", "sbi card",
  "titan intech", "nestle sa", "kotak securities", "jsw energy", "jsw infra", "adani green", "adani power", "adani energy",
  "adani total", "adani wilmar", "awl agri", "tata motors cv", "tata motors commercial"];
var KEY_LIST = (function(){
  var all = [];
  NIFTY50.forEach(function(s){ s.keys.forEach(function(k){ all.push({ key:k, s:s }); }); });
  all.sort(function(a, b){ return b.key.length - a.key.length; });
  return all;
})();
function blank(t, w){
  var at = t.indexOf(" " + w + " ");
  while(at >= 0){ t = t.slice(0, at + 1) + w.replace(/./g, "_") + t.slice(at + 1 + w.length); at = t.indexOf(" " + w + " "); }
  return t;
}
export function matchSymbol(title){
  var t = norm(title), found = {}, n = 0, first = null;
  NOT_THESE.forEach(function(w){ t = blank(t, w); });
  // Longest names first, each match blanked so "sbi life" is not also read as "sbi".
  KEY_LIST.forEach(function(e){
    if(hasWord(t, e.key)){
      if(!found[e.s.sym]){ found[e.s.sym] = e.s; n++; if(!first) first = e.s; }
      t = blank(t, e.key);
    }
  });
  if(n == 1) return { sym:first.sym, name:first.name, kind:"stock" };
  if(n > 1) return null;
  for(var j = 0; j < INDEX_KEYS.length; j++){
    var ix = INDEX_KEYS[j];
    for(var k = 0; k < ix.keys.length; k++){ if(hasWord(t, ix.keys[k])) return { sym:ix.sym, name:ix.name, kind:"index" }; }
  }
  return null;
}

export function storyId(kind, key){
  return crypto.createHash("sha256").update(String(kind) + "|" + String(key).toLowerCase().replace(/[^a-z0-9]/g, "")).digest("hex").slice(0, 16);
}

// IST calendar day "YYYY-MM-DD" for a time in ms.
export function istDay(ms){
  var d = new Date(ms + 330 * 60000);
  return d.toISOString().slice(0, 10);
}
// Minutes since IST midnight.
export function istMinutes(ms){
  var d = new Date(ms + 330 * 60000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}
// The fixed 30-minute slot a run belongs to: [start, end) in ms. A run at 10:07 belongs to the
// 10:00 slot and looks at news published 9:30 to 10:00. Slots never overlap, so the same
// headline can only ever fall into one run (no repeats even without storage).
export var SLOT_MS = 30 * 60000;
export function slotWindow(now){
  var end = Math.floor(now / SLOT_MS) * SLOT_MS;
  return { start:end - SLOT_MS, end:end };
}

function pctOf(q){ return q && typeof q.changePct == "number" && isFinite(q.changePct) ? q.changePct : null; }

// Scores one candidate. Higher is more important. Returns null when it should not be posted.
// news: { title, link, pubDate, source }   quotes: { SYM: { price, changePct, volume } }
export function scoreNews(item, quotes, now){
  if(!item || !item.title) return null;
  if(readsAsAdvice(item.title)) return null;
  var sym = matchSymbol(item.title);
  if(!sym) return null;
  var w = scoreWords(item.title);
  if(!w.tone) return null;
  var q = quotes ? quotes[sym.sym] : null;
  var pct = pctOf(q);
  var score = Math.abs(w.net);
  if(pct != null){
    var sameWay = (w.tone == "good" && pct > 0) || (w.tone == "bad" && pct < 0);
    var mag = Math.min(6, Math.abs(pct) * (sym.kind == "index" ? 3 : 1.5));
    score += sameWay ? mag : -Math.min(2, mag);
  }
  if(sym.kind == "index") score += 1;
  var t = item.pubDate ? Date.parse(item.pubDate) : NaN;
  if(isFinite(t)){ var ageMin = (now - t) / 60000; if(ageMin < 45) score += 1; }
  return {
    id: storyId("news", item.title),
    type: "news", tone: w.tone, score: Math.round(score * 10) / 10,
    headline: item.title, source: item.source || "", link: item.link || "", pubDate: item.pubDate || "",
    sym: sym.sym, name: sym.name, symKind: sym.kind
  };
}

// A big NIFTY 50 move with no headline: the headline is built only from the quote.
export var MOVER_MIN_PCT = 3;
export function moverStory(sym, q, now){
  var pct = pctOf(q);
  if(pct == null || Math.abs(pct) < MOVER_MIN_PCT || !(q.price > 0)) return null;
  var meta = null;
  for(var i = 0; i < NIFTY50.length; i++){ if(NIFTY50[i].sym == sym) meta = NIFTY50[i]; }
  if(!meta) return null;
  var up = pct > 0;
  var headline = meta.name + " (" + sym + ") " + (up ? "up " : "down ") + Math.abs(pct).toFixed(1) + "% today, " +
    (up ? "among the top NIFTY 50 gainers" : "among the top NIFTY 50 losers");
  return {
    id: storyId("mover", sym + "|" + (up ? "up" : "down") + "|" + istDay(now)),
    type: "mover", tone: up ? "good" : "bad", score: Math.round(Math.min(9, Math.abs(pct) * 1.5) * 10) / 10,
    headline: headline, source: "Breakout Pro market data", link: "", pubDate: new Date(now).toISOString(),
    sym: sym, name: meta.name, symKind: "stock"
  };
}

// Picks the single best story.
// opts: { now, news:[items], quotes:{}, windowStart, windowEnd, posted:{id:true}, allowMovers, minScore }
// Returns { story, candidates } (story null when nothing is good enough).
export var MIN_SCORE = 4;
export var HIGH_PRIORITY_SCORE = 7;
export function pickStory(opts){
  opts = opts || {};
  var now = opts.now != null ? opts.now : Date.now();
  var posted = opts.posted || {};
  var minScore = opts.minScore != null ? opts.minScore : MIN_SCORE;
  var out = [];
  (opts.news || []).forEach(function(it){
    var t = it && it.pubDate ? Date.parse(it.pubDate) : NaN;
    if(opts.windowStart != null){
      if(!isFinite(t)) return;
      if(t < opts.windowStart || t >= (opts.windowEnd != null ? opts.windowEnd : now + 60000)) return;
    }
    var s = scoreNews(it, opts.quotes, now);
    if(s && !posted[s.id]) out.push(s);
  });
  if(opts.allowMovers && opts.quotes){
    NIFTY50_SYMBOLS.forEach(function(sym){
      var m = moverStory(sym, opts.quotes[sym], now);
      if(m && !posted[m.id]) out.push(m);
    });
  }
  // One story per symbol: keep the best for each.
  var bestBySym = {};
  out.forEach(function(s){ if(!bestBySym[s.sym] || s.score > bestBySym[s.sym].score) bestBySym[s.sym] = s; });
  var list = Object.keys(bestBySym).map(function(k){ return bestBySym[k]; });
  list.sort(function(a, b){ return b.score - a.score || (b.type == "news" ? 1 : 0) - (a.type == "news" ? 1 : 0); });
  var top = list.length && list[0].score >= minScore ? list[0] : null;
  if(top) top.priority = top.score >= HIGH_PRIORITY_SCORE ? "high" : "normal";
  return { story:top, candidates:list.slice(0, 5) };
}
