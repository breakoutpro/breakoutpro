import { useTheme } from "../../theme/ThemeProvider";
import { heatColor, pctLabel, topMovers } from "./heatColor";
import { HeatCard, HeatState } from "./HeatLegend";
import { num } from "./HomeUi";

// BreakoutPro - home/HomeTopMovers.jsx
// Top Breakout Movers (Top 5): the five NIFTY 50 stocks with the biggest
// latest-session move (up or down), each tagged when the scanner also
// flagged a breakout above / breakdown below its 15-session range or a
// volume spike. Tap a row to open the 360 view. The full lists live on the
// Scanner tab ("View all").
// DATA: scan.movers + scan.rows from the ONE shared /api/scanner-data store.
// props: scan (useScannerData), onStock(sym), setTab
// Rules: no backtick, no triple-equals, ASCII only.

function tagsFor(rows, sym){
  for(var i=0;i<(rows || []).length;i++){ if(rows[i].sym == sym) return rows[i].tags || []; }
  return [];
}

export default function HomeTopMovers(props){
  var c = useTheme().c;
  var scan = props.scan || { state:"loading", movers:[], rows:[] };
  var list = topMovers(scan.movers, 5);
  var go = props.setTab || function(){};
  var onStock = props.onStock || function(){};
  var TAG = {
    breakout:{ t:"BREAKOUT", col:c.up },
    breakdown:{ t:"BREAKDOWN", col:c.down },
    volspike:{ t:"VOL SPIKE", col:c.warn }
  };

  var right = <button onClick={function(){ go("scan"); }} style={{background:"none",border:"none",color:c.blue,fontSize:11,fontWeight:800,cursor:"pointer",padding:0,fontFamily:"inherit",whiteSpace:"nowrap"}}>View all &#8250;</button>;

  if(!list.length){
    return <HeatCard title="Top Breakout Movers" right={right}><HeatState h={120} text={scan.state == "loading" ? "Loading movers..." : "Movers data unavailable right now."}/></HeatCard>;
  }
  return (
    <HeatCard title="Top Breakout Movers" right={right} foot="Biggest latest-session moves in NIFTY 50 (daily candles). Tags come from the Scanner's 15-session range and volume checks.">
      <div data-testid="top-movers" style={{display:"flex",flexDirection:"column"}}>
        {list.map(function(r, i){
          var h = heatColor(r.chgPct, c.scheme);
          var tags = tagsFor(scan.rows, r.sym);
          return (
            <button key={r.sym} onClick={function(){ onStock(r.sym); }}
              style={{display:"grid",gridTemplateColumns:"18px minmax(0,1fr) auto auto",alignItems:"center",gap:8,padding:"7px 2px",background:"none",border:"none",borderTop:i ? "1px solid " + c.border : "none",cursor:"pointer",fontFamily:"inherit",textAlign:"left",color:c.text1}}>
              <span style={{fontSize:10,fontWeight:800,color:c.text3}}>{i + 1}</span>
              <span style={{minWidth:0,display:"flex",alignItems:"center",gap:6,overflow:"hidden"}}>
                <span style={{fontSize:12,fontWeight:800,whiteSpace:"nowrap"}}>{r.sym}</span>
                {tags.slice(0, 1).map(function(tg){
                  var m = TAG[tg]; if(!m) return null;
                  return <span key={tg} style={{fontSize:8.5,fontWeight:800,color:m.col,border:"1px solid " + m.col,borderRadius:4,padding:"1px 4px",whiteSpace:"nowrap"}}>{m.t}</span>;
                })}
              </span>
              <span style={{fontSize:11.5,color:c.text2,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>{num(r.ltp, 2)}</span>
              <span style={{fontSize:11,fontWeight:800,fontVariantNumeric:"tabular-nums",minWidth:58,textAlign:"center",background:h.bg,color:h.fg,borderRadius:5,padding:"3px 5px",whiteSpace:"nowrap"}}>{pctLabel(r.chgPct)}</span>
            </button>
          );
        })}
      </div>
    </HeatCard>
  );
}
