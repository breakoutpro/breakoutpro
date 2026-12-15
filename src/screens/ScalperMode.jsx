import { useState, useEffect } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { normalizeSymbol, loadScalperData } from "../state/scalperLevels";
import { CPR_NARROW_PCT } from "../utils/cprLevels";
import ProChart from "../components/ProChart";

// BreakoutPro - ScalperMode.jsx
// Opens on the symbol passed in props.symbol (e.g. "HCLTECH" from a Home
// Scalp button); defaults to NIFTY 50 when none is given. Loads that
// symbol's real levels from /api/history (see
// state/scalperLevels.js) and the Pro candle chart (components/ProChart.jsx): prior-day high / low / close, CPR, R1 / S1,
// daily EMA 9 / 21 and RSI 14. The old simulated price / EMA / RSI and
// BUY / SELL signal (hardcoded base prices) are gone. Missing data shows
// "Data unavailable right now."
// props: symbol, setTab, onSymbol(sym) (keeps App's selection in sync)
// Rules: no backtick, no triple-equals, ASCII only, theme via useTheme().

var QUICK = ["NIFTY", "BANKNIFTY", "RELIANCE", "TCS"];
var NA = "Data unavailable right now.";

function fmt(v, d){
  if(v==null || !isFinite(Number(v))) return "--";
  return Number(v).toLocaleString("en-IN",{minimumFractionDigits:d,maximumFractionDigits:d});
}

