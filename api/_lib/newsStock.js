// BreakoutPro - api/_lib/newsStock.js
// Dec 23 (his ask, Investing.com-style news cards): which NSE stock a headline is about, for the
// stock badge (logo, symbol, live % change) on every news card. Uses the same company words as
// Today's Momentum (momentumUniverse.js NEWS_KEYS). The name that comes first in the headline
// wins; at the same place the longer name wins ("SBI Life" is SBILIFE, not SBIN). A headline
// that names no known company gets no badge. Rules: no backtick, no triple-equals, ASCII only.

import { NEWS_KEYS } from "./momentumUniverse.js";

function norm(title){
  var t = " " + String(title || "").toLowerCase().replace(/[^a-z0-9&. ]/g, " ").replace(/\s+/g, " ") + " ";
  return t.replace(/\. /g, " ");
}

// Dec 25: a company name followed by one of these words is a different listed company that is not
// in our list ("Cyient DLM" is not CYIENT, "Tata Elxsi" is not a Tata stock): no badge from it.
var OTHER_CO_NEXT = { dlm:1, life:1, general:1, amc:1, capital:1, finance:1, housing:1, securities:1, elxsi:1, consumer:1, chemicals:1, technologies:1, ventures:1 };

export function headlineStock(title){
  if(typeof title != "string" || !title.trim()) return null;
  var t = norm(title);
  var best = null, bestAt = -1, bestLen = 0;
  Object.keys(NEWS_KEYS).forEach(function(sym){
    NEWS_KEYS[sym].forEach(function(k){
      var at = t.indexOf(" " + k + " ");
      if(at < 0) return;
      var next = t.slice(at + k.length + 2).split(" ")[0];
      if(OTHER_CO_NEXT[next]) return;
      if(best == null || at < bestAt || (at == bestAt && k.length > bestLen)){ best = sym; bestAt = at; bestLen = k.length; }
    });
  });
  return best;
}

// Adds sym to each item (null when no stock is named). forced: every item gets that symbol
// (the one-stock news search, where every headline already names the stock).
export function tagStocks(items, forced){
  return (items || []).map(function(it){
    return Object.assign({}, it, { sym:forced || headlineStock(it && it.title) });
  });
}
