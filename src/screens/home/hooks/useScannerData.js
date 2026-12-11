import { useState, useEffect } from "react";

// BreakoutPro - home/hooks/useScannerData.js
// One fetch of the existing /api/scanner-data endpoint for Home.
// Returns {state:"loading"|"ok"|"error", rows, levels}
//   rows   - breakout / breakdown / volume-spike matches (daily candles)
//   levels - prior-day high / low / close per symbol (for CPR)
// Nothing is invented: on any failure the lists stay empty.
// Rules: no backtick, no triple-equals, ASCII only.

export function useScannerData(){
  var [scan, setScan] = useState({state:"loading", rows:[], levels:[]});
  useEffect(function(){
    var cancelled = false;
    fetch("/api/scanner-data").then(function(r){ return r.json(); }).then(function(j){
      if(cancelled) return;
      if(j && j.ok!=false && j.results){
        setScan({state:"ok", rows:j.results, levels:j.levels || []});
      } else {
        setScan({state:"error", rows:[], levels:[]});
      }
    }).catch(function(){ if(!cancelled) setScan({state:"error", rows:[], levels:[]}); });
    return function(){ cancelled = true; };
  }, []);
  return scan;
}
