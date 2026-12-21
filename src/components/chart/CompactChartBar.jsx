// BreakoutPro - components/chart/CompactChartBar.jsx
// Phone Scalper chart (Dec 21, his ask): ONE slim 38px scrollable row above the chart instead of
// three stacked rows (timeframes, chart type / indicators / draw, CPR / PDH / VWAP chips):
//   timeframe pill ("5m v", native picker), candle style icon (native picker), fx Indicators
//   (opens IndicatorSheet), draw tools, reset view, full screen.
// IndicatorSheet: a bottom sheet with one-tap switches for CPR, PDH/PDL, VWAP, EMA 20, EMA 50 and
// Volume Profile, then every other study of the chart, so the lines take no permanent height.
// props (bar): c, tfs, tf, setTf, type, setType, onIndicators, indCount, sheetOpen, drawOpen,
//   setDrawOpen, onReset, full, setFull
// props (sheet): c, ind, toggle(key), note(key), vp, setVp(bool), onClose
// Rules: no backtick, no triple-equals, ASCII only.

import { STUDIES } from "../../market/chartStudies.js";
import { CHART_TYPES } from "./ChartToolbar";
import { QUICK } from "./QuickToggles";

var BAR_H = 38;

function pill(c, active){
  return { position:"relative", display:"inline-flex", alignItems:"center", justifyContent:"center", gap:4, height:30, minWidth:30,
    padding:"0 8px", boxSizing:"border-box", borderRadius:8, flexShrink:0, cursor:"pointer", fontFamily:"inherit", fontSize:12, fontWeight:800,
    border:"1px solid " + (active ? c.blue : c.border), background:active ? c.blueSoft : "none", color:active ? c.blue : c.text1 };
}
// A native select laid over a pill: the phone's own picker opens on tap.
var cover = { position:"absolute", inset:0, width:"100%", height:"100%", opacity:0, cursor:"pointer", fontSize:16, border:"none" };

function Ico(p){
  var k = p.k;
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display:"block" }}>
      {k == "candles" ? <g><path d="M6 3 L6 17"/><rect x="4" y="6" width="4" height="7" rx="0.5" fill="currentColor"/><path d="M14 2 L14 15"/><rect x="12" y="5" width="4" height="6" rx="0.5"/></g> : null}
      {k == "ha" ? <g><path d="M6 3 L6 17"/><rect x="4" y="6" width="4" height="7" rx="0.5"/><path d="M14 2 L14 15"/><rect x="12" y="5" width="4" height="6" rx="0.5" fill="currentColor"/></g> : null}
      {k == "bars" ? <g><path d="M7 3 L7 17"/><path d="M4 6 L7 6"/><path d="M7 14 L10 14"/><path d="M14 3 L14 16"/><path d="M11 12 L14 12"/><path d="M14 5 L17 5"/></g> : null}
      {k == "line" ? <path d="M2 15 L7 9 L11 12 L18 4"/> : null}
      {k == "area" ? <g><path d="M2 15 L7 9 L11 12 L18 4"/><path d="M2 15 L7 9 L11 12 L18 4 L18 17 L2 17 Z" fill="currentColor" opacity="0.25" stroke="none"/></g> : null}
      {k == "draw" ? <g><path d="M3 17 L4 13 L13 4 L16 7 L7 16 Z"/><path d="M11 6 L14 9"/></g> : null}
      {k == "reset" ? <g><path d="M4 10 A6 6 0 1 0 6 5.5"/><path d="M6 2 L6 5.5 L2.5 5.5"/></g> : null}
      {k == "full" ? <g><path d="M3 7 L3 3 L7 3"/><path d="M13 3 L17 3 L17 7"/><path d="M17 13 L17 17 L13 17"/><path d="M7 17 L3 17 L3 13"/></g> : null}
      {k == "exit" ? <g><path d="M7 3 L7 7 L3 7"/><path d="M13 3 L13 7 L17 7"/><path d="M13 17 L13 13 L17 13"/><path d="M7 17 L7 13 L3 13"/></g> : null}
    </svg>
  );
}

