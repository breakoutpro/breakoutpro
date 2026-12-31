import { useState, useEffect, useRef, useMemo } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { useMarketData } from "../../state/MarketDataContext.jsx";
import { useGiftNifty } from "../../hooks/useGiftNifty";
import { securityItems } from "../../state/marketTickerModel";
import { fmtPrice, changeDir, pointsFromPct } from "../../market/priceFormat.js";
import { homeStamp, marketOpen } from "../../components/TopSecurities";
import { useFastIndexQuotes, withFastPrices } from "../../hooks/useFastIndexQuotes";
import { useScannerData } from "./hooks/useScannerData";
import { useQuotes } from "../../market/useQuotes.js";
import { liveScan } from "../../market/liveScan.js";
import { moverPicks, loopItems, moversFeed, loopSpeed, nextOffset, copiesFor, SEC_PER_ITEM, MOVERS_SOURCE } from "./tickerLoopModel.js";

// BreakoutPro - home/HomeIndexStrip.jsx
// The ticker on top of Home, phone and laptop.
// Dec 31 (his ask, replaces the Dec 28 index-only line): ONE loop, in his order, again and again:
//   1. Top 5 Gainers (large caps: the NIFTY 50 stocks the scanner reads), biggest % first, a small
//      "GAINER" label before the name
//   2. Top 5 Losers (same list), the biggest fall first, "LOSER" label
//   3. NIFTY, SENSEX, BANK NIFTY
// then the gainers again: the row is drawn twice (or more on a wide screen) and moved left by
// exactly one copy, so there is no gap and no jump. VIX, USD/INR and GIFT NIFTY are not in his new
// order, so they are not on the line.
// SPEED: slow. The row moves so that, on average, each name moves its own width in 3 s
// (tickerLoopModel.SEC_PER_ITEM); the px per second is worked out from the row's real width.
// It is moved by the browser's frame clock (not a CSS animation), so a price update never
// restarts it. A mouse on it (laptop) or a finger on it (phone) stops it; moving the mouse off or
// lifting the finger goes on from the same spot, not from the start.
// CLICK: a stock opens its stock page; NIFTY / SENSEX / BANK NIFTY open their index page. Hand
// cursor and a highlight on the name under the mouse.
// DATA: stocks = /api/scanner-data movers (NIFTY 50) re-worked with the ONE live quote store
// (Angel One, Yahoo backup; every 15 s in market hours), price + %. Indexes = the app-wide market
// store + the fast 3 s index quotes, price, points and %. The pill on the left says Live with the
// time of the newest stock price, "Delayed" when the newest stock price is over 2 minutes old
// (or every one is stale), and Closed outside market hours (the lists are then the last session's).
// props: setTab, wide (laptop / desktop)
// Rules: no backtick, no triple-equals, ASCII only.

export var STRIP_KEYS = ["NIFTY", "SENSEX", "BANKNIFTY"];
var LABELS = { NIFTY:"NIFTY", SENSEX:"SENSEX", BANKNIFTY:"BANK NIFTY" };

// Pure: the index entries in his order. A missing one is kept with value null ("--"), so the
// line never shows a made-up number.
export function stripItems(all){
  return STRIP_KEYS.map(function(k){
    var it = (all || []).filter(function(x){ return x && x.key == k; })[0];
    var has = !!it && typeof it.value == "number" && isFinite(it.value) && it.state != "unavailable" && it.state != "loading";
    return { key:k, label:LABELS[k], value:has ? it.value : null, digits:it ? it.digits : null,
      chgAbs:has ? it.chgAbs : null, chgPct:has && typeof it.chgPct == "number" && isFinite(it.chgPct) ? it.chgPct : null };
  });
}

// Pure: the change text for an index, e.g. "\u25B2123.45 (+0.48%)", or "" with no change.
export function changeText(it){
  if(!it || it.value == null || it.chgPct == null) return "";
  var pts = typeof it.chgAbs == "number" && isFinite(it.chgAbs) ? it.chgAbs : pointsFromPct(it.value, it.chgPct);
  var dir = changeDir(pts, it.chgPct);
  var arrow = dir > 0 ? "\u25B2" : (dir < 0 ? "\u25BC" : "");
  var pct = (it.chgPct > 0 ? "+" : "") + it.chgPct.toFixed(2) + "%";
  if(pts == null) return pct;
  return arrow + fmtPrice(Math.abs(pts), it.digits == null ? 2 : Math.min(2, it.digits)) + " (" + pct + ")";
}

