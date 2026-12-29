// BreakoutPro - screens/home/homeCandleModel.js
// Dec 28 (his ask): "Candle Psychology" on Home - what the index's own candle of the session says,
// read from its real open, high, low and last price (the ONE market store, data.indices).
// Pure functions (no React, no fetching), so the tests can import them.
// The words describe what price did in the session (education). They are not a call to buy or
// sell and they do not say what comes next.
// No real open / high / low / price -> null, and the card is not drawn.
// Rules: no backtick, no triple-equals, ASCII only.

function isNum(v){ return typeof v == "number" && isFinite(v); }

// Shares of the session range (high - low), in %:
//   body  = |close - open|, upper wick = high - max(open, close), lower wick = min(open, close) - low.
export var DOJI_BODY_PCT = 10;
export var SMALL_BODY_PCT = 35;
export var BIG_BODY_PCT = 70;
export var LONG_WICK_PCT = 55;

export function candleShape(o, h, l, c){
  if(!isNum(o) || !isNum(h) || !isNum(l) || !isNum(c)) return null;
  if(!(h > l) || o > h || o < l || c > h || c < l) return null;
  var rng = h - l;
  var top = Math.max(o, c), bot = Math.min(o, c);
  var body = Math.round((top - bot) / rng * 100);
  var upper = Math.round((h - top) / rng * 100);
  var lower = Math.round((bot - l) / rng * 100);
  var green = c >= o;
  var kind;
  if(body <= DOJI_BODY_PCT) kind = "doji";
  else if(body <= SMALL_BODY_PCT && lower >= LONG_WICK_PCT) kind = "lowerwick";
  else if(body <= SMALL_BODY_PCT && upper >= LONG_WICK_PCT) kind = "upperwick";
  else if(body <= SMALL_BODY_PCT) kind = "spinning";
  else if(body >= BIG_BODY_PCT) kind = green ? "biggreen" : "bigred";
  else kind = green ? "green" : "red";
  return { kind:kind, green:green, body:body, upper:upper, lower:lower, range:rng, o:o, h:h, l:l, c:c };
}

var TEXT = {
  doji:      { name:"Doji", line:"Open and close almost equal: buyers and sellers balanced" },
  lowerwick: { name:"Long lower wick", line:"Price fell to {l}, then buyers pushed it back up" },
  upperwick: { name:"Long upper wick", line:"Price rose to {h}, then sellers pushed it back down" },
  spinning:  { name:"Spinning top", line:"Small body, wicks on both sides: indecision" },
  biggreen:  { name:"Big green candle", line:"Buyers were in control for most of the session" },
  bigred:    { name:"Big red candle", line:"Sellers were in control for most of the session" },
  green:     { name:"Green candle", line:"Closed above the open, with both sides active" },
  red:       { name:"Red candle", line:"Closed below the open, with both sides active" }
};

function lvl(v){ return Math.round(v).toLocaleString("en-IN"); }

// Dec 28 (his ask): the card turns through NIFTY, SENSEX and BANK NIFTY.
// Dec 29 (his ask): NIFTY, BANK NIFTY, SENSEX.
export var CANDLE_KEYS = ["NIFTY", "BANKNIFTY", "SENSEX"];
export var CANDLE_NAMES = { NIFTY:"NIFTY", SENSEX:"SENSEX", BANKNIFTY:"BANK NIFTY" };

// The candles the card can show, in his order; an index without a real candle is left out.
export function indexCandles(data){
  return CANDLE_KEYS.map(function(k){ var x = indexCandle(data, k); return x ? Object.assign({ key:k, label:CANDLE_NAMES[k] }, x) : null; }).filter(Boolean);
}

// data = the market store payload ({ indices:{ NIFTY:{ open, high, low, ltp } } }).
export function niftyCandle(data){ return indexCandle(data, "NIFTY"); }

export function indexCandle(data, key){
  var q = data && data.indices ? data.indices[key] : null;
  if(!q) return null;
  var s = candleShape(q.open, q.high, q.low, q.ltp);
  if(!s) return null;
  var t = TEXT[s.kind];
  return Object.assign({}, s, {
    name:t.name,
    line:t.line.replace("{l}", lvl(s.l)).replace("{h}", lvl(s.h)),
    stats:"Body " + s.body + "% \u2022 Upper wick " + s.upper + "% \u2022 Lower wick " + s.lower + "%",
    rangeText:"Range " + lvl(s.range) + " pts (" + lvl(s.l) + " - " + lvl(s.h) + ")"
  });
}
