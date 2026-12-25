import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { getMarketStatus } from "../utils/marketStatus";

// BreakoutPro - MarketStatusDot.jsx
// The one small NSE market status indicator, placed right next to the logo
// (laptop header, phone header, tablet Home).
// Dec 18 (his ask): a minimal dot, no "Closed" / "Market Open" text pill:
// a glowing green dot while NSE is open (normal or Muhurat session). Dec 25 (his ask: "Live" only
// when the market is open): nothing at any other time. Hover (or long-press) shows the tooltip, e.g.
// "NSE Closed - Opens Monday 9:15 AM". NSE session from utils/marketStatus
// (IST, holidays included). Refreshes every 30 s.
// props: size (default 9)
// Rules: no backtick, no triple-equals, ASCII only.

export function dotState(status){
  return status == "open" || status == "muhurat" ? "open" : "closed";
}

export default function MarketStatusDot(props){
  var c = useTheme().c;
  var [mkt, setMkt] = useState(function(){ return getMarketStatus(); });
  useEffect(function(){
    var id = setInterval(function(){ setMkt(getMarketStatus()); }, 30000);
    return function(){ clearInterval(id); };
  }, []);
  var open = dotState(mkt.status) == "open";
  // Dec 25 (his ask): a live sign shows only while the market is open; closed -> no dot.
  if(!open) return null;
  var col = "#16A34A";
  var size = props.size || 9;
  var tip = "NSE " + (mkt.label || (open ? "Open" : "Closed")) + (mkt.countdown ? " - " + mkt.countdown : "");
  return (
    <span data-testid="market-status-dot" data-state={open ? "open" : "closed"} title={tip} aria-label={tip} role="img"
      style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:size + 8,height:size + 8,flexShrink:0,cursor:"default"}}>
      <span style={{width:size,height:size,borderRadius:"50%",background:col,
        boxShadow:open ? "0 0 0 3px rgba(22,163,74,0.22), 0 0 10px rgba(22,163,74,0.75)" : "0 0 0 2px " + (c.scheme == "light" ? "rgba(220,38,38,0.12)" : "rgba(220,38,38,0.2)"),
        animation:open ? "bp-pulse 2s infinite" : "none"}}></span>
    </span>
  );
}