// Pure: "+2.31%" for a stock.
export function pctText(p){
  if(typeof p != "number" || !isFinite(p)) return "";
  return (p > 0 ? "+" : "") + p.toFixed(2) + "%";
}

// Dec 29 (his ask): when a price changes it flashes green (up) or red (down) for one second.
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

// Exchange time with seconds, IST ("12:26:47").
export function istClock(ms){
  if(typeof ms != "number" || !isFinite(ms)) return "";
  var d = new Date(ms + 19800000);
  var p = function(n){ return (n < 10 ? "0" : "") + n; };
  return p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds());
}

// Seconds for one full loop of n names (3 s a name).
export function tickerSeconds(n){ return Math.max(9, (n || 0) * SEC_PER_ITEM); }

function reducedMotion(){
  try{ return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }catch(e){ return false; }
}

var ITEM_CSS = ".bp-tk-item{cursor:pointer;transition:background-color .15s}" +
  ".bp-tk-item:hover,.bp-tk-item:focus-visible{background:rgba(255,255,255,0.13);outline:none}" +
  ".bp-tk-item:hover .bp-tk-name,.bp-tk-item:focus-visible .bp-tk-name{color:#FFFFFF;text-decoration:underline;text-underline-offset:2px}";

// The moving row. Copies of the same row sit side by side; the position wraps at one copy's width.
function LoopTrack(props){
  var boxRef = useRef(null), trackRef = useRef(null), copyRef = useRef(null);
  var off = useRef(0), width = useRef(0), speed = useRef(0), last = useRef(0);
  var pausedRef = useRef(false);
  pausedRef.current = !!props.paused;
  var [copies, setCopies] = useState(2);
  var [reduced] = useState(reducedMotion);
  var n = props.count;
  // Measure one copy (and the box) whenever the names or the window change.
  useEffect(function(){
    function measure(){
      var cp = copyRef.current, bx = boxRef.current;
      if(!cp || !bx) return;
      var w = cp.offsetWidth;
      if(w > 0){
        width.current = w;
        speed.current = loopSpeed(w, n);
        if(trackRef.current) trackRef.current.setAttribute("data-speed", speed.current.toFixed(1));
        var k = copiesFor(bx.clientWidth, w);
        setCopies(function(old){ return old == k ? old : k; });
      }
    }
    measure();
    var ro = null;
    try{ if(typeof ResizeObserver != "undefined"){ ro = new ResizeObserver(measure); if(copyRef.current) ro.observe(copyRef.current); if(boxRef.current) ro.observe(boxRef.current); } }catch(e){}
    try{ window.addEventListener("resize", measure); }catch(e){}
    return function(){ if(ro) try{ ro.disconnect(); }catch(e){} try{ window.removeEventListener("resize", measure); }catch(e){} };
  }, [n, props.sig]);
  // The frame clock: move by speed x time; paused = stay on the same spot.
  useEffect(function(){
    if(reduced) return undefined;
    var id = 0;
    function frame(t){
      var dt = last.current ? t - last.current : 0;
      last.current = t;
      off.current = nextOffset(off.current, dt, speed.current, width.current, pausedRef.current);
      if(trackRef.current) trackRef.current.style.transform = "translate3d(" + (-off.current).toFixed(2) + "px,0,0)";
      id = requestAnimationFrame(frame);
    }
    id = requestAnimationFrame(frame);
    return function(){ cancelAnimationFrame(id); last.current = 0; };
  }, [reduced]);
  var list = [];
  for(var i = 0; i < copies; i++){
    list.push(<div key={"c" + i} ref={i == 0 ? copyRef : null} aria-hidden={i ? "true" : null} style={{display:"flex",alignItems:"stretch",height:"100%",flex:"0 0 auto"}}>{props.render(i > 0)}</div>);
  }
  return (
    <div data-testid="home-index-scroll" ref={boxRef} {...props.handlers}
      style={{flex:"1 1 auto",minWidth:0,height:"100%",overflowX:reduced ? "auto" : "hidden",overflowY:"hidden",position:"relative",scrollbarWidth:"none"}}>
      <div ref={trackRef} data-testid="home-index-track" data-bp-ticker="1" data-paused={props.paused ? "1" : "0"} data-sec-per-item={SEC_PER_ITEM}
        style={{display:"flex",width:"max-content",height:"100%",willChange:reduced ? "auto" : "transform"}}>
        {reduced ? <div ref={copyRef} style={{display:"flex",alignItems:"stretch",height:"100%"}}>{props.render(false)}</div> : list}
      </div>
    </div>
  );
}

