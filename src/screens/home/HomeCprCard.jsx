import { useTheme } from "../../theme/ThemeProvider";
import { buildCprWatchlist, cprSourceDate, CPR_NARROW_PCT } from "../../utils/cprLevels";
import { Section, Chip, num, SENT_YELLOW, TNUM } from "./HomeUi";

// BreakoutPro - home/HomeCprCard.jsx
// CPR Narrow Watchlist, shared by Mobile and the Pro terminal.
// CPR uses PRIOR-DAY high / low / close from /api/scanner-data "levels"
// (see utils/cprLevels.js). Shows only stocks / indices with width under
// 0.20%, narrowest first. If none are narrow today it shows the 4 narrowest
// NIFTY 50 stocks and says so. No data -> honest unavailable line.
// props: scan (from useScannerData), layout "list" | "table", radius, mb,
//        max (show at most this many rows; the footer says how many more)
// Rules: no backtick, no triple-equals, ASCII only.

var MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function shortDate(iso){
  if(!iso || iso.length < 10) return null;
  var m = parseInt(iso.slice(5,7), 10), d = parseInt(iso.slice(8,10), 10);
  if(!(m>=1 && m<=12)) return null;
  return d + " " + MONTHS[m-1];
}

export default function HomeCprCard(props){
  var c = useTheme().c;
  var scan = props.scan || {state:"loading", levels:[]};
  var table = props.layout=="table";
  var wl = buildCprWatchlist(scan.levels);
  var rows = props.max ? wl.rows.slice(0, props.max) : wl.rows;
  var more = wl.rows.length - rows.length;
  var src = shortDate(cprSourceDate(wl.rows));
  var chip = wl.mode=="fallback" ? <Chip text="NONE NARROW TODAY" color={c.text2}/> : <Chip text="PRIOR-DAY CPR" color={c.blue}/>;
  var cols = "1.3fr 1fr 1fr 1fr 0.9fr";

  var body;
  if(scan.state=="loading") body = <div style={{fontSize:11,color:c.text2}}>Loading prior-day levels...</div>;
  else if(wl.mode=="none") body = <div style={{fontSize:11,color:c.text2}}>Data unavailable right now.</div>;
  else body = (
    <div>
      {wl.mode=="fallback" ? <div style={{fontSize:10,color:c.text2,marginBottom:4,lineHeight:1.4}}>Nothing is under {CPR_NARROW_PCT.toFixed(2)}% today. Showing the 4 narrowest NIFTY 50 stocks.</div> : null}
      {table ? (
        <div style={{display:"grid",gridTemplateColumns:cols,gap:6,fontSize:9,fontWeight:800,color:c.text3,paddingBottom:3}}>
          <span>SYMBOL</span><span style={{textAlign:"right"}}>PIVOT</span><span style={{textAlign:"right"}}>R1</span><span style={{textAlign:"right"}}>S1</span><span style={{textAlign:"right"}}>WIDTH</span>
        </div>
      ) : null}
      {rows.map(function(r){
        var narrow = r.width < CPR_NARROW_PCT;
        var wc = narrow ? SENT_YELLOW : c.text2;
        if(table){
          return (
            <div key={r.sym} style={{display:"grid",gridTemplateColumns:cols,gap:6,fontSize:11,alignItems:"center",borderTop:"1px solid "+c.border,padding:"4px 0",...TNUM}}>
              <span style={{fontWeight:800,color:c.text1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.name}</span>
              <span style={{textAlign:"right",color:c.text1}}>{num(r.pivot,1)}</span>
              <span style={{textAlign:"right",color:c.up}}>{num(r.r1,1)}</span>
              <span style={{textAlign:"right",color:c.down}}>{num(r.s1,1)}</span>
              <span style={{textAlign:"right",color:wc,fontWeight:800}}>{r.width.toFixed(2)}%</span>
            </div>
          );
        }
        return (
          <div key={r.sym} style={{padding:"5px 0",borderTop:"1px solid "+c.border}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:2}}>
              <span style={{fontSize:12,fontWeight:800,color:c.text1}}>{r.name}</span>
              <span style={{display:"flex",alignItems:"center",gap:6}}>
                <span style={{fontSize:10,color:wc,fontWeight:700,...TNUM}}>Width {r.width.toFixed(2)}%</span>
                {narrow ? <Chip text="NARROW" color={SENT_YELLOW}/> : null}
              </span>
            </div>
            <div style={{display:"flex",justifyContent:"space-between",fontSize:11,...TNUM}}>
              <span style={{color:c.text2}}>Pivot <b style={{color:c.text1}}>{num(r.pivot,1)}</b></span>
              <span style={{color:c.text2}}>R1 <b style={{color:c.up}}>{num(r.r1,1)}</b></span>
              <span style={{color:c.text2}}>S1 <b style={{color:c.down}}>{num(r.s1,1)}</b></span>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <Section title="CPR Narrow Watchlist" right={chip} radius={props.radius} mb={props.mb}>
      {body}
      <div style={{fontSize:9,color:c.text3,marginTop:4}}>
        {(more > 0 ? "+" + more + " more narrow. " : "") + "From prior-day high / low / close" + (src ? " (" + src + ")" : "") + ". Narrow = width under " + CPR_NARROW_PCT.toFixed(2) + "%."}
      </div>
    </Section>
  );
}
