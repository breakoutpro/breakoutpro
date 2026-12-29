import { useState, useEffect, useRef } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useMarketData } from "../../state/MarketDataContext.jsx";
import { useGiftNifty } from "../../hooks/useGiftNifty";
import { securityItems } from "../../state/marketTickerModel";
import { fmtPrice, changeDir, pointsFromPct } from "../../market/priceFormat.js";
import { homeStamp, marketOpen } from "../../components/TopSecurities";
import { useFastIndexQuotes, withFastPrices } from "../../hooks/useFastIndexQuotes";

// BreakoutPro - home/HomeIndexStrip.jsx
// Dec 28 (his ask): the big index cards leave Home. In their place ONE slim line, the same on phone
// and laptop: NIFTY | SENSEX | BANK NIFTY | VIX | USD/INR | GIFT NIFTY, name, price and % only.
// It scrolls sideways when it does not fit (phone). A tap opens that index's own page (USD/INR,
// which has no page, opens Markets).
// Dec 28 (his later ask): no expiry on Home at all - expiry shows only on the NIFTY / SENSEX /
// BANK NIFTY index pages and on the stock option section (market/expiryBadge.js).
// GIFT NIFTY with no real value is left out of the strip (no "No feed", no "Data not available").
// DATA: the ONE app-wide market store (same values as every other screen) through
// state/marketTickerModel.js. GIFT NIFTY: its own NSE IX feed; with no real value it is left
// out, never a number. An index with no value yet reads "--".
// Dec 28 (his ask, phone only): a small fixed pill on the left - red dot + "Closed", or green
// dot + "Live" while the market is open, no date - and the indexes beside it move slowly to the
// left as a ticker that loops with no gap or jump (two copies of the row, moved by exactly one
// copy). A finger on it stops it; lifting the finger starts it again. Laptop stays as it was.
// Dec 28 (his ask, phone line): every index shows points and %: NIFTY 25,942.10 (up) 123.45 (+0.48%),
// green with an up triangle when it rose, red with a down triangle when it fell. VIX colours are
// the other way round (up red, down green); its arrow still shows the move.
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

// Pure: the change text for the phone line, e.g. "\u25B2123.45 (+0.48%)", or "" with no change.
export function changeText(it){
  if(!it || it.value == null || it.chgPct == null) return "";
  var pts = typeof it.chgAbs == "number" && isFinite(it.chgAbs) ? it.chgAbs : pointsFromPct(it.value, it.chgPct);
  var dir = changeDir(pts, it.chgPct);
  var arrow = dir > 0 ? "\u25B2" : (dir < 0 ? "\u25BC" : "");
  var pct = (it.chgPct > 0 ? "+" : "") + it.chgPct.toFixed(2) + "%";
  if(pts == null) return pct;
  return arrow + fmtPrice(Math.abs(pts), it.digits == null ? 2 : Math.min(2, it.digits)) + " (" + pct + ")";
}

// Dec 29 (his ask): when a price changes it flashes green (up) or red (down) for one second, like a
// broker app. Only a real new price flashes; nothing moves without one.
function FlashNum(props){
  var prev = useRef(props.value);
  var [f, setF] = useState(0);
  useEffect(function(){
    var was = prev.current;
    prev.current = props.value;
    if(typeof was != "number" || typeof props.value != "number" || was == props.value) return undefined;
    setF(props.value > was ? 1 : -1);
    var id = setTimeout(function(){ setF(0); }, 1000);
    return function(){ clearTimeout(id); };
  }, [props.value]);
  var bg = f > 0 ? "rgba(43,208,107,0.38)" : (f < 0 ? "rgba(255,90,90,0.38)" : "transparent");
  return <span data-flash={f > 0 ? "up" : (f < 0 ? "down" : "")} style={Object.assign({}, props.style, { background:bg, boxShadow:f ? "0 0 0 2px " + bg : "none", borderRadius:2, transition:"background-color 0.25s" })}>{props.children}</span>;
}

// Exchange time of the newest live price with seconds, IST ("12:26:47").
export function istClock(ms){
  if(typeof ms != "number" || !isFinite(ms)) return "";
  var d = new Date(ms + 19800000);
  var p = function(n){ return (n < 10 ? "0" : "") + n; };
  return p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds());
}

