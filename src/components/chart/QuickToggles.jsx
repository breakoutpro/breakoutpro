// BreakoutPro - components/chart/QuickToggles.jsx
// One-tap chart lines for the stock view and Scalper Mode (Dec 21, his ask):
// CPR, Previous Day High / Low, VWAP, EMA 20 and EMA 50, each a chip that turns
// the line on or off straight away (no menu). The same switches as the
// Indicators menu, so the choice is saved with the chart's other settings.
// A chip that cannot draw on the open chart (VWAP on an index, CPR on 1W) still
// switches, and its tooltip says why the line is not showing.
// props: c, ind ({ key: bool }), toggle(key), note(key) -> text or null
// Rules: no backtick, no triple-equals, ASCII only.

import { chipStyle } from "./ChartToolbar";

export var QUICK = [
  { key:"cpr",   label:"CPR",     color:"#F59E0B" },
  { key:"pdhl",  label:"PDH/PDL", color:"#F59E0B" },
  { key:"vwap",  label:"VWAP",    color:"#06B6D4" },
  { key:"ema20", label:"EMA 20",  color:"#F59E0B" },
  { key:"ema50", label:"EMA 50",  color:"#A855F7" }
];

export default function QuickToggles(p){
  var c = p.c;
  return (
    <div data-testid="pro-chart-quick" role="group" aria-label="Chart lines" style={{ display:"flex", gap:5, overflowX:"auto", paddingBottom:6, WebkitOverflowScrolling:"touch", alignItems:"center" }}>
      {QUICK.map(function(q){
        var on = !!p.ind[q.key];
        var note = p.note ? p.note(q.key) : null;
        return (
          <button key={q.key} type="button" onClick={function(){ p.toggle(q.key); }} aria-pressed={on}
            title={(on ? "Hide " : "Show ") + q.label + (note ? " (" + note + ")" : "")}
            style={Object.assign(chipStyle(c, on), { display:"inline-flex", alignItems:"center", gap:5, opacity:on && note ? 0.6 : 1 })}>
            <span style={{ width:10, height:3, borderRadius:2, background:q.color, flexShrink:0 }}></span>{q.label}
          </button>
        );
      })}
    </div>
  );
}
