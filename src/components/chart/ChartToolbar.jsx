// BreakoutPro - components/chart/ChartToolbar.jsx
// Top bar of the Pro chart: timeframes, chart type, indicators menu, volume profile,
// drawing tools on / off and full screen. Plus the indicators menu itself.
// Rules: no backtick, no triple-equals, ASCII only.

import { STUDIES } from "../../market/chartStudies.js";

export var CHART_TYPES = [
  { key:"candles", label:"Candles" },
  { key:"ha", label:"Heikin Ashi" },
  { key:"bars", label:"OHLC bars" },
  { key:"line", label:"Line" },
  { key:"area", label:"Area" }
];

export function chipStyle(c, active){
  return { background:active ? c.blueSoft : "none", color:active ? c.blue : c.text2, border:"1px solid " + (active ? c.blue : c.border),
    borderRadius:8, padding:"5px 8px", fontSize:11, fontWeight:800, cursor:"pointer", fontFamily:"inherit", flexShrink:0, minHeight:30 };
}

export default function ChartToolbar(p){
  var c = p.c;
  var row = { display:"flex", gap:5, overflowX:"auto", paddingBottom:6, WebkitOverflowScrolling:"touch", alignItems:"center" };
  return (
    <div>
      <div style={row} data-testid="pro-chart-tf">
        {p.left || null}
        {p.tfs.map(function(t){ return <button key={t} onClick={function(){ p.setTf(t); }} aria-pressed={t == p.tf} style={chipStyle(c, t == p.tf)}>{t}</button>; })}
      </div>
      <div style={row} data-testid="pro-chart-tools">
        <label style={{ display:"inline-flex", alignItems:"center", flexShrink:0 }}>
          <span style={{ position:"absolute", width:1, height:1, overflow:"hidden", clip:"rect(0 0 0 0)" }}>Chart type</span>
          <select value={p.type} onChange={function(e){ p.setType(e.target.value); }}
            style={Object.assign(chipStyle(c, false), { appearance:"auto", paddingRight:4, background:c.card })}>
            {CHART_TYPES.map(function(t){ return <option key={t.key} value={t.key}>{t.label}</option>; })}
          </select>
        </label>
        <button onClick={p.onIndicators} aria-expanded={!!p.menuOpen} style={chipStyle(c, !!p.menuOpen)}>Indicators{p.indCount ? " (" + p.indCount + ")" : ""}</button>
        <button onClick={function(){ p.setDrawOpen(!p.drawOpen); }} aria-pressed={!!p.drawOpen} style={chipStyle(c, !!p.drawOpen)} title="Drawing tools">Draw</button>
        <button onClick={function(){ p.setVp(!p.vp); }} aria-pressed={!!p.vp} style={chipStyle(c, !!p.vp)} title="Volume profile">VP</button>
        <button onClick={function(){ p.setFull(!p.full); }} aria-pressed={!!p.full} style={chipStyle(c, !!p.full)}>{p.full ? "Exit full screen" : "Full screen"}</button>
      </div>
    </div>
  );
}

// Indicators menu. note(key) -> text when the study cannot show on this chart (or null).
export function StudiesMenu(p){
  var c = p.c, groups = [];
  STUDIES.forEach(function(s){ if(groups.indexOf(s.group) < 0) groups.push(s.group); });
  return (
    <div role="dialog" aria-label="Indicators" data-testid="pro-chart-studies"
      style={{ position:"absolute", top:6, left:6, right:6, maxWidth:340, maxHeight:"85%", overflowY:"auto", zIndex:5,
        background:c.card, border:"1px solid " + c.border, borderRadius:12, padding:10, boxShadow:"0 10px 30px rgba(0,0,0,0.35)" }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:6 }}>
        <b style={{ fontSize:13, color:c.text1 }}>Indicators</b>
        <button onClick={p.onClose} style={chipStyle(c, false)}>Close</button>
      </div>
      {groups.map(function(g){
        return (
          <div key={g} style={{ marginBottom:6 }}>
            <div style={{ fontSize:10, fontWeight:800, color:c.text3, margin:"4px 0", textTransform:"uppercase" }}>{g}</div>
            {STUDIES.filter(function(s){ return s.group == g; }).map(function(s){
              var on = !!p.ind[s.key], note = p.note(s.key);
              return (
                <button key={s.key} onClick={function(){ p.toggle(s.key); }} aria-pressed={on}
                  style={{ display:"flex", width:"100%", alignItems:"center", gap:8, background:on ? c.blueSoft : "none", border:"none",
                    borderRadius:8, padding:"8px 6px", cursor:"pointer", color:c.text1, fontFamily:"inherit", fontSize:13, textAlign:"left", minHeight:40 }}>
                  <span style={{ width:16, height:16, borderRadius:4, border:"2px solid " + (on ? c.blue : c.border), background:on ? c.blue : "none", flexShrink:0 }}></span>
                  <span style={{ width:12, height:3, borderRadius:2, background:s.color, flexShrink:0 }}></span>
                  <span style={{ flex:1 }}>{s.label}{note ? <span style={{ display:"block", fontSize:11, color:c.text3 }}>{note}</span> : null}</span>
                </button>
              );
            })}
          </div>
        );
      })}
      <div style={{ fontSize:11, color:c.text3 }}>Worked out from the candles on the chart. Educational only, not advice.</div>
    </div>
  );
}
