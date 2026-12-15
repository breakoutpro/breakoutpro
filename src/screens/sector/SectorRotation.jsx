import { useTheme } from "../../theme/ThemeProvider";
import { rotationRows, QUADRANT_INFO, pct } from "../../state/sectorModel";

// BreakoutPro - screens/sector/SectorRotation.jsx
// Sector Rotation (StockEdge / relative-rotation style): each NSE sector index against NIFTY 50.
//   Strength  = sector 1-month % minus NIFTY 1-month %
//   Momentum  = sector 1-week % minus NIFTY 1-week %
// A small map puts every sector in Leading / Weakening / Lagging / Improving, and the table
// below gives the real 1D / 1W / 1M numbers. Data: the shared /api/scanner-data feed
// (sectors + benchmark, daily candles). A sector with missing data is shown as "--".
// props: scan (useLiveScanner), onSector(key) (optional: open that sector's stocks)
// Rules: no backtick, no triple-equals, ASCII only.

function fin(v){ return typeof v == "number" && isFinite(v); }

export default function SectorRotation(props){
  var c = useTheme().c;
  var scan = props.scan || {};
  var rows = rotationRows(scan.sectors, scan.benchmark);
  var plotted = rows.filter(function(r){ return r.quadrant; });
  var b = scan.benchmark || null;
  function tone(t){ return t == "up" ? c.up : (t == "down" ? c.down : (t == "warn" ? c.warn : c.blue)); }

  if(scan.state == "loading" && !rows.length) return <div style={{ padding:16, fontSize:12, color:c.text3 }}>Loading sector data...</div>;
  if(!rows.length) return <div style={{ padding:16, fontSize:12, color:c.text2, background:c.card, border:"1px solid " + c.border, borderRadius:10 }}>Sector data is unavailable right now. Please try again in a minute.</div>;

  // Map: x = strength, y = momentum, both centred on 0 (NIFTY).
  var W = 320, H = 220, pad = 18;
  var mx = 1, my = 1;
  plotted.forEach(function(r){ mx = Math.max(mx, Math.abs(r.strength)); my = Math.max(my, Math.abs(r.momentum)); });
  mx = mx * 1.15; my = my * 1.15;
  function X(v){ return pad + ((v + mx) / (2 * mx)) * (W - 2 * pad); }
  function Y(v){ return pad + ((my - v) / (2 * my)) * (H - 2 * pad); }

  return (
    <div data-testid="sector-rotation" style={{ fontVariantNumeric:"tabular-nums" }}>
      {plotted.length ? (
        <div style={{ background:c.card, border:"1px solid " + c.border, borderRadius:10, padding:8, marginBottom:10 }}>
          <svg viewBox={"0 0 " + W + " " + H} width="100%" role="img" aria-label="Sector rotation map">
            <rect x={W / 2} y={pad} width={W / 2 - pad} height={H / 2 - pad} fill={c.up} opacity="0.06"/>
            <rect x={pad} y={pad} width={W / 2 - pad} height={H / 2 - pad} fill={c.blue} opacity="0.06"/>
            <rect x={pad} y={H / 2} width={W / 2 - pad} height={H / 2 - pad} fill={c.down} opacity="0.06"/>
            <rect x={W / 2} y={H / 2} width={W / 2 - pad} height={H / 2 - pad} fill={c.warn} opacity="0.06"/>
            <line x1={X(0)} y1={pad} x2={X(0)} y2={H - pad} stroke={c.border}/>
            <line x1={pad} y1={Y(0)} x2={W - pad} y2={Y(0)} stroke={c.border}/>
            <text x={W - pad - 2} y={pad + 11} fontSize="10" fill={c.up} textAnchor="end" fontWeight="700">LEADING</text>
            <text x={pad + 2} y={pad + 11} fontSize="10" fill={c.blue} fontWeight="700">IMPROVING</text>
            <text x={pad + 2} y={H - pad - 4} fontSize="10" fill={c.down} fontWeight="700">LAGGING</text>
            <text x={W - pad - 2} y={H - pad - 4} fontSize="10" fill={c.warn} textAnchor="end" fontWeight="700">WEAKENING</text>
            {plotted.map(function(r){
              var q = QUADRANT_INFO[r.quadrant];
              return (
                <g key={r.sym} onClick={function(){ if(props.onSector) props.onSector(r.sym); }} style={{ cursor:props.onSector ? "pointer" : "default" }}>
                  <circle cx={X(r.strength)} cy={Y(r.momentum)} r="5" fill={tone(q.tone)}/>
                  <text x={X(r.strength) + 7} y={Y(r.momentum) + 4} fontSize="10" fontWeight="700" fill={c.text1}>{r.sym}</text>
                </g>
              );
            })}
          </svg>
          <div style={{ fontSize:11, color:c.text3, padding:"0 4px" }}>Right = stronger than NIFTY over 1 month. Up = stronger than NIFTY this week.</div>
        </div>
      ) : null}

      <div style={{ background:c.card, border:"1px solid " + c.border, borderRadius:10, overflow:"hidden" }}>
        <div style={{ display:"grid", gridTemplateColumns:"1.3fr 0.8fr 0.8fr 0.8fr 1.2fr", gap:4, padding:"8px 10px", fontSize:11, fontWeight:800, color:c.text3, borderBottom:"1px solid " + c.border }}>
          <span>SECTOR</span><span style={{ textAlign:"right" }}>1D</span><span style={{ textAlign:"right" }}>1W</span><span style={{ textAlign:"right" }}>1M</span><span style={{ textAlign:"right" }}>PHASE</span>
        </div>
        {b ? (
          <div style={{ display:"grid", gridTemplateColumns:"1.3fr 0.8fr 0.8fr 0.8fr 1.2fr", gap:4, padding:"8px 10px", fontSize:12, color:c.text2, borderBottom:"1px solid " + c.border }}>
            <span style={{ fontWeight:800 }}>NIFTY 50</span>
            <span style={{ textAlign:"right" }}>{pct(b.chgPct)}</span><span style={{ textAlign:"right" }}>{pct(b.chg1w)}</span><span style={{ textAlign:"right" }}>{pct(b.chg1m)}</span>
            <span style={{ textAlign:"right", fontSize:11, color:c.text3 }}>Benchmark</span>
          </div>
        ) : null}
        {rows.map(function(r, i){
          var q = r.quadrant ? QUADRANT_INFO[r.quadrant] : null;
          function col(v){ return !fin(v) ? c.text3 : (v > 0 ? c.up : (v < 0 ? c.down : c.text2)); }
          return (
            <button key={r.sym} onClick={function(){ if(props.onSector) props.onSector(r.sym); }} title={q ? q.help : "Not enough data"}
              style={{ display:"grid", gridTemplateColumns:"1.3fr 0.8fr 0.8fr 0.8fr 1.2fr", gap:4, alignItems:"center", width:"100%", padding:"9px 10px", background:"none", border:"none", borderBottom:i < rows.length - 1 ? "1px solid " + c.border : "none", cursor:"pointer", fontFamily:"inherit", textAlign:"left", color:c.text1 }}>
              <span style={{ fontSize:12, fontWeight:800 }}>{r.sym}</span>
              <span style={{ fontSize:12, textAlign:"right", color:col(r.chgPct) }}>{pct(r.chgPct)}</span>
              <span style={{ fontSize:12, textAlign:"right", color:col(r.chg1w) }}>{pct(r.chg1w)}</span>
              <span style={{ fontSize:12, textAlign:"right", color:col(r.chg1m) }}>{pct(r.chg1m)}</span>
              <span style={{ textAlign:"right", fontSize:11, fontWeight:800, color:q ? tone(q.tone) : c.text3 }}>{q ? q.label : "--"}</span>
            </button>
          );
        })}
      </div>
      <div style={{ fontSize:11, color:c.text3, marginTop:8, lineHeight:1.5 }}>Daily closes of the NSE sector indices. For learning and analysis only.</div>
    </div>
  );
}