export default function ScalperMode(props){
  var c = useTheme().c;
  var BG = c.bg, CB = c.card, BD = c.border, BLUE = c.blue, UP = c.up, DN = c.down;
  var T1 = c.text1, T2 = c.text2, T3 = c.text3;

  var [sel, setSel] = useState(function(){ return normalizeSymbol(props.symbol); });
  var [data, setData] = useState({state:"loading", daily:null, chart:[], kind:null});

  // A new symbol from Home replaces the current one.
  useEffect(function(){
    if(props.symbol) setSel(normalizeSymbol(props.symbol));
  }, [props.symbol]);

  useEffect(function(){
    var cancelled = false;
    setData({state:"loading", daily:null, chart:[], kind:null});
    loadScalperData(sel).then(function(r){
      if(cancelled) return;
      setData({state:r.daily ? "ok" : "error", daily:r.daily, chart:r.chart, kind:r.chartKind});
    }).catch(function(){ if(!cancelled) setData({state:"error", daily:null, chart:[], kind:null}); });
    return function(){ cancelled = true; };
  }, [sel.key]);

  function choose(sym){
    var n = normalizeSymbol(sym);
    setSel(n);
    if(props.onSymbol) props.onSymbol(n.key);
  }

  var chips = [sel.key];
  QUICK.forEach(function(q){ if(chips.indexOf(q)<0) chips.push(q); });

  var d = data.daily;
  var cpr = d ? d.cpr : null;
  var ch = d ? d.chgPct : null;
  var pos = null;
  if(d && cpr && d.ltp!=null){
    if(d.ltp > cpr.tc) pos = {t:"Above CPR", col:UP};
    else if(d.ltp < cpr.bc) pos = {t:"Below CPR", col:DN};
    else pos = {t:"Inside CPR", col:T2};
  }
  var emaTxt = null;
  if(d && d.ema9!=null && d.ema21!=null){
    emaTxt = d.ema9 >= d.ema21 ? {t:"EMA 9 above EMA 21", col:UP} : {t:"EMA 9 below EMA 21", col:DN};
  }
  var rsiZone = d && d.rsi14!=null ? (d.rsi14>70 ? "Overbought zone" : (d.rsi14<30 ? "Oversold zone" : "Neutral zone")) : null;

  function Cell(p){
    return (
      <div style={{background:BG,border:"1px solid "+BD,borderRadius:8,padding:"6px 8px",textAlign:"center",minWidth:0}}>
        <div style={{fontSize:10,color:T3,fontWeight:700}}>{p.k}</div>
        <div style={{fontSize:13,fontWeight:800,color:p.col || T1,fontVariantNumeric:"tabular-nums"}}>{fmt(p.v, 1)}</div>
      </div>
    );
  }
  var label = {fontSize:11,fontWeight:800,color:T3,letterSpacing:0.5,margin:"12px 0 6px"};

  return (
    <div style={{background:BG,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:32,color:T1}}>
      <div style={{background:CB,padding:"12px 16px",borderBottom:"1px solid "+BD}}>
        <div style={{fontSize:18,fontWeight:900,marginBottom:8}}>Scalper <span style={{color:BLUE}}>Mode</span></div>
        <div style={{display:"flex",gap:8,overflowX:"auto"}}>
          {chips.map(function(s){
            var n = normalizeSymbol(s);
            var act = n.key==sel.key;
            return <button key={n.key} onClick={function(){choose(n.key);}} style={{background:act?c.blueSoft:"none",border:"1px solid "+(act?BLUE:BD),borderRadius:8,padding:"7px 12px",color:act?BLUE:T2,fontSize:12,fontWeight:act?800:600,cursor:"pointer",fontFamily:"inherit",flexShrink:0}}>{n.label}</button>;
          })}
        </div>
      </div>

      <div style={{padding:"12px 16px"}}>
        <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:8,marginBottom:8}}>
          <div style={{minWidth:0}}>
            <div style={{fontSize:16,fontWeight:900}}>{sel.label}</div>
            <div style={{fontSize:10,color:T3}}>{sel.index ? "Index" : "NSE stock"}</div>
          </div>
          <div style={{textAlign:"right"}}>
            <div style={{fontSize:18,fontWeight:900,fontVariantNumeric:"tabular-nums"}}>{data.state=="loading" ? "..." : (d && d.ltp!=null ? fmt(d.ltp, 2) : "--")}</div>
            <div style={{fontSize:11,fontWeight:700,color:ch==null?T2:(ch>=0?UP:DN)}}>{ch==null ? "" : (ch>=0?"+":"") + ch.toFixed(2) + "%"}</div>
          </div>
        </div>

        <ProChart symbol={sel.key} height={340} levels={cpr ? [
          {price:cpr.tc, label:"TC", color:BLUE}, {price:cpr.pivot, label:"P", color:BLUE}, {price:cpr.bc, label:"BC", color:BLUE},
          {price:cpr.r1, label:"R1", color:UP}, {price:cpr.s1, label:"S1", color:DN}
        ] : []}/>
        {data.state=="loading" ? <div style={{fontSize:12,color:T2,padding:"8px 0",textAlign:"center"}}>Loading {sel.label} levels...</div> : null}

        {data.state=="error" ? <div style={{fontSize:12,color:T2,marginTop:10}}>{NA}</div> : null}

        {d ? (
          <div>
            <div style={label}>PRIOR-DAY CPR &amp; LEVELS{d.prevDate ? " (" + d.prevDate + ")" : ""}</div>
            {cpr ? (
              <div style={{display:"grid",gridTemplateColumns:"repeat(5, 1fr)",gap:6}}>
                <Cell k="S1" v={cpr.s1} col={DN}/>
                <Cell k="BC" v={cpr.bc}/>
                <Cell k="PIVOT" v={cpr.pivot} col={BLUE}/>
                <Cell k="TC" v={cpr.tc}/>
                <Cell k="R1" v={cpr.r1} col={UP}/>
              </div>
            ) : <div style={{fontSize:12,color:T2}}>{NA}</div>}
            <div style={{display:"grid",gridTemplateColumns:"repeat(3, 1fr)",gap:6,marginTop:6}}>
              <Cell k="PREV HIGH" v={d.prevHigh}/>
              <Cell k="PREV LOW" v={d.prevLow}/>
              <Cell k="PREV CLOSE" v={d.prevClose}/>
            </div>
            {cpr ? (
              <div style={{fontSize:11,color:T2,marginTop:6}}>
                CPR width <b style={{color:cpr.width<CPR_NARROW_PCT?"#EAB308":T1}}>{cpr.width.toFixed(2)}%</b>{cpr.width<CPR_NARROW_PCT ? " - narrow CPR, often seen before a trending day." : ""}
              </div>
            ) : null}

            <div style={label}>WHERE PRICE STANDS</div>
            <div style={{background:CB,border:"1px solid "+BD,borderRadius:8,padding:"8px 10px",fontSize:12,lineHeight:1.7}}>
              <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:T2}}>Price vs CPR</span><b style={{color:pos?pos.col:T3}}>{pos ? pos.t : "--"}</b></div>
              <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:T2}}>EMA 9 / 21 (daily)</span><b style={{color:emaTxt?emaTxt.col:T3}}>{emaTxt ? emaTxt.t : "--"}</b></div>
              <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:T2}}>RSI 14 (daily)</span><b style={{color:T1}}>{d.rsi14!=null ? d.rsi14.toFixed(1) + " - " + rsiZone : "--"}</b></div>
            </div>
          </div>
        ) : null}

        <div style={{fontSize:10,color:T3,marginTop:10,lineHeight:1.5}}>Prices from Yahoo Finance and may be delayed. Levels are calculated from the prior session's high, low and close.</div>
        <div style={{background:"rgba(249,115,22,0.08)",border:"1px solid rgba(249,115,22,0.2)",borderRadius:10,padding:10,marginTop:10}}>
          <div style={{fontSize:11,color:c.warn}}>Scalping involves high risk and rapid decisions. Educational tool only, not investment advice.</div>
        </div>
      </div>
    </div>
  );
}
