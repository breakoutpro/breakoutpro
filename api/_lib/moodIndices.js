// BreakoutPro - api/_lib/moodIndices.js
// Dec 22 (his report: NIFTY / BANK NIFTY / SENSEX "Unavailable" at 9:43 AM with
// the market open). /api/market-mood-data took its index prices from Yahoo only.
// When Yahoo was slow or refused the request, the strip had nothing to show.
// Now Angel One (real-time broker feed, already set up for live quotes) is asked
// first; Yahoo stays as the backup; then the last completed daily candle.
// Pure helpers, so the order of sources can be tested without the network.
// Rules: no backtick, no triple-equals, ASCII only.

export var CORE_INDEX_KEYS = ["NIFTY", "SENSEX", "BANKNIFTY", "FINNIFTY", "VIX"];

function isNum(v){ return typeof v == "number" && isFinite(v); }

// Angel One raw quote (providers/angelone.js rawFromAngel) -> one mood-data index
// entry. classify(q, sourceTs) gives the freshness block. Null when no price.
export function indexFromAngel(a, classify){
  if(!a || !isNum(a.price) || !(a.price > 0)) return null;
  var prev = isNum(a.prevClose) && a.prevClose > 0 ? a.prevClose : null;
  var pct = isNum(a.changePct) ? a.changePct : (prev != null ? (a.price - prev) / prev * 100 : null);
  return {
    ltp:a.price,
    prevClose:prev,
    open:isNum(a.open) && a.open > 0 ? a.open : null,
    high:isNum(a.high) && a.high > 0 ? a.high : null,
    low:isNum(a.low) && a.low > 0 ? a.low : null,
    chgPct:pct,
    volume:isNum(a.volume) ? a.volume : null,
    source:"angelone",
    freshness:classify({ exchangeDataDelayedBy:0 }, isNum(a.asOf) ? a.asOf : null)
  };
}

// Yahoo v7 quote row -> one mood-data index entry. Null when no price.
export function indexFromYahoo(q, classify){
  if(!q || q.regularMarketPrice == null) return null;
  var ts = q.regularMarketTime ? q.regularMarketTime * 1000 : null;
  return {
    ltp:q.regularMarketPrice,
    prevClose:q.regularMarketPreviousClose != null ? q.regularMarketPreviousClose : null,
    open:q.regularMarketOpen != null ? q.regularMarketOpen : null,
    high:q.regularMarketDayHigh != null ? q.regularMarketDayHigh : null,
    low:q.regularMarketDayLow != null ? q.regularMarketDayLow : null,
    chgPct:q.regularMarketChangePercent != null ? q.regularMarketChangePercent : null,
    volume:q.regularMarketVolume != null ? q.regularMarketVolume : null,
    source:"yahoo",
    freshness:classify(q, ts)
  };
}

// Picks one entry: the source with the newest quote time wins (Angel One is
// real time, so it normally wins); a source with no price is skipped.
// Returns null when neither source has a price.
export function pickIndex(fromAngel, fromYahoo){
  if(fromAngel && fromYahoo){
    var ta = fromAngel.freshness && fromAngel.freshness.sourceTimestamp;
    var ty = fromYahoo.freshness && fromYahoo.freshness.sourceTimestamp;
    if(isNum(ty) && (!isNum(ta) || ty > ta)) return fromYahoo;
    return fromAngel;
  }
  return fromAngel || fromYahoo || null;
}

// Resolves to value, or to fallback after ms. Never rejects.
export function withDeadline(promise, ms, fallback){
  return new Promise(function(resolve){
    var done = false;
    var t = setTimeout(function(){ if(!done){ done = true; resolve(fallback); } }, ms);
    try{ if(t && t.unref) t.unref(); }catch(e){}
    Promise.resolve(promise).then(function(v){
      if(!done){ done = true; clearTimeout(t); resolve(v); }
    }, function(){
      if(!done){ done = true; clearTimeout(t); resolve(fallback); }
    });
  });
}
