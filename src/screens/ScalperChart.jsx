import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - ScalperChart.jsx
// Lightweight SVG candle chart for Scalper Mode with the prior-day levels
// drawn on it (CPR band TC / Pivot / BC, R1, S1, prior-day high / low).
// Draws only the real candles it is given; no candles -> honest message.
// props: candles [{time, open, high, low, close}], levels {cpr, prevHigh,
//        prevLow}, kind "5m" | "1D"
// Rules: no backtick, no triple-equals, ASCII only.

var W = 360, H = 210, PADR = 46, PADT = 8, PADB = 14;

export default function ScalperChart(props){
  var c = useTheme().c;
  var cs = props.candles || [];
  if(cs.length < 2){
    return <div style={{height:120,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,color:c.text2,background:c.card,border:"1px solid "+c.border,borderRadius:8}}>Data unavailable right now.</div>;
  }
  var lv = props.levels || {};
  var cpr = lv.cpr;
  var lo = Infinity, hi = -Infinity;
  cs.forEach(function(k){ if(k.low<lo) lo = k.low; if(k.high>hi) hi = k.high; });
  if(cpr){ lo = Math.min(lo, cpr.bc); hi = Math.max(hi, cpr.tc); }
  var span = hi - lo || 1;
  lo -= span*0.04; hi += span*0.04;
  function y(v){ return PADT + (hi - v)/(hi - lo)*(H - PADT - PADB); }
  var plotW = W - PADR;
  var slot = plotW / cs.length;
  var body = Math.max(1, Math.min(8, slot*0.6));

  var lines = [];
  function add(v, label, color, dash){
    if(v==null || !isFinite(v) || v<lo || v>hi) return;
    lines.push({v:v, label:label, color:color, dash:dash});
  }
  if(cpr){
    add(cpr.r1, "R1", c.up, "4 3");
    add(cpr.tc, "TC", c.blue, null);
    add(cpr.pivot, "P", c.blue, "2 2");
    add(cpr.bc, "BC", c.blue, null);
    add(cpr.s1, "S1", c.down, "4 3");
  }
  add(lv.prevHigh, "PDH", c.text3, "1 3");
  add(lv.prevLow, "PDL", c.text3, "1 3");

  return (
    <div style={{background:c.card,border:"1px solid "+c.border,borderRadius:8,padding:"4px 0"}}>
      <svg viewBox={"0 0 " + W + " " + H} width="100%" style={{display:"block"}}>
        {cpr ? <rect x={0} y={y(cpr.tc)} width={plotW} height={Math.max(1, y(cpr.bc)-y(cpr.tc))} fill={c.blue} opacity={0.12}/> : null}
        {lines.map(function(l){
          var yy = y(l.v);
          return (
            <g key={l.label}>
              <line x1={0} x2={plotW} y1={yy} y2={yy} stroke={l.color} strokeWidth={1} strokeDasharray={l.dash || undefined} opacity={0.9}/>
              <text x={plotW + 3} y={yy + 3} fontSize={8} fill={l.color}>{l.label + " " + Math.round(l.v)}</text>
            </g>
          );
        })}
        {cs.map(function(k, i){
          var cx = i*slot + slot/2;
          var up = k.close >= k.open;
          var col = up ? c.up : c.down;
          var top = y(Math.max(k.open, k.close));
          var bot = y(Math.min(k.open, k.close));
          return (
            <g key={k.time}>
              <line x1={cx} x2={cx} y1={y(k.high)} y2={y(k.low)} stroke={col} strokeWidth={1}/>
              <rect x={cx - body/2} y={top} width={body} height={Math.max(1, bot-top)} fill={col}/>
            </g>
          );
        })}
      </svg>
      <div style={{fontSize:9,color:c.text3,padding:"0 8px"}}>{props.kind=="5m" ? "5-minute candles, latest session (Yahoo Finance, may be delayed)" : "Daily candles (intraday unavailable right now)"}</div>
    </div>
  );
}