// Seconds for one full loop: slow enough to read, about 6 s per index.
export function tickerSeconds(n){ return Math.max(18, (n || 0) * 6); }

var TICKER_CSS = "@keyframes bpTicker{from{transform:translate3d(0,0,0)}to{transform:translate3d(-50%,0,0)}}" +
  "[data-bp-ticker]{animation:bpTicker var(--bp-dur) linear infinite;will-change:transform}" +
  "[data-bp-ticker][data-paused='1']{animation-play-state:paused}" +
  "@media (prefers-reduced-motion: reduce){[data-bp-ticker]{animation:none}}";

export default function HomeIndexStrip(props){
  var c = useTheme().c;
  var mm = useMarketData();
  var gift = useGiftNifty();
  var [now, setNow] = useState(Date.now());
  var [held, setHeld] = useState(false);
  var boxRef = useRef(null);
  var touchAt = useRef(0), longHold = useRef(false), lastTouch = useRef(0);
  useEffect(function(){ var id = setInterval(function(){ setNow(Date.now()); }, 15000); return function(){ clearInterval(id); }; }, []);
  var failed = mm && (mm.status == "error" || mm.status == "offline") && !mm.data;
  // Dec 28 (his ask): the prices move in place every few seconds (hooks/useFastIndexQuotes.js).
  var fast = useFastIndexQuotes();
  var all = securityItems(mm ? withFastPrices(mm.data, fast) : null, { now:now, networkStatus:mm ? mm.networkStatus : null, loadFailed:!mm || failed, gift:gift, wide:true });
  var items = stripItems(all);
  // GIFT NIFTY only with a real value (his Dec 28 rule).
  items = items.filter(function(x){ return x.key != "GIFT" || x.value != null; });
  // Dec 29: the points are the source's own change (e.g. -178.75), as a broker app shows it.
  items = items.map(function(x){
    var f = fast && fast[x.key];
    if(!f || typeof f.change != "number" || !isFinite(f.change) || Date.now() - f.at > 30000 || x.value == null) return x;
    return Object.assign({}, x, { chgAbs:f.change });
  });
  if(!items.some(function(x){ return x.value != null; })) return null;
  var nifty = all.filter(function(x){ return x.key == "NIFTY"; })[0];
  var stamp = homeStamp(nifty, now, marketOpen());
  // Dec 29 (his ask): while live, the time of the newest price with seconds, so a user can see it update.
  var fn = fast && fast.NIFTY;
  if(marketOpen() && fn && fn.asOf && Date.now() - fn.at < 30000) stamp = "Live \u2022 " + istClock(fn.asOf);
  var wide = !!props.wide;
  // The strip stays dark in Light and Dark mode, like the old market cards (same colours).
  var dark = c.scheme == "dark";
  var bg = dark ? "#232B3B" : "#14181F";
  var UP = "#2BD06B", DOWN = "#FF5A5A";
  var open = function(it){
    if(it.key == "USDINR"){ if(props.setTab) props.setTab("markets"); return; }
    try{ window.dispatchEvent(new CustomEvent("bp_open_index", { detail:{ key:it.key, label:it.label, value:it.value, pct:it.chgPct } })); }catch(e){}
  };
  var cell = function(it, dup){
    var has = it.value != null;
    var dir = has ? changeDir(it.chgAbs, it.chgPct) : 0;
    // VIX up = red, down = green (his Dec 28 rule); the arrow still points the way VIX moved.
    if(it.key == "VIX") dir = -dir;
    var col = dir > 0 ? UP : (dir < 0 ? DOWN : "#AEB7C6");
    var pct = it.chgPct == null ? "" : (it.chgPct > 0 ? "+" : "") + it.chgPct.toFixed(2) + "%";
    // Dec 29 (his ask): the laptop line shows points too, the same format as the phone.
    pct = changeText(it);
    var val = has ? fmtPrice(it.value, it.digits) : "--";
    return (
      <button key={(dup ? "d-" : "") + it.key} type="button" data-testid={dup ? null : "strip-" + it.key} aria-hidden={dup ? "true" : null} tabIndex={dup ? -1 : null}
        onClick={function(){ if(longHold.current){ longHold.current = false; return; } open(it); }} title={it.label}
        style={{flex:"0 0 auto",display:"flex",alignItems:"baseline",gap:wide ? 2 : 6,background:"none",border:"none",borderLeft:"1px solid #3A4558",padding:wide ? "0 3px" : "0 10px",height:"100%",alignSelf:"stretch",alignContent:"center",cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap",color:"#FFFFFF",fontVariantNumeric:"tabular-nums"}}>
        <span style={{alignSelf:"center",fontSize:wide ? 10.5 : 11.5,fontWeight:800,color:"#AEB7C6"}}>{it.label}</span>
        <FlashNum value={has ? it.value : null} style={{alignSelf:"center",fontSize:wide ? 11.5 : 13,fontWeight:800,color:has ? "#FFFFFF" : "#AEB7C6"}}>{val}</FlashNum>
        {pct ? <span style={{alignSelf:"center",fontSize:wide ? 11 : 12,fontWeight:800,color:col}}>{pct}</span> : null}
      </button>
    );
  };
  var shell = {background:bg,borderBottom:"1px solid " + (dark ? "#33405A" : "#14181F"),width:"100%",boxSizing:"border-box"};
  if(wide){
    return (
      <section data-testid="home-index-strip" aria-label="Index prices" style={shell}>
        <div data-testid="home-index-scroll" style={{display:"flex",alignItems:"center",gap:0,overflowX:"auto",scrollbarWidth:"none",WebkitOverflowScrolling:"touch",padding:"0 6px",height:34,justifyContent:"space-between"}}>
          {stamp ? <span data-testid="top-sec-stamp" style={{flex:"0 0 auto",fontSize:11,fontWeight:800,color:stamp.charAt(0) == "L" ? UP : "#AEB7C6",whiteSpace:"nowrap",padding:"0 6px 0 2px"}}>{stamp}</span> : null}
          {items.map(function(it){ return cell(it, false); })}
        </div>
      </section>
    );
  }
  // Phone: fixed pill + looping ticker.
  var live = marketOpen();
  // A finger held to read (longer than a tap) stops the ticker and does not open the index page
  // when it is lifted; a quick tap still opens it.
  var pause = function(){ touchAt.current = Date.now(); longHold.current = false; setHeld(true); };
  var play = function(){ longHold.current = touchAt.current > 0 && Date.now() - touchAt.current > 350; touchAt.current = 0; setHeld(false); };
  // A phone sends mouse events right after the touch ones: those are skipped.
  var tStart = function(){ lastTouch.current = Date.now(); pause(); };
  var tEnd = function(){ lastTouch.current = Date.now(); play(); };
  var mouse = function(fn){ return function(){ if(Date.now() - lastTouch.current > 1000) fn(); }; };
  return (
    <section data-testid="home-index-strip" aria-label="Index prices" style={Object.assign({}, shell, {display:"flex",alignItems:"center",height:36,overflow:"hidden"})}>
      <style>{TICKER_CSS}</style>
      <span data-testid="strip-status" style={{flex:"0 0 auto",display:"flex",alignItems:"center",gap:5,padding:"0 8px 0 10px",height:"100%",fontSize:11,fontWeight:800,color:live ? UP : "#AEB7C6",whiteSpace:"nowrap",background:bg,position:"relative",zIndex:1}}>
        <span aria-hidden="true" style={{width:7,height:7,borderRadius:"50%",background:live ? UP : DOWN,display:"inline-block"}}/>
        {live ? "Live" : "Closed"}
      </span>
      <div data-testid="home-index-scroll" ref={boxRef}
        onTouchStart={tStart} onTouchEnd={tEnd} onTouchCancel={tEnd}
        onMouseDown={mouse(pause)} onMouseUp={mouse(play)} onMouseLeave={mouse(play)}
        style={{flex:"1 1 auto",minWidth:0,height:"100%",overflow:"hidden",position:"relative"}}>
        <div data-bp-ticker="1" data-testid="home-index-track" data-paused={held ? "1" : "0"}
          style={{display:"flex",width:"max-content",height:"100%","--bp-dur":tickerSeconds(items.length) + "s"}}>
          {items.map(function(it){ return cell(it, false); })}
          {items.map(function(it){ return cell(it, true); })}
        </div>
      </div>
    </section>
  );
}
