import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useResponsive } from "../hooks/useResponsive";
import { normalizeSymbol, loadScalperData, levelsFromCandles } from "../state/scalperLevels";
import { loadScalpList, saveScalpList, addTo, removeFrom } from "../state/scalpList";
import ProChart from "../components/ProChart";
import ScalperPicker from "./scalper/ScalperPicker";
import ScalperSide from "./scalper/ScalperSide";
import StockOptionsPulse from "./stock/StockOptionsPulse";
import StockHealth from "./stock/StockHealth";
import { priorDayLines, underlyingOf } from "./stock/stockPulseModel.js";

// BreakoutPro - ScalperMode.jsx
// Scalper Mode: a big chart for fast intraday reading, with the trader's own list.
//   - No fixed stock list: search any NSE stock or index, or add an index option premium
//     (e.g. NIFTY 25600 CE, nearest weekly expiry, from the live option chain). The list is
//     saved on the device; x removes a symbol.
//   - Laptop / PC: chart on the left filling the screen height, alerts and levels on the right.
//     Phone: chart first (most of the screen), alerts and levels under it.
//   - Candle pattern alerts per symbol, 1 / 3 / 5 / 10 / 15 minute (ScalperSide, using the app's
//     one alert bot).
//   - Levels: prior-day CPR, high / low / close from /api/history (stocks, indices); for option
//     premiums from the chart's own candles.
//   - Dec 21: one-tap chart chips (CPR, PDH/PDL, VWAP, EMA 20, EMA 50), Options Pulse (max pain,
//     PCR, highest Put / Call OI strikes) and, for stocks, the 30-second fundamentals box.
//   - Dec 21 (his ask): phone / tablet = full-height chart like Angel One and TradingView. The app
//     header, ticker and Home / Markets tabs hide (App.jsx); one 44px bar holds Back, the stock
//     tabs and + Add; the chart (ProChart compact) fills the rest of the screen with one 38px tool
//     row, OHLC over the candles and indicators in a bottom sheet. Alerts and levels sit under it.
// props: symbol (open this one, e.g. from a Home Scalp button), setTab, onSymbol(sym), isPrem,
//        onBack (the app's history-aware back)
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

function fmt(v, d){
  if(v == null || !isFinite(Number(v))) return "--";
  return Number(v).toLocaleString("en-IN", { minimumFractionDigits:d, maximumFractionDigits:d });
}

