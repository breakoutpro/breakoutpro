import { useState, useMemo } from "react";
import { useTheme } from "../theme/ThemeProvider";
import { useWatchlist } from "../hooks/useWatchlist";
import { normalizeSymbol } from "../alerts/alertRules";
import { useStockSearch } from "../market/instruments";
import { CHART_TIMEFRAMES } from "../market/chartDatafeed";
import { lineSeries } from "../gann/gannMath";
import ScalperChart from "../components/ScalperChart";
import GannPanel from "./GannPanel";

// BreakoutPro - Chart.jsx (Chart tab)
// Full-screen TradingView-style chart: any NSE stock or index, drawing tools, indicators,
// timeframes 1m to 1W, chart types, full screen. The chart itself is components/ScalperChart.jsx
// (ProChart with the Scalper prior-day CPR / PDH / PDL lines),
// the same chart Range Intelligence and Scalper use, so there is one chart in the app, not two.
// The Gann 1x1 tool (GannPanel) works on the same candles; its line is drawn on the chart in blue
// (a tool line, not a market direction). Gann works on 5m, 15m, 1h and 1D.
// Candles: /api/market?action=procandles (Dhan, then Angel One, then the backup feed).
// Rules: no backtick, no triple-equals, ASCII only.

var SYM_KEY = "bp_chart_sym";

// Quick picks: the indices the app has candles for. The saved watchlist is added after them.
var SYMBOLS = [
  { sym:"NIFTY", label:"NIFTY 50" },
  { sym:"BANKNIFTY", label:"BANK NIFTY" },
  { sym:"FINNIFTY", label:"FIN NIFTY" },
  { sym:"SENSEX", label:"SENSEX" }
];

function readSym(){
  try{ var s = normalizeSymbol(localStorage.getItem(SYM_KEY) || ""); if(s) return s; }catch(e){}
  return "NIFTY";
}
function readTf(){
  try{ var t = localStorage.getItem("bp_prochart_tf"); if(t && CHART_TIMEFRAMES.indexOf(t) >= 0) return t; }catch(e){}
  return "5m";
}

