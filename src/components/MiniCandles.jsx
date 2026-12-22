import { useTheme } from "../theme/ThemeProvider";

// BreakoutPro - components/MiniCandles.jsx
// Tiny candlestick preview (last 5 real daily candles) plus the latest candle's pattern tag, for the
// Live Scanner rows (Dec 22). props: mini ([[o,h,l,c], ...] oldest first), tag ({ label, tone }).
// No candles -> a dash, never a drawn guess. Rules: no backtick, no triple-equals, ASCII only.

export function CandleSpark(props){
  var c = useTheme().c;
  var rows = Array.isArray(props.mini) ? props.mini.filter(function(r){ return Array.isArray(r) && r.length == 4; }) : [];
  var w = props.width || 40, h = props.height || 20;
  if(!rows.length) return <span style={{ display:"inline-block", width:w, fontSize:10, color:c.text3, textAlign:"center" }}>--</span>;
  var hi = Math.max.apply(null, rows.map(function(r){ return r[1]; }));
  var lo = Math.min.apply(null, rows.map(function(r){ return r[2]; }));
  var span = hi - lo > 0 ? hi - lo : 1;
  var slot = w / rows.length;
  function y(v){ return 1 + (h - 2) * (1 - (v - lo) / span); }
  return (
    <svg width={w} height={h} viewBox={"0 0 " + w + " " + h} role="img" aria-label="Last 5 daily candles" style={{ flexShrink:0, display:"block" }}>
      {rows.map(function(r, i){
        var up = r[3] >= r[0];
        var col = up ? c.up : c.down;
        var x = slot * i + slot / 2;
        var top = y(Math.max(r[0], r[3])), bot = y(Math.min(r[0], r[3]));
        var bw = Math.max(2, slot * 0.55);
        return <g key={i}>
          <line x1={x} x2={x} y1={y(r[1])} y2={y(r[2])} stroke={col} strokeWidth="1"/>
          <rect x={x - bw / 2} y={top} width={bw} height={Math.max(1, bot - top)} fill={col}/>
        </g>;
      })}
    </svg>
  );
}

export function CandleTag(props){
  var c = useTheme().c;
  var t = props.tag;
  if(!t || !t.label) return <span style={{ fontSize:10, color:c.text3, whiteSpace:"nowrap" }}>No pattern</span>;
  var col = t.tone == "up" ? c.up : (t.tone == "down" ? c.down : c.text2);
  return <span style={{ fontSize:10, fontWeight:800, color:col, background:"transparent", border:"1px solid " + col, borderRadius:4, padding:"1px 5px", whiteSpace:"nowrap" }}>{t.label}</span>;
}

export default function MiniCandles(props){
  return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:6, minWidth:0 }}>
      <CandleSpark mini={props.mini}/>
      <CandleTag tag={props.tag}/>
    </span>
  );
}
