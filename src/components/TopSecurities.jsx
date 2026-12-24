import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useMarketData } from "../state/MarketDataContext.jsx";
import { useGiftNifty } from "../hooks/useGiftNifty";
import { useIndexSparks, sparkPoints } from "../hooks/useIndexSparks";
import { securityItems } from "../state/marketTickerModel";
import { fmtPrice, changeText, changeDir } from "../market/priceFormat.js";
import { closeSessionDay, dayLabel } from "../market/priceStamp";

// Dec 24 (his ask): "Live \u2022 09:42" / "Close \u2022 23 Dec" beside the prices, from the NIFTY item.
export function stripStamp(it, now){
  if(!it || it.value == null) return "";
  if(it.state == "live") return "Live \u2022 " + (it.asOf || "");
  if(it.state == "closed") return "Close \u2022 " + dayLabel(closeSessionDay(now));
  if(it.state == "delayed" || it.state == "lastconfirmed") return "Delayed \u2022 " + (it.asOf || "");
  return "";
}

// BreakoutPro - components/TopSecurities.jsx
// Dec 24 (his ask, Bloomberg India look): the "Top Securities" strip under the tab bar on Home
// and Markets. Four sleek dark mini cards: NIFTY 50, SENSEX, BANK NIFTY, GIFT NIFTY, each with
// price, a triangle and the % change, and a mini sparkline of the latest session (15-min closes).
// Values: the ONE app-wide market store (MarketDataContext) through the same ticker model as the
// rest of the app, so the price matches every other screen. GIFT NIFTY: its own NSE IX feed;
// "No feed" when no live source answers. An index with no value yet shows "--", never a number
// that is not real. The cards stay dark in Light and Dark mode, like the Bloomberg app.
// props: setTab, onIndex(key) (optional; default opens the item's route), flat (desktop: no band)
// Rules: no backtick, no triple-equals, ASCII only.

// Dec 24 (his ask, PC wasted space): on laptop / desktop (flat) the strip is 6 cards that share the
// full width (INDIA VIX and USD/INR added); the phone keeps its 4 cards in a side scroll. Every card
// shows "25,331.80" then "\u25BC -194.20 (-0.76%)". A card with no data (e.g. GIFT NIFTY with no
// feed) is not drawn at all; while the first answer is on its way a card shows "--".
// Card list: state/marketTickerModel.js securityItems().
var SPARK_KEYS = ["NIFTY", "SENSEX", "BANKNIFTY", "VIX"];
var UP = "#2BD06B", DOWN = "#FF5A5A";

export function topSecurityItems(data, opts){ return securityItems(data, opts); }

export default function TopSecurities(props){
  var c = useTheme().c;
  var dark = c.scheme == "dark";
  var mm = useMarketData();
  var gift = useGiftNifty();
  var sparks = useIndexSparks(props.flat ? SPARK_KEYS : SPARK_KEYS.slice(0, 3));
  var [now, setNow] = useState(Date.now());
  useEffect(function(){ var id = setInterval(function(){ setNow(Date.now()); }, 15000); return function(){ clearInterval(id); }; }, []);
  var failed = mm && (mm.status == "error" || mm.status == "offline") && !mm.data;
  var wide = !!props.flat;
  var items = topSecurityItems(mm ? mm.data : null, { now:now, networkStatus:mm ? mm.networkStatus : null, loadFailed:!mm || failed, gift:gift, wide:wide });
  if(!items.length) return null;
  var go = props.setTab || function(){};
  var stamp = stripStamp(items.filter(function(x){ return x.key == "NIFTY"; })[0], now);
  var cardBg = dark ? "#232B3B" : "#14181F";
  var cardBd = dark ? "1px solid #33405A" : "1px solid #14181F";

  return (
    <section data-testid="top-securities" aria-label="Top Securities" style={{background:c.bg,padding:props.flat ? "10px 0 12px" : "12px 0 14px",borderBottom:props.flat ? "1px solid " + c.border : "6px solid " + (dark ? "#0D1118" : "#EEF1F5")}}>
      <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:10,padding:"0 14px 10px"}}>
        <span style={{fontSize:15,fontWeight:900,color:c.text1,letterSpacing:-0.1}}>Top Securities</span>
        {stamp ? <span data-testid="top-sec-stamp" style={{fontSize:11.5,fontWeight:700,color:stamp.charAt(0) == "L" ? c.up : c.text3,whiteSpace:"nowrap"}}>{stamp}</span> : null}
      </div>
      <div style={wide ? {display:"grid",gridTemplateColumns:"repeat(" + items.length + ", minmax(0, 1fr))",gap:10,padding:"0 14px"}
        : {display:"flex",gap:10,overflowX:"auto",padding:"0 14px",scrollbarWidth:"none",WebkitOverflowScrolling:"touch"}}>
        {items.map(function(it){
          var has = it.value != null && it.state != "unavailable" && it.state != "loading";
          var pct = has && typeof it.chgPct == "number" && isFinite(it.chgPct) ? it.chgPct : null;
          var dir = has ? changeDir(it.chgAbs, pct) : 0;
          if(it.key == "VIX") dir = -dir; // VIX up = red
          var col = dir > 0 ? UP : (dir < 0 ? DOWN : "#AEB7C6");
          var val = has ? fmtPrice(it.value, it.digits) : "--";
          var chg = has ? changeText(it.chgAbs, pct, it.value, it.digits) : "";
          var pts = sparkPoints(sparks[it.key], 132, 26);
          var tap = props.onIndex ? function(){ props.onIndex(it.key); } : (it.route ? function(){ go(it.route); } : null);
          return (
            <button key={it.key} type="button" data-testid={"top-sec-" + it.key} onClick={tap || undefined} title={it.label}
              style={{flex:wide ? "1 1 0" : "0 0 auto",width:wide ? "auto" : 164,minWidth:0,textAlign:"left",background:cardBg,border:cardBd,borderRadius:10,padding:"9px 12px 8px",cursor:tap ? "pointer" : "default",fontFamily:"inherit",color:"#FFFFFF",boxSizing:"border-box"}}>
              <div style={{fontSize:13,fontWeight:800,color:"#FFFFFF",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{it.label}</div>
              <div style={{fontSize:14.5,fontWeight:800,color:has ? "#FFFFFF" : "#AEB7C6",marginTop:3,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>{val}</div>
              {chg ? <div data-testid="top-sec-chg" style={{fontSize:12,fontWeight:800,color:col,marginTop:1,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{chg}</div> : null}
              <svg width="100%" height="26" viewBox="0 0 132 26" preserveAspectRatio="none" aria-hidden="true" style={{display:"block",marginTop:5}}>
                {pts ? <polyline points={pts} fill="none" stroke={col} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
                  : <line x1="0" y1="13" x2="132" y2="13" stroke="#3A4558" strokeWidth="1" strokeDasharray="3 4"/>}
              </svg>
            </button>
          );
        })}
      </div>
    </section>
  );
}
