import { useTheme } from "../../theme/ThemeProvider";
import { Section, Chip, num, TNUM } from "./HomeUi";
import { setupRows, signedNum } from "./homeCleanModel";

// BreakoutPro - home/HomeSetupsTable.jsx
// Column 1 of the clean Home: "Today's Breakout Setups" as one clean table
// (Symbol, Setup tag, LTP, % Chg, Vol). Tap a row = 360 view of the stock.
// DATA: scan.rows from the shared /api/scanner-data store (daily candles:
// close above / below the 15-session range, or volume 1.5x+ the average).
// No data -> honest unavailable line.
// props: scan, onStock(sym), setTab, rows (max rows, default 8)
// Rules: no backtick, no triple-equals, ASCII only.

var COLS = "minmax(0,1.2fr) minmax(0,1.15fr) minmax(0,1fr) minmax(0,0.8fr) minmax(0,0.6fr)";

export default function HomeSetupsTable(props){
  var c = useTheme().c;
  var scan = props.scan || { state:"loading", rows:[] };
  var list = setupRows(scan.rows, props.rows || 8);
  var onStock = props.onStock || function(){};
  var go = props.setTab || function(){};
  var TAG = { breakout:{ t:"BREAKOUT", col:c.up }, breakdown:{ t:"BREAKDOWN", col:c.down }, volspike:{ t:"VOL SPIKE", col:c.warn } };
  var right = <button type="button" onClick={function(){ go("scan"); }} style={{background:"none",border:"none",color:c.blue,fontSize:10.5,fontWeight:800,cursor:"pointer",padding:0,fontFamily:"inherit"}}>Scanner &#8250;</button>;

  var body;
  if(scan.state == "loading" && !list.length) body = <div style={{fontSize:11,color:c.text2,padding:"6px 0"}}>Scanning NIFTY 50...</div>;
  else if(scan.state != "ok" && !list.length) body = <div style={{fontSize:11,color:c.text2,padding:"6px 0"}}>Data unavailable right now.</div>;
  else if(!list.length) body = <div style={{fontSize:11,color:c.text2,padding:"6px 0"}}>No breakout setups in today's scan.</div>;
  else body = (
    <div>
      <div style={{display:"grid",gridTemplateColumns:COLS,gap:6,fontSize:9,fontWeight:800,color:c.text3,paddingBottom:3}}>
        <span>SYMBOL</span><span>SETUP</span><span style={{textAlign:"right"}}>LTP</span><span style={{textAlign:"right"}}>% CHG</span><span style={{textAlign:"right"}}>VOL</span>
      </div>
      {list.map(function(r){
        var tg = TAG[r.tag];
        var p = signedNum(r.chgPct, 2);
        var col = r.chgPct == null ? c.text2 : (r.chgPct > 0 ? c.up : (r.chgPct < 0 ? c.down : c.text2));
        return (
          <button key={r.sym} type="button" onClick={function(){ onStock(r.sym); }}
            style={{display:"grid",gridTemplateColumns:COLS,gap:6,alignItems:"center",width:"100%",padding:"5px 0",background:"none",border:"none",borderTop:"1px solid "+c.border,cursor:"pointer",fontFamily:"inherit",textAlign:"left",fontSize:11.5,color:c.text1,...TNUM}}>
            <span style={{fontWeight:800,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.sym}</span>
            <span style={{overflow:"hidden"}}><Chip text={tg.t} color={tg.col}/></span>
            <span style={{textAlign:"right",whiteSpace:"nowrap"}}>{num(r.ltp, 2)}</span>
            <span style={{textAlign:"right",fontWeight:700,color:col,whiteSpace:"nowrap"}}>{p ? p + "%" : "--"}</span>
            <span style={{textAlign:"right",fontWeight:700,whiteSpace:"nowrap",color:r.volRatio != null && r.volRatio >= 2 ? c.warn : c.text2}}>{r.volRatio != null ? num(r.volRatio, 1) + "x" : "--"}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <Section title="Today's Breakout Setups" right={right} radius={6} mb={0}>
      {body}
      <div style={{fontSize:9,color:c.text3,marginTop:4}}>Daily scan of NIFTY 50. Vol = today vs 15-session average.</div>
    </Section>
  );
}
