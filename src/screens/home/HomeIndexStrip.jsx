import { useState, useEffect } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useMarketData } from "../../state/MarketDataContext.jsx";
import { useGiftNifty } from "../../hooks/useGiftNifty";
import { securityItems } from "../../state/marketTickerModel";
import { fmtPrice, changeDir } from "../../market/priceFormat.js";
import { homeStamp, marketOpen } from "../../components/TopSecurities";
import { useIndexExpiries } from "../../hooks/useIndexExpiries";
import { useCalendar } from "./hooks/useHomeFeeds.js";
import { expiryBadge, holidayDates, istToday } from "../../market/expiryBadge.js";

// BreakoutPro - home/HomeIndexStrip.jsx
// Dec 28 (his ask): the big index cards leave Home. In their place ONE slim line, the same on phone
// and laptop: NIFTY | SENSEX | BANK NIFTY | VIX | USD/INR | GIFT NIFTY, name, price and % only.
// It scrolls sideways when it does not fit (phone). A tap opens that index's own page (USD/INR,
// which has no page, opens Markets).
// Dec 28 (his ask): beside NIFTY, SENSEX and BANK NIFTY a small expiry badge ("Expiry Tue",
// "Expiry 25 Jan", "Expiry Tomorrow", "Expiry TODAY" in orange) from the exchange's own expiry
// dates (market/expiryBadge.js); there is no separate Expiry card on Home any more.
// GIFT NIFTY with no real value is left out of the strip (no "No feed", no "Data not available").
// DATA: the ONE app-wide market store (same values as every other screen) through
// state/marketTickerModel.js. GIFT NIFTY: its own NSE IX feed; with no real value it is left
// out, never a number. An index with no value yet reads "--".
// props: setTab, wide (laptop / desktop padding)
// Rules: no backtick, no triple-equals, ASCII only.

export var STRIP_KEYS = ["NIFTY", "SENSEX", "BANKNIFTY", "VIX", "USDINR", "GIFT"];
var LABELS = { NIFTY:"NIFTY", SENSEX:"SENSEX", BANKNIFTY:"BANK NIFTY", VIX:"VIX", USDINR:"USD/INR", GIFT:"GIFT NIFTY" };

// Pure: the six strip entries in his order. A missing one is kept with value null ("--"), so the
// strip never shows a made-up number (GIFT NIFTY without a value is then left out by the strip).
export function stripItems(all){
  return STRIP_KEYS.map(function(k){
    var it = (all || []).filter(function(x){ return x && x.key == k; })[0];
    var has = !!it && typeof it.value == "number" && isFinite(it.value) && it.state != "unavailable" && it.state != "loading";
    return { key:k, label:LABELS[k], value:has ? it.value : null, digits:it ? it.digits : null,
      chgAbs:has ? it.chgAbs : null, chgPct:has && typeof it.chgPct == "number" && isFinite(it.chgPct) ? it.chgPct : null };
  });
}