export default function CompactChartBar(p){
  var c = p.c;
  var typeLabel = "Candles";
  CHART_TYPES.forEach(function(t){ if(t.key == p.type) typeLabel = t.label; });
  return (
    <div data-testid="pro-chart-compact-bar" role="toolbar" aria-label="Chart tools"
      style={{ height:BAR_H, flexShrink:0, display:"flex", alignItems:"center", gap:6, overflowX:"auto", overflowY:"hidden",
        padding:"0 6px", boxSizing:"border-box", borderBottom:"1px solid " + c.border, WebkitOverflowScrolling:"touch", scrollbarWidth:"none" }}>
      <span style={pill(c, true)} data-testid="pro-chart-tf">
        <span>{p.tf}</span><span aria-hidden="true" style={{ fontSize:9 }}>&#9662;</span>
        <select value={p.tf} onChange={function(e){ p.setTf(e.target.value); }} aria-label="Timeframe" style={cover}>
          {p.tfs.map(function(t){ return <option key={t} value={t}>{t}</option>; })}
        </select>
      </span>
      <span style={pill(c, false)} title={"Chart type: " + typeLabel}>
        <Ico k={p.type}/>
        <select value={p.type} onChange={function(e){ p.setType(e.target.value); }} aria-label="Chart type" style={cover}>
          {CHART_TYPES.map(function(t){ return <option key={t.key} value={t.key}>{t.label}</option>; })}
        </select>
      </span>
      <button type="button" onClick={p.onIndicators} aria-expanded={!!p.sheetOpen} data-testid="pro-chart-fx" style={pill(c, !!p.sheetOpen)}>
        <i style={{ fontFamily:"Georgia, serif", fontWeight:700, fontSize:13 }}>fx</i><span>Indicators{p.indCount ? " (" + p.indCount + ")" : ""}</span>
      </button>
      <button type="button" onClick={function(){ p.setDrawOpen(!p.drawOpen); }} aria-pressed={!!p.drawOpen} aria-label="Drawing tools" title="Drawing tools" style={pill(c, !!p.drawOpen)}><Ico k="draw"/></button>
      <button type="button" onClick={p.onReset} aria-label="Reset chart view" title="Reset view" style={pill(c, false)}><Ico k="reset"/></button>
      <button type="button" onClick={function(){ p.setFull(!p.full); }} aria-pressed={!!p.full} aria-label={p.full ? "Exit full screen" : "Full screen"} title={p.full ? "Exit full screen" : "Full screen"} style={pill(c, !!p.full)}><Ico k={p.full ? "exit" : "full"}/></button>
    </div>
  );
}

function Row(p){
  var c = p.c, on = !!p.on;
  return (
    <button type="button" onClick={p.onClick} aria-pressed={on}
      style={{ display:"flex", width:"100%", alignItems:"center", gap:10, background:"none", border:"none", borderBottom:"1px solid " + c.border,
        padding:"10px 4px", cursor:"pointer", color:c.text1, fontFamily:"inherit", fontSize:14, textAlign:"left", minHeight:46 }}>
      <span style={{ width:14, height:3, borderRadius:2, background:p.color, flexShrink:0 }}></span>
      <span style={{ flex:1 }}>{p.label}{p.note ? <span style={{ display:"block", fontSize:11, color:c.text3 }}>{p.note}</span> : null}</span>
      <span aria-hidden="true" style={{ width:38, height:22, borderRadius:11, background:on ? c.blue : c.border, position:"relative", flexShrink:0, transition:"background 0.15s" }}>
        <span style={{ position:"absolute", top:3, left:on ? 19 : 3, width:16, height:16, borderRadius:8, background:"#fff", transition:"left 0.15s" }}></span>
      </span>
    </button>
  );
}

export function IndicatorSheet(p){
  var c = p.c;
  var quickKeys = QUICK.map(function(q){ return q.key; });
  var rest = STUDIES.filter(function(s){ return quickKeys.indexOf(s.key) < 0; });
  return (
    <div data-testid="pro-chart-sheet" style={{ position:"fixed", inset:0, zIndex:9500, display:"flex", flexDirection:"column", justifyContent:"flex-end" }}>
      <div onClick={p.onClose} style={{ position:"absolute", inset:0, background:"rgba(0,0,0,0.45)" }}></div>
      <div role="dialog" aria-label="Indicators" style={{ position:"relative", background:c.card, borderTop:"1px solid " + c.border, borderRadius:"16px 16px 0 0",
        maxHeight:"75vh", overflowY:"auto", padding:"8px 14px 18px", boxShadow:"0 -10px 30px rgba(0,0,0,0.35)", width:"100%", maxWidth:560, margin:"0 auto", boxSizing:"border-box" }}>
        <div style={{ width:40, height:4, borderRadius:2, background:c.border, margin:"0 auto 8px" }}></div>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:4 }}>
          <b style={{ fontSize:15, color:c.text1 }}>Indicators</b>
          <button type="button" onClick={p.onClose} style={pill(c, false)}>Done</button>
        </div>
        <div style={{ fontSize:10, fontWeight:800, color:c.text3, margin:"8px 0 2px", textTransform:"uppercase" }}>Pro lines</div>
        {QUICK.map(function(q){
          return <Row key={q.key} c={c} label={q.label} color={q.color} on={p.ind[q.key]} note={p.note(q.key)} onClick={function(){ p.toggle(q.key); }}/>;
        })}
        <Row c={c} label="Volume Profile (POC)" color="rgba(245,158,11,0.95)" on={p.vp} note={null} onClick={function(){ p.setVp(!p.vp); }}/>
        <div style={{ fontSize:10, fontWeight:800, color:c.text3, margin:"12px 0 2px", textTransform:"uppercase" }}>More</div>
        {rest.map(function(s){
          return <Row key={s.key} c={c} label={s.label} color={s.color} on={p.ind[s.key]} note={p.note(s.key)} onClick={function(){ p.toggle(s.key); }}/>;
        })}
        <div style={{ fontSize:11, color:c.text3, marginTop:8 }}>Worked out from the candles on the chart. Educational only, not advice.</div>
      </div>
    </div>
  );
}
