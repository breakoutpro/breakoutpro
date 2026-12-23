// BreakoutPro - src/market/useQuotes.js
// React hook over the shared quote store. Re-renders when a refresh lands and once a
// minute so a label degrades (LIVE -> DELAYED -> STALE) without any new data arriving.
// Dec 23: an index (NIFTY, BANK NIFTY, SENSEX, INDIA VIX) the quote store has not answered yet
// takes the ONE global store's value (state/MarketDataContext.jsx), so every tab, ticker and
// search result shows the same number as the header and Home.
// Rules: no backtick, no triple-equals, ASCII only.
import { useState, useEffect, useRef } from "react";
import { sharedStore } from "./marketClient.js";
import { useMarketData, withIndexFallback } from "../state/MarketDataContext.jsx";

export function useQuotes(symbols){
  var key = (symbols || []).join("|");
  var [tick, setTick] = useState(0);
  var timer = useRef(null);
  useEffect(function(){
    var list = key ? key.split("|") : [];
    var stopped = false;
    var unsub = sharedStore.subscribe(list, function(){ if(!stopped) setTick(function(n){ return n + 1; }); });
    function loop(){
      if(stopped) return;
      var hidden = false;
      try{ hidden = typeof document != "undefined" && document.hidden; }catch(e){}
      if(!hidden) sharedStore.refresh();
      timer.current = setTimeout(loop, sharedStore.nextDelay());
    }
    timer.current = setTimeout(loop, sharedStore.nextDelay());
    var clock = setInterval(function(){ if(!stopped) setTick(function(n){ return n + 1; }); }, 60000);
    return function(){ stopped = true; unsub(); clearTimeout(timer.current); clearInterval(clock); };
  }, [key]);
  var mm = useMarketData();
  var list2 = key ? key.split("|") : [];
  return { quotes:withIndexFallback(sharedStore.read(list2), mm), info:sharedStore.info(), tick:tick };
}
