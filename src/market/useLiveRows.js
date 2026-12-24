import { useMemo } from "react";
import { useQuotes } from "./useQuotes.js";
import { mergeLive } from "./priceStamp.js";

// BreakoutPro - src/market/useLiveRows.js
// Dec 24 (his ask: one live price everywhere): scanner-shaped rows ({ sym, ltp, chgPct, date })
// with the price and % change taken from the ONE shared quote store, plus the "Live \u2022 09:42" /
// "Close \u2022 23 Dec" stamp. Used by Home, Scanner and Markets so they show the Watchlist's number.
// Rules: no backtick, no triple-equals, ASCII only.

export function useLiveRows(rows){
  var syms = (rows || []).map(function(r){ return r && r.sym; }).filter(Boolean);
  var live = useQuotes(syms);
  return useMemo(function(){ return mergeLive(rows, live.quotes, Date.now()); }, [rows, live.tick, syms.join("|")]);
}