export default function HomeIndexStrip(props){
  var c = useTheme().c;
  var mm = useMarketData();
  var gift = useGiftNifty();
  var [now, setNow] = useState(Date.now());
  var [held, setHeld] = useState(false);
  var touchAt = useRef(0), longHold = useRef(false), lastTouch = useRef(0);
  useEffect(function(){ var id = setInterval(function(){ setNow(Date.now()); }, 5000); return function(){ clearInterval(id); }; }, []);
  var failed = mm && (mm.status == "error" || mm.status == "offline") && !mm.data;
  // Indexes: the prices move in place every few seconds (hooks/useFastIndexQuotes.js).
  var fast = useFastIndexQuotes();
  var all = securityItems(mm ? withFastPrices(mm.data, fast) : null, { now:now, networkStatus:mm ? mm.networkStatus : null, loadFailed:!mm || failed, gift:gift, wide:true });
  var idx = stripItems(all).map(function(x){
    // Dec 29: the points are the source's own change (e.g. -178.75), as a broker app shows it.
    var f = fast && fast[x.key];
    if(!f || typeof f.change != "number" || !isFinite(f.change) || Date.now() - f.at > 30000 || x.value == null) return x;
    return Object.assign({}, x, { chgAbs:f.change });
  });
  // Stocks: NIFTY 50 movers with the live quote on top (same prices as Scanner and Watchlist).
  var scan = useScannerData();
  var syms = (scan.movers || []).map(function(m){ return m && m.sym; }).filter(Boolean);
  var live = useQuotes(syms);
  var picks = useMemo(function(){
    var out = liveScan(scan, live.quotes, Date.now());
    return moverPicks(out.movers);
  }, [scan, live.tick, syms.join("|")]);
  var items = loopItems(picks, idx);
  var open = marketOpen();
  var shown = picks.gainers.concat(picks.losers).map(function(x){ return x.sym; });
  var feed = moversFeed(shown, live.quotes, open, now);
  var wide = !!props.wide;
  var fn = fast && fast.NIFTY;
  var at = feed.at != null ? feed.at : (fn && fn.asOf ? fn.asOf : null);
  var stamp;
  if(feed.tone == "closed") stamp = wide ? homeStamp(all.filter(function(x){ return x.key == "NIFTY"; })[0], now, false) : "Closed";
  else if(feed.tone == "delayed") stamp = "Delayed" + (at ? " \u2022 " + istClock(at).slice(0, 5) : "");
  else stamp = "Live \u2022 " + (wide ? istClock(at) : istClock(at).slice(0, 5));
  var hint = "Gainers and losers: top 5 each from the " + MOVERS_SOURCE + ". Prices every 15 s in market hours." + (at ? " Newest price " + istClock(at) + " IST." : "");
  var dark = c.scheme == "dark";
  var bg = dark ? "#232B3B" : "#14181F";
  var UP = "#2BD06B", DOWN = "#FF5A5A", AMBER = "#F5B83D";
  var pillCol = feed.tone == "live" ? UP : (feed.tone == "delayed" ? AMBER : "#AEB7C6");
  var dotCol = feed.tone == "live" ? UP : (feed.tone == "delayed" ? AMBER : DOWN);
  var go = function(it){
    if(it.kind == "index"){
      try{ window.dispatchEvent(new CustomEvent("bp_open_index", { detail:{ key:it.key, label:it.label, value:it.value, pct:it.chgPct } })); }catch(e){}
      return;
    }
    try{ window.dispatchEvent(new CustomEvent("bp_open_stock", { detail:{ sym:it.sym } })); }catch(e){}
  };
  var cell = function(it, dup){
    var has = it.value != null;
    var dir = has ? changeDir(it.chgAbs, it.chgPct) : 0;
    var col = dir > 0 ? UP : (dir < 0 ? DOWN : "#AEB7C6");
    var chg = it.kind == "index" ? changeText(it) : pctText(it.chgPct);
    var val = has ? fmtPrice(it.value, it.digits == null ? 2 : it.digits) : "--";
    var tag = it.kind == "gain" ? "GAINER" : (it.kind == "lose" ? "LOSER" : null);
    return (
      <button key={(dup ? "d-" : "") + it.key} type="button" className="bp-tk-item"
        data-testid={dup ? null : "strip-" + it.key} data-kind={it.kind} aria-hidden={dup ? "true" : null} tabIndex={dup ? -1 : null}
        onClick={function(){ if(longHold.current){ longHold.current = false; return; } go(it); }}
        title={it.kind == "index" ? "Open " + it.label : "Open " + it.label + " stock page"}
        style={{flex:"0 0 auto",display:"flex",alignItems:"center",gap:wide ? 5 : 6,background:"none",border:"none",borderLeft:"1px solid #3A4558",padding:wide ? "0 11px" : "0 10px",height:"100%",fontFamily:"inherit",whiteSpace:"nowrap",color:"#FFFFFF",fontVariantNumeric:"tabular-nums"}}>
        {tag ? <span style={{fontSize:8.5,fontWeight:900,letterSpacing:0.4,padding:"1px 4px",borderRadius:3,color:"#0B0E13",background:tag == "GAINER" ? UP : DOWN,lineHeight:"12px"}}>{tag}</span> : null}
        <span className="bp-tk-name" style={{fontSize:wide ? 11 : 11.5,fontWeight:800,color:"#C9D1DE"}}>{it.label}</span>
        <FlashNum value={has ? it.value : null} style={{fontSize:wide ? 11.5 : 12.5,fontWeight:800,color:has ? "#FFFFFF" : "#AEB7C6"}}>{val}</FlashNum>
        {chg ? <span style={{fontSize:wide ? 11 : 12,fontWeight:800,color:col}}>{chg}</span> : null}
      </button>
    );
  };
  if(!items.some(function(x){ return x.value != null; })) return null;
  // Phone: a finger held to read (longer than a tap) stops the ticker and does not open the page
  // when it is lifted; a quick tap still opens it. Laptop: the mouse over it stops it.
  var pause = function(){ touchAt.current = Date.now(); longHold.current = false; setHeld(true); };
  var play = function(){ longHold.current = touchAt.current > 0 && Date.now() - touchAt.current > 350; touchAt.current = 0; setHeld(false); };
  // A phone sends mouse events right after the touch ones: those are skipped.
  var tStart = function(){ lastTouch.current = Date.now(); pause(); };
  var tEnd = function(){ lastTouch.current = Date.now(); play(); };
  var mouseIn = function(){ if(Date.now() - lastTouch.current > 1000) setHeld(true); };
  var mouseOut = function(){ if(Date.now() - lastTouch.current > 1000){ longHold.current = false; setHeld(false); } };
  var handlers = { onTouchStart:tStart, onTouchEnd:tEnd, onTouchCancel:tEnd, onMouseEnter:mouseIn, onMouseLeave:mouseOut };
  var sig = items.map(function(x){ return x.key; }).join("|");
  return (
    <section data-testid="home-index-strip" aria-label="Top gainers, top losers and index prices" style={{background:bg,borderBottom:"1px solid " + (dark ? "#33405A" : "#14181F"),width:"100%",boxSizing:"border-box",display:"flex",alignItems:"center",height:wide ? 34 : 36,overflow:"hidden"}}>
      <style>{ITEM_CSS}</style>
      <span data-testid="top-sec-stamp" data-feed={feed.tone} title={hint}
        style={{flex:"0 0 auto",display:"flex",alignItems:"center",gap:5,padding:"0 9px 0 10px",height:"100%",fontSize:11,fontWeight:800,color:pillCol,whiteSpace:"nowrap",background:bg,position:"relative",zIndex:1,fontVariantNumeric:"tabular-nums",borderRight:"1px solid #3A4558"}}>
        <span aria-hidden="true" style={{width:7,height:7,borderRadius:"50%",background:dotCol,display:"inline-block"}}/>
        {stamp}
      </span>
      <LoopTrack count={items.length} sig={sig} paused={held} handlers={handlers}
        render={function(dup){ return items.map(function(it){ return cell(it, dup); }); }}/>
    </section>
  );
}
