import { useState } from "react";

import { useTheme } from "../theme/ThemeProvider";
import { useQuotes } from "../market/useQuotes";
import { useScannerData } from "./home/hooks/useScannerData";
import { dataWord } from "../utils/dataWords";

// BreakoutPro - MarketAnalysis.jsx
// Educational trend read-out. Every number on this page is real:
//  - Indices: the shared quote store (/api/market?action=snapshot) via useQuotes.
//  - Stocks: the shared scanner store (/api/scanner-data, NIFTY 50 daily candles),
//    which already carries RSI 14 and EMA 20 / 50 computed from real candles.
// A value with no source renders "Data unavailable". No simulated candles.
// Rules: no backtick, no triple-equals, ASCII only.

var INDEX_KEYS = [
  { key:"NIFTY", name:"NIFTY 50" }, { key:"SENSEX", name:"SENSEX" }, { key:"BANKNIFTY", name:"BANK NIFTY" },
  { key:"MIDCAP", name:"MIDCAP" }, { key:"VIX", name:"INDIA VIX" }, { key:"FINNIFTY", name:"FINNIFTY" }
];
var INDEX_SYMS = INDEX_KEYS.map(function(x){ return x.key; });

function isNum(v){ return typeof v == "number" && isFinite(v); }
function fmt(v){
  if(!isNum(v)) return "--";
  return v.toLocaleString("en-IN", { maximumFractionDigits:2, minimumFractionDigits:v < 100 ? 2 : 0 });
}

// Stock signals, from the scanner row only (no estimate when a field is missing).
function stockSignals(m){
  var checks = [];
  if(isNum(m.ltp) && isNum(m.ema20)) checks.push(m.ltp > m.ema20);
  if(isNum(m.ltp) && isNum(m.ema50)) checks.push(m.ltp > m.ema50);
  if(isNum(m.ema20) && isNum(m.ema50)) checks.push(m.ema20 > m.ema50);
  if(isNum(m.rsi14)) checks.push(m.rsi14 >= 50);
  if(isNum(m.chgPct)) checks.push(m.chgPct >= 0);
  var bull = checks.filter(function(x){ return x; }).length;
  return { bull:bull, bear:checks.length - bull, total:checks.length };
}

function AnalysisCard(props) {
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var UP = theme.c.up, DN = theme.c.down, T1 = theme.c.text1, T2 = theme.c.text2, BLUE = theme.c.blue;
  var BD = theme.c.border, CB = theme.c.card, CB2 = theme.c.card2;
  var item = props.item;
  var [open, setOpen] = useState(false);
  var sig = item.signals;
  var trend = !sig || !sig.total ? null : (sig.bull >= 4 ? "Strong Bullish" : (sig.bull >= 3 ? "Bullish" : (sig.bear >= 4 ? "Strong Bearish" : (sig.bear >= 3 ? "Bearish" : "Mixed"))));
  var tColor = !trend ? T2 : (sig.bull >= 3 ? UP : (sig.bear >= 3 ? DN : BLUE));
  var up = isNum(item.chgPct) ? item.chgPct >= 0 : null;
  return (
    <div style={{background:CB,border:"1px solid "+BD,borderRadius:12,marginBottom:6,overflow:"hidden"}}>
      <div style={{padding:"10px 12px",display:"flex",alignItems:"center",justifyContent:"space-between",cursor:"pointer"}} onClick={function(){ setOpen(!open); }}>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:12,fontWeight:700,color:T1}}>{item.name}</div>
          <div style={{fontSize:12,color:T2,marginTop:2}}>
            {isNum(item.ltp) ? fmt(item.ltp) : "Data unavailable"} &nbsp;
            {isNum(item.chgPct) ? <span style={{color:up?UP:DN}}>{up?"+":""}{item.chgPct.toFixed(2)}%</span> : null}
          </div>
        </div>
        <div style={{textAlign:"right"}}>
          {trend ? <div style={{fontSize:12,fontWeight:700,color:tColor}}>{dataWord(trend)}</div> : null}
          {trend ? <div style={{fontSize:11,color:T2}}>{sig.bull}/{sig.total} bullish checks</div> : null}
        </div>
        <span style={{color:T2,fontSize:12,marginLeft:8}}>{open?"v":">"}</span>
      </div>
      {open ? (
        <div style={{padding:"0 12px 10px",borderTop:"1px solid "+BD}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:6,marginTop:8}}>
            {item.cells.map(function(r){
              return (
                <div key={r[0]} style={{background:CB2,borderRadius:8,padding:6,textAlign:"center"}}>
                  <div style={{fontSize:11,color:T2,marginBottom:2}}>{r[0]}</div>
                  <div style={{fontSize:12,fontWeight:700,color:r[2] || T1}}>{r[1]}</div>
                </div>
              );
            })}
          </div>
          {item.note ? <div style={{fontSize:11,color:T2,marginTop:6}}>{item.note}</div> : null}
        </div>
      ) : null}
    </div>
  );
}

