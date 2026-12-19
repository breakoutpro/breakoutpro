// BreakoutPro - components/chart/DrawToolbar.jsx
// Drawing tools strip on the left of the Pro chart (TradingView style): tool picker, magnet,
// undo, delete selected and clear all. Icons are small inline SVGs (no icon library).
// Rules: no backtick, no triple-equals, ASCII only.

import { TOOLS } from "../../market/chartDrawings.js";

function Icon(p){
  var s = { width:18, height:18, display:"block" };
  var k = p.k;
  return (
    <svg viewBox="0 0 20 20" style={s} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      {k == "cursor" ? <path d="M5 3 L5 16 L8.5 12.5 L11 17.5 L13 16.5 L10.5 11.5 L15 11.5 Z"/> : null}
      {k == "trend" ? <g><path d="M3 16 L17 4"/><circle cx="3.5" cy="15.5" r="1.6"/><circle cx="16.5" cy="4.5" r="1.6"/></g> : null}
      {k == "ray" ? <g><path d="M3 16 L18 3"/><circle cx="3.5" cy="15.5" r="1.6"/></g> : null}
      {k == "hline" ? <path d="M2 10 L18 10"/> : null}
      {k == "vline" ? <path d="M10 2 L10 18"/> : null}
      {k == "rect" ? <rect x="3.5" y="5" width="13" height="10" rx="1"/> : null}
      {k == "fib" ? <g><path d="M3 4 L17 4"/><path d="M3 8 L17 8"/><path d="M3 12 L17 12"/><path d="M3 16 L17 16"/></g> : null}
      {k == "measure" ? <g><path d="M3 15 L15 3"/><path d="M6 15 L3 15 L3 12"/><path d="M12 3 L15 3 L15 6"/></g> : null}
      {k == "magnet" ? <path d="M5 3 L5 10 A5 5 0 0 0 15 10 L15 3 M5 6 L8 6 M12 6 L15 6 M8 3 L8 10 A2 2 0 0 0 12 10 L12 3"/> : null}
      {k == "undo" ? <g><path d="M6 8 L3 5 L6 2"/><path d="M3 5 L12 5 A5 5 0 0 1 12 15 L6 15"/></g> : null}
      {k == "del" ? <g><path d="M4 6 L16 6"/><path d="M8 6 L8 3.5 L12 3.5 L12 6"/><path d="M5.5 6 L6.5 17 L13.5 17 L14.5 6"/></g> : null}
      {k == "clear" ? <g><path d="M5 5 L15 15"/><path d="M15 5 L5 15"/></g> : null}
    </svg>
  );
}

export default function DrawToolbar(p){
  var c = p.c, dr = p.dr;
  function btn(active, disabled){
    return { width:36, height:36, display:"flex", alignItems:"center", justifyContent:"center", borderRadius:8, flexShrink:0,
      border:"1px solid " + (active ? c.blue : "transparent"), background:active ? c.blueSoft : "none",
      color:disabled ? c.text3 : (active ? c.blue : c.text2), cursor:disabled ? "default" : "pointer", opacity:disabled ? 0.45 : 1, padding:0 };
  }
  return (
    <div data-testid="pro-chart-draw" role="toolbar" aria-label="Drawing tools" aria-orientation="vertical"
      style={{ width:40, flexShrink:0, display:"flex", flexDirection:"column", gap:2, alignItems:"center", overflowY:"auto",
        borderRight:"1px solid " + c.border, paddingRight:2, marginRight:4 }}>
      {TOOLS.map(function(t){
        return <button key={t.key} title={t.label} aria-label={t.label} aria-pressed={dr.tool == t.key} onClick={function(){ dr.setTool(t.key); }} style={btn(dr.tool == t.key)}><Icon k={t.key}/></button>;
      })}
      <div style={{ width:24, height:1, background:c.border, margin:"3px 0" }}></div>
      <button title={dr.magnet ? "Magnet on: points snap to open, high, low, close" : "Magnet off"} aria-label="Magnet" aria-pressed={dr.magnet}
        onClick={function(){ dr.setMagnet(!dr.magnet); }} style={btn(dr.magnet)}><Icon k="magnet"/></button>
      <button title="Undo" aria-label="Undo" disabled={!dr.canUndo} onClick={dr.undo} style={btn(false, !dr.canUndo)}><Icon k="undo"/></button>
      <button title="Delete selected drawing" aria-label="Delete selected drawing" disabled={!dr.selected} onClick={dr.removeSelected} style={btn(false, !dr.selected)}><Icon k="del"/></button>
      <button title="Remove all drawings on this symbol" aria-label="Remove all drawings" disabled={!dr.drawings.length}
        onClick={function(){ if(typeof window == "undefined" || window.confirm("Remove all drawings on this chart?")) dr.clearAll(); }}
        style={btn(false, !dr.drawings.length)}><Icon k="clear"/></button>
    </div>
  );
}
