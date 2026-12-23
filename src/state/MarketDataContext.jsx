import { createContext, useContext, createElement } from "react";
import { useMarketMood } from "../hooks/useMarketMood";
import { sharedStore } from "../market/marketClient.js";

// BreakoutPro - src/state/MarketDataContext.jsx
// Dec 23 (his ask): ONE global market data store for the whole app.
// MarketDataProvider sits at the very root of the app (App.jsx, outside the
// header, ticker bar, tabs and every screen). It runs the ONE market-mood
// poller (useMarketMood: NIFTY 50, BANK NIFTY, SENSEX, INDIA VIX, crude,
// session, freshness) and hands the same object, plus the one shared quote
// store (market/marketClient.js), to every tab, ticker bar, chart and search
// result. Before this, the phone header's ticker sat outside the provider and
// showed "NIFTY 50 Unavailable" on Markets, Options and Admin Share while Home
// showed the real numbers.
// Each index keeps its last real value (live, or the last closed session's
// close, saved on this device) - a feed that does not answer never blanks it.
// Nothing here invents a price.
// Rules: no backtick, no triple-equals, ASCII only.

var MarketDataCtx = createContext(null);

export function MarketDataProvider(props){
  var mm = useMarketMood();
  return createElement(MarketDataCtx.Provider, { value:mm }, props.children);
}

// Same object as the old useSharedMood(): { data, mood, ai, status, networkStatus, lastUpdated, session }.
// Null outside the provider.
export function useMarketData(){
  return useContext(MarketDataCtx);
}

// Kept for older imports: a screen may still pass its own value (tests).
export function MarketDataValue(props){
  return createElement(MarketDataCtx.Provider, { value:props.value || null }, props.children);
}

export var quoteStore = sharedStore;

function isNum(v){ return typeof v == "number" && isFinite(v); }

// Index keys the market-mood payload carries.
var MOOD_INDEX = { NIFTY:"NIFTY", BANKNIFTY:"BANKNIFTY", SENSEX:"SENSEX", VIX:"VIX", INDIAVIX:"VIX" };

// Pure. One index quote in the quote-store shape ({ symbol, price, change, changePct, prevClose,
// asOf, status }) from the market-mood payload, or null when it has none.
export function indexFromMood(data, key){
  var k = MOOD_INDEX[String(key || "").toUpperCase()];
  var q = k && data && data.indices ? data.indices[k] : null;
  if(!q || !isNum(q.ltp)) return null;
  var fr = q.freshness || {};
  var pct = isNum(q.chgPct) ? q.chgPct : null;
  var prev = isNum(q.prevClose) ? q.prevClose : (pct != null ? q.ltp / (1 + pct / 100) : null);
  return {
    symbol:k, price:q.ltp, changePct:pct, change:prev != null ? q.ltp - prev : null, prevClose:prev,
    asOf:isNum(fr.sourceTimestamp) ? fr.sourceTimestamp : null,
    status:fr.status == "LIVE" ? "LIVE" : "DELAYED",
    closed:!!q.lastSession || (data.session == "CLOSED" || data.session == "WEEKEND" || data.session == "POST_CLOSE"),
    fromMood:true
  };
}

// Pure. The quote-store answer when it has a price, else the shared market-mood value for the
// same index, so an index never shows a blank on one screen while another screen has its value.
export function mergeIndexQuote(storeQuote, data, key){
  if(storeQuote && isNum(storeQuote.price)) return storeQuote;
  return indexFromMood(data, key) || storeQuote || null;
}

// Hook-friendly helper: fill index quotes in a useQuotes() result from the shared store.
export function withIndexFallback(quotes, mm){
  var data = mm && mm.data ? mm.data : null;
  var out = {};
  Object.keys(quotes || {}).forEach(function(k){
    out[k] = MOOD_INDEX[String(k).toUpperCase()] ? mergeIndexQuote(quotes[k], data, k) : quotes[k];
  });
  return out;
}