export default function HomeIndexStrip(props){
  var c = useTheme().c;
  var mm = useMarketData();
  var gift = useGiftNifty();
  var exLists = useIndexExpiries();
  var cal = useCalendar();
  var [now, setNow] = useState(Date.now());
  useEffect(function(){ var id = setInterval(function(){ setNow(Date.now()); }, 15000); return function(){ clearInterval(id); }; }, []);
  var failed = mm && (mm.status == "error" || mm.status == "offline") && !mm.data;
  var all = securityItems(mm ? mm.data : null, { now:now, networkStatus:mm ? mm.networkStatus : null, loadFailed:!mm || failed, gift:gift, wide:true });
  var items = stripItems(all);
  // GIFT NIFTY only with a real value (his Dec 28 rule).
  items = items.filter(function(x){ return x.key != "GIFT" || x.value != null; });
  if(!items.some(function(x){ return x.value != null; })) return null;
  var nifty = all.filter(function(x){ return x.key == "NIFTY"; })[0];
  var stamp = homeStamp(nifty, now, marketOpen());
  var wide = !!props.wide;
  // The strip stays dark in Light and Dark mode, like the old market cards (same colours).
  var dark = c.scheme == "dark";
  var bg = dark ? "#232B3B" : "#14181F";
  var UP = "#2BD06B", DOWN = "#FF5A5A";
  var today = istToday(now);
  var hol = holidayDates(cal);
  var open = function(it){
    if(it.key == "USDINR"){ if(props.setTab) props.setTab("markets"); return; }
    try{ window.dispatchEvent(new CustomEvent("bp_open_index", { detail:{ key:it.key, label:it.label, value:it.value, pct:it.chgPct } })); }catch(e){}
  };
  return (
    <section data-testid="home-index-strip" aria-label="Index prices"
      style={{background:bg,borderBottom:"1px solid " + (dark ? "#33405A" : "#14181F"),width:"100%",boxSizing:"border-box"}}>
      <div data-testid="home-index-scroll" style={{display:"flex",alignItems:"center",gap:0,overflowX:"auto",scrollbarWidth:"none",WebkitOverflowScrolling:"touch",padding:wide ? "0 8px" : "0 6px",height:wide ? 34 : 36,justifyContent:wide ? "space-between" : "flex-start"}}>
        {stamp ? <span data-testid="top-sec-stamp" style={{flex:"0 0 auto",fontSize:11,fontWeight:800,color:stamp.charAt(0) == "L" ? UP : "#AEB7C6",whiteSpace:"nowrap",padding:wide ? "0 6px 0 2px" : "0 8px 0 4px"}}>{stamp}</span> : null}
        {items.map(function(it){
          var has = it.value != null;
          var dir = has ? changeDir(it.chgAbs, it.chgPct) : 0;
          if(it.key == "VIX") dir = -dir; // VIX up = red, as on the old cards
          var col = dir > 0 ? UP : (dir < 0 ? DOWN : "#AEB7C6");
          var pct = it.chgPct == null ? "" : (it.chgPct > 0 ? "+" : "") + it.chgPct.toFixed(2) + "%";
          var val = has ? fmtPrice(it.value, it.digits) : "--";
          var bd = exLists[it.key] ? expiryBadge(exLists[it.key], today, hol) : null;
          return (
            <button key={it.key} type="button" data-testid={"strip-" + it.key} onClick={function(){ open(it); }} title={it.label}
              style={{flex:"0 0 auto",display:"flex",alignItems:"baseline",gap:wide ? 4 : 6,background:"none",border:"none",borderLeft:"1px solid #3A4558",padding:wide ? "0 5px" : "0 10px",height:"100%",alignSelf:"stretch",alignContent:"center",cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap",color:"#FFFFFF",fontVariantNumeric:"tabular-nums"}}>
              <span style={{alignSelf:"center",fontSize:wide ? 11 : 11.5,fontWeight:800,color:"#AEB7C6"}}>{it.label}</span>
              <span style={{alignSelf:"center",fontSize:wide ? 12 : 13,fontWeight:800,color:has ? "#FFFFFF" : "#AEB7C6"}}>{val}</span>
              {pct ? <span style={{alignSelf:"center",fontSize:wide ? 11.5 : 12,fontWeight:800,color:col}}>{pct}</span> : null}
              {bd ? <span data-testid={"strip-expiry-" + it.key} data-tone={bd.tone} title={bd.cycle ? bd.cycle + " expiry " + bd.date : "expiry " + bd.date}
                style={{alignSelf:"center",fontSize:10,fontWeight:800,lineHeight:1,padding:wide ? "3px 4px" : "3px 5px",borderRadius:9,
                  color:bd.tone == "today" ? "#FFFFFF" : (bd.tone == "soon" ? "#FDBA74" : "#C9D1DE"),
                  background:bd.tone == "today" ? "#F97316" : "rgba(255,255,255,0.08)",
                  border:"1px solid " + (bd.tone == "today" ? "#F97316" : (bd.tone == "soon" ? "#F97316" : "#3A4558"))}}>{bd.text}</span> : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}
