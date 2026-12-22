import { useTheme } from "../../theme/ThemeProvider";
import { heatColor, pctLabel, istClock } from "./heatColor";
import HeatLegend, { HeatCard, HeatState } from "./HeatLegend";
import { num } from "./HomeUi";

// BreakoutPro - home/HomeNiftyHeatmap.jsx
// Nifty 50 Stock Heatmap: one colour tile per NIFTY 50 stock, bright green
// to deep red by latest-session % change. Tap / click a tile to open that
// stock's Range Intelligence view (props.onStock(sym)).
// DATA: the ONE shared live scanner store (/api/scanner-data movers = every
// NIFTY 50 stock that returned real daily candles). Tiles keep the server's
// constituent order. A stock Yahoo did not answer is simply not shown, and
// the footer says how many of the 50 are in. No data -> honest message.
// props: scan (useScannerData), onStock(sym), cols, tileH, showLtp
// Rules: no backtick, no triple-equals, ASCII only.

export default function HomeNiftyHeatmap(props){
  var c = useTheme().c;
  var scan = props.scan || { state:"loading", movers:[] };
  var cols = props.cols || 10;
  var tileH = props.tileH || 50;
  var list = (scan.movers || []).filter(function(r){ return r && r.sym; });
  var onStock = props.onStock || function(){};

  var adv = 0, dec = 0;
  list.forEach(function(r){ if(r.chgPct > 0) adv++; else if(r.chgPct < 0) dec++; });

  var body;
  if(!list.length){
    body = <HeatState h={tileH * 3} text={scan.state == "loading" ? "Loading stocks..." : "NIFTY 50 data unavailable right now. It will refresh automatically."}/>;
  } else {
    body = (
      <div data-testid="nifty-heatmap" style={{display:"grid",gridTemplateColumns:"repeat(" + cols + ", minmax(0, 1fr))",gap:3}}>
        {list.map(function(r){
          var h = heatColor(r.chgPct, c.scheme);
          var tip = r.sym + "  " + (r.ltp != null ? num(r.ltp, 2) : "--") + "  " + pctLabel(r.chgPct);
          return (
            <button key={r.sym} title={tip} aria-label={"Open Range Intelligence of " + tip} onClick={function(){ onStock(r.sym); }}
              style={{height:tileH,minWidth:0,background:h.bg,color:h.fg,border:"1px solid " + h.border,borderRadius:5,padding:"2px 3px",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:1,fontFamily:"inherit",overflow:"hidden"}}>
              <span style={{fontSize:tileH < 44 ? 9 : 10.5,fontWeight:800,maxWidth:"100%",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",letterSpacing:-0.2}}>{r.sym}</span>
              <span style={{fontSize:tileH < 44 ? 9 : 10.5,fontWeight:700,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>{pctLabel(r.chgPct)}</span>
              {props.showLtp && tileH >= 54 ? <span style={{fontSize:9,opacity:0.85,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>{r.ltp != null ? num(r.ltp, 1) : ""}</span> : null}
            </button>
          );
        })}
      </div>
    );
  }

  var asOf = istClock(scan.generatedAt || scan.fetchedAt);
  var right = (
    <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
      {list.length ? <span style={{fontSize:11,fontWeight:800,fontVariantNumeric:"tabular-nums"}}><span style={{color:c.up}}>{adv} up</span><span style={{color:c.text3}}> / </span><span style={{color:c.down}}>{dec} down</span></span> : null}
      <HeatLegend/>
    </div>
  );
  var foot = list.length
    ? (list.length + " of " + (scan.universe || 50) + " stocks with live daily data" + (asOf ? " - as of " + asOf : "") + (scan.failed ? " - last refresh failed, showing the previous snapshot" : "") + ". Tap a tile for Range Intelligence.")
    : null;

  return <HeatCard title="Nifty 50 Heatmap" right={right} foot={foot}>{body}</HeatCard>;
}