export default function ScalperMode(props){
  var c = useTheme().c;
  var r = useResponsive();
  var wide = r.winW >= 1100;
  // Phone and tablet only: on laptop widths under 1100 the old stacked layout stays.
  var compact = !wide && (r.isMobile || r.isTablet);
  var [list, setList] = useState(loadScalpList);
  var [sel, setSel] = useState(function(){ return normalizeSymbol(props.symbol || loadScalpList()[0] || "NIFTY"); });
  var [daily, setDaily] = useState({ state:"loading", d:null });
  var [optLevels, setOptLevels] = useState(null);
  var [picker, setPicker] = useState(false);
  // Phone: the top bar + chart take exactly the visible height of the app's scroll area
  // (what is left above the disclaimer line); alerts and levels are a scroll below.
  var fullRef = useRef(null);
  var [fullH, setFullH] = useState(0);
  useLayoutEffect(function(){
    if(!compact) return;
    var el = fullRef.current;
    if(!el) return;
    var sc = el.parentElement;
    while(sc && sc.parentElement){
      var oy = "";
      try{ oy = window.getComputedStyle(sc).overflowY; }catch(e){}
      if(oy == "auto" || oy == "scroll") break;
      sc = sc.parentElement;
    }
    function measure(){
      var h = sc && sc.clientHeight ? sc.clientHeight : (window.innerHeight || 640);
      var off = 0;
      try{ if(sc) off = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop; }catch(e){}
      setFullH(Math.max(420, Math.round(h - Math.max(0, off))));
    }
    measure();
    var ro = typeof ResizeObserver != "undefined" && sc ? new ResizeObserver(measure) : null;
    if(ro) ro.observe(sc);
    window.addEventListener("resize", measure);
    return function(){ if(ro) ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [compact]);

  // A new symbol from Home replaces the current one and joins the list.
  useEffect(function(){
    if(!props.symbol) return;
    var n = normalizeSymbol(props.symbol);
    setSel(n);
    setList(function(l){ return l.indexOf(n.key) >= 0 ? l : saveScalpList(addTo(l, n.key)); });
  }, [props.symbol]);

  useEffect(function(){
    var cancelled = false;
    setOptLevels(null);
    if(sel.option){ setDaily({ state:"ok", d:null }); return; }
    setDaily({ state:"loading", d:null });
    loadScalperData(sel).then(function(res){ if(!cancelled) setDaily({ state:res.daily ? "ok" : "error", d:res.daily }); })
      .catch(function(){ if(!cancelled) setDaily({ state:"error", d:null }); });
    return function(){ cancelled = true; };
  }, [sel.key]);

  function choose(sym){
    var n = normalizeSymbol(sym);
    setSel(n);
    if(props.onSymbol) props.onSymbol(n.key);
  }
  function add(sym){
    setList(function(l){ return saveScalpList(addTo(l, sym)); });
    choose(sym);
    setPicker(false);
  }
  function remove(sym){
    var next = saveScalpList(removeFrom(list, sym));
    setList(next);
    if(sym == sel.key) choose(next[0] || "NIFTY");
  }

  var levels = sel.option ? optLevels : daily.d;
  var ch = levels ? levels.chgPct : null;
  var chips = list.indexOf(sel.key) >= 0 ? list : [sel.key].concat(list);

  var chip = function(active){ return { display:"inline-flex", alignItems:"center", gap:2, background:active ? c.blueSoft : "none", border:"1px solid " + (active ? c.blue : c.border),
    borderRadius:8, color:active ? c.blue : c.text2, fontSize:12, fontWeight:active ? 800 : 600, flexShrink:0, overflow:"hidden" }; };
  var chipBtn = { background:"none", border:"none", color:"inherit", font:"inherit", cursor:"pointer", padding:"7px 4px 7px 10px", minHeight:34 };
  var xBtn = { background:"none", border:"none", color:c.text3, cursor:"pointer", padding:"7px 8px 7px 4px", fontSize:13, fontWeight:800, minHeight:34, fontFamily:"inherit" };

  var dayChg = ch == null ? null : (
    <span style={{ fontWeight:800, color:ch >= 0 ? c.up : c.down }}>{(ch >= 0 ? "+" : "") + ch.toFixed(2) + "%"}</span>
  );
  var chart = (
    <ProChart key={sel.key} symbol={sel.key} fill={true} quick={true} compact={compact} legendExtra={dayChg}
      onData={sel.option ? function(k){ setOptLevels(levelsFromCandles(k)); } : null}
      levels={priorDayLines(levels, c)}/>
  );
  // Dec 21 (his ask): options pulse (underlying of an option premium) and, for a stock, the
  // 30-second fundamentals, above the alerts and levels.
  var under = underlyingOf(sel.key);
  var side = (
    <div>
      <StockOptionsPulse sym={under}/>
      {!sel.index && !sel.option ? <StockHealth sym={sel.key}/> : null}
      <ScalperSide c={c} sym={sel} levels={levels} loading={!sel.option && daily.state == "loading"} isPrem={props.isPrem}/>
    </div>
  );

  function back(){
    if(props.onBack) props.onBack();
    else if(props.setTab) props.setTab("home");
  }

  if(compact){
    var tabBtn = function(active){ return { background:"none", border:"none", borderBottom:"2px solid " + (active ? c.blue : "transparent"),
      color:active ? c.text1 : c.text2, fontSize:12, fontWeight:active ? 900 : 600, fontFamily:"inherit", cursor:"pointer",
      padding:"0 4px 0 8px", height:42, whiteSpace:"nowrap", flexShrink:0 }; };
    var iconBtn = { width:40, height:40, display:"flex", alignItems:"center", justifyContent:"center", background:"none", border:"none",
      color:c.text1, cursor:"pointer", padding:0, flexShrink:0 };
    return (
      <div data-testid="scalper-mode" style={{ background:c.bg, fontFamily:"Inter,Arial,sans-serif", color:c.text1 }}>
        <div ref={fullRef} data-testid="scalper-full" style={{ height:fullH ? fullH : "calc(100vh - 60px)", minHeight:420, display:"flex", flexDirection:"column", position:"relative" }}>
          <div data-testid="scalper-topbar" style={{ height:44, flexShrink:0, display:"flex", alignItems:"center", gap:2, borderBottom:"1px solid " + c.border, boxSizing:"border-box", padding:"0 2px" }}>
            <button onClick={back} aria-label="Back" style={iconBtn}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12 L5 12"/><path d="M12 19 L5 12 L12 5"/></svg>
            </button>
            <div data-testid="scalp-list" style={{ display:"flex", alignItems:"center", overflowX:"auto", flex:1, minWidth:0, height:44, WebkitOverflowScrolling:"touch", scrollbarWidth:"none" }}>
              {chips.map(function(k){
                var n = normalizeSymbol(k), act = n.key == sel.key;
                return (
                  <span key={n.key} style={{ display:"inline-flex", alignItems:"center", flexShrink:0 }}>
                    <button onClick={function(){ choose(n.key); }} aria-pressed={act} style={tabBtn(act)}>{n.label}</button>
                    {act ? <button onClick={function(){ remove(n.key); }} aria-label={"Remove " + n.label}
                      style={{ background:"none", border:"none", color:c.text3, cursor:"pointer", fontSize:12, fontWeight:800, padding:"0 8px 0 2px", height:42, fontFamily:"inherit" }}>x</button> : null}
                  </span>
                );
              })}
            </div>
            <button onClick={function(){ setPicker(!picker); }} aria-expanded={picker} aria-label="Add stock or option"
              style={{ display:"inline-flex", alignItems:"center", gap:3, height:30, padding:"0 10px", marginRight:4, borderRadius:8, border:"none",
                background:c.blue, color:"#fff", fontSize:12, fontWeight:800, cursor:"pointer", fontFamily:"inherit", flexShrink:0 }}>+ Add</button>
          </div>
          {picker ? (
            <div style={{ position:"absolute", top:46, left:4, right:4, zIndex:20, maxHeight:"75%", overflowY:"auto", boxShadow:"0 10px 30px rgba(0,0,0,0.4)", borderRadius:12 }}>
              <ScalperPicker c={c} onPick={add} onClose={function(){ setPicker(false); }}/>
            </div>
          ) : null}
          {chart}
        </div>
        <div style={{ padding:"10px 6px 24px" }}>{side}</div>
      </div>
    );
  }

  return (
    <div data-testid="scalper-mode" style={{ background:c.bg, minHeight:"100vh", fontFamily:"Inter,Arial,sans-serif", paddingBottom:24, color:c.text1 }}>
      <div style={{ padding:wide ? "10px 16px 6px" : "8px 10px 6px", display:"flex", alignItems:"center", gap:8, flexWrap:wide ? "nowrap" : "wrap" }}>
        <div style={{ fontSize:wide ? 18 : 16, fontWeight:900, flexShrink:0 }}>Scalper <span style={{ color:c.blue }}>Mode</span></div>
        <div style={{ display:"flex", gap:6, overflowX:"auto", flex:1, minWidth:0, order:wide ? 0 : 3, width:wide ? "auto" : "100%", WebkitOverflowScrolling:"touch" }} data-testid="scalp-list">
          {chips.map(function(k){
            var n = normalizeSymbol(k), act = n.key == sel.key;
            return (
              <span key={n.key} style={chip(act)}>
                <button onClick={function(){ choose(n.key); }} aria-pressed={act} style={chipBtn}>{n.label}</button>
                <button onClick={function(){ remove(n.key); }} aria-label={"Remove " + n.label} style={xBtn}>x</button>
              </span>
            );
          })}
        </div>
        <button onClick={function(){ setPicker(!picker); }} aria-expanded={picker}
          style={{ marginLeft:wide ? 0 : "auto", background:c.blue, color:"#fff", border:"none", borderRadius:8, padding:"8px 14px", fontSize:13, fontWeight:800, cursor:"pointer", fontFamily:"inherit", minHeight:36, flexShrink:0 }}>
          + Add stock / option
        </button>
        <div style={{ textAlign:"right", flexShrink:0, marginLeft:wide ? 8 : 0 }}>
          <span style={{ fontSize:wide ? 18 : 16, fontWeight:900, fontVariantNumeric:"tabular-nums" }}>{levels && levels.ltp != null ? fmt(levels.ltp, 2) : ""}</span>
          <span style={{ fontSize:12, fontWeight:800, marginLeft:6, color:ch == null ? c.text2 : (ch >= 0 ? c.up : c.down) }}>{ch == null ? "" : (ch >= 0 ? "+" : "") + ch.toFixed(2) + "%"}</span>
        </div>
      </div>

      <div style={{ padding:wide ? "0 16px" : "0 6px" }}>
        {picker ? <ScalperPicker c={c} onPick={add} onClose={function(){ setPicker(false); }}/> : null}
        {wide ? (
          <div style={{ display:"grid", gridTemplateColumns:"minmax(0, 1fr) 340px", gap:12, alignItems:"start" }}>
            <div style={{ height:"calc(100vh - 210px)", minHeight:480, display:"flex", flexDirection:"column" }}>{chart}</div>
            <div style={{ maxHeight:"calc(100vh - 210px)", overflowY:"auto" }}>{side}</div>
          </div>
        ) : (
          <div>
            <div style={{ height:"68vh", minHeight:420, display:"flex", flexDirection:"column", marginBottom:10 }}>{chart}</div>
            {side}
          </div>
        )}
      </div>
    </div>
  );
}
