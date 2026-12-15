import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { getMarketStatus } from "../utils/marketStatus";

// BreakoutPro - MarketStatusDot.jsx
// The one small market status indicator used in the headers (mobile Home, secondary screens,
// desktop). NSE session from utils/marketStatus (IST, holidays included). Refreshes every 30 s.
// Rules: no backtick, no triple-equals, ASCII only.
export default function MarketStatusDot(props){
  var c = useTheme().c;
  var [mkt, setMkt] = useState(function(){ return getMarketStatus(); });
  useEffect(function(){
    var id = setInterval(function(){ setMkt(getMarketStatus()); }, 30000);
    return function(){ clearInterval(id); };
  }, []);
  var live = mkt.status == "open" || mkt.status == "muhurat";
  var neutral = mkt.status == "weekend" || mkt.status == "preopen" || mkt.status == "muhurat_upcoming" || mkt.status == "holiday" || mkt.status == "postclose";
  var col = live ? c.up : (neutral ? c.text3 : c.down);
  var bg = live ? "rgba(0,143,57,0.1)" : (neutral ? c.card2 : "rgba(220,38,38,0.1)");
  var fs = props.fontSize || 12;
  return (
    <div title={mkt.countdown} style={{ display:"flex", alignItems:"center", gap:5, background:bg, borderRadius:20, padding:props.compact ? "3px 8px" : "4px 10px", flexShrink:0 }}>
      <div style={{ width:6, height:6, borderRadius:"50%", background:col, flexShrink:0 }}/>
      <span style={{ fontSize:fs, fontWeight:700, color:col, whiteSpace:"nowrap" }}>{mkt.label}</span>
    </div>
  );
}