export default function MarketAnalysis() {
  var theme = useTheme(); // reuses the existing ThemeProvider - no new theme system
  var G = theme.c.up, T1 = theme.c.text1, T2 = theme.c.text2, BLUE = theme.c.blue;
  var UP = theme.c.up, DN = theme.c.down;
  var BD = theme.c.border, CB = theme.c.card, DB = theme.c.bg;

  var [activeTab, setActiveTab] = useState("indices");
  var q = useQuotes(INDEX_SYMS);
  var scan = useScannerData();

  var indexItems = INDEX_KEYS.map(function(x){
    var r = q.quotes[x.key] || {};
    var px = r.price;
    return {
      id:x.key, name:x.name, ltp:px, chgPct:r.changePct, signals:null,
      cells:[
        ["Prev Close", fmt(r.prevClose)],
        ["Day High", fmt(r.high)],
        ["Day Low", fmt(r.low)]
      ],
      note:px == null ? "Data unavailable" : ("Status: " + (r.status || "UNAVAILABLE") + ". Indicator values need candle data and are shown for stocks only.")
    };
  });

  var stockItems = (scan.movers || []).slice().sort(function(a, b){
    return Math.abs(b.chgPct || 0) - Math.abs(a.chgPct || 0);
  }).map(function(m){
    return {
      id:m.sym, name:m.sym, ltp:m.ltp, chgPct:m.chgPct, signals:stockSignals(m),
      cells:[
        ["RSI 14", isNum(m.rsi14) ? m.rsi14.toFixed(1) : "--", BLUE],
        ["EMA 20", fmt(m.ema20), isNum(m.ema20) && isNum(m.ltp) ? (m.ltp > m.ema20 ? UP : DN) : null],
        ["EMA 50", fmt(m.ema50), isNum(m.ema50) && isNum(m.ltp) ? (m.ltp > m.ema50 ? UP : DN) : null]
      ],
      note:m.date ? "Daily candles, session " + m.date : null
    };
  });

  var items = activeTab == "indices" ? indexItems : stockItems;
  var stockState = scan.state;
  return (
    <div style={{background:DB,minHeight:"100vh",fontFamily:"Inter,Arial,sans-serif",paddingBottom:80}}>
      <div style={{background:CB,padding:"10px 12px",borderBottom:"1px solid "+BD}}>
        <div style={{fontSize:18,fontWeight:900,color:T1}}>Market <span style={{color:G}}>Analysis</span></div>
        <div style={{fontSize:12,color:theme.c.warn,fontWeight:700,letterSpacing:1,marginBottom:8}}>EDUCATIONAL - NOT INVESTMENT ADVICE</div>
        <div style={{display:"flex",gap:8}}>
          {[["indices","Indices (" + INDEX_KEYS.length + ")"],["stocks","NIFTY 50 Stocks" + (stockItems.length ? " (" + stockItems.length + ")" : "")]].map(function(t){
            var act = activeTab == t[0];
            return <button key={t[0]} onClick={function(){ setActiveTab(t[0]); }} style={{background:act?theme.c.accent:theme.c.card2,border:"1px solid "+(act?theme.c.accent:BD),borderRadius:20,padding:"6px 14px",color:act?"#fff":T2,fontSize:12,fontWeight:act?700:500,cursor:"pointer",fontFamily:"inherit"}}>{t[1]}</button>;
          })}
        </div>
      </div>
      <div style={{padding:"10px 12px"}}>
        <div style={{fontSize:12,color:BLUE,marginBottom:8}}>Tap any row for details. Educational only.</div>
        {activeTab == "stocks" && !stockItems.length ? (
          <div style={{fontSize:12,color:T2,padding:"16px 0",textAlign:"center"}}>{stockState == "loading" ? "Loading..." : "Data unavailable"}</div>
        ) : items.map(function(item){ return <AnalysisCard key={item.id} item={item}/>; })}
        <div style={{fontSize:11,color:theme.c.warn,lineHeight:1.6,marginTop:6}}>This application is for educational purposes only. It does not provide investment advice or buy/sell recommendations. Users should conduct their own research before making any investment decisions.</div>
      </div>
    </div>
  );
}