export default function ChartScreen(props){
  var c = useTheme().c;
  var [symbol, setSymbolState] = useState(readSym);
  var [tf, setTf] = useState(readTf);
  var [candles, setCandles] = useState([]);
  var [q, setQ] = useState("");
  var [searchOpen, setSearchOpen] = useState(false);
  var [gann, setGann] = useState(null);
  var [gannOpen, setGannOpen] = useState(false);
  var hits = useStockSearch(q, 8).hits;
  var typed = q.trim().toUpperCase();

  function setSymbol(s){
    var n = normalizeSymbol(s);
    if(!n) return;
    setSymbolState(n); setCandles([]); setGann(null); setQ(""); setSearchOpen(false);
    try{ localStorage.setItem(SYM_KEY, n); }catch(e){}
  }

  // The symbol chips include the saved watchlist (the Gann tool and its alerts work from it).
  var wl = useWatchlist();
  var symbols = SYMBOLS.slice();
  (wl.list || []).forEach(function(w){
    var n = normalizeSymbol((w && typeof w == "object") ? w.sym : w);
    if(!n) return;
    for(var i = 0; i < symbols.length; i++){ if(symbols[i].sym == n) return; }
    symbols.push({ sym:n, label:n });
  });

  // Chart candles in the shape the Gann tool reads ({ time seconds, open, high, low, close, vol }).
  var gannCandles = useMemo(function(){
    return candles.map(function(k){ return { time:k.t, open:k.o, high:k.h, low:k.l, close:k.c, vol:k.v }; });
  }, [candles]);

  // Gann 1x1 line on the chart: lineSeries(visible, gann.line) gives its value at every candle.
  var overlays = useMemo(function(){
    if(!gann || !gann.line || !gannCandles.length) return [];
    var visible = gannCandles;
    var vals = lineSeries(visible, gann.line);
    var pts = [];
    visible.forEach(function(k, i){ if(vals[i] != null && isFinite(vals[i])) pts.push({ t:k.time, v:vals[i] }); });
    return [{ key:"gann", points:pts, color:c.blue, dashed:!!gann.preview, label:"1x1" }];
  }, [gann, gannCandles, c.blue]);

  var chip = function(active){ return { background:active ? c.blue : "none", border:"1px solid " + (active ? c.blue : c.border), borderRadius:20,
    padding:"6px 12px", color:active ? "#fff" : c.text2, fontSize:12, fontWeight:active ? 800 : 600, cursor:"pointer", fontFamily:"inherit", flexShrink:0, minHeight:32 }; };

  var picker = (
    <button onClick={function(){ setSearchOpen(!searchOpen); }} aria-expanded={searchOpen} aria-label="Change symbol"
      style={Object.assign(chip(false), { color:c.text1, fontWeight:900, borderRadius:8, display:"inline-flex", gap:6, alignItems:"center" })}>
      {symbol}
      <svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="9" cy="9" r="6"/><path d="M14 14 L18 18"/></svg>
    </button>
  );

  return (
    <div style={{ background:c.bg, fontFamily:"Inter, Arial, sans-serif", padding:"8px 8px 80px" }} data-testid="chart-screen">
      <div style={{ display:"flex", gap:6, overflowX:"auto", marginBottom:6, WebkitOverflowScrolling:"touch" }}>
        {symbols.map(function(s,i){
          return <button key={s.sym + i} onClick={function(){ setSymbol(s.sym); }} aria-pressed={symbol == s.sym} style={chip(symbol == s.sym)}>{s.label}</button>;
        })}
      </div>

      {searchOpen ? (
        <div style={{ background:c.card, border:"1px solid " + c.border, borderRadius:12, padding:8, marginBottom:8 }}>
          <label htmlFor="chart-search" style={{ fontSize:11, color:c.text3, fontWeight:800 }}>Search any NSE stock or index</label>
          <input id="chart-search" autoFocus value={q} onChange={function(e){ setQ(e.target.value); }} placeholder="e.g. RELIANCE, TATAMOTORS, BANKNIFTY"
            onKeyDown={function(e){ if(e.key == "Enter"){ if(hits.length) setSymbol(hits[0].sym); else if(/^[A-Z0-9&-]{2,20}$/.test(typed)) setSymbol(typed); } }}
            style={{ width:"100%", boxSizing:"border-box", background:c.bg, border:"1px solid " + c.border, borderRadius:10, padding:"10px 12px", color:c.text1, fontSize:16, fontFamily:"inherit", outline:"none", marginTop:4 }}/>
          {hits.map(function(s){
            return <button key={s.sym} onClick={function(){ setSymbol(s.sym); }}
              style={{ display:"block", width:"100%", textAlign:"left", background:"none", border:"none", borderBottom:"1px solid " + c.border, padding:"10px 4px", cursor:"pointer", fontFamily:"inherit", minHeight:44 }}>
              <span style={{ fontWeight:900, color:c.text1 }}>{s.sym}</span> <span style={{ color:c.text2, fontSize:12 }}>{s.name}</span>
            </button>;
          })}
          {typed && /^[A-Z0-9&-]{2,20}$/.test(typed) && !hits.length ? <button onClick={function(){ setSymbol(typed); }}
            style={{ background:"none", border:"none", padding:"10px 4px", color:c.blue, fontWeight:800, cursor:"pointer", fontFamily:"inherit" }}>Open {typed}</button> : null}
        </div>
      ) : null}

      <div style={{ height:"calc(100vh - 190px)", minHeight:440, marginBottom:10, display:"flex", flexDirection:"column" }}>
        <ScalperChart key={symbol} symbol={symbol} fill={true} left={picker} overlays={overlays}
          onTf={function(t){ setTf(t); setCandles([]); setGann(null); }} onData={setCandles}/>
      </div>

      <GannPanel candles={gannCandles} tf={tf} symLabel={symbol} onLine={setGann} setTab={props.setTab} open={gannOpen} onOpenChange={setGannOpen}/>
    </div>
  );
}
