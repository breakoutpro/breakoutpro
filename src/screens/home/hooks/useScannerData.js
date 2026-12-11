import { useState, useEffect } from "react";

// BreakoutPro - home/hooks/useScannerData.js
// One fetch of the existing /api/scanner-data endpoint for Home.
// Returns {state:"loading"|"ok"|"error", rows, levels, movers, breadth, sectors}
//   rows    - breakout / breakdown / volume-spike matches (daily candles)
//   levels  - prior-day high / low / close per symbol (for CPR)
//   movers  - every scanned stock: LTP, % change, volume ratio, EMA 20/50,
//             5-session change, prior-session high / low, fno flag
//   breadth - {adv, dec, unch, total} over the scanned stocks, or null
//   sectors - NSE sector indices with latest-session % change
// Nothing is invented: on any failure the lists stay empty / null.
// Rules: no backtick, no triple-equals, ASCII only.

var EMPTY = {rows:[], levels:[], movers:[], breadth:null, sectors:[]};

export function useScannerData(){
  var [scan, setScan] = useState(Object.assign({state:"loading"}, EMPTY));
  useEffect(function(){
    var cancelled = false;
    fetch("/api/scanner-data").then(function(r){ return r.json(); }).then(function(j){
      if(cancelled) return;
      if(j && j.ok!=false && j.results){
        setScan({
          state:"ok", rows:j.results, levels:j.levels || [],
          movers:j.movers || [], breadth:j.breadth || null, sectors:j.sectors || []
        });
      } else {
        setScan(Object.assign({state:"error"}, EMPTY));
      }
    }).catch(function(){ if(!cancelled) setScan(Object.assign({state:"error"}, EMPTY)); });
    return function(){ cancelled = true; };
  }, []);
  return scan;
}
