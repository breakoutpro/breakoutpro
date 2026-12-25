import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useMarketData } from "../state/MarketDataContext.jsx";
import { useGiftNifty } from "../hooks/useGiftNifty";
import { useIndexSparks, sparkPoints } from "../hooks/useIndexSparks";
import { securityItems } from "../state/marketTickerModel";
import { fmtPrice, changeText, changeDir } from "../market/priceFormat.js";
import { closeSessionDay, dayLabel } from "../market/priceStamp";
import { getMarketStatus } from "../utils/marketStatus";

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

// Dec 25 (his ask): Home shows five market cards, NIFTY 50 | SENSEX | BANK NIFTY | INDIA VIX |
// USD/INR, the same five on PC (one row) and phone (2-2-1). GIFT NIFTY left Home (Dec 25: its two
// sources - NSE's quote and Dhan - gave no value) and stays on the Markets page, where it shows
// only when a real value comes. A card with no value is not drawn (never a made-up number).
// When the market is not open the label reads "Market Closed - 24 Dec" (the last session).
export var HOME_KEYS = ["NIFTY", "SENSEX", "BANKNIFTY", "VIX", "USDINR"];
export function homeItems(all){
  return HOME_KEYS.map(function(k){
    var it = (all || []).filter(function(x){ return x.key == k; })[0];
    if(k == "USDINR" && it && it.value == null) return null;
    return it || null;
  }).filter(Boolean);
}
export function homeStamp(nifty, now, open){
  if(!open) return "Market Closed - " + dayLabel(closeSessionDay(now));
  return stripStamp(nifty, now);
}
export function marketOpen(){ try{ var s = getMarketStatus().status; return s == "open" || s == "muhurat"; }catch(e){ return false; } }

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
  var home = !!props.home;
  var items = topSecurityItems(mm ? mm.data : null, { now:now, networkStatus:mm ? mm.networkStatus : null, loadFailed:!mm || failed, gift:gift, wide:wide || home });
  if(home) items = homeItems(items);
  if(home && !items.some(function(x){ return x.value != null; })) items = [];
  if(!items.length) return null;
  var go = props.setTab || function(){};
  var niftyIt = items.filter(function(x){ return x.key == "NIFTY"; })[0];
  var stamp = home ? homeStamp(niftyIt, now, marketOpen()) : stripStamp(niftyIt, now);
  // Home on a phone: the three cards share the width (no side scroll), points and % on two lines.
  var grid = wide || home;
  // Dec 25 (his ask): on PC (1024px and up, the Home layout passes compact) the cards are short:
  // name, number, % and a small graph. Phone and tablet are not changed.
  var cmp = !!props.compact && home;
  // Dec 25 (his ask, phone Home: "card sagam khali, graph kanipinchadam ledu"): short cards with
  // name, number and change only (no graph), two to a row, GIFT NIFTY the same size as the rest
  // (no full-width card). PC cards are not changed.
  var ph = home && !wide && !cmp;
  var cardBg = dark ? "#232B3B" : "#14181F";
  var cardBd = dark ? "1px solid #33405A" : "1px solid #14181F";

  return (
    <section data-testid="top-securities" aria-label="Top Securities" style={{background:c.bg,padding:cmp ? "8px 0 10px" : (props.flat ? "10px 0 12px" : "12px 0 14px"),borderBottom:props.flat ? "1px solid " + c.border : "6px solid " + (dark ? "#0D1118" : "#EEF1F5")}}>
      <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:10,padding:cmp ? "0 14px 6px" : "0 14px 10px"}}>
        <span style={{fontSize:15,fontWeight:900,color:c.text1,letterSpacing:-0.1}}>{home ? "Market" : "Top Securities"}</span>
        {stamp ? <span data-testid="top-sec-stamp" style={{fontSize:11.5,fontWeight:700,color:stamp.charAt(0) == "L" ? c.up : c.text3,whiteSpace:"nowrap"}}>{stamp}</span> : null}
      </div>
      <div data-testid="top-sec-grid" style={grid ? {display:"grid",gridTemplateColumns:home && !wide ? "repeat(2, minmax(0, 1fr))" : "repeat(" + items.length + ", minmax(0, 1fr))",gap:home && !wide ? 8 : 10,padding:home && !wide ? "0 10px" : "0 14px"}
        : {display:"flex",gap:10,overflowX:"auto",padding:"0 14px",scrollbarWidth:"none",WebkitOverflowScrolling:"touch"}}>
        {items.map(function(it){
          var has = it.value != null && it.state != "unavailable" && it.state != "loading";
          var pct = has && typeof it.chgPct == "number" && isFinite(it.chgPct) ? it.chgPct : null;
          var dir = has ? changeDir(it.chgAbs, pct) : 0;
          if(it.key == "VIX") dir = -dir; // VIX up = red
          var col = dir > 0 ? UP : (dir < 0 ? DOWN : "#AEB7C6");
          var val = has ? fmtPrice(it.value, it.digits) : "--";
          var chg = has ? changeText(it.chgAbs, pct, it.value, it.digits) : "";
          var split = false;
          var span = false;
          var pts = sparkPoints(sparks[it.key], 132, 26);
          var tap = props.onIndex ? function(){ props.onIndex(it.key); } : (it.route ? function(){ go(it.route); } : null);
          // Dec 25 (his ask, PC only): each Home market card opens its own page (NIFTY, SENSEX, BANK NIFTY,
          // INDIA VIX, GIFT NIFTY), not Markets. App.jsx listens for bp_open_index.
          if(cmp && it.key != "USDINR") tap = function(){ try{ window.dispatchEvent(new CustomEvent("bp_open_index", { detail:{ key:it.key, label:it.label, value:it.value, pct:pct } })); }catch(e){} };
          return (
            <button key={it.key} type="button" data-testid={"top-sec-" + it.key} onClick={tap || undefined} title={it.label}
              style={{gridColumn:span ? "1 / -1" : undefined,flex:grid ? "1 1 0" : "0 0 auto",width:grid ? "auto" : 164,minWidth:0,textAlign:"left",background:cardBg,border:cardBd,borderRadius:10,padding:cmp ? "7px 10px 6px" : (ph ? "7px 9px 7px" : "9px 12px 8px"),cursor:tap ? "pointer" : "default",fontFamily:"inherit",color:"#FFFFFF",boxSizing:"border-box"}}>
              <div style={{fontSize:cmp ? 11.5 : (ph ? 12 : 13),fontWeight:800,color:"#FFFFFF",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{it.label}</div>
              {it.noData ? <div data-testid="top-sec-nodata" style={{fontSize:cmp || ph ? 12 : 13,fontWeight:700,color:"#AEB7C6",marginTop:cmp || ph ? 2 : 3}}>Data not available</div>
                : <div style={{fontSize:cmp ? 13.5 : 14.5,fontWeight:800,color:has ? "#FFFFFF" : "#AEB7C6",marginTop:cmp || ph ? 1 : 3,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>{val}</div>}
              {chg && !split ? <div data-testid="top-sec-chg" style={{fontSize:cmp ? 11 : 12,fontWeight:800,color:col,marginTop:1,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{chg}</div> : null}
              {split ? <div data-testid="top-sec-chg" style={{fontSize:11.5,fontWeight:800,color:col,marginTop:1,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap",lineHeight:1.3}}>
                <div style={{overflow:"hidden",textOverflow:"ellipsis"}}>{chg.slice(0, chg.indexOf(" ("))}</div>
                <div>{chg.slice(chg.indexOf(" (") + 1)}</div>
              </div> : null}
              {home && it.key == "GIFT" && has && it.asOf ? <div data-testid="top-sec-gift-time" style={{fontSize:11,fontWeight:600,color:"#AEB7C6",marginTop:2,whiteSpace:"nowrap"}}>As of {it.asOf} IST</div> : null}
              {ph ? null : <svg width="100%" height={cmp ? 14 : 26} viewBox="0 0 132 26" preserveAspectRatio="none" aria-hidden="true" style={{display:"block",marginTop:cmp ? 3 : 5}}>
                {pts ? <polyline points={pts} fill="none" stroke={col} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
                  : <line x1="0" y1="13" x2="132" y2="13" stroke="#3A4558" strokeWidth="1" strokeDasharray="3 4"/>}
              </svg>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
