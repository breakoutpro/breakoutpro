import { useMemo } from "react";
import { useQuotes } from "./useQuotes.js";
import { liveScan } from "./liveScan.js";

// BreakoutPro - src/market/useLiveScan.js
// Dec 24 (his ask: Scanner tags must match the live price): React hook over liveScan.js. Takes a
// scanner store answer ({ state, movers, rows, ... }) and returns the same object with "movers" and
// "rows" re-worked from the ONE live quote store, so tags, volume x, RSI and the candle pattern are
// computed from the same price Watchlist, Home and Scanner show. Same shape, so screens only swap
// "scan" for "useLiveScan(scan)".
// Rules: no backtick, no triple-equals, ASCII only.

export function useLiveScan(scan){
  var movers = (scan && scan.movers) || [];
  var syms = movers.map(function(m){ return m && m.sym; }).filter(Boolean);
  var live = useQuotes(syms);
  return useMemo(function(){
    if(!scan) return scan;
    var out = liveScan(scan, live.quotes, Date.now());
    return Object.assign({}, scan, { movers:out.movers, rows:out.rows, results:out.rows });
  }, [scan, live.tick, syms.join("|")]);
}

// The Scanner's "My Custom Scan" answer ({ movers, results }) through the same live re-check.
export function useLiveCustom(custom){
  var input = useMemo(function(){ return { movers:custom.movers, rows:custom.results }; }, [custom.movers, custom.results]);
  return useLiveScan(input);
}
