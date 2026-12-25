import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useMarketData } from "../state/MarketDataContext.jsx";
import { useGiftNifty } from "../hooks/useGiftNifty";
import { securityItems } from "../state/marketTickerModel";
import { fmtPrice, changeDir } from "../market/priceFormat.js";
import { homeStamp, marketOpen } from "./TopSecurities";
import { stripValue, stripPct } from "./marketsStripModel.js";

// BreakoutPro - components/MarketsStrip.jsx
// Dec 25 (his ask): the big NIFTY / SENSEX / BANK NIFTY cards live on Home only. Markets shows them
// as one slim line that stays on top while the page scrolls:
//   NIFTY 25,389 -0.31% | SENSEX 83,031 -0.21% | BANK NIFTY 59,210 -0.18%
// then three small cards: GIFT NIFTY, INDIA VIX, USD/INR. Values come from the ONE market store
// (same model as Home), so every screen shows the same price. An item with no data is left out.
// props: onIndex(key)
// Rules: no backtick, no triple-equals, ASCII only.

var STRIP_KEYS = ["NIFTY", "SENSEX", "BANKNIFTY"];
var SMALL_KEYS = ["GIFT", "VIX", "USDINR"];
var SHORT = { NIFTY:"NIFTY", SENSEX:"SENSEX", BANKNIFTY:"BANK NIFTY", GIFT:"GIFT NIFTY", VIX:"INDIA VIX", USDINR:"USD/INR" };

function fin(v){ return typeof v == "number" && isFinite(v); }

export default function MarketsStrip(props){
  var c = useTheme().c;
  var mm = useMarketData();
  var gift = useGiftNifty();
  var [now, setNow] = useState(Date.now());
  // The strip sticks right under the app's own sticky header (laptop: logo bar + tab row; phone: logo bar).
  var [top, setTop] = useState(0);
  useEffect(function(){
    try{
      var g = document.querySelector("[data-testid=\"global-header\"]");
      var a = document.querySelector("[data-testid=\"app-header\"]");
      var h = g && g.parentElement ? g.parentElement.offsetHeight : (a ? a.offsetHeight : 0);
      if(h > 0) setTop(h);
    }catch(e){}
  }, []);
  useEffect(function(){ var id = setInterval(function(){ setNow(Date.now()); }, 15000); return function(){ clearInterval(id); }; }, []);
  var all = securityItems(mm ? mm.data : null, { now:now, networkStatus:mm ? mm.networkStatus : null, loadFailed:!mm, gift:gift, wide:true });
  function pick(keys){ return keys.map(function(k){ return all.filter(function(x){ return x.key == k; })[0]; }).filter(function(x){ return x && fin(x.value); }); }
  var line = pick(STRIP_KEYS), small = pick(SMALL_KEYS);
  if(!line.length && !small.length) return null;
  var nifty = line.filter(function(x){ return x.key == "NIFTY"; })[0];
  var stamp = nifty ? homeStamp(nifty, now, marketOpen()) : "";
  function col(it){
    var d = changeDir(it.chgAbs, it.chgPct);
    if(it.key == "VIX") d = -d;
    return d > 0 ? c.up : (d < 0 ? c.down : c.text2);
  }
  function tap(k){ return props.onIndex ? function(){ props.onIndex(k); } : undefined; }
  return (
    <>
      {line.length ? (
        <div data-testid="markets-strip" style={{position:"sticky",top:top,zIndex:20,background:c.bg,borderBottom:"1px solid " + c.border,display:"flex",alignItems:"center",gap:5,padding:"8px 8px",overflowX:"auto",scrollbarWidth:"none",whiteSpace:"nowrap",fontSize:"clamp(9px, 2.4vw, 12.5px)",letterSpacing:-0.15}}>
          {line.map(function(it, i){
            return (
              <button key={it.key} type="button" onClick={tap(it.key)} data-testid={"markets-strip-" + it.key}
                style={{display:"inline-flex",alignItems:"baseline",gap:3,background:"none",border:"none",borderLeft:i ? "1px solid " + c.border : "none",padding:i ? "0 0 0 5px" : 0,cursor:"pointer",fontFamily:"inherit",fontSize:"inherit",flexShrink:0,fontVariantNumeric:"tabular-nums"}}>
                <span style={{fontWeight:800,color:c.text1}}>{SHORT[it.key]}</span>
                <span style={{fontWeight:700,color:c.text1}}>{stripValue(it.value)}</span>
                <span style={{fontWeight:800,color:col(it)}}>{stripPct(it.chgPct)}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      {stamp ? <div data-testid="markets-strip-stamp" style={{padding:"8px 14px 0",fontSize:11.5,fontWeight:700,color:stamp.charAt(0) == "L" ? c.up : c.text3}}>{stamp}</div> : null}
      {small.length ? (
        <div data-testid="markets-small-cards" style={{display:"grid",gridTemplateColumns:"repeat(" + small.length + ", minmax(0, 1fr))",gap:8,padding:"10px 14px 4px"}}>
          {small.map(function(it){
            var digits = it.key == "USDINR" ? 2 : it.digits;
            return (
              <button key={it.key} type="button" onClick={tap(it.key)} data-testid={"markets-small-" + it.key}
                style={{textAlign:"left",background:c.card,border:"1px solid " + c.border,borderRadius:8,padding:"8px 10px",cursor:"pointer",fontFamily:"inherit",minWidth:0,fontVariantNumeric:"tabular-nums"}}>
                <div style={{fontSize:11,fontWeight:800,color:c.text3}}>{SHORT[it.key]}</div>
                <div style={{fontSize:14,fontWeight:800,color:c.text1,marginTop:2}}>{(it.currency || "") + fmtPrice(it.value, digits)}</div>
                {fin(it.chgPct) ? <div style={{fontSize:12,fontWeight:800,color:col(it),marginTop:1}}>{stripPct(it.chgPct)}</div> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </>
  );
}
