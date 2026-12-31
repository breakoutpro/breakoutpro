import { closeSessionDay } from "../../market/priceStamp.js";

// BreakoutPro - home/tickerLoopModel.js
// Dec 31 (his ask): the top ticker on phone and laptop loops, in this order, again and again:
//   1. Top 5 Gainers (large caps only: the 50 names in the NIFTY 50 index, the scanner's list), biggest % first, "GAINER" label
//   2. Top 5 Losers (same list), the biggest fall first, "LOSER" label
//   3. NIFTY, SENSEX, BANK NIFTY
// then back to the gainers, with no gap and no jump. Slow: on average each name moves its own
// width in SEC_PER_ITEM seconds. Prices are the live quote store's (Angel One, Yahoo backup),
// refreshed every 15 s in market hours; when the newest stock price is older than DELAY_MS (2 min),
// or every stock price is stale / missing, the ticker says "Delayed". Pure functions, no React. Data words only.
// Rules: no backtick, no triple-equals, ASCII only.

export var TICKER_INDEX_KEYS = ["NIFTY", "SENSEX", "BANKNIFTY"];
export var MOVERS_PER_SIDE = 5;
export var SEC_PER_ITEM = 3;
export var DELAY_MS = 120000;
// Where the gainers / losers come from (said in the ticker's tooltip and in the PR).
export var MOVERS_SOURCE = "NIFTY 50 index (its 50 large caps)";

function num(v){ return typeof v == "number" && isFinite(v); }

// Pure: top n gainers and top n losers from scanner movers (already re-worked with the live quote).
// A stock with no % change is left out; a flat stock is in neither list.
export function moverPicks(movers, n){
  var k = n || MOVERS_PER_SIDE;
  var rows = (movers || []).filter(function(r){ return r && r.sym && num(r.chgPct) && num(r.ltp) && r.ltp > 0; });
  var up = rows.filter(function(r){ return r.chgPct > 0; }).sort(function(a, b){ return b.chgPct - a.chgPct; }).slice(0, k);
  var down = rows.filter(function(r){ return r.chgPct < 0; }).sort(function(a, b){ return a.chgPct - b.chgPct; }).slice(0, k);
  var item = function(kind){ return function(r){
    return { key:(kind == "gain" ? "g-" : "l-") + r.sym, kind:kind, sym:r.sym, label:r.sym, value:r.ltp, digits:2,
      chgPct:r.chgPct, chgAbs:num(r.prevClose) ? Math.round((r.ltp - r.prevClose) * 100) / 100 : null };
  }; };
  return { gainers:up.map(item("gain")), losers:down.map(item("lose")) };
}

// Pure: the loop in his order. indexItems: strip entries ({ key, label, value, ... }).
export function loopItems(picks, indexItems){
  var p = picks || { gainers:[], losers:[] };
  var idx = TICKER_INDEX_KEYS.map(function(k){
    var it = (indexItems || []).filter(function(x){ return x && x.key == k; })[0];
    return it ? Object.assign({}, it, { kind:"index" }) : null;
  }).filter(Boolean);
  return (p.gainers || []).concat(p.losers || [], idx);
}

// Pure: is the gainers / losers data fresh? quotes: { SYM: { price, asOf, status } } for the shown stocks.
// Returns { tone:"live"|"delayed"|"closed", at:newest exchange time or null }.
export function moversFeed(syms, quotes, open, now){
  var t = num(now) ? now : Date.now();
  var newest = null, live = 0, seen = 0;
  (syms || []).forEach(function(s){
    var q = quotes && quotes[s];
    if(!q || !num(q.price) || q.price <= 0) return;
    seen++;
    if(num(q.asOf) && q.asOf > 0 && (newest == null || q.asOf > newest)) newest = q.asOf;
    // LIVE, or a provider that says it is a few seconds behind (Yahoo: 15 s), counts as fresh.
    if(q.status == "LIVE" || q.status == "DELAYED") live++;
  });
  if(!open) return { tone:"closed", at:newest };
  if(!seen || !live || newest == null || t - newest > DELAY_MS) return { tone:"delayed", at:newest };
  return { tone:"live", at:newest };
}

// Pure: is a quote from today's session (so a weekend visit does not call Friday "today")?
export function sameSession(asOf, now){
  if(!num(asOf) || asOf <= 0) return false;
  return closeSessionDay(asOf) == closeSessionDay(num(now) ? now : Date.now());
}

// Pure: scroll speed in px per second so that, on average, each name moves its own width in
// SEC_PER_ITEM seconds. copyWidth: the measured width of one copy of the row; n: names in it.
export function loopSpeed(copyWidth, n){
  if(!num(copyWidth) || copyWidth <= 0 || !n) return 0;
  return copyWidth / (n * SEC_PER_ITEM);
}

// Pure: the next scroll position. Paused -> the same spot (so it goes on from there, not from the
// start). The position wraps at one copy's width, where the second copy looks exactly the same.
export function nextOffset(off, dtMs, speed, copyWidth, paused){
  var o = num(off) ? off : 0;
  if(paused || !num(speed) || speed <= 0 || !num(copyWidth) || copyWidth <= 0) return o;
  var d = Math.min(Math.max(num(dtMs) ? dtMs : 0, 0), 250);
  o += speed * d / 1000;
  while(o >= copyWidth) o -= copyWidth;
  return o;
}

// Pure: how many copies of the row fill the box with no gap (at least two).
export function copiesFor(boxWidth, copyWidth){
  if(!num(copyWidth) || copyWidth <= 0 || !num(boxWidth) || boxWidth <= 0) return 2;
  return Math.max(2, Math.ceil(boxWidth / copyWidth) + 1);
}
