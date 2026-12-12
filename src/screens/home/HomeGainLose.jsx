import { useState } from "react";
import { useTheme } from "../../theme/ThemeProvider";
import { Section, num, TNUM } from "./HomeUi";
import { gainLoseRows, signedNum } from "./homeCleanModel";

// BreakoutPro - home/HomeGainLose.jsx
// Column 2 of the clean Home: Top Gainers / Top Losers in one card with a
// toggle. Columns: Symbol, LTP, Points, % Chg. Tap a row = 360 view.
// DATA: scan.movers from the shared /api/scanner-data store (all NIFTY 50
// stocks with real daily candles). Points = LTP - previous close.
// No data -> honest unavailable line.
// props: scan, onStock(sym), rows (default 8)
// Rules: no backtick, no triple-equals, ASCII only.

var COLS = "minmax(0,1.3fr) minmax(0,1fr) minmax(0,0.9fr) minmax(0,0.8fr)";

export default function HomeGainLose(props){
  var c = useTheme().c;
  var scan = props.scan || { state:"loading", movers:[] };
  var [side, setSide] = useState("gain");
  var list = gainLoseRows(scan.movers, side, props.rows || 8);
  var onStock = props.onStock || function(){};
  var have = (scan.movers || []).length > 0;

  var toggle = (
    <span role="tablist" style={{display:"flex",gap:4}}>
      {[["gain","Top Gainers"],["lose","Top Losers"]].map(function(t){
        var on = side == t[0];
        var col = t[0] == "gain" ? c.up : c.down;
        return <button key={t[0]} role="tab" aria-selected={on} type="button" onClick={function(){ setSide(t[0]); }} style={{background:on ? c.card2 || c.bg : "none",border:"1px solid "+(on ? col : c.border),borderRadius:12,padding:"2px 9px",fontSize:10,fontWeight:800,color:on ? col : c.text2,cursor:"pointer",whiteSpace:"nowrap",fontFamily:"inherit"}}>{t[1]}</button>;
      })}
    </span>
  );

  var body;
  if(!have) body = <div style={{fontSize:11,color:c.text2,padding:"6px 0"}}>{scan.state == "loading" ? "Loading movers..." : "Data unavailable right now."}</div>;
  else if(!list.length) body = <div style={{fontSize:11,color:c.text2,padding:"6px 0"}}>{side == "gain" ? "No NIFTY 50 stock is up today." : "No NIFTY 50 stock is down today."}</div>;
  else body = (
    <div>
      <div style={{display:"grid",gridTemplateColumns:COLS,gap:6,fontSize:9,fontWeight:800,color:c.text3,paddingBottom:3}}>
        <span>SYMBOL</span><span style={{textAlign:"right"}}>LTP</span><span style={{textAlign:"right"}}>POINTS</span><span style={{textAlign:"right"}}>% CHG</span>
      </div>
      {list.map(function(r){
        var col = r.chgPct > 0 ? c.up : (r.chgPct < 0 ? c.down : c.text2);
        var pts = signedNum(r.pts, 2), p = signedNum(r.chgPct, 2);
        return (
          <button key={r.sym} type="button" onClick={function(){ onStock(r.sym); }}
            style={{display:"grid",gridTemplateColumns:COLS,gap:6,alignItems:"center",width:"100%",padding:"5px 0",background:"none",border:"none",borderTop:"1px solid "+c.border,cursor:"pointer",fontFamily:"inherit",textAlign:"left",fontSize:11.5,color:c.text1,...TNUM}}>
            <span style={{fontWeight:800,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.sym}</span>
            <span style={{textAlign:"right",whiteSpace:"nowrap"}}>{num(r.ltp, 2)}</span>
            <span style={{textAlign:"right",fontWeight:700,color:col,whiteSpace:"nowrap"}}>{pts || "--"}</span>
            <span style={{textAlign:"right",fontWeight:800,color:col,whiteSpace:"nowrap"}}>{p ? p + "%" : "--"}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <Section title={side == "gain" ? "Top Gainers" : "Top Losers"} right={toggle} radius={6} mb={0}>
      {body}
      <div style={{fontSize:9,color:c.text3,marginTop:4}}>NIFTY 50, latest session vs previous close.</div>
    </Section>
  );
}
